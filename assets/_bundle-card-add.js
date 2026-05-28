// _bundle-card-add.js
// Wires the Add button on every snippets/bird-product-bundle-card.liquid
// instance straight to window.FalconsCartDrawer.addVariant().
//
// The legacy bundle flow added bundle items only when the customer
// also submitted the main product form. After FB3 the card has no
// checkbox, so each bundle row is now a stand-alone Add to cart.
(function () {
  if (window.__falconsBundleAddBound) return;
  window.__falconsBundleAddBound = true;

  // Mirror the dropdown's selected value into the hidden [data-bundle-variant-id]
  // input so /cart/add.js gets the variant the customer is actually looking at.
  // Host product sections already do this for their own price/compare updates,
  // but the snippet must work standalone as well (e.g. if rendered into a host
  // that doesn't carry that logic).
  document.addEventListener('change', (event) => {
    const select = event.target.closest('[data-bundle-variant-select]');
    if (!select) return;
    const card = select.closest('[data-bundle-card]');
    if (!card) return;
    const variantInput = card.querySelector('[data-bundle-variant-id]');
    if (variantInput) variantInput.value = select.value;

    const selectedOption = select.options[select.selectedIndex];
    const isAvailable = !(selectedOption && selectedOption.disabled);
    const addBtn = card.querySelector('[data-bundle-add]');
    if (addBtn && addBtn.dataset.state !== 'pending') {
      addBtn.disabled = !isAvailable;
    }
  });

  document.addEventListener('click', (event) => {
    const btn = event.target.closest('[data-bundle-add]');
    if (!btn || btn.disabled || btn.dataset.state === 'pending') return;

    const card = btn.closest('[data-bundle-card]');
    if (!card) return;

    // Re-read the dropdown at click time in case host JS hasn't synced the
    // hidden input yet.
    const select = card.querySelector('[data-bundle-variant-select]');
    const variantInput = card.querySelector('[data-bundle-variant-id]');
    const variantId = Number((select && select.value) || (variantInput && variantInput.value));
    if (!variantId) return;

    event.preventDefault();

    const original = btn.textContent;
    btn.disabled = true;
    btn.dataset.state = 'pending';
    btn.textContent = 'Adding…';

    const drawer = window.FalconsCartDrawer;
    const addPromise = drawer && typeof drawer.addVariant === 'function'
      ? drawer.addVariant(variantId, 1)
      : Promise.reject(new Error('FalconsCartDrawer is not ready'));

    Promise.resolve(addPromise)
      .then(() => {
        btn.dataset.state = 'added';
        btn.textContent = 'Added ✓';
        setTimeout(() => {
          btn.dataset.state = '';
          btn.textContent = original;
          btn.disabled = false;
        }, 1400);
      })
      .catch((error) => {
        console.error('Bundle add failed', error);
        btn.dataset.state = '';
        btn.textContent = original;
        btn.disabled = false;
      });
  });
})();


// FB3 follow-up #2 — shim app-rendered bundle cards.
//
// Section sections/birdmood-reference-product.liquid renders the
// bundle area as a single host:
//   <div class="bm-product-bundle__slot lb-widget-pal" lb-widget="widget#pal">
// The LimeBoost / Selleasy widget injects .bird-product-bundle-card
// nodes asynchronously and reuses the snippet's class names but never
// sets data-bundle-card, so the delegated handlers in the IIFE above
// (which key off [data-bundle-card] and [data-bundle-add]) skip them.
//
// This shim watches each .bm-product-bundle__slot found at
// DOMContentLoaded with a MutationObserver. For every new card that
// looks like .bird-product-bundle-card and lacks [data-bundle-card],
// we:
//   1. mark the inner <select> with data-bundle-variant-select (so
//      the existing change handler can read it),
//   2. promote the card with data-bundle-card = "" (so the existing
//      click handler picks it up),
//   3. inject a <button class="bird-product-bundle-card__add"
//      data-bundle-add data-bundle-add-app>Add</button> so the click
//      handler has a target.
// The existing delegated handler then drives /cart/add.js via
// FalconsCartDrawer.addVariant — no duplicate code path.
(function shimAppBundleCards() {
  if (window.__falconsBundleAppShimBound) return;
  window.__falconsBundleAppShimBound = true;

  const SLOT_SELECTOR = '.bm-product-bundle__slot';
  const CARD_SELECTOR = '.bird-product-bundle-card';

  function findSelect(card) {
    return card.querySelector('[data-bundle-variant-select]')
      || card.querySelector('.bird-product-bundle-card__option select')
      || card.querySelector('.bird-product-bundle-card__select select')
      || card.querySelector('select');
  }

  function shimCard(card) {
    if (!card || card.dataset.bundleCard != null) return;

    const select = findSelect(card);
    if (!select) return;

    // Skip rows that have no enabled option (single sold-out variant).
    const enabledOptions = Array.from(select.options).filter((o) => !o.disabled);
    if (enabledOptions.length === 0) return;

    if (!select.hasAttribute('data-bundle-variant-select')) {
      select.setAttribute('data-bundle-variant-select', '');
    }

    // Idempotency: if some prior pass (or the widget itself) already
    // wired an Add button here, just promote the card and bail.
    const existingAdd = card.querySelector('[data-bundle-add]');
    if (existingAdd) {
      card.dataset.bundleCard = '';
      return;
    }

    card.dataset.bundleCard = '';

    const titleNode = card.querySelector(
      '.bird-product-bundle-card__title, .bird-product-bundle-card__head h3, h3, h4'
    );
    const titleText = (card.dataset.bundleTitle
      || (titleNode && titleNode.textContent.trim())
      || 'item').replace(/\s+/g, ' ');

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'bird-product-bundle-card__add';
    btn.setAttribute('data-bundle-add', '');
    btn.setAttribute('data-bundle-add-app', '');
    btn.setAttribute('aria-label', 'Add ' + titleText + ' to cart');
    btn.textContent = 'Add';

    const selectedOption = select.options[select.selectedIndex];
    if (selectedOption && selectedOption.disabled) btn.disabled = true;

    card.appendChild(btn);
  }

  function scanSlot(slot) {
    if (!slot) return;
    slot.querySelectorAll(CARD_SELECTOR).forEach(shimCard);
  }

  function observeSlot(slot) {
    if (slot.__falconsBundleAppObserved) return;
    slot.__falconsBundleAppObserved = true;

    scanSlot(slot);

    const observer = new MutationObserver((mutations) => {
      for (const mutation of mutations) {
        mutation.addedNodes.forEach((node) => {
          if (!node || node.nodeType !== 1) return;
          if (node.matches && node.matches(CARD_SELECTOR)) shimCard(node);
          if (node.querySelectorAll) {
            node.querySelectorAll(CARD_SELECTOR).forEach(shimCard);
          }
        });
      }
    });
    observer.observe(slot, { childList: true, subtree: true });
  }

  function init() {
    document.querySelectorAll(SLOT_SELECTOR).forEach(observeSlot);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, { once: true });
  } else {
    init();
  }
})();
