/**
 * Portfolio Site Interactivity
 * - Mobile Navigation Drawer (WCAG 2.2 AA keyboard + focus management)
 * - Responsive Masonry Grid Layout (3-col desktop / 1-col mobile, matching mattpowerphoto.com)
 * - Full-Viewport Accessible Lightbox (keyboard, touch swipe, URL ?itemId sync, focus trap)
 * - Dynamic Blog Post Renderer (?slug=...)
 * - Accessible Contact Form Validation & States
 */

(function () {
  'use strict';

  const MOBILE_BREAKPOINT = 800;

  /* ========================================================================
   * 0. Light / Dark Theme Toggle
   *    Initial theme is applied by an inline <head> script (no flash).
   * ======================================================================== */
  function initThemeToggle() {
    const toggle = document.getElementById('theme-toggle');
    const root = document.documentElement;
    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');

    function getSavedTheme() {
      try {
        return localStorage.getItem('theme');
      } catch (_err) {
        return null;
      }
    }

    function applyTheme(theme) {
      root.setAttribute('data-theme', theme);
      if (!toggle) return;
      const isDark = theme === 'dark';
      toggle.setAttribute('aria-pressed', String(isDark));
      toggle.setAttribute('aria-label', isDark ? 'Switch to light mode' : 'Switch to dark mode');
      toggle.setAttribute('title', isDark ? 'Light mode' : 'Dark mode');
    }

    applyTheme(root.getAttribute('data-theme') || (mediaQuery.matches ? 'dark' : 'light'));

    if (toggle) {
      toggle.addEventListener('click', () => {
        const next = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
        applyTheme(next);
        try {
          localStorage.setItem('theme', next);
        } catch (_err) {
          // Storage unavailable (private mode / file://) — theme still applies for this page
        }
      });
    }

    // Follow OS changes only while the visitor has not made an explicit choice
    mediaQuery.addEventListener('change', (event) => {
      if (!getSavedTheme()) applyTheme(event.matches ? 'dark' : 'light');
    });
  }

  /* ========================================================================
   * 0b. 3-State Sticky Header
   *     - Top of page (<= BRAND_REVEAL_Y): full header (TJORN + theme toggle + nav)
   *     - Scrolling down (> HIDE_THRESHOLD): entire header hidden (--hidden)
   *     - Scrolling up mid-page (> BRAND_REVEAL_Y): navigation row only (--nav-only)
   * ======================================================================== */
  function initStickyHeader() {
    const header = document.querySelector('.site-header');
    if (!header) return;

    const SCROLL_DELTA = 6;
    const HIDE_THRESHOLD = 80;
    const BRAND_REVEAL_Y = 180;
    const MIN_SCROLLABLE_PX = 260;
    let lastScrollY = Math.max(0, window.scrollY || document.documentElement.scrollTop || 0);
    let ticking = false;

    function setHeaderState(state) {
      header.classList.toggle('site-header--hidden', state === 'hidden');
      header.classList.toggle('site-header--nav-only', state === 'nav-only');
    }

    function updateHeader() {
      const currentY = Math.max(0, window.scrollY || document.documentElement.scrollTop || 0);
      const maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);

      // Keep full header stable on short pages (e.g. 3-photo gallery) so it never jumps/flickers,
      // and always show full header when page is locked or near the very top
      if (
        maxScroll < MIN_SCROLLABLE_PX ||
        document.body.classList.contains('page--locked') ||
        currentY <= HIDE_THRESHOLD
      ) {
        setHeaderState('full');
        lastScrollY = currentY;
        ticking = false;
        return;
      }

      // Ignore rubber-band bounce at the very bottom of the page
      if (currentY >= maxScroll - 2) {
        lastScrollY = currentY;
        ticking = false;
        return;
      }

      const delta = currentY - lastScrollY;
      if (Math.abs(delta) >= SCROLL_DELTA) {
        if (delta > 0) {
          // Scrolling down -> hide everything
          setHeaderState('hidden');
        } else {
          // Scrolling up -> show only nav mid-page, bring back TJORN + actions near top
          setHeaderState(currentY <= BRAND_REVEAL_Y ? 'full' : 'nav-only');
        }
        lastScrollY = currentY;
      }

      ticking = false;
    }

    window.addEventListener(
      'scroll',
      () => {
        if (!ticking) {
          ticking = true;
          requestAnimationFrame(updateHeader);
        }
      },
      { passive: true }
    );
    window.addEventListener('resize', updateHeader, { passive: true });
  }

  /* ========================================================================
   * 1. Mobile Navigation Drawer
   * ======================================================================== */
  function initMobileMenu() {
    const toggleBtn = document.getElementById('mobile-menu-toggle');
    const drawer = document.getElementById('mobile-drawer');
    if (!toggleBtn || !drawer) return;

    let isOpen = false;

    function setDrawerState(open) {
      isOpen = open;
      toggleBtn.setAttribute('aria-expanded', String(open));
      toggleBtn.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
      toggleBtn.classList.toggle('site-header__burger--open', open);
      drawer.classList.toggle('mobile-drawer--open', open);
      drawer.setAttribute('aria-hidden', String(!open));
      document.body.classList.toggle('page--locked', open);

      if (open) {
        const firstLink = drawer.querySelector('a');
        if (firstLink) firstLink.focus();
      } else {
        toggleBtn.focus();
      }
    }

    toggleBtn.addEventListener('click', () => setDrawerState(!isOpen));

    drawer.addEventListener('click', (event) => {
      if (event.target === drawer || event.target.closest('a')) {
        setDrawerState(false);
      }
    });

    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && isOpen) {
        setDrawerState(false);
      }
    });

    window.addEventListener('resize', () => {
      if (window.innerWidth >= MOBILE_BREAKPOINT && isOpen) {
        setDrawerState(false);
      }
    });
  }

  /* ========================================================================
   * 2. Responsive Masonry Grid (Shortest-column placement, dynamic items)
   * ======================================================================== */
  function initMasonry() {
    const grids = document.querySelectorAll('[data-masonry-gallery]');
    if (!grids.length) return;

    grids.forEach((grid) => {
      const desktopColumns = Number(grid.getAttribute('data-columns')) || 3;

      function getGutterPx() {
        const vw = window.innerWidth;
        if (vw < MOBILE_BREAKPOINT) return 14;
        return Math.max(16, Math.min(76, Math.round(vw * 0.04)));
      }

      function layout() {
        const items = Array.from(grid.querySelectorAll('.masonry-gallery__item'));
        const containerWidth = grid.clientWidth;
        if (containerWidth <= 0) return;
        if (!items.length) {
          grid.style.height = '0px';
          return;
        }

        const isMobile = window.innerWidth < MOBILE_BREAKPOINT;
        const columns = isMobile ? 1 : desktopColumns;
        const gutter = getGutterPx();
        const colWidth = (containerWidth - gutter * (columns - 1)) / columns;

        grid.classList.add('masonry-gallery__grid--ready');

        const colHeights = new Array(columns).fill(0);

        items.forEach((item) => {
          item.style.width = `${colWidth}px`;

          // Find shortest column index
          let targetCol = 0;
          for (let c = 1; c < columns; c++) {
            if (colHeights[c] < colHeights[targetCol]) {
              targetCol = c;
            }
          }

          const x = targetCol * (colWidth + gutter);
          const y = colHeights[targetCol];
          item.style.transform = `translate3d(${x}px, ${y}px, 0)`;

          const itemHeight = item.getBoundingClientRect().height || 240;
          colHeights[targetCol] = y + itemHeight + gutter;
        });

        const totalHeight = Math.max(...colHeights, 0);
        grid.style.height = `${Math.max(0, totalHeight - gutter)}px`;
      }

      let rafId = null;
      function scheduleLayout() {
        if (rafId) cancelAnimationFrame(rafId);
        rafId = requestAnimationFrame(layout);
      }

      function bindImageListeners() {
        const items = Array.from(grid.querySelectorAll('.masonry-gallery__item'));
        items.forEach((item) => {
          const img = item.querySelector('img');
          if (!img || img.dataset.masonryBound === 'true') return;
          img.dataset.masonryBound = 'true';

          if (!img.complete) {
            item.classList.add('masonry-gallery__item--loading');
            img.addEventListener('load', () => {
              item.classList.remove('masonry-gallery__item--loading');
              scheduleLayout();
            });
            img.addEventListener('error', () => {
              item.classList.remove('masonry-gallery__item--loading');
              item.classList.add('masonry-gallery__item--error');
              item.textContent = 'Image unavailable';
              scheduleLayout();
            });
          }
        });
      }

      bindImageListeners();

      if (typeof ResizeObserver !== 'undefined') {
        const observer = new ResizeObserver(scheduleLayout);
        observer.observe(grid);
      }
      window.addEventListener('resize', scheduleLayout);
      window.addEventListener('load', scheduleLayout);
      grid.addEventListener('gallery:updated', () => {
        bindImageListeners();
        scheduleLayout();
      });
      scheduleLayout();
    });
  }

  /* ========================================================================
   * 3. Accessible Full-Viewport Lightbox (supports dynamically uploaded photos)
   * ======================================================================== */
  function initLightbox() {
    const lightbox = document.getElementById('gallery-lightbox');
    const gallery = document.querySelector('[data-masonry-gallery]');
    if (!lightbox || !gallery) return;

    const imgEl = document.getElementById('lightbox-image');
    const captionEl = document.getElementById('lightbox-caption');
    const counterEl = document.getElementById('lightbox-counter');
    const prevBtn = document.getElementById('lightbox-prev');
    const nextBtn = document.getElementById('lightbox-next');
    const closeBtn = document.getElementById('lightbox-close');
    const closeTargets = lightbox.querySelectorAll('[data-lightbox-close]');

    function getItems() {
      const triggers = Array.from(gallery.querySelectorAll('[data-lightbox-trigger]'));
      return triggers.map((trigger) => {
        const figure = trigger.closest('.masonry-gallery__item');
        const img = trigger.querySelector('img');
        const alt = img ? img.getAttribute('alt') || '' : '';
        // Explicit data-title overrides alt; data-title="" hides the caption for that photo
        const title =
          figure && figure.hasAttribute('data-title')
            ? (figure.getAttribute('data-title') || '').trim()
            : alt;
        return {
          id: figure ? figure.getAttribute('data-item-id') : '',
          src: img ? img.getAttribute('src') : '',
          alt,
          title,
          trigger
        };
      });
    }

    let activeIndex = -1;
    let lastFocused = null;
    let touchStartX = 0;

    function updateUrlParam(itemId) {
      try {
        const url = new URL(window.location.href);
        if (itemId) {
          url.searchParams.set('itemId', itemId);
        } else {
          url.searchParams.delete('itemId');
        }
        window.history.replaceState({}, '', url.toString());
      } catch (_err) {
        // Ignore history restrictions on file:// protocol
      }
    }

    function renderSlide(index) {
      const items = getItems();
      if (!items.length) return;
      activeIndex = (index + items.length) % items.length;
      const current = items[activeIndex];
      if (!current) return;

      lightbox.classList.add('lightbox--loading');
      imgEl.onload = () => lightbox.classList.remove('lightbox--loading');
      imgEl.src = current.src;
      imgEl.alt = current.alt;
      if (imgEl.complete) lightbox.classList.remove('lightbox--loading');

      if (captionEl) {
        captionEl.textContent = current.title || '';
      }

      if (counterEl) {
        counterEl.textContent = `${activeIndex + 1} / ${items.length}`;
      }

      updateUrlParam(current.id);
    }

    function openLightbox(index) {
      lastFocused = document.activeElement;
      renderSlide(index);
      lightbox.classList.add('lightbox--open');
      lightbox.setAttribute('aria-hidden', 'false');
      document.body.classList.add('page--locked');
      if (closeBtn) closeBtn.focus();
    }

    function closeLightbox() {
      if (activeIndex === -1) return;
      lightbox.classList.remove('lightbox--open');
      lightbox.setAttribute('aria-hidden', 'true');
      document.body.classList.remove('page--locked');
      updateUrlParam(null);
      activeIndex = -1;
      if (lastFocused && typeof lastFocused.focus === 'function') {
        lastFocused.focus();
      }
    }

    // Event delegation so newly uploaded photos open in lightbox immediately
    gallery.addEventListener('click', (event) => {
      const trigger = event.target.closest('[data-lightbox-trigger]');
      if (!trigger) return;
      const items = getItems();
      const idx = items.findIndex((item) => item.trigger === trigger);
      if (idx !== -1) openLightbox(idx);
    });

    closeTargets.forEach((el) => {
      el.addEventListener('click', closeLightbox);
    });

    // Clicking anywhere around the photo (outside image, caption, and nav buttons) closes the lightbox
    let justSwiped = false;
    lightbox.addEventListener('click', (event) => {
      if (activeIndex === -1 || justSwiped) return;
      if (
        event.target.closest('#lightbox-image') ||
        event.target.closest('#lightbox-caption') ||
        event.target.closest('.lightbox__btn')
      ) {
        return;
      }
      closeLightbox();
    });

    if (prevBtn) prevBtn.addEventListener('click', () => renderSlide(activeIndex - 1));
    if (nextBtn) nextBtn.addEventListener('click', () => renderSlide(activeIndex + 1));

    // Keyboard support & focus trapping
    document.addEventListener('keydown', (event) => {
      if (activeIndex === -1) return;

      if (event.key === 'Escape') {
        event.preventDefault();
        closeLightbox();
      } else if (event.key === 'ArrowRight') {
        event.preventDefault();
        renderSlide(activeIndex + 1);
      } else if (event.key === 'ArrowLeft') {
        event.preventDefault();
        renderSlide(activeIndex - 1);
      } else if (event.key === 'Tab') {
        const focusable = [closeBtn, prevBtn, nextBtn].filter(Boolean);
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    });

    // Interactive mobile touch swipe (live finger drag + smooth left/right slide transition)
    const figureEl = lightbox.querySelector('.lightbox__figure');
    let touchStartY = 0;
    let touchDeltaX = 0;
    let touchStartTime = 0;
    let isHorizontalSwipe = false;

    function resetFigurePosition() {
      if (!figureEl) return;
      figureEl.classList.remove('lightbox__figure--dragging');
      figureEl.style.transform = '';
      figureEl.style.opacity = '';
    }

    function swipeToSlide(direction) {
      // direction: +1 = next (swiped left), -1 = prev (swiped right)
      if (!figureEl) {
        renderSlide(activeIndex + direction);
        return;
      }
      const outX = direction > 0 ? -90 : 90;
      const inX = direction > 0 ? 70 : -70;

      figureEl.classList.remove('lightbox__figure--dragging');
      figureEl.style.transform = `translate3d(${outX}px, 0, 0)`;
      figureEl.style.opacity = '0';

      window.setTimeout(() => {
        renderSlide(activeIndex + direction);
        figureEl.classList.add('lightbox__figure--dragging');
        figureEl.style.transform = `translate3d(${inX}px, 0, 0)`;
        figureEl.style.opacity = '0';
        // Force reflow so incoming slide eases smoothly to center
        void figureEl.offsetWidth;
        figureEl.classList.remove('lightbox__figure--dragging');
        figureEl.style.transform = 'translate3d(0, 0, 0)';
        figureEl.style.opacity = '1';
      }, 120);
    }

    lightbox.addEventListener(
      'touchstart',
      (event) => {
        if (activeIndex === -1 || event.touches.length !== 1) return;
        touchStartX = event.touches[0].clientX;
        touchStartY = event.touches[0].clientY;
        touchDeltaX = 0;
        touchStartTime = Date.now();
        isHorizontalSwipe = false;
      },
      { passive: true }
    );

    lightbox.addEventListener(
      'touchmove',
      (event) => {
        if (activeIndex === -1 || !touchStartX || event.touches.length !== 1) return;
        const dx = event.touches[0].clientX - touchStartX;
        const dy = event.touches[0].clientY - touchStartY;

        if (!isHorizontalSwipe && Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy)) {
          isHorizontalSwipe = true;
          if (figureEl) figureEl.classList.add('lightbox__figure--dragging');
        }

        if (isHorizontalSwipe) {
          event.preventDefault();
          touchDeltaX = dx;
          if (figureEl) {
            figureEl.style.transform = `translate3d(${dx}px, 0, 0)`;
            figureEl.style.opacity = String(Math.max(0.45, 1 - Math.abs(dx) / 420));
          }
        }
      },
      { passive: false }
    );

    function finishTouchSwipe() {
      if (!touchStartX) return;
      const elapsed = Math.max(1, Date.now() - touchStartTime);
      const velocity = Math.abs(touchDeltaX) / elapsed; // px/ms
      const passedThreshold = Math.abs(touchDeltaX) >= 45 || (Math.abs(touchDeltaX) >= 24 && velocity > 0.35);

      if (isHorizontalSwipe) {
        justSwiped = true;
        window.setTimeout(() => {
          justSwiped = false;
        }, 300);

        if (passedThreshold) {
          swipeToSlide(touchDeltaX < 0 ? 1 : -1);
        } else {
          resetFigurePosition();
        }
      } else {
        resetFigurePosition();
      }

      touchStartX = 0;
      touchStartY = 0;
      touchDeltaX = 0;
      isHorizontalSwipe = false;
    }

    lightbox.addEventListener('touchend', finishTouchSwipe, { passive: true });
    lightbox.addEventListener('touchcancel', () => {
      touchStartX = 0;
      touchDeltaX = 0;
      isHorizontalSwipe = false;
      resetFigurePosition();
    });

    // Open automatically if ?itemId= matches an item
    const params = new URLSearchParams(window.location.search);
    const initialId = params.get('itemId');
    if (initialId) {
      const items = getItems();
      const matchIndex = items.findIndex((item) => item.id === initialId);
      if (matchIndex !== -1) openLightbox(matchIndex);
    }
  }

  /* ========================================================================
   * 4. Sveltia CMS Content Loader (content/*.json — same-origin, strict CSP)
   *    Syncs gallery order/titles/photos and Contact bio from content/*.json
   *    whenever edits are published via /admin/, with zero DOM rebuild if unchanged.
   * ======================================================================== */
  function resolveAssetPath(rawPath, prefix) {
    const clean = String(rawPath || '').trim().replace(/^\/+/, '');
    if (!clean) return '';
    if (/^https?:\/\//i.test(clean)) return clean;
    return `${prefix}${clean}`;
  }

  function initCmsContent() {
    const assetPrefix = window.location.pathname.includes('/pages/') ? '../' : '';

    // 4a. Gallery pages (home, personal, analoog)
    const grid = document.querySelector('[data-masonry-gallery]');
    if (grid) {
      const category = grid.getAttribute('data-gallery-category');
      if (category) {
        fetch(`${assetPrefix}content/${encodeURIComponent(category)}.json`, { cache: 'no-cache' })
          .then((res) => (res.ok ? res.json() : null))
          .then((data) => {
            if (!data || !Array.isArray(data.photos)) return;

            const normalized = data.photos
              .filter((item) => item && item.image)
              .map((item, idx) => {
                const src = resolveAssetPath(item.image, assetPrefix);
                const title = typeof item.title === 'string' ? item.title.trim() : '';
                const alt =
                  typeof item.alt === 'string' && item.alt.trim()
                    ? item.alt.trim()
                    : title || `${category} photograph ${idx + 1}`;
                const stem = src.split('/').pop().replace(/\.[^.]+$/, '');
                return { id: `${category}-${stem || idx + 1}`, src, title, alt };
              });

            // Skip DOM rebuild if existing static HTML already matches content/*.json
            const currentItems = Array.from(grid.querySelectorAll('.masonry-gallery__item'));
            const unchanged =
              currentItems.length === normalized.length &&
              currentItems.every((el, idx) => {
                const img = el.querySelector('img');
                const curSrc = img ? img.getAttribute('src') : '';
                const curTitle = el.hasAttribute('data-title') ? (el.getAttribute('data-title') || '').trim() : '';
                return curSrc === normalized[idx].src && curTitle === normalized[idx].title;
              });
            if (unchanged) return;

            grid.textContent = '';
            normalized.forEach((photo, idx) => {
              const figure = document.createElement('figure');
              figure.className = 'masonry-gallery__item';
              figure.setAttribute('data-item-id', photo.id);
              figure.setAttribute('data-title', photo.title);

              const trigger = document.createElement('button');
              trigger.className = 'masonry-gallery__trigger';
              trigger.type = 'button';
              trigger.setAttribute('data-lightbox-trigger', '');
              trigger.setAttribute('aria-label', `View full size: ${photo.title || photo.alt}`);

              const img = document.createElement('img');
              img.className = 'masonry-gallery__image';
              img.src = photo.src;
              img.alt = photo.alt;
              img.loading = idx < 6 ? 'eager' : 'lazy';
              img.decoding = 'async';

              trigger.appendChild(img);
              figure.appendChild(trigger);
              grid.appendChild(figure);
            });

            grid.dispatchEvent(new CustomEvent('gallery:updated'));
          })
          .catch(() => {
            // Fallback silently to static HTML if JSON cannot be fetched
          });
      }
    }

    // 4b. Contact / About page
    if (document.body.getAttribute('data-page') === 'contact') {
      const portraitImg = document.querySelector('.about-section__image');
      const contentEl = document.querySelector('.about-section__content');
      if (!contentEl) return;

      fetch(`${assetPrefix}content/contact.json`, { cache: 'no-cache' })
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (!data || typeof data !== 'object') return;

          if (portraitImg && data.portrait) {
            const nextSrc = resolveAssetPath(data.portrait, assetPrefix);
            if (portraitImg.getAttribute('src') !== nextSrc) {
              portraitImg.src = nextSrc;
            }
            if (typeof data.portrait_alt === 'string') {
              portraitImg.alt = data.portrait_alt;
            }
          }

          const frag = document.createDocumentFragment();

          const h1 = document.createElement('h1');
          h1.className = 'about-section__heading';
          h1.id = 'contact-heading';
          h1.textContent = data.heading || 'ABOUT & CONTACT';
          frag.appendChild(h1);

          if (Array.isArray(data.paragraphs)) {
            data.paragraphs.forEach((entry) => {
              const text = typeof entry === 'string' ? entry : entry && entry.text;
              if (!text) return;
              const p = document.createElement('p');
              p.className = 'about-section__paragraph';
              p.textContent = text;
              frag.appendChild(p);
            });
          }

          if (Array.isArray(data.recognition) && data.recognition.length) {
            const block = document.createElement('div');
            block.className = 'about-section__block';
            const h2 = document.createElement('h2');
            h2.className = 'about-section__sublabel';
            h2.textContent = data.recognition_title || 'Selected Recognition';
            const ul = document.createElement('ul');
            ul.className = 'about-section__list';
            data.recognition.forEach((entry) => {
              const text = typeof entry === 'string' ? entry : entry && entry.item;
              if (!text) return;
              const li = document.createElement('li');
              li.className = 'about-section__list-item';
              li.textContent = text;
              ul.appendChild(li);
            });
            block.appendChild(h2);
            block.appendChild(ul);
            frag.appendChild(block);
          }

          if (data.collaborations) {
            const block = document.createElement('div');
            block.className = 'about-section__block';
            const h2 = document.createElement('h2');
            h2.className = 'about-section__sublabel';
            h2.textContent = data.collaborations_title || 'Selected Collaborations';
            const p = document.createElement('p');
            p.className = 'about-section__paragraph';
            p.textContent = data.collaborations;
            block.appendChild(h2);
            block.appendChild(p);
            frag.appendChild(block);
          }

          const contactBlock = document.createElement('div');
          contactBlock.className = 'about-section__block';
          const contactH2 = document.createElement('h2');
          contactH2.className = 'about-section__sublabel';
          contactH2.textContent = data.contact_title || 'Get in Touch';
          const contactUl = document.createElement('ul');
          contactUl.className = 'about-section__list';

          if (data.email) {
            const li = document.createElement('li');
            li.className = 'about-section__list-item';
            li.appendChild(document.createTextNode('Email — '));
            const a = document.createElement('a');
            a.className = 'text-link';
            a.href = `mailto:${data.email}`;
            a.textContent = data.email;
            li.appendChild(a);
            contactUl.appendChild(li);
          }

          if (data.instagram_handle && data.instagram_url && /^https:\/\//i.test(data.instagram_url)) {
            const li = document.createElement('li');
            li.className = 'about-section__list-item';
            li.appendChild(document.createTextNode('Instagram — '));
            const a = document.createElement('a');
            a.className = 'text-link';
            a.href = data.instagram_url;
            a.target = '_blank';
            a.rel = 'noopener noreferrer';
            a.textContent = data.instagram_handle;
            li.appendChild(a);
            contactUl.appendChild(li);
          }

          if (data.availability_note) {
            const li = document.createElement('li');
            li.className = 'about-section__list-item';
            li.textContent = data.availability_note;
            contactUl.appendChild(li);
          }

          contactBlock.appendChild(contactH2);
          contactBlock.appendChild(contactUl);
          frag.appendChild(contactBlock);

          contentEl.textContent = '';
          contentEl.appendChild(frag);
        })
        .catch(() => {
          // Fallback silently to static HTML
        });
    }
  }

  /* ========================================================================
   * 5. Behind-the-Scenes Gallery Loader
   *    Automatically loads any additional local photos placed in
   *    assets/images/<category>/ when running via the local dev server.
   * ======================================================================== */
  function initBehindTheScenesGalleryLoader() {
    const grid = document.querySelector('[data-masonry-gallery]');
    if (!grid) return;

    const category = grid.getAttribute('data-gallery-category');
    if (!category) return;

    const assetPrefix = window.location.pathname.includes('/pages/') ? '../' : '';

    function appendPhotoToGrid(photo) {
      const resolvedSrc = `${assetPrefix}${photo.src}`;
      const existingBySrc = Array.from(grid.querySelectorAll('img')).some(
        (img) => img.getAttribute('src') === resolvedSrc || img.getAttribute('src') === photo.src
      );
      if (existingBySrc) return;

      const figure = document.createElement('figure');
      figure.className = 'masonry-gallery__item';
      figure.setAttribute('data-item-id', photo.id);

      const trigger = document.createElement('button');
      trigger.className = 'masonry-gallery__trigger';
      trigger.type = 'button';
      trigger.setAttribute('data-lightbox-trigger', '');
      trigger.setAttribute('aria-label', `View full size: ${photo.alt}`);

      const img = document.createElement('img');
      img.className = 'masonry-gallery__image';
      img.src = resolvedSrc;
      img.alt = photo.alt;
      img.loading = 'lazy';
      img.decoding = 'async';

      trigger.appendChild(img);
      figure.appendChild(trigger);
      grid.appendChild(figure);
      grid.dispatchEvent(new CustomEvent('gallery:updated'));
    }

    fetch(`/api/photos?gallery=${encodeURIComponent(category)}`, { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!data || !Array.isArray(data.photos)) return;
        data.photos.forEach((p) => {
          appendPhotoToGrid({
            id: `${category}-${p.filename}`,
            src: p.src,
            alt: p.filename.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ')
          });
        });
      })
      .catch(() => {
        // Static / GitHub Pages mode — HTML images remain intact
      });
  }

  /* ========================================================================
   * Bootstrap
   * ======================================================================== */
  document.addEventListener('DOMContentLoaded', () => {
    initThemeToggle();
    initStickyHeader();
    initMobileMenu();
    initMasonry();
    initLightbox();
    initCmsContent();
    initBehindTheScenesGalleryLoader();
  });
})();
