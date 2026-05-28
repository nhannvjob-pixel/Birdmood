/**
 * _scroll-reveal.js
 * Lightweight scroll-triggered reveal animation.
 * Targets product cards and section elements, adds .reveal-on-scroll
 * class, then uses IntersectionObserver to add .is-revealed when
 * the element enters the viewport.
 *
 * Stagger: cards inside the same grid get a small delay offset
 * (0, 60, 120, 180ms) so they cascade in left-to-right.
 *
 * No dependencies. ~1KB. Respects prefers-reduced-motion.
 */
(function () {
  'use strict';

  // Skip entirely if user prefers reduced motion
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  // Selectors to animate
  const CARD_SELECTORS = [
    '.bm-product-card',
    '.bird-product-card',
    '.fashion-product-card',
    '.bm-review-card',
    '.bm-blog-card',
    '.bm-feature',
    '.bird-spotlights__card',
    '.bird-collection-spotlight',
    '.bm-product-related-card',
    '.bm-journal__card',
  ].join(', ');

  // Section-level elements (headings, CTAs) — no stagger
  const SECTION_SELECTORS = [
    '.bm-section__header',
    '.bm-hero__copy',
    '.bm-feature-bar',
    '.bird-footer__brand-panel',
  ].join(', ');

  const STAGGER_STEP = 60; // ms between each card in a row
  const MAX_STAGGER = 300; // cap so last card doesn't wait too long

  function getStaggerDelay(el) {
    const parent = el.parentElement;
    if (!parent) return 0;
    const siblings = Array.from(parent.children).filter((c) =>
      c.classList.contains('bm-product-card') ||
      c.classList.contains('bird-product-card') ||
      c.classList.contains('fashion-product-card') ||
      c.classList.contains('bm-review-card') ||
      c.classList.contains('bm-blog-card') ||
      c.classList.contains('bm-feature') ||
      c.classList.contains('bird-spotlights__card') ||
      c.classList.contains('bm-product-related-card')
    );
    const idx = siblings.indexOf(el);
    return Math.min(idx * STAGGER_STEP, MAX_STAGGER);
  }

  function initReveal() {
    // Collect all target elements not yet initialised
    const cards = Array.from(document.querySelectorAll(CARD_SELECTORS));
    const sections = Array.from(document.querySelectorAll(SECTION_SELECTORS));
    const targets = [...cards, ...sections];

    if (!targets.length) return;

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          entry.target.classList.add('is-revealed');
          observer.unobserve(entry.target); // fire once
        });
      },
      {
        threshold: 0.08,       // trigger when 8% visible
        rootMargin: '0px 0px -32px 0px', // slight bottom offset
      }
    );

    targets.forEach((el) => {
      // Skip if already in viewport on load (above the fold)
      const rect = el.getBoundingClientRect();
      if (rect.top < window.innerHeight * 0.92) {
        // Already visible — reveal immediately without animation
        el.classList.add('reveal-on-scroll', 'is-revealed');
        return;
      }

      const delay = cards.includes(el) ? getStaggerDelay(el) : 0;
      el.style.setProperty('--reveal-delay', `${delay}ms`);
      el.classList.add('reveal-on-scroll');
      observer.observe(el);
    });
  }

  // Run after DOM is ready
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initReveal, { once: true });
  } else {
    initReveal();
  }

  // Re-run for dynamically injected content (Selleasy, tab switches, etc.)
  // Debounced MutationObserver watching for new card nodes
  let mutationTimer = null;
  const mutationObserver = new MutationObserver(() => {
    clearTimeout(mutationTimer);
    mutationTimer = setTimeout(() => {
      // Only process newly added nodes that don't have the class yet
      document.querySelectorAll(
        CARD_SELECTORS + ', ' + SECTION_SELECTORS
      ).forEach((el) => {
        if (el.classList.contains('reveal-on-scroll')) return;
        const rect = el.getBoundingClientRect();
        if (rect.top < window.innerHeight * 0.92) {
          el.classList.add('reveal-on-scroll', 'is-revealed');
          return;
        }
        const delay = el.matches(CARD_SELECTORS) ? getStaggerDelay(el) : 0;
        el.style.setProperty('--reveal-delay', `${delay}ms`);
        el.classList.add('reveal-on-scroll');
        // Re-use the same IntersectionObserver isn't possible here,
        // so create a one-shot observer for late-arriving elements.
        const lateObserver = new IntersectionObserver(
          (entries) => {
            entries.forEach((entry) => {
              if (!entry.isIntersecting) return;
              entry.target.classList.add('is-revealed');
              lateObserver.unobserve(entry.target);
            });
          },
          { threshold: 0.08, rootMargin: '0px 0px -32px 0px' }
        );
        lateObserver.observe(el);
      });
    }, 200);
  });

  mutationObserver.observe(document.body, { childList: true, subtree: true });
})();
