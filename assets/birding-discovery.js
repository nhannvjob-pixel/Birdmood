(() => {
  function parseTagList(value) {
    return (value || '')
      .split(',')
      .map((item) => item.trim().toLowerCase())
      .filter(Boolean)
  }

  function setupBirdDirectories() {
    document.querySelectorAll('[data-bird-directory]').forEach((directory) => {
      const input = directory.querySelector('[data-bird-directory-search]')
      const cards = Array.from(directory.querySelectorAll('[data-bird-directory-card]'))
      const results = directory.querySelector('[data-bird-directory-results]')
      const emptyState = directory.querySelector('[data-bird-directory-empty]')

      const updateResults = () => {
        const term = ((input && input.value) || '').trim().toLowerCase()
        let visibleCount = 0

        cards.forEach((card) => {
          const haystack = (card.dataset.birdDirectorySearchText || '').toLowerCase()
          const isVisible = !term || haystack.includes(term)

          card.hidden = !isVisible
          if (isVisible) visibleCount += 1
        })

        if (results) {
          if (!term) {
            results.textContent = `Browse ${visibleCount} bird lanes or search by species, habitat, or vibe.`
          } else if (visibleCount === 1) {
            results.textContent = `Showing 1 match for "${input.value.trim()}".`
          } else {
            results.textContent = `Showing ${visibleCount} matches for "${input.value.trim()}".`
          }
        }

        if (emptyState) {
          emptyState.hidden = visibleCount > 0
        }
      }

      if (input) {
        input.addEventListener('input', updateResults)
      }

      updateResults()
    })
  }

  function setupHabitatFilters() {
    document.querySelectorAll('[data-habitat-guide]').forEach((guide) => {
      const buttons = Array.from(guide.querySelectorAll('[data-habitat-filter]'))
      const cards = Array.from(guide.querySelectorAll('[data-habitat-card]'))
      const results = guide.querySelector('[data-habitat-results]')
      let activeFilter = 'all'

      const updateResults = () => {
        let visibleCount = 0

        buttons.forEach((button) => {
          const isActive = button.dataset.habitatFilter === activeFilter
          button.classList.toggle('is-active', isActive)
          button.setAttribute('aria-pressed', String(isActive))
        })

        cards.forEach((card) => {
          const habitatKey = card.dataset.habitatKey || ''
          const isVisible = activeFilter === 'all' || habitatKey === activeFilter
          card.hidden = !isVisible
          if (isVisible) visibleCount += 1
        })

        if (results) {
          if (activeFilter === 'all') {
            results.textContent = `Showing all ${visibleCount} habitat routes.`
          } else {
            const activeButton = buttons.find((button) => button.dataset.habitatFilter === activeFilter)
            const label = activeButton ? activeButton.textContent.trim() : activeFilter
            results.textContent = `Showing ${visibleCount} route${visibleCount === 1 ? '' : 's'} for ${label}.`
          }
        }
      }

      buttons.forEach((button) => {
        button.addEventListener('click', () => {
          activeFilter = button.dataset.habitatFilter || 'all'
          updateResults()
        })
      })

      updateResults()
    })
  }

  function setupGiftFinders() {
    document.querySelectorAll('[data-gift-finder]').forEach((finder) => {
      const buttons = Array.from(finder.querySelectorAll('[data-gift-filter]'))
      const cards = Array.from(finder.querySelectorAll('[data-gift-card]'))
      const reset = finder.querySelector('[data-gift-filter-reset]')
      const results = finder.querySelector('[data-gift-filter-results]')
      const emptyState = finder.querySelector('[data-gift-filter-empty]')
      const state = { recipient: '', budget: '', vibe: '' }

      const getLabel = (group, value) => {
        const match = buttons.find((button) => {
          return button.dataset.giftFilterGroup === group && button.dataset.giftFilterValue === value
        })

        return match ? match.textContent.trim() : value
      }

      const updateResults = () => {
        const activeGroups = Object.entries(state).filter(([, value]) => Boolean(value))
        let visibleCount = 0

        buttons.forEach((button) => {
          const group = button.dataset.giftFilterGroup || ''
          const value = button.dataset.giftFilterValue || ''
          const isActive = state[group] === value
          button.classList.toggle('is-active', isActive)
          button.setAttribute('aria-pressed', String(isActive))
        })

        cards.forEach((card, index) => {
          const tagsByGroup = {
            recipient: parseTagList(card.dataset.recipientTags),
            budget: parseTagList(card.dataset.budgetTags),
            vibe: parseTagList(card.dataset.vibeTags)
          }

          let matches = 0
          let isVisible = true

          activeGroups.forEach(([group, value]) => {
            if (!tagsByGroup[group].includes(value)) {
              isVisible = false
            } else {
              matches += 1
            }
          })

          if (!activeGroups.length) {
            matches = 0
            isVisible = true
          }

          card.hidden = !isVisible
          card.style.order = String(isVisible ? index + 1 - matches * 10 : 999)
          if (isVisible) visibleCount += 1
        })

        if (results) {
          if (!activeGroups.length) {
            results.textContent = 'Choose a shopper, budget, and vibe to narrow the best matches.'
          } else {
            const labels = activeGroups.map(([group, value]) => getLabel(group, value))
            results.textContent = `Showing ${visibleCount} match${visibleCount === 1 ? '' : 'es'} for ${labels.join(' / ')}.`
          }
        }

        if (emptyState) {
          emptyState.hidden = visibleCount > 0
        }
      }

      buttons.forEach((button) => {
        button.addEventListener('click', () => {
          const group = button.dataset.giftFilterGroup || ''
          const value = button.dataset.giftFilterValue || ''
          state[group] = state[group] === value ? '' : value
          updateResults()
        })
      })

      if (reset) {
        reset.addEventListener('click', () => {
          state.recipient = ''
          state.budget = ''
          state.vibe = ''
          updateResults()
        })
      }

      updateResults()
    })
  }

  function setupBundleBuilders() {
    document.querySelectorAll('[data-bundle-builder]').forEach((builder) => {
      const buttons = Array.from(builder.querySelectorAll('[data-bundle-filter]'))
      const cards = Array.from(builder.querySelectorAll('[data-bundle-card]'))
      const reset = builder.querySelector('[data-bundle-reset]')
      const results = builder.querySelector('[data-bundle-results]')
      const emptyState = builder.querySelector('[data-bundle-empty]')
      const state = { trip: '', budget: '', squad: '' }

      const getLabel = (group, value) => {
        const match = buttons.find((button) => {
          return button.dataset.bundleFilterGroup === group && button.dataset.bundleFilterValue === value
        })

        return match ? match.textContent.trim() : value
      }

      const updateResults = () => {
        const activeGroups = Object.entries(state).filter(([, value]) => Boolean(value))
        let visibleCount = 0

        buttons.forEach((button) => {
          const group = button.dataset.bundleFilterGroup || ''
          const value = button.dataset.bundleFilterValue || ''
          const isActive = state[group] === value
          button.classList.toggle('is-active', isActive)
          button.setAttribute('aria-pressed', String(isActive))
        })

        cards.forEach((card, index) => {
          const tagsByGroup = {
            trip: parseTagList(card.dataset.tripTags),
            budget: parseTagList(card.dataset.budgetTags),
            squad: parseTagList(card.dataset.squadTags)
          }

          let matches = 0
          let isVisible = true

          activeGroups.forEach(([group, value]) => {
            if (!tagsByGroup[group].includes(value)) {
              isVisible = false
            } else {
              matches += 1
            }
          })

          if (!activeGroups.length) {
            matches = 0
            isVisible = true
          }

          card.hidden = !isVisible
          card.style.order = String(isVisible ? index + 1 - matches * 10 : 999)
          if (isVisible) visibleCount += 1
        })

        if (results) {
          if (!activeGroups.length) {
            results.textContent = 'Choose trip type, budget, and squad size to narrow the best bundle paths.'
          } else {
            const labels = activeGroups.map(([group, value]) => getLabel(group, value))
            results.textContent = `Showing ${visibleCount} bundle match${visibleCount === 1 ? '' : 'es'} for ${labels.join(' / ')}.`
          }
        }

        if (emptyState) {
          emptyState.hidden = visibleCount > 0
        }
      }

      buttons.forEach((button) => {
        button.addEventListener('click', () => {
          const group = button.dataset.bundleFilterGroup || ''
          const value = button.dataset.bundleFilterValue || ''
          state[group] = state[group] === value ? '' : value
          updateResults()
        })
      })

      if (reset) {
        reset.addEventListener('click', () => {
          state.trip = ''
          state.budget = ''
          state.squad = ''
          updateResults()
        })
      }

      updateResults()
    })
  }

  function setupGuideHubs() {
    document.querySelectorAll('[data-guide-hub]').forEach((hub) => {
      const buttons = Array.from(hub.querySelectorAll('[data-guide-filter]'))
      const input = hub.querySelector('[data-guide-search]')
      const cards = Array.from(hub.querySelectorAll('[data-guide-card]'))
      const results = hub.querySelector('[data-guide-results]')
      const emptyState = hub.querySelector('[data-guide-empty]')
      let activeFilter = 'all'

      const updateResults = () => {
        const term = ((input && input.value) || '').trim().toLowerCase()
        let visibleCount = 0

        buttons.forEach((button) => {
          const isActive = button.dataset.guideFilter === activeFilter
          button.classList.toggle('is-active', isActive)
          button.setAttribute('aria-pressed', String(isActive))
        })

        cards.forEach((card) => {
          const guideType = card.dataset.guideType || ''
          const haystack = (card.dataset.guideSearchText || '').toLowerCase()
          const matchesType = activeFilter === 'all' || guideType === activeFilter
          const matchesSearch = !term || haystack.includes(term)
          const isVisible = matchesType && matchesSearch

          card.hidden = !isVisible
          if (isVisible) visibleCount += 1
        })

        if (results) {
          if (!term && activeFilter === 'all') {
            results.textContent = `Browse ${visibleCount} guide cards or search by city, region, or guide type.`
          } else {
            const activeButton = buttons.find((button) => button.dataset.guideFilter === activeFilter)
            const filterLabel = activeFilter === 'all' ? 'all guides' : (activeButton ? activeButton.textContent.trim() : activeFilter)
            const searchLabel = term ? ` for "${input.value.trim()}"` : ''
            results.textContent = `Showing ${visibleCount} ${filterLabel}${searchLabel}.`
          }
        }

        if (emptyState) {
          emptyState.hidden = visibleCount > 0
        }
      }

      buttons.forEach((button) => {
        button.addEventListener('click', () => {
          activeFilter = button.dataset.guideFilter || 'all'
          updateResults()
        })
      })

      if (input) {
        input.addEventListener('input', updateResults)
      }

      updateResults()
    })
  }

  function setupEventsRadars() {
    document.querySelectorAll('[data-events-radar]').forEach((radar) => {
      const buttons = Array.from(radar.querySelectorAll('[data-events-filter]'))
      const input = radar.querySelector('[data-events-search]')
      const cards = Array.from(radar.querySelectorAll('[data-events-card]'))
      const results = radar.querySelector('[data-events-results]')
      const emptyState = radar.querySelector('[data-events-empty]')
      let activeFilter = 'all'

      const updateResults = () => {
        const term = ((input && input.value) || '').trim().toLowerCase()
        let visibleCount = 0

        buttons.forEach((button) => {
          const isActive = button.dataset.eventsFilter === activeFilter
          button.classList.toggle('is-active', isActive)
          button.setAttribute('aria-pressed', String(isActive))
        })

        cards.forEach((card) => {
          const eventType = card.dataset.eventsType || ''
          const haystack = (card.dataset.eventsSearchText || '').toLowerCase()
          const matchesType = activeFilter === 'all' || eventType === activeFilter
          const matchesSearch = !term || haystack.includes(term)
          const isVisible = matchesType && matchesSearch

          card.hidden = !isVisible
          if (isVisible) visibleCount += 1
        })

        if (results) {
          if (!term && activeFilter === 'all') {
            results.textContent = `Browse ${visibleCount} event cards or search by city, season, or event type.`
          } else {
            const activeButton = buttons.find((button) => button.dataset.eventsFilter === activeFilter)
            const filterLabel = activeFilter === 'all' ? 'all events' : (activeButton ? activeButton.textContent.trim() : activeFilter)
            const searchLabel = term ? ` for "${input.value.trim()}"` : ''
            results.textContent = `Showing ${visibleCount} ${filterLabel}${searchLabel}.`
          }
        }

        if (emptyState) {
          emptyState.hidden = visibleCount > 0
        }
      }

      buttons.forEach((button) => {
        button.addEventListener('click', () => {
          activeFilter = button.dataset.eventsFilter || 'all'
          updateResults()
        })
      })

      if (input) {
        input.addEventListener('input', updateResults)
      }

      updateResults()
    })
  }


  function removeLegacyProofCards() {
    document.querySelectorAll('.bird-product-proof').forEach((card) => {
      card.remove()
    })
  }

  function injectCollectionQuickFilters() {
    // No-op: collection page now ships its own data-driven sidebar filters
    // built from real product data (see sections/main-collection.liquid).
  }

  const init = () => {
    removeLegacyProofCards()
    injectCollectionQuickFilters()
    setupBirdDirectories()
    setupHabitatFilters()
    setupGiftFinders()
    setupBundleBuilders()
    setupGuideHubs()
    setupEventsRadars()
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, { once: true })
  } else {
    init()
  }
})()
