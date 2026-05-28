(() => {
  const drawer = document.querySelector('[data-cart-drawer]');
  if (!drawer) return;

  const panel = drawer.querySelector('.falcons-cart-drawer__panel');
  const itemsNode = drawer.querySelector('[data-cart-drawer-items]');
  const subtotalNode = drawer.querySelector('[data-cart-drawer-subtotal]');
  const progressTextNode = drawer.querySelector('[data-cart-progress-text]');
  const progressBarNode = drawer.querySelector('[data-cart-progress-bar]');
  const upsellsNode = drawer.querySelector('[data-cart-drawer-upsells]');
  const selleasyDrawerSlot = drawer.querySelector('[data-selleasy-drawer-slot]');
  const discountInputNode = drawer.querySelector('[data-cart-drawer-discount-input]');
  const discountApplyNode = drawer.querySelector('[data-cart-drawer-discount-apply]');
  const promoNode = drawer.querySelector('[data-cart-drawer-promo]');
  const promoTitleNode = drawer.querySelector('[data-cart-drawer-promo-title]');
  const promoSubNode = drawer.querySelector('[data-cart-drawer-promo-sub]');
  const checkoutFormNode = drawer.querySelector('[data-cart-drawer-checkout-form]');
  const configNode = drawer.querySelector('[data-cart-drawer-config]');
  const config = configNode ? JSON.parse(configNode.textContent) : {};
  const labels = config.labels || {};
  const threshold = Number(config.threshold || 7500);
  const discountStorageKey = 'falconsCartDiscountCode';
  const selleasyDrawerSelector = '[data-selleasy-drawer-slot]';
  const shippingProtectionHandle = config.shippingProtectionHandle || '';
  let activeRequest = null;
  let drawerHistoryArmed = false;
  let selleasySetupPromise = null;
  let selleasyRenderTimer = null;

  function formatMoney(cents, currency) {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: currency || config.currency || 'USD'
    }).format((Number(cents) || 0) / 100);
  }

  function updateCartCount(count) {
    document.querySelectorAll('[data-cart-count]').forEach((node) => {
      node.textContent = String(count || 0);
      node.hidden = !count;
    });
  }

  function getStoredDiscountCode() {
    try {
      return (window.localStorage.getItem(discountStorageKey) || '').trim();
    } catch (error) {
      return '';
    }
  }

  function setStoredDiscountCode(code) {
    try {
      const normalized = String(code || '').trim();
      if (normalized) {
        window.localStorage.setItem(discountStorageKey, normalized);
      } else {
        window.localStorage.removeItem(discountStorageKey);
      }
    } catch (error) {
      console.warn('Could not persist discount code', error);
    }
  }

  function getDiscountCheckoutUrl(code) {
    const normalized = String(code || '').trim();
    if (!normalized) return '/checkout';
    return `/discount/${encodeURIComponent(normalized)}?redirect=${encodeURIComponent('/checkout')}`;
  }

  // FB9 — auto-applied volume discount based on non-protection item count.
  const VOLUME_DISCOUNT_TIERS = [
    { qty: 4, code: 'BUY4SAVE20', percent: 20, subKey: 'promoSubBuy4' },
    { qty: 3, code: 'BUY3SAVE15', percent: 15, subKey: 'promoSubBuy3' },
    { qty: 2, code: 'BUY2SAVE10', percent: 10, subKey: 'promoSubBuy2' }
  ];
  const NEWSLETTER_DISCOUNT_CODE = 'BIRDMOOD';
  const NEWSLETTER_FLAG_STORAGE_KEY = 'falconsNewsletterSubscribed';

  function isNewsletterSubscriber() {
    try {
      return window.localStorage.getItem(NEWSLETTER_FLAG_STORAGE_KEY) === 'true';
    } catch (error) {
      return false;
    }
  }

  function selectAutoDiscount(realCount) {
    // Volume tier wins over newsletter when both qualify (higher saving).
    for (const tier of VOLUME_DISCOUNT_TIERS) {
      if (realCount >= tier.qty) return { code: tier.code, percent: tier.percent, subKey: tier.subKey };
    }
    if (isNewsletterSubscriber()) {
      return { code: NEWSLETTER_DISCOUNT_CODE, percent: 10, subKey: 'promoSubMember' };
    }
    return null;
  }

  function armDrawerHistory() {
    if (drawerHistoryArmed || !window.history || typeof window.history.pushState !== 'function') return;

    try {
      const currentState = window.history.state && typeof window.history.state === 'object'
        ? window.history.state
        : {};
      window.history.pushState({ ...currentState, falconsCartDrawer: true }, '', window.location.href);
      drawerHistoryArmed = true;
    } catch (error) {
      drawerHistoryArmed = false;
    }
  }

  function openDrawer() {
    const wasOpen = drawer.classList.contains('is-open') && !drawer.hidden;
    drawer.hidden = false;
    requestAnimationFrame(() => drawer.classList.add('is-open'));
    document.documentElement.classList.add('falcons-cart-drawer-open');
    if (!wasOpen) armDrawerHistory();
    refreshCart();
    setTimeout(() => panel && panel.focus(), 60);
  }

  function closeDrawer(options = {}) {
    const shouldStepBack = drawerHistoryArmed && !options.fromHistory;
    if (options.fromHistory || shouldStepBack) drawerHistoryArmed = false;

    drawer.classList.remove('is-open');
    document.documentElement.classList.remove('falcons-cart-drawer-open');
    setTimeout(() => {
      if (!drawer.classList.contains('is-open')) drawer.hidden = true;
    }, 220);

    if (shouldStepBack && window.history && typeof window.history.back === 'function') {
      window.history.back();
    }
  }

  async function requestCart(url, options = {}) {
    const method = String(options.method || 'GET').toUpperCase();
    const isMutation = method !== 'GET';
    if (activeRequest && !isMutation) activeRequest.abort();

    const controller = new AbortController();
    if (!isMutation) activeRequest = controller;

    const response = await fetch(url, {
      ...options,
      headers: {
        Accept: 'application/json',
        ...(options.headers || {})
      },
      signal: controller.signal
    });

    if (!isMutation && activeRequest === controller) activeRequest = null;

    if (!response.ok) {
      let details = '';
      try {
        details = await response.text();
      } catch (error) {
        details = '';
      }
      const mitigated = response.headers.get('cf-mitigated') === 'challenge';
      const contentType = (response.headers.get('content-type') || '').toLowerCase();
      const looksLikeChallenge = /verifying your connection|challenge-platform|cf_chl_opt/i.test(details);
      const isChallenge = mitigated || (response.status === 403 && contentType.includes('text/html') && looksLikeChallenge);
      const detailsPreview = details ? details.replace(/\s+/g, ' ').slice(0, 260) : '';
      const error = new Error(`Cart request failed: ${response.status}${detailsPreview ? ` - ${detailsPreview}` : ''}`);
      error.status = response.status;
      error.isChallenge = isChallenge;
      throw error;
    }

    return response.json();
  }

  function isCartChallengeError(error) {
    if (error && error.isChallenge) return true;
    const text = String(error && error.message ? error.message : '').toLowerCase();
    return text.includes('cart request failed: 403')
      || text.includes('your connection needs to be verified')
      || text.includes('verifying your connection')
      || text.includes('challenge-platform');
  }

  function fallbackToNativeCartSubmit(form) {
    if (!form || typeof form.submit !== 'function') return false;
    try {
      form.dataset.cartDrawerIgnore = 'true';
      const root = window.Shopify?.routes?.root || '/';
      const action = form.getAttribute('action') || `${root}cart/add`;
      const normalized = action.replace(/\/cart\/add\.js(\b|\/|$)/, '/cart/add$1');
      form.setAttribute('action', normalized);
      form.submit();
      return true;
    } catch (submitError) {
      console.warn('Could not fallback to native cart submit', submitError);
      return false;
    }
  }

  function parseSelleasyNode(node) {
    try {
      return JSON.parse(node?.field?.value || '');
    } catch (error) {
      return null;
    }
  }

  function getStoredSelleasySetup() {
    try {
      const setup = JSON.parse(window.localStorage.getItem('lb-upsell-setup') || '');
      return setup?.widgets?.length && setup?.offers?.length ? setup : null;
    } catch (error) {
      return null;
    }
  }

  async function fetchSelleasySetup() {
    const token = window.lbupsellToken;
    if (!token) return null;

    const query = `query getFalconsSelleasySetup($cursor: String) {
      setup: metaobjects(type: "$app:selleasy-setup", first: 1, sortKey: "updated_at") {
        nodes { field(key: "selleasy-setup") { value } }
      }
      widgets: metaobjects(type: "$app:selleasy-widget", first: 250, sortKey: "updated_at") {
        nodes { field(key: "selleasy-widget") { value } }
      }
      offers: metaobjects(type: "$app:selleasy-offer", first: 250, after: $cursor, sortKey: "updated_at") {
        nodes { field(key: "selleasy-offer") { value } }
      }
    }`;

    try {
      const root = window.Shopify?.routes?.root || '/';
      const response = await fetch(`${root}api/2025-07/graphql.json`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Shopify-Storefront-Access-Token': token
        },
        body: JSON.stringify({ query, variables: { cursor: null } })
      });
      if (!response.ok) return null;

      const payload = await response.json();
      const setup = parseSelleasyNode(payload?.data?.setup?.nodes?.[0]);
      if (!setup) return null;

      return {
        ...setup,
        widgets: (payload?.data?.widgets?.nodes || []).map(parseSelleasyNode).filter(Boolean),
        offers: (payload?.data?.offers?.nodes || []).map(parseSelleasyNode).filter(Boolean)
      };
    } catch (error) {
      console.warn('Could not load Selleasy setup', error);
      return null;
    }
  }

  function getSelleasySetup() {
    const storedSetup = getStoredSelleasySetup();
    if (storedSetup) return Promise.resolve(storedSetup);
    if (!window.lbupsellToken) return Promise.resolve(null);

    if (!selleasySetupPromise) {
      selleasySetupPromise = fetchSelleasySetup().finally(() => {
        window.setTimeout(() => {
          selleasySetupPromise = null;
        }, 30000); // FB perf: cache for 30s instead of 5s
      });
    }

    return selleasySetupPromise;
  }

  function getSelleasyTriggerItem(cart) {
    const items = Array.isArray(cart?.items) ? cart.items : [];
    const triggerItem = items.find((item) => !isShippingProtectionItem(item)) || items[0];
    if (!triggerItem) return null;

    return {
      ...triggerItem,
      lbCart: true,
      lbId: triggerItem.product_id || triggerItem.id,
      isTrigger: true
    };
  }

  function clearSelleasyDrawerSlot() {
    if (!selleasyDrawerSlot) return;
    selleasyDrawerSlot.querySelectorAll('lb-upsell-widget').forEach((widget) => widget.remove());
  }

  async function renderSelleasyDrawer(cart, attempt = 0) {
    if (!selleasyDrawerSlot || !cart) return;

    if (!Array.isArray(cart.items) || cart.items.length === 0) {
      clearSelleasyDrawerSlot();
      return;
    }

    if (!window.lbHandlers?.widget?.handleWidgets) {
      // FB perf: reduce retry count from 12 to 6 and increase interval
      // to 400ms so the retry loop doesn't block the main thread for 3s.
      if (attempt < 6) window.setTimeout(() => renderSelleasyDrawer(cart, attempt + 1), 400);
      return;
    }

    const setup = await getSelleasySetup();
    if (!setup?.widgets?.length || !setup?.offers?.length) {
      if (attempt < 6) window.setTimeout(() => renderSelleasyDrawer(cart, attempt + 1), 400);
      return;
    }

    const widget = setup.widgets.find((item) => item?.recordType === 'widget#icuc');
    const triggerItem = getSelleasyTriggerItem(cart);
    const offers = setup.offers
      .filter((offer) => offer?.widget === 'widget#icuc' && offer.isEnabled)
      .map((offer) => ({ ...offer, triggerItem }));

    if (!widget || widget.isDisabled || !triggerItem || !offers.length) {
      clearSelleasyDrawerSlot();
      return;
    }

    try {
      await window.lbHandlers.widget.handleWidgets(
        offers,
        { isDrawer: true },
        setup,
        { selector: selleasyDrawerSelector, insertPosition: 'beforeend' }
      );
      window.lbSelleasyUtils?.renderHelper?.();
    } catch (error) {
      console.warn('Could not render Selleasy cart drawer widget', error);
    }
  }

  function syncSelleasyDrawer(cart, options = {}) {
    if (!selleasyDrawerSlot || !cart) return;

    if (options.dispatch !== false) {
      window.dispatchEvent(new CustomEvent('lbSECartUpdated', {
        detail: { cart, isSelleasy: false }
      }));
    }

    window.lbSelleasyUtils?.renderHelper?.();
    window.clearTimeout(selleasyRenderTimer);
    selleasyRenderTimer = window.setTimeout(() => {
      renderSelleasyDrawer(cart);
    }, options.delay || 80);
  }

  async function refreshCart() {
    try {
      const cart = await requestCart('/cart.js');
      renderCart(cart);
      syncSelleasyDrawer(cart);
      return cart;
    } catch (error) {
      if (error.name === 'AbortError') return null;
      console.error(error);
      if (itemsNode) {
        if (isCartChallengeError(error)) {
          itemsNode.innerHTML = `
            <div class="falcons-cart-drawer__empty">
              <strong>${escapeHtml(labels.challengeTitle || 'Verify connection to continue')}</strong>
              <span>${escapeHtml(labels.challengeText || 'Security check blocked the mini-cart request. Open full cart to continue checkout.')}</span>
              <a href="${escapeHtml((window.Shopify?.routes?.root || '/') + 'cart')}">${escapeHtml(labels.challengeButton || 'Open cart')}</a>
            </div>
          `;
        } else {
          itemsNode.innerHTML = `<p class="falcons-cart-drawer__empty">${escapeHtml(labels.loadError || 'Could not load cart. Please refresh and try again.')}</p>`;
        }
      }
      return null;
    }
  }

  function renderProgress(cart) {
    const total = Number(cart.total_price || 0);
    const remaining = Math.max(0, threshold - total);
    const progress = threshold > 0 ? Math.min(100, Math.round((total / threshold) * 100)) : 100;

    if (progressBarNode) progressBarNode.style.width = `${progress}%`;
    if (!progressTextNode) return;

    progressTextNode.textContent = remaining > 0
      ? `${formatMoney(remaining, cart.currency)} ${labels.freeShippingRemaining || 'away from free shipping'}`
      : (labels.freeShippingUnlocked || 'Free shipping unlocked');
  }

  function renderCart(cart) {
    updateCartCount(cart.item_count || 0);
    renderProgress(cart);

    // FB9: realCount = số item KHÔNG tính shipping protection. Dùng cho:
    //   - title "(n)"
    //   - subtotal hiển thị (sum final_line_price của visible items)
    //   - chọn promo tier auto-applied
    const realCount = (cart.items || []).reduce((sum, item) => {
      return isShippingProtectionItem(item) ? sum : sum + (Number(item.quantity) || 0);
    }, 0);

    // Subtotal = tổng final_line_price của các item KHÔNG phải protection.
    // Dùng cách này thay cho cart.total_price vì khi có Shopify Function
    // discount tự động, cart.total_price đã bị giảm giá nhưng line price
    // hiển thị vẫn là final_line_price gốc → user thấy lệch.
    const computedSubtotal = (cart.items || [])
      .filter((item) => !isShippingProtectionItem(item))
      .reduce((sum, item) => sum + (Number(item.final_line_price) || 0), 0);
    if (subtotalNode) subtotalNode.textContent = formatMoney(computedSubtotal, cart.currency);

    // FB9: title hiển thị "YOUR CART (n)" — n = số item KHÔNG tính protection.
    const titleCountWrap = drawer.querySelector('[data-cart-drawer-title-count]');
    const titleCountValue = drawer.querySelector('[data-cart-drawer-title-count-value]');
    if (titleCountWrap && titleCountValue) {
      titleCountValue.textContent = String(realCount);
      titleCountWrap.hidden = realCount <= 0;
    }

    // FB10: highlight which BUY MORE SAVE MORE tier is currently
    // satisfied. Tier columns map to qty 2, 3, 4 in DOM order.
    const tierNodes = drawer.querySelectorAll('.falcons-cart-drawer__tier');
    tierNodes.forEach((node, i) => {
      const tierQty = i + 2;
      node.classList.toggle('is-active', realCount >= tierQty);
    });

    // FB9: promo tag auto-applied dựa trên realCount + newsletter flag.
    const auto = selectAutoDiscount(realCount);
    if (auto) {
      setStoredDiscountCode(auto.code);
      if (promoNode) promoNode.hidden = false;
      // FB compact: merge title + subtitle into one line separated by " · "
      // so the chip stays single-row: ★ BUY3SAVE15 (-15%) · Add 1 more to unlock 20% off.
      const promoSub = labels[auto.subKey] || '';
      const promoFull = promoSub
        ? `${auto.code} (-${auto.percent}%) · ${promoSub}`
        : `${auto.code} (-${auto.percent}%)`;
      if (promoTitleNode) promoTitleNode.textContent = promoFull;
      if (promoSubNode) promoSubNode.textContent = '';
    } else {
      setStoredDiscountCode('');
      if (realCount === 1) {
        // 1 non-protection item, not a subscriber → show "add 1 more" hint.
        if (promoNode) promoNode.hidden = false;
        if (promoTitleNode) promoTitleNode.textContent = labels.promoNeedMore || 'Add 1 more item to unlock the volume discount.';
        if (promoSubNode) promoSubNode.textContent = '';
      } else {
        if (promoNode) promoNode.hidden = true;
        if (promoTitleNode) promoTitleNode.textContent = '';
        if (promoSubNode) promoSubNode.textContent = '';
      }
    }

    const productIds = new Set((cart.items || []).map((item) => String(item.product_id)));
    drawer.querySelectorAll('[data-cart-upsell-product-id]').forEach((card) => {
      card.hidden = productIds.has(String(card.dataset.cartUpsellProductId));
    });
    if (upsellsNode) {
      const visibleUpsells = Array.from(upsellsNode.querySelectorAll('[data-cart-upsell-product-id]')).some((card) => !card.hidden);
      upsellsNode.hidden = !visibleUpsells;
    }

    if (!itemsNode) return;
    if (!cart.items || cart.items.length === 0) {
      itemsNode.innerHTML = `
        <div class="falcons-cart-drawer__empty">
          <strong>${escapeHtml(labels.emptyTitle || 'Your cart is empty.')}</strong>
          <span>${escapeHtml(labels.emptyText || 'Add a tee, tote, or gift pick to get started.')}</span>
          <a href="${escapeHtml(labels.emptyButtonUrl || '')}">${escapeHtml(labels.emptyButton || 'Shop all products')}</a>
        </div>
      `;
      return;
    }

    const sortedItems = [...cart.items].sort((itemA, itemB) => {
      return Number(isShippingProtectionItem(itemA)) - Number(isShippingProtectionItem(itemB));
    });

    // FB12 — trash icon SVG used as the per-line remove button on
    // regular cart items. Inline so the markup stays self-contained
    // and we don't depend on a sprite/snippet load order.
    const TRASH_ICON_SVG = '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" focusable="false"><path d="M9 3.75h6m-9 3h12M8 6.75v12.5a1.5 1.5 0 0 0 1.5 1.5h5a1.5 1.5 0 0 0 1.5-1.5V6.75M10 10.5v6m4-6v6" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';

    // Same checkmark SVG used on the product page protection card —
    // crisp polyline tick instead of the block "✓" character so it
    // renders sharp at small sizes and reads as professional.
    const CHECK_ICON_SVG = '<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true" focusable="false"><polyline points="4,12 10,18 20,6" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>';

    itemsNode.innerHTML = sortedItems.map((item) => {
      const image = item.image ? `<img src="${item.image}" alt="${escapeHtml(item.product_title)}" loading="lazy">` : '';
      const variant = item.variant_title && item.variant_title !== 'Default Title' ? `<span>${escapeHtml(item.variant_title)}</span>` : '';

      if (isShippingProtectionItem(item)) {
        return `
          <article class="falcons-cart-drawer__item falcons-cart-drawer__item--shipping-protection" data-cart-line-item="${escapeHtml(item.key)}">
            <span class="falcons-cart-drawer__item-media">${image}</span>
	            <div class="falcons-cart-drawer__item-copy">
	              <div class="falcons-cart-drawer__protection-row">
	                <div>
	                  <span class="falcons-cart-drawer__protection-title">${escapeHtml(item.product_title)}</span>
                  <span class="falcons-cart-drawer__protection-note">${escapeHtml(labels.shippingProtectionNote || '')}</span>
	                </div>
	                <div class="falcons-cart-drawer__protection-side">
	                  <strong>${formatMoney(item.final_line_price, cart.currency)}</strong>
                  <button type="button" class="falcons-cart-drawer__protection-check" data-cart-line-remove="${escapeHtml(item.key)}" aria-label="${escapeHtml(labels.removePrefix || 'Remove')} ${escapeHtml(item.product_title)}">${CHECK_ICON_SVG}</button>
                </div>
              </div>
            </div>
          </article>
        `;
      }

      // FB12 — show compare price stack:
      //   final_line_price   (red, top)
      //   original_line_price strike (below) when item has a discount
      // Shopify cart.js gives us:
      //   final_line_price       = price after Shopify Function discounts × qty
      //   original_line_price    = pre-discount price × qty
      //   total_discount         = absolute discount amount
      // Show compare row only when there's an actual saving.
      const finalLinePrice = Number(item.final_line_price) || 0;
      const originalLinePrice = Number(item.original_line_price) || 0;
      const hasLineDiscount = originalLinePrice > finalLinePrice;
      const priceMarkup = hasLineDiscount
        ? `
            <div class="falcons-cart-drawer__price-stack">
              <strong class="falcons-cart-drawer__price-final">${formatMoney(finalLinePrice, cart.currency)}</strong>
              <s class="falcons-cart-drawer__price-compare">${formatMoney(originalLinePrice, cart.currency)}</s>
            </div>
          `
        : `<strong>${formatMoney(finalLinePrice, cart.currency)}</strong>`;

      return `
        <article class="falcons-cart-drawer__item" data-cart-line-item="${escapeHtml(item.key)}">
          <a class="falcons-cart-drawer__item-media" href="${item.url}">${image}</a>
          <div class="falcons-cart-drawer__item-copy">
            <div class="falcons-cart-drawer__item-top">
              <a href="${item.url}">${escapeHtml(item.product_title)}</a>
              <button type="button" class="falcons-cart-drawer__item-remove" data-cart-line-remove="${escapeHtml(item.key)}" aria-label="${escapeHtml(labels.removePrefix || 'Remove')} ${escapeHtml(item.product_title)}">${TRASH_ICON_SVG}</button>
            </div>
            ${variant}
            <div class="falcons-cart-drawer__item-bottom">
              <div class="falcons-cart-drawer__qty" aria-label="${escapeHtml(labels.quantityControls || 'Quantity controls')}">
                <button type="button" data-cart-line-qty="${escapeHtml(item.key)}" data-quantity="${Math.max(0, item.quantity - 1)}">-</button>
                <span data-cart-line-qty-value>${item.quantity}</span>
                <button type="button" data-cart-line-qty="${escapeHtml(item.key)}" data-quantity="${item.quantity + 1}">+</button>
              </div>
              ${priceMarkup}
            </div>
          </div>
        </article>
      `;
    }).join('');
  }

  function hydrateUpsellCards() {
    drawer.querySelectorAll('[data-cart-upsell-product-id]').forEach((card) => {
      const variantSelect = card.querySelector('[data-cart-drawer-variant-select]');
      const addButton = card.querySelector('[data-cart-drawer-add]');
      const priceNode = card.querySelector('[data-cart-drawer-upsell-price]');
      const compareNode = card.querySelector('[data-cart-drawer-upsell-compare]');

      if (!addButton) return;

      const syncFromSelection = () => {
        if (!variantSelect) return;
        const selectedOption = variantSelect.options[variantSelect.selectedIndex];
        if (!selectedOption) {
          addButton.disabled = true;
          return;
        }

        addButton.dataset.cartDrawerAdd = selectedOption.value;
        addButton.disabled = selectedOption.disabled;

        if (priceNode && selectedOption.dataset.price) {
          priceNode.textContent = selectedOption.dataset.price;
        }

        if (compareNode) {
          const comparePrice = selectedOption.dataset.compare || '';
          compareNode.textContent = comparePrice;
          compareNode.hidden = !comparePrice;
        }
      };

      syncFromSelection();
      if (variantSelect) {
        variantSelect.addEventListener('change', syncFromSelection);
      }
    });
  }

  function escapeHtml(value) {
    return String(value || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  function getShippingProtectionConfig(source) {
    const scope = source && typeof source.querySelector === 'function' ? source : document;
    const configNode = scope.querySelector('[data-shipping-protection-config]') || document.querySelector('[data-shipping-protection-config]');
    if (!configNode) return null;

    const offer = configNode.closest('[data-shipping-protection-offer]');
    const checkbox = offer ? offer.querySelector('[data-shipping-protection-checkbox]') : null;
    // Only auto-add protection when the customer has explicitly opted in
    // by ticking the offer checkbox on the product page. If there is no
    // offer node in scope (Quick Add modals, recommendation forms, cart
    // drawer upsells…) or the checkbox is unticked, do NOT push the
    // protection line into the cart silently.
    if (!offer || !checkbox || !checkbox.checked) return null;

    const variantId = Number(configNode.dataset.shippingProtectionVariant || 0);
    if (!variantId) return null;

    return {
      variantId,
      productId: String(configNode.dataset.shippingProtectionProduct || ''),
      handle: configNode.dataset.shippingProtectionHandle || shippingProtectionHandle
    };
  }

  function isShippingProtectionItem(item, protectionConfig) {
    const configData = protectionConfig || {};
    const variantId = Number(configData.variantId || 0);
    const productId = String(configData.productId || '');
    const handle = configData.handle || shippingProtectionHandle;
    return (variantId && Number(item.id || item.variant_id) === variantId)
      || (productId && String(item.product_id || '') === productId)
      || (handle && item.handle === handle);
  }

  function buildCartItemFromForm(form) {
    const formData = new FormData(form);
    const item = {
      id: Number(formData.get('id') || 0),
      quantity: Math.max(1, Number.parseInt(formData.get('quantity') || '1', 10) || 1)
    };
    const properties = {};

    formData.forEach((value, key) => {
      if (key === 'selling_plan' && value) item.selling_plan = value;
      const propertyMatch = key.match(/^properties\[(.+)\]$/);
      if (!propertyMatch) return;
      const trimmedValue = String(value || '').trim();
      if (trimmedValue) properties[propertyMatch[1]] = trimmedValue;
    });

    if (Object.keys(properties).length) item.properties = properties;
    return item;
  }

  function getShippingProtectionLineItem(protectionConfig) {
    return {
      id: protectionConfig.variantId,
      quantity: 1,
      properties: {
        '_cart_role': 'shipping_protection'
      }
    };
  }

  async function shouldAddShippingProtection(source) {
    const protectionConfig = getShippingProtectionConfig(source);
    if (!protectionConfig) return null;

    const cart = await requestCart('/cart.js');
    if (cart && Array.isArray(cart.items) && cart.items.some((item) => isShippingProtectionItem(item, protectionConfig))) {
      return null;
    }

    return protectionConfig;
  }

  async function addShippingProtection(source) {
    try {
      const protectionConfig = await shouldAddShippingProtection(source);
      if (!protectionConfig) return false;

      await requestCart('/cart/add.js', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          items: [getShippingProtectionLineItem(protectionConfig)]
        })
      });
      const configNode = document.querySelector('[data-shipping-protection-config]');
      if (configNode) configNode.dataset.shippingProtectionInCart = 'true';
      return true;
    } catch (error) {
      console.warn('Could not add shipping protection', error);
      return false;
    }
  }

  async function withShippingProtection(items, source) {
    const protectionConfig = await shouldAddShippingProtection(source);
    const nextItems = Array.isArray(items) ? items.slice() : [];
    if (!protectionConfig || nextItems.some((item) => isShippingProtectionItem(item, protectionConfig))) return nextItems;

    nextItems.push(getShippingProtectionLineItem(protectionConfig));
    return nextItems;
  }

  async function addForm(form) {
    // Guard: ignore re-entrant submits from the same form. The browser
    // can fire `submit` twice in quick succession (Enter key + click,
    // double click, slow disable). Without this guard the same product
    // would be added multiple times before the first request resolves.
    if (form.dataset.cartDrawerSubmitting === 'true') return;
    form.dataset.cartDrawerSubmitting = 'true';

    const submitter = form.querySelector('[type="submit"]');
    const originalLabel = submitter ? submitter.textContent : '';
    if (submitter) {
      submitter.disabled = true;
      submitter.textContent = labels.addingLabel || 'Adding...';
    }

    try {
      const mainItem = buildCartItemFromForm(form);
      if (!mainItem.id) throw new Error('Missing product variant id');

      // Idempotent flow: one request for the main product, then a
      // separate request for shipping protection if needed. The old
      // code combined both into a single request and then *retried*
      // on any error (parse failure, slow network), which doubled the
      // line if the server had actually accepted the first call.
      await requestCart('/cart/add.js', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ items: [mainItem] })
      });

      await addShippingProtection(form);

      openDrawer();
    } catch (error) {
      console.error(error);
      if (isCartChallengeError(error) && fallbackToNativeCartSubmit(form)) {
        return;
      }
      window.alert(labels.addError || 'Could not add this item. Please try again.');
    } finally {
      if (submitter) {
        submitter.disabled = false;
        submitter.textContent = originalLabel || labels.addToCartFallback || 'Add to cart';
      }
      form.dataset.cartDrawerSubmitting = 'false';
    }
  }

  async function addVariant(variantId, quantity = 1) {
    await requestCart('/cart/add.js', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: Number(variantId), quantity })
    });
    openDrawer();
  }

  async function addItems(items, source) {
    await requestCart('/cart/add.js', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ items })
    });
    await addShippingProtection(source);
    openDrawer();
  }

  // Pending quantity changes per cart line. Multiple rapid clicks on
  // +/− or "x" collapse into a single trailing /cart/change.js request
  // so the cart UI feels instant.
  const pendingLineChanges = new Map();
  let lineChangeTimer = null;

  function applyOptimisticLineUpdate(key, quantity) {
    const itemRoot = drawer.querySelector(`[data-cart-line-item="${CSS.escape(key)}"]`);
    if (!itemRoot) return;

    if (Number(quantity) <= 0) {
      itemRoot.style.transition = 'opacity 0.18s ease, transform 0.18s ease';
      itemRoot.style.opacity = '0';
      itemRoot.style.transform = 'translateX(-8px)';
      itemRoot.style.pointerEvents = 'none';
      return;
    }

    const qtyDisplay = itemRoot.querySelector('[data-cart-line-qty-value]');
    if (qtyDisplay) qtyDisplay.textContent = String(quantity);

    itemRoot.querySelectorAll('[data-cart-line-qty]').forEach((btn) => {
      btn.disabled = false;
    });
  }

  async function flushLineChanges() {
    if (pendingLineChanges.size === 0) return;
    const updates = Array.from(pendingLineChanges.entries());
    pendingLineChanges.clear();

    // Run sequentially to avoid Shopify cart write race conditions, but
    // each call uses the latest pending quantity so collapsed clicks
    // resolve in one shot.
    let cart = null;
    for (const [key, quantity] of updates) {
      try {
        cart = await requestCart('/cart/change.js', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id: key, quantity: Number(quantity) })
        });
      } catch (error) {
        console.error(error);
        window.alert(labels.updateError || 'Could not update the cart. Please try again.');
        // Re-render to re-sync UI with server state on error.
        cart = await requestCart('/cart.js').catch(() => null);
        break;
      }
    }

    if (cart) {
      renderCart(cart);
      syncSelleasyDrawer(cart);
    }
  }

  function changeLine(key, quantity) {
    // Optimistic UI: update DOM immediately so clicks feel snappy, then
    // debounce the server sync. The next click on the same line replaces
    // the previous pending quantity instead of stacking another request.
    applyOptimisticLineUpdate(key, quantity);
    pendingLineChanges.set(String(key), Number(quantity));

    if (lineChangeTimer) clearTimeout(lineChangeTimer);
    lineChangeTimer = setTimeout(() => {
      lineChangeTimer = null;
      flushLineChanges();
    }, 220);
  }

  document.addEventListener('click', (event) => {
    const openButton = event.target.closest('[data-cart-drawer-open]');
    if (openButton) {
      event.preventDefault();
      openDrawer();
      return;
    }

    if (event.target.closest('[data-cart-drawer-close]')) {
      event.preventDefault();
      closeDrawer();
      return;
    }

    const addButton = event.target.closest('[data-cart-drawer-add]');
    if (addButton) {
      event.preventDefault();
      addButton.disabled = true;
      addVariant(addButton.dataset.cartDrawerAdd).finally(() => {
        addButton.disabled = false;
      });
      return;
    }

    const qtyButton = event.target.closest('[data-cart-line-qty]');
    if (qtyButton) {
      event.preventDefault();
      changeLine(qtyButton.dataset.cartLineQty, qtyButton.dataset.quantity);
      return;
    }

    const removeButton = event.target.closest('[data-cart-line-remove]');
    if (removeButton) {
      event.preventDefault();
      changeLine(removeButton.dataset.cartLineRemove, 0);
    }
  });

  document.addEventListener('submit', (event) => {
    if (event.defaultPrevented) return;
    const form = event.target.closest('form[action*="/cart/add"]');
    if (!form || form.dataset.cartDrawerIgnore === 'true') return;
    event.preventDefault();
    addForm(form);
  });

  if (checkoutFormNode) {
    checkoutFormNode.addEventListener('submit', (event) => {
      const code = getStoredDiscountCode();
      if (!code) return;
      event.preventDefault();
      window.location.href = getDiscountCheckoutUrl(code);
    });
  }

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && drawer.classList.contains('is-open')) closeDrawer();
  });

  window.addEventListener('popstate', () => {
    if (!drawer.classList.contains('is-open') && drawer.hidden && !drawerHistoryArmed) return;
    closeDrawer({ fromHistory: true });
  });

  window.addEventListener('lbSECartUpdated', (event) => {
    const cart = event.detail?.cart;
    if (!event.detail?.isSelleasy || !cart) return;
    renderCart(cart);
    syncSelleasyDrawer(cart, { dispatch: false, delay: 120 });
  });

  hydrateUpsellCards();

  window.FalconsCartDrawer = {
    open: openDrawer,
    close: closeDrawer,
    refresh: refreshCart,
    addItems,
    addVariant,
    addShippingProtection,
    withShippingProtection
  };
})();
