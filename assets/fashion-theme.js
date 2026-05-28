(() => {
  const doc = document.documentElement;
  doc.classList.remove('no-js');

  function toggleElement(element, isOpen) {
    if (!element) return;
    element.classList.toggle('is-open', isOpen);
    element.setAttribute('aria-hidden', String(!isOpen));
  }

  function setupHeaderInteractions() {
    const mobileToggles = document.querySelectorAll('[data-mobile-menu-toggle]');
    const mobilePanel = document.querySelector('[data-mobile-nav]');

    if (mobileToggles.length && mobilePanel) {
      const closeMobileSubmenus = () => {
        mobilePanel.querySelectorAll('[data-mobile-submenu-toggle]').forEach((button) => {
          button.setAttribute('aria-expanded', 'false');
          const target = document.getElementById(button.getAttribute('aria-controls'));
          if (target) target.classList.remove('is-open');
        });
      };

      const setMobilePanelState = (isOpen) => {
        toggleElement(mobilePanel, isOpen);
        mobileToggles.forEach((button) => {
          button.setAttribute('aria-expanded', String(isOpen));
        });
        if (!isOpen) closeMobileSubmenus();
      };

      mobileToggles.forEach((toggle) => {
        toggle.addEventListener('click', () => {
          setMobilePanelState(!mobilePanel.classList.contains('is-open'));
        });
      });
    }

    document.querySelectorAll('[data-mobile-submenu-toggle]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const target = document.getElementById(btn.getAttribute('aria-controls'));
        if (!target) return;
        const next = !target.classList.contains('is-open');
        target.classList.toggle('is-open', next);
        btn.setAttribute('aria-expanded', String(next));
      });
    });

    document.querySelectorAll('[data-mega-nav-item]').forEach((item) => {
      const button = item.querySelector('[data-mega-nav-button]');
      if (!button) return;

      const setExpanded = (isExpanded) => {
        button.setAttribute('aria-expanded', String(isExpanded));
      };

      item.addEventListener('mouseenter', () => setExpanded(true));
      item.addEventListener('mouseleave', () => setExpanded(false));
      item.addEventListener('focusin', () => setExpanded(true));
      item.addEventListener('focusout', () => {
        window.setTimeout(() => {
          if (!item.contains(document.activeElement)) setExpanded(false);
        }, 0);
      });
    });

    document.querySelectorAll('[data-search-toggle]').forEach((searchToggle) => {
      const targetId = searchToggle.getAttribute('aria-controls');
      const searchRow = targetId ? document.getElementById(targetId) : document.querySelector('[data-search-row]');
      if (!searchRow) return;

      searchToggle.addEventListener('click', () => {
        const isOpen = !searchRow.hasAttribute('hidden');
        document.querySelectorAll('[data-search-row]').forEach((row) => {
          row.setAttribute('hidden', 'hidden');
        });
        document.querySelectorAll('[data-search-toggle]').forEach((toggle) => {
          toggle.setAttribute('aria-expanded', 'false');
        });

        if (!isOpen) {
          searchRow.removeAttribute('hidden');
          searchToggle.setAttribute('aria-expanded', 'true');
          const input = searchRow.querySelector('input');
          if (input) input.focus();
        }
      });
    });
  }

  function setupAdaptiveHeader() {
    const header = document.querySelector('.fashion-header');
    if (!header || !document.body) return;

    const campaignBar = document.getElementById('campaign-bar');
    const setHeaderMetrics = () => {
      const height = campaignBar && campaignBar.offsetParent !== null ? campaignBar.offsetHeight : 0;
      doc.style.setProperty('--fashion-campaign-height', `${height}px`);
      doc.style.setProperty('--fashion-header-height', `${header.offsetHeight || 0}px`);
    };

    const setHeaderState = () => {
      setHeaderMetrics();
      document.body.classList.toggle('header-is-scrolled', window.scrollY > 36);
    };

    let ticking = false;
    const requestHeaderState = () => {
      if (ticking) return;
      ticking = true;
      window.requestAnimationFrame(() => {
        setHeaderState();
        ticking = false;
      });
    };

    setHeaderState();
    window.addEventListener('scroll', requestHeaderState, { passive: true });
    window.addEventListener('resize', requestHeaderState);

    if (campaignBar && 'ResizeObserver' in window) {
      const observer = new ResizeObserver(requestHeaderState);
      observer.observe(campaignBar);
    }

    if ('ResizeObserver' in window) {
      const observer = new ResizeObserver(requestHeaderState);
      observer.observe(header);
    }

    if (campaignBar && 'MutationObserver' in window) {
      const observer = new MutationObserver(requestHeaderState);
      observer.observe(campaignBar, { attributes: true, attributeFilter: ['style', 'class', 'hidden'] });
    }
  }

  function setupSliders() {
    document.querySelectorAll('[data-fashion-slider]').forEach((slider) => {
      const slides = Array.from(slider.querySelectorAll('[data-slider-slide]'));
      const dots = Array.from(slider.querySelectorAll('[data-slider-dot]'));
      const prev = slider.querySelector('[data-slider-dir="prev"]');
      const next = slider.querySelector('[data-slider-dir="next"]');
      const intervalMs = Number(slider.getAttribute('data-interval') || '5000');

      if (!slides.length) return;
      let index = slides.findIndex((slide) => slide.classList.contains('is-active'));
      if (index < 0) index = 0;

      const render = () => {
        slides.forEach((slide, i) => slide.classList.toggle('is-active', i === index));
        dots.forEach((dot, i) => {
          dot.classList.toggle('is-active', i === index);
          dot.setAttribute('aria-current', i === index ? 'true' : 'false');
        });
      };

      const step = (offset) => {
        index = (index + offset + slides.length) % slides.length;
        render();
      };

      dots.forEach((dot, i) => {
        dot.addEventListener('click', () => {
          index = i;
          render();
        });
      });

      if (prev) prev.addEventListener('click', () => step(-1));
      if (next) next.addEventListener('click', () => step(1));

      if (slides.length > 1) {
        let timer = window.setInterval(() => step(1), intervalMs);
        slider.addEventListener('mouseenter', () => window.clearInterval(timer));
        slider.addEventListener('mouseleave', () => {
          timer = window.setInterval(() => step(1), intervalMs);
        });
      }

      render();
    });
  }

  function setupCarousels() {
    document.querySelectorAll('[data-carousel]').forEach((carousel) => {
      const track = carousel.querySelector('[data-carousel-track]');
      const prev = carousel.querySelector('[data-carousel-dir="prev"]');
      const next = carousel.querySelector('[data-carousel-dir="next"]');
      if (!track) return;

      const updateButtons = () => {
        if (!prev || !next) return;
        const maxLeft = track.scrollWidth - track.clientWidth - 2;
        prev.disabled = track.scrollLeft <= 2;
        next.disabled = track.scrollLeft >= maxLeft;
      };

      const scrollTrack = (direction) => {
        const step = Math.max(280, Math.round(track.clientWidth * 0.86));
        track.scrollBy({ left: direction * step, behavior: 'smooth' });
      };

      if (prev) {
        prev.addEventListener('click', () => {
          scrollTrack(-1);
        });
      }

      if (next) {
        next.addEventListener('click', () => {
          scrollTrack(1);
        });
      }

      track.addEventListener('scroll', updateButtons);
      window.addEventListener('resize', updateButtons);
      updateButtons();
    });
  }

  function setupCountdowns() {
    document.querySelectorAll('[data-countdown]').forEach((el) => {
      const endDate = el.getAttribute('data-end-date');
      if (!endDate) return;
      const target = new Date(endDate).getTime();
      if (Number.isNaN(target)) return;

      const parts = {
        days: el.querySelector('[data-countdown-part="days"]'),
        hours: el.querySelector('[data-countdown-part="hours"]'),
        minutes: el.querySelector('[data-countdown-part="minutes"]'),
        seconds: el.querySelector('[data-countdown-part="seconds"]')
      };

      const render = () => {
        const diff = target - Date.now();
        const safe = Math.max(diff, 0);
        const days = Math.floor(safe / (1000 * 60 * 60 * 24));
        const hours = Math.floor((safe / (1000 * 60 * 60)) % 24);
        const minutes = Math.floor((safe / (1000 * 60)) % 60);
        const seconds = Math.floor((safe / 1000) % 60);

        if (parts.days) parts.days.textContent = String(days).padStart(2, '0');
        if (parts.hours) parts.hours.textContent = String(hours).padStart(2, '0');
        if (parts.minutes) parts.minutes.textContent = String(minutes).padStart(2, '0');
        if (parts.seconds) parts.seconds.textContent = String(seconds).padStart(2, '0');
      };

      render();
      window.setInterval(render, 1000);
    });
  }

  function setupCouponCopy() {
    document.querySelectorAll('[data-copy-coupon]').forEach((button) => {
      button.addEventListener('click', async () => {
        const code = button.getAttribute('data-copy-coupon');
        if (!code) return;

        const feedbackSelector = button.getAttribute('data-feedback-target');
        const feedback = feedbackSelector ? document.querySelector(feedbackSelector) : null;

        try {
          await navigator.clipboard.writeText(code);
          if (feedback) {
            feedback.textContent = 'Copied';
            window.setTimeout(() => {
              feedback.textContent = '';
            }, 1500);
          }
        } catch (_error) {
          if (feedback) {
            feedback.textContent = 'Copy failed';
            window.setTimeout(() => {
              feedback.textContent = '';
            }, 1500);
          }
        }
      });
    });
  }

  function setupProductGallery() {
    document.querySelectorAll('[data-product-gallery]').forEach((gallery) => {
      const main = gallery.querySelector('[data-product-gallery-main]');
      const thumbs = Array.from(gallery.querySelectorAll('[data-product-gallery-thumb]'));
      if (!main || !thumbs.length) return;

      thumbs.forEach((thumb) => {
        thumb.addEventListener('click', () => {
          const nextSrc = thumb.getAttribute('data-image-src');
          const nextAlt = thumb.getAttribute('data-image-alt') || '';
          if (!nextSrc) return;
          main.setAttribute('src', nextSrc);
          main.setAttribute('alt', nextAlt);
          thumbs.forEach((item) => item.classList.remove('is-active'));
          thumb.classList.add('is-active');
        });
      });
    });
  }

  function setupQuantityControls() {
    document.querySelectorAll('[data-qty-control]').forEach((button) => {
      button.addEventListener('click', () => {
        const targetId = button.getAttribute('data-target');
        const action = button.getAttribute('data-qty-control');
        if (!targetId) return;

        const input = document.getElementById(targetId);
        if (!input) return;

        const current = Number(input.value || 1);
        const min = Number(input.getAttribute('min') || 1);
        const max = Number(input.getAttribute('max') || 999);

        const next = action === 'decrease' ? current - 1 : current + 1;
        input.value = String(Math.min(max, Math.max(min, next)));

        input.dispatchEvent(new Event('change', { bubbles: true }));
      });
    });
  }

  function setupProductPersonalizers() {
    document.querySelectorAll('[data-product-personalizer]').forEach((personalizer) => {
      const layers = Array.from(personalizer.querySelectorAll('[data-personalizer-layer]'));
      const choiceButtons = Array.from(personalizer.querySelectorAll('[data-personalizer-choice]'));
      const selectedLabels = Array.from(personalizer.querySelectorAll('[data-personalizer-selected]'));
      const propertyInputs = Array.from(personalizer.querySelectorAll('[data-personalizer-property-input]'));
      const nameField = personalizer.querySelector('[data-personalizer-name-field]');
      const jobField = personalizer.querySelector('[data-personalizer-job-field]');
      const previewName = personalizer.querySelector('[data-personalizer-preview-name]');
      const previewJob = personalizer.querySelector('[data-personalizer-preview-job]');

      if (!choiceButtons.length && !nameField && !jobField) return;

      const state = {};
      const groups = new Map();

      choiceButtons.forEach((button) => {
        const group = button.dataset.group || '';
        if (!group) return;

        if (!groups.has(group)) groups.set(group, []);
        groups.get(group).push(button);

        if (button.classList.contains('is-active') && !state[group]) {
          state[group] = button.dataset.value || '';
        }
      });

      groups.forEach((buttons, group) => {
        if (!state[group] && buttons[0]) {
          state[group] = buttons[0].dataset.value || '';
        }
      });

      const syncSelectedLabels = () => {
        selectedLabels.forEach((node) => {
          const group = node.dataset.personalizerSelected || '';
          if (!group) return;

          const activeButton = choiceButtons.find((button) => {
            return button.dataset.group === group && button.dataset.value === state[group];
          });

          node.textContent = activeButton
            ? (activeButton.dataset.label || activeButton.dataset.value || '')
            : '';
        });
      };

      const syncLayers = () => {
        layers.forEach((layer) => {
          const group = layer.dataset.group || '';
          const value = layer.dataset.value || '';
          const active = group && state[group] === value;
          layer.classList.toggle('is-active', active);
          layer.hidden = !active;
        });
      };

      const syncButtons = () => {
        choiceButtons.forEach((button) => {
          const group = button.dataset.group || '';
          const value = button.dataset.value || '';
          const active = group && state[group] === value;
          button.classList.toggle('is-active', active);
          button.setAttribute('aria-pressed', String(active));
        });
      };

      const syncProperties = () => {
        propertyInputs.forEach((input) => {
          const group = input.dataset.personalizerPropertyInput || '';
          if (!group) return;
          input.value = state[group] || '';
        });
      };

      const syncNamePreview = () => {
        if (!nameField || !previewName) return;
        const fallback = previewName.dataset.default || '';
        const value = (nameField.value || '').trim() || fallback;
        previewName.textContent = value;
      };

      const syncJobPreview = () => {
        if (!jobField || !previewJob) return;
        const fallback = previewJob.dataset.default || '';
        const selectedOption = jobField.options[jobField.selectedIndex];
        const value = ((selectedOption && selectedOption.textContent) || jobField.value || '').trim() || fallback;
        previewJob.textContent = value;
      };

      const render = () => {
        syncButtons();
        syncLayers();
        syncSelectedLabels();
        syncProperties();
        syncNamePreview();
        syncJobPreview();
      };

      choiceButtons.forEach((button) => {
        button.addEventListener('click', () => {
          const group = button.dataset.group || '';
          if (!group) return;
          state[group] = button.dataset.value || '';
          render();
        });
      });

      if (nameField) {
        nameField.addEventListener('input', syncNamePreview);
      }

      if (jobField) {
        jobField.addEventListener('change', syncJobPreview);
      }

      render();
    });
  }

  function setupFaqSearch() {
    document.querySelectorAll('[data-faq-search]').forEach((input) => {
      const root = input.closest('[data-faq-root]') || document;
      const items = Array.from(root.querySelectorAll('[data-faq-item]'));
      const groups = Array.from(root.querySelectorAll('[data-faq-group]'));
      const emptyState = root.querySelector('[data-faq-empty-state]');
      const resultsCount = root.querySelector('[data-faq-results-count]');

      const updateResults = () => {
        const term = input.value.trim().toLowerCase();
        let visibleItems = 0;

        items.forEach((item) => {
          const haystack = (item.dataset.faqSearchText || item.textContent).toLowerCase();
          const isVisible = !term || haystack.includes(term);

          item.style.display = isVisible ? '' : 'none';
          if (isVisible) {
            visibleItems += 1;
          }
        });

        groups.forEach((group) => {
          const groupHasVisibleItems = Array.from(group.querySelectorAll('[data-faq-item]')).some((item) => item.style.display !== 'none');
          group.style.display = !term || groupHasVisibleItems ? '' : 'none';
        });

        if (resultsCount) {
          if (!term) {
            resultsCount.textContent = `${root.dataset.faqBrowsePrefix || 'Browse'} ${visibleItems} ${root.dataset.faqBrowseSuffix || 'common questions or search for a keyword.'}`;
          } else if (visibleItems === 1) {
            resultsCount.textContent = `${root.dataset.faqShowingSingular || 'Showing'} 1 ${root.dataset.faqAnswerSingular || 'answer'} ${root.dataset.faqForLabel || 'for'} "${input.value.trim()}".`;
          } else {
            resultsCount.textContent = `${root.dataset.faqShowingPlural || 'Showing'} ${visibleItems} ${root.dataset.faqAnswerPlural || 'answers'} ${root.dataset.faqForLabel || 'for'} "${input.value.trim()}".`;
          }
        }

        if (emptyState) {
          emptyState.style.display = visibleItems ? 'none' : 'block';
        }
      };

      input.addEventListener('input', () => {
        updateResults();
      });

      updateResults();
    });
  }

  function setupBirdDirectories() {
    document.querySelectorAll('[data-bird-directory]').forEach((directory) => {
      const input = directory.querySelector('[data-bird-directory-search]');
      const cards = Array.from(directory.querySelectorAll('[data-bird-directory-card]'));
      const results = directory.querySelector('[data-bird-directory-results]');
      const emptyState = directory.querySelector('[data-bird-directory-empty]');

      const updateResults = () => {
        const term = ((input && input.value) || '').trim().toLowerCase();
        let visibleCount = 0;

        cards.forEach((card) => {
          const haystack = (card.dataset.birdDirectorySearchText || '').toLowerCase();
          const isVisible = !term || haystack.includes(term);

          card.hidden = !isVisible;
          if (isVisible) visibleCount += 1;
        });

        if (results) {
          if (!term) {
            results.textContent = `Browse ${visibleCount} bird lanes or search by species, habitat, or vibe.`;
          } else if (visibleCount === 1) {
            results.textContent = `Showing 1 match for "${input.value.trim()}".`;
          } else {
            results.textContent = `Showing ${visibleCount} matches for "${input.value.trim()}".`;
          }
        }

        if (emptyState) {
          emptyState.hidden = visibleCount > 0;
        }
      };

      if (input) {
        input.addEventListener('input', updateResults);
      }

      updateResults();
    });
  }

  function setupHabitatFilters() {
    document.querySelectorAll('[data-habitat-guide]').forEach((guide) => {
      const buttons = Array.from(guide.querySelectorAll('[data-habitat-filter]'));
      const cards = Array.from(guide.querySelectorAll('[data-habitat-card]'));
      const results = guide.querySelector('[data-habitat-results]');
      let activeFilter = 'all';

      const updateResults = () => {
        let visibleCount = 0;

        buttons.forEach((button) => {
          const isActive = button.dataset.habitatFilter === activeFilter;
          button.classList.toggle('is-active', isActive);
          button.setAttribute('aria-pressed', String(isActive));
        });

        cards.forEach((card) => {
          const habitatKey = card.dataset.habitatKey || '';
          const isVisible = activeFilter === 'all' || habitatKey === activeFilter;
          card.hidden = !isVisible;
          if (isVisible) visibleCount += 1;
        });

        if (results) {
          if (activeFilter === 'all') {
            results.textContent = `Showing all ${visibleCount} habitat routes.`;
          } else {
            const activeButton = buttons.find((button) => button.dataset.habitatFilter === activeFilter);
            const label = activeButton ? activeButton.textContent.trim() : activeFilter;
            results.textContent = `Showing ${visibleCount} route${visibleCount === 1 ? '' : 's'} for ${label}.`;
          }
        }
      };

      buttons.forEach((button) => {
        button.addEventListener('click', () => {
          activeFilter = button.dataset.habitatFilter || 'all';
          updateResults();
        });
      });

      updateResults();
    });
  }

  function parseFinderTags(value) {
    return (value || '')
      .split(',')
      .map((part) => part.trim().toLowerCase())
      .filter(Boolean);
  }

  function setupGiftFinders() {
    document.querySelectorAll('[data-gift-finder]').forEach((finder) => {
      const buttons = Array.from(finder.querySelectorAll('[data-gift-filter]'));
      const cards = Array.from(finder.querySelectorAll('[data-gift-card]'));
      const reset = finder.querySelector('[data-gift-filter-reset]');
      const results = finder.querySelector('[data-gift-filter-results]');
      const emptyState = finder.querySelector('[data-gift-filter-empty]');
      const state = { recipient: '', budget: '', vibe: '' };

      const getLabel = (group, value) => {
        const match = buttons.find((button) => {
          return button.dataset.giftFilterGroup === group && button.dataset.giftFilterValue === value;
        });

        return match ? match.textContent.trim() : value;
      };

      const updateResults = () => {
        const activeGroups = Object.entries(state).filter(([, value]) => Boolean(value));
        let visibleCount = 0;

        buttons.forEach((button) => {
          const group = button.dataset.giftFilterGroup || '';
          const value = button.dataset.giftFilterValue || '';
          const isActive = state[group] === value;
          button.classList.toggle('is-active', isActive);
          button.setAttribute('aria-pressed', String(isActive));
        });

        cards.forEach((card, index) => {
          const tagsByGroup = {
            recipient: parseFinderTags(card.dataset.recipientTags),
            budget: parseFinderTags(card.dataset.budgetTags),
            vibe: parseFinderTags(card.dataset.vibeTags)
          };

          let matches = 0;
          let isVisible = true;

          activeGroups.forEach(([group, value]) => {
            if (!tagsByGroup[group].includes(value)) {
              isVisible = false;
            } else {
              matches += 1;
            }
          });

          if (!activeGroups.length) {
            matches = 0;
            isVisible = true;
          }

          card.hidden = !isVisible;
          card.style.order = String(isVisible ? index + 1 - matches * 10 : 999);
          if (isVisible) visibleCount += 1;
        });

        if (results) {
          if (!activeGroups.length) {
            results.textContent = 'Choose a shopper, budget, and vibe to narrow the best matches.';
          } else {
            const labels = activeGroups.map(([group, value]) => getLabel(group, value));
            results.textContent = `Showing ${visibleCount} match${visibleCount === 1 ? '' : 'es'} for ${labels.join(' / ')}.`;
          }
        }

        if (emptyState) {
          emptyState.hidden = visibleCount > 0;
        }
      };

      buttons.forEach((button) => {
        button.addEventListener('click', () => {
          const group = button.dataset.giftFilterGroup || '';
          const value = button.dataset.giftFilterValue || '';
          state[group] = state[group] === value ? '' : value;
          updateResults();
        });
      });

      if (reset) {
        reset.addEventListener('click', () => {
          state.recipient = '';
          state.budget = '';
          state.vibe = '';
          updateResults();
        });
      }

      updateResults();
    });
  }

  function setupBundleBuilders() {
    document.querySelectorAll('[data-bundle-builder]').forEach((builder) => {
      const buttons = Array.from(builder.querySelectorAll('[data-bundle-filter]'));
      const cards = Array.from(builder.querySelectorAll('[data-bundle-card]'));
      const reset = builder.querySelector('[data-bundle-reset]');
      const results = builder.querySelector('[data-bundle-results]');
      const emptyState = builder.querySelector('[data-bundle-empty]');
      const state = { trip: '', budget: '', squad: '' };

      const getLabel = (group, value) => {
        const match = buttons.find((button) => {
          return button.dataset.bundleFilterGroup === group && button.dataset.bundleFilterValue === value;
        });

        return match ? match.textContent.trim() : value;
      };

      const updateResults = () => {
        const activeGroups = Object.entries(state).filter(([, value]) => Boolean(value));
        let visibleCount = 0;

        buttons.forEach((button) => {
          const group = button.dataset.bundleFilterGroup || '';
          const value = button.dataset.bundleFilterValue || '';
          const isActive = state[group] === value;
          button.classList.toggle('is-active', isActive);
          button.setAttribute('aria-pressed', String(isActive));
        });

        cards.forEach((card, index) => {
          const tagsByGroup = {
            trip: parseFinderTags(card.dataset.tripTags),
            budget: parseFinderTags(card.dataset.budgetTags),
            squad: parseFinderTags(card.dataset.squadTags)
          };

          let matches = 0;
          let isVisible = true;

          activeGroups.forEach(([group, value]) => {
            if (!tagsByGroup[group].includes(value)) {
              isVisible = false;
            } else {
              matches += 1;
            }
          });

          if (!activeGroups.length) {
            matches = 0;
            isVisible = true;
          }

          card.hidden = !isVisible;
          card.style.order = String(isVisible ? index + 1 - matches * 10 : 999);
          if (isVisible) visibleCount += 1;
        });

        if (results) {
          if (!activeGroups.length) {
            results.textContent = 'Choose trip type, budget, and squad size to narrow the best bundle paths.';
          } else {
            const labels = activeGroups.map(([group, value]) => getLabel(group, value));
            results.textContent = `Showing ${visibleCount} bundle match${visibleCount === 1 ? '' : 'es'} for ${labels.join(' / ')}.`;
          }
        }

        if (emptyState) {
          emptyState.hidden = visibleCount > 0;
        }
      };

      buttons.forEach((button) => {
        button.addEventListener('click', () => {
          const group = button.dataset.bundleFilterGroup || '';
          const value = button.dataset.bundleFilterValue || '';
          state[group] = state[group] === value ? '' : value;
          updateResults();
        });
      });

      if (reset) {
        reset.addEventListener('click', () => {
          state.trip = '';
          state.budget = '';
          state.squad = '';
          updateResults();
        });
      }

      updateResults();
    });
  }

  function setupGuideHubs() {
    document.querySelectorAll('[data-guide-hub]').forEach((hub) => {
      const buttons = Array.from(hub.querySelectorAll('[data-guide-filter]'));
      const input = hub.querySelector('[data-guide-search]');
      const cards = Array.from(hub.querySelectorAll('[data-guide-card]'));
      const results = hub.querySelector('[data-guide-results]');
      const emptyState = hub.querySelector('[data-guide-empty]');
      let activeFilter = 'all';

      const updateResults = () => {
        const term = ((input && input.value) || '').trim().toLowerCase();
        let visibleCount = 0;

        buttons.forEach((button) => {
          const isActive = button.dataset.guideFilter === activeFilter;
          button.classList.toggle('is-active', isActive);
          button.setAttribute('aria-pressed', String(isActive));
        });

        cards.forEach((card) => {
          const guideType = card.dataset.guideType || '';
          const haystack = (card.dataset.guideSearchText || '').toLowerCase();
          const matchesType = activeFilter === 'all' || guideType === activeFilter;
          const matchesSearch = !term || haystack.includes(term);
          const isVisible = matchesType && matchesSearch;

          card.hidden = !isVisible;
          if (isVisible) visibleCount += 1;
        });

        if (results) {
          if (!term && activeFilter === 'all') {
            results.textContent = `Browse ${visibleCount} guide cards or search by city, region, or guide type.`;
          } else {
            const activeButton = buttons.find((button) => button.dataset.guideFilter === activeFilter);
            const filterLabel = activeFilter === 'all' ? 'all guides' : (activeButton ? activeButton.textContent.trim() : activeFilter);
            const searchLabel = term ? ` for "${input.value.trim()}"` : '';
            results.textContent = `Showing ${visibleCount} ${filterLabel}${searchLabel}.`;
          }
        }

        if (emptyState) {
          emptyState.hidden = visibleCount > 0;
        }
      };

      buttons.forEach((button) => {
        button.addEventListener('click', () => {
          activeFilter = button.dataset.guideFilter || 'all';
          updateResults();
        });
      });

      if (input) {
        input.addEventListener('input', updateResults);
      }

      updateResults();
    });
  }

  function setupEventsRadars() {
    document.querySelectorAll('[data-events-radar]').forEach((radar) => {
      const buttons = Array.from(radar.querySelectorAll('[data-events-filter]'));
      const input = radar.querySelector('[data-events-search]');
      const cards = Array.from(radar.querySelectorAll('[data-events-card]'));
      const results = radar.querySelector('[data-events-results]');
      const emptyState = radar.querySelector('[data-events-empty]');
      let activeFilter = 'all';

      const updateResults = () => {
        const term = ((input && input.value) || '').trim().toLowerCase();
        let visibleCount = 0;

        buttons.forEach((button) => {
          const isActive = button.dataset.eventsFilter === activeFilter;
          button.classList.toggle('is-active', isActive);
          button.setAttribute('aria-pressed', String(isActive));
        });

        cards.forEach((card) => {
          const eventType = card.dataset.eventsType || '';
          const haystack = (card.dataset.eventsSearchText || '').toLowerCase();
          const matchesType = activeFilter === 'all' || eventType === activeFilter;
          const matchesSearch = !term || haystack.includes(term);
          const isVisible = matchesType && matchesSearch;

          card.hidden = !isVisible;
          if (isVisible) visibleCount += 1;
        });

        if (results) {
          if (!term && activeFilter === 'all') {
            results.textContent = `Browse ${visibleCount} event cards or search by city, season, or event type.`;
          } else {
            const activeButton = buttons.find((button) => button.dataset.eventsFilter === activeFilter);
            const filterLabel = activeFilter === 'all' ? 'all events' : (activeButton ? activeButton.textContent.trim() : activeFilter);
            const searchLabel = term ? ` for "${input.value.trim()}"` : '';
            results.textContent = `Showing ${visibleCount} ${filterLabel}${searchLabel}.`;
          }
        }

        if (emptyState) {
          emptyState.hidden = visibleCount > 0;
        }
      };

      buttons.forEach((button) => {
        button.addEventListener('click', () => {
          activeFilter = button.dataset.eventsFilter || 'all';
          updateResults();
        });
      });

      if (input) {
        input.addEventListener('input', updateResults);
      }

      updateResults();
    });
  }

  function setupSelleasyProductBundles() {
    document.querySelectorAll('.bird-product-bundle-app__selleasy-anchor').forEach((anchor) => {
      const parseMoney = (value) => {
        const amount = String(value || '').replace(/[^0-9.,-]/g, '').replace(',', '.');
        const parsed = Number.parseFloat(amount);
        return Number.isFinite(parsed) ? parsed : 0;
      };

      const formatMoney = (value) => {
        return new Intl.NumberFormat('en-US', {
          style: 'currency',
          currency: window.Shopify?.currency?.active || 'USD'
        }).format(value);
      };

      const syncVariantLabels = () => {
        anchor.querySelectorAll('.lb-variant-picker-cont').forEach((container) => {
          const select = container.querySelector('select.lb-variant-picker');
          if (!select) return;

          const updateLabel = () => {
            const selectedOption = select.options[select.selectedIndex];
            const nextLabel = selectedOption && selectedOption.textContent
              ? selectedOption.textContent.trim()
              : 'Choose variant';

            if (container.dataset.selectedLabel !== nextLabel) {
              container.dataset.selectedLabel = nextLabel;
            }
          };

          if (!select.dataset.birdVariantLabelBound) {
            select.dataset.birdVariantLabelBound = 'true';
            select.addEventListener('change', updateLabel);
          }

          updateLabel();
        });
      };

      const syncSavings = () => {
        anchor.querySelectorAll('lb-upsell-flat-card').forEach((card) => {
          const cta = card.querySelector('.lb-cta-cont');
          const title = card.querySelector('lb-card-title');
          const saleNode = card.querySelector('.lb-price-sale-price');
          const compareNode = card.querySelector('.lb-price-compare-price');
          const discountNode = card.querySelector('.lb-price-discount');
          if (!cta || !saleNode || !compareNode) return;

          let savingsNode = card.querySelector('.bird-selleasy-savings');
          const sale = parseMoney(saleNode.textContent);
          const compare = parseMoney(compareNode.textContent);
          const savings = Math.max(0, compare - sale);

          if (!savings) {
            if (savingsNode) savingsNode.remove();
            return;
          }

          if (!savingsNode) {
            savingsNode = document.createElement('span');
            savingsNode.className = 'bird-selleasy-savings';
            if (title && title.nextSibling) {
              cta.insertBefore(savingsNode, title.nextSibling);
            } else {
              cta.appendChild(savingsNode);
            }
          }

          const discount = String(discountNode ? discountNode.textContent : '').replace('-', '').trim();
          const nextText = `Save ${formatMoney(savings)}${discount ? ` (${discount} off)` : ''}`;
          if (savingsNode.textContent !== nextText) {
            savingsNode.textContent = nextText;
          }
        });
      };

      const syncBundleUi = () => {
        syncVariantLabels();
        syncSavings();
      };

      syncBundleUi();

      const observer = new MutationObserver(syncBundleUi);
      observer.observe(anchor, { childList: true, subtree: true, characterData: true });
      window.setTimeout(syncBundleUi, 500);
      window.setTimeout(syncBundleUi, 1500);
      window.setTimeout(syncBundleUi, 3000);
    });
  }

  setupHeaderInteractions();
  setupAdaptiveHeader();
  setupSliders();
  setupCarousels();
  setupCountdowns();
  setupCouponCopy();
  setupProductGallery();
  setupQuantityControls();
  setupProductPersonalizers();
  setupFaqSearch();
  setupBirdDirectories();
  setupHabitatFilters();
  setupGiftFinders();
  setupBundleBuilders();
  setupGuideHubs();
  setupEventsRadars();
  setupSelleasyProductBundles();
})();
