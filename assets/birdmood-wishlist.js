(() => {
  const STORAGE_KEY = 'birdmood:wishlist:v1';
  const MAX_ITEMS = 80;
  let lastWishlistTrigger = null;

  function readItems() {
    try {
      const parsed = JSON.parse(window.localStorage.getItem(STORAGE_KEY) || '[]');
      return Array.isArray(parsed) ? parsed.filter((item) => item && item.id).slice(0, MAX_ITEMS) : [];
    } catch (error) {
      window.localStorage.removeItem(STORAGE_KEY);
      return [];
    }
  }

  function writeItems(items) {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items.slice(0, MAX_ITEMS)));
  }

  function getProductContext(node) {
    const source = node.closest('[data-wishlist-product], [data-product-section]');
    if (!source) return null;

    const id = String(source.dataset.productId || source.dataset.productHandle || '').trim();
    const title = String(source.dataset.productTitle || '').trim();
    const url = String(source.dataset.productUrl || '').trim();

    if (!id || !title || !url) return null;

    return {
      id,
      handle: String(source.dataset.productHandle || id).trim(),
      title,
      url,
      image: String(source.dataset.productImage || '').trim(),
      price: String(source.dataset.productPrice || '').trim(),
      savedAt: Date.now()
    };
  }

  function isSafeImageUrl(value) {
    if (!value) return false;
    return value.startsWith('/') || value.startsWith('https://') || value.startsWith('http://');
  }

  function isSafeProductUrl(value) {
    return typeof value === 'string' && value.startsWith('/');
  }

  function isSaved(items, id) {
    return items.some((item) => item.id === id);
  }

  function setButtonState(button, active) {
    button.classList.toggle('is-active', active);
    button.setAttribute('aria-pressed', String(active));

    const product = getProductContext(button);
    const title = product ? product.title : 'item';
    const addLabel = button.dataset.wishlistLabelAdd || `Add ${title} to wishlist`;
    const removeLabel = button.dataset.wishlistLabelRemove || `Remove ${title} from wishlist`;
    const textNode = button.querySelector('span:not(.visually-hidden)');

    button.setAttribute('aria-label', active ? removeLabel : addLabel);
    if (textNode && button.hasAttribute('data-wishlist-label-add')) {
      textNode.textContent = active ? removeLabel : addLabel;
    }
  }

  function createWishlistItem(item) {
    const article = document.createElement('article');
    article.className = 'bm-wishlist-item';

    const imageLink = document.createElement('a');
    imageLink.className = 'bm-wishlist-item__image';
    imageLink.href = isSafeProductUrl(item.url) ? item.url : '/collections/all';
    imageLink.setAttribute('aria-label', item.title);

    if (isSafeImageUrl(item.image)) {
      const image = document.createElement('img');
      image.src = item.image;
      image.alt = item.title;
      image.loading = 'lazy';
      image.width = 72;
      image.height = 72;
      imageLink.appendChild(image);
    }

    const copy = document.createElement('div');
    const title = document.createElement('a');
    title.className = 'bm-wishlist-item__title';
    title.href = isSafeProductUrl(item.url) ? item.url : '/collections/all';
    title.textContent = item.title;
    copy.appendChild(title);

    if (item.price) {
      const meta = document.createElement('div');
      meta.className = 'bm-wishlist-item__meta';
      meta.textContent = item.price;
      copy.appendChild(meta);
    }

    const remove = document.createElement('button');
    remove.className = 'bm-wishlist-item__remove';
    remove.type = 'button';
    remove.dataset.wishlistRemove = item.id;
    remove.textContent = 'Remove';

    article.append(imageLink, copy, remove);
    return article;
  }

  function renderPanel(items) {
    const container = document.querySelector('[data-wishlist-items]');
    if (!container) return;

    container.replaceChildren();

    if (!items.length) {
      const empty = document.createElement('p');
      empty.className = 'bm-wishlist-drawer__empty';
      empty.textContent = 'No saved items yet.';
      container.appendChild(empty);
      return;
    }

    const list = document.createElement('div');
    list.className = 'bm-wishlist-list';
    items.forEach((item) => list.appendChild(createWishlistItem(item)));
    container.appendChild(list);
  }

  function syncUi() {
    const items = readItems();
    const count = items.length;

    document.querySelectorAll('[data-wishlist-count]').forEach((node) => {
      node.textContent = String(count);
      node.hidden = count === 0;
    });

    document.querySelectorAll('[data-wishlist-panel-count]').forEach((node) => {
      node.textContent = `(${count})`;
    });

    document.querySelectorAll('[data-wishlist-action]').forEach((button) => {
      const product = getProductContext(button);
      setButtonState(button, product ? isSaved(items, product.id) : false);
    });

    renderPanel(items);
  }

  function openDrawer() {
    const drawer = document.querySelector('[data-wishlist-drawer]');
    if (!drawer) return;

    drawer.hidden = false;
    window.requestAnimationFrame(() => drawer.classList.add('is-open'));
    document.documentElement.classList.add('bm-wishlist-open');
    document.querySelectorAll('[data-wishlist-open]').forEach((button) => {
      button.setAttribute('aria-expanded', 'true');
    });

    const panel = drawer.querySelector('.bm-wishlist-drawer__panel');
    if (panel) panel.focus();
  }

  function closeDrawer() {
    const drawer = document.querySelector('[data-wishlist-drawer]');
    if (!drawer) return;

    drawer.classList.remove('is-open');
    document.documentElement.classList.remove('bm-wishlist-open');
    document.querySelectorAll('[data-wishlist-open]').forEach((button) => {
      button.setAttribute('aria-expanded', 'false');
    });
    window.setTimeout(() => {
      if (!drawer.classList.contains('is-open')) drawer.hidden = true;
    }, 180);
    if (lastWishlistTrigger && document.contains(lastWishlistTrigger)) {
      lastWishlistTrigger.focus();
    }
  }

  function toggleItem(button) {
    const product = getProductContext(button);
    if (!product) return;

    const items = readItems();
    const existingIndex = items.findIndex((item) => item.id === product.id);

    if (existingIndex >= 0) {
      items.splice(existingIndex, 1);
    } else {
      items.unshift(product);
    }

    writeItems(items);
    syncUi();
  }

  document.addEventListener('click', (event) => {
    const toggle = event.target.closest('[data-wishlist-action]');
    if (toggle) {
      event.preventDefault();
      toggleItem(toggle);
      return;
    }

    const open = event.target.closest('[data-wishlist-open]');
    if (open) {
      event.preventDefault();
      lastWishlistTrigger = open;
      syncUi();
      openDrawer();
      return;
    }

    if (event.target.closest('[data-wishlist-close]')) {
      event.preventDefault();
      closeDrawer();
      return;
    }

    const remove = event.target.closest('[data-wishlist-remove]');
    if (remove) {
      event.preventDefault();
      writeItems(readItems().filter((item) => item.id !== remove.dataset.wishlistRemove));
      syncUi();
    }
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') closeDrawer();
  });

  window.addEventListener('storage', (event) => {
    if (event.key === STORAGE_KEY) syncUi();
  });

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', syncUi, { once: true });
  } else {
    syncUi();
  }
})();
