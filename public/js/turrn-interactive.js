(function () {
  let activeModal = null;
  let lastTrigger = null;

  /* ========================================================================
     1. FRAME-RATE-INDEPENDENT SMOOTH SCROLL & GSAP SYNCHRONIZATION
     - Desktop pointer devices get silky inertial wheel interpolation synced
       with GSAP ScrollTrigger.update().
     - Touch / mobile devices keep native 120Hz OS momentum scrolling with
       ScrollTrigger.config({ ignoreMobileResize: true }) to prevent jumps.
     - Same-page #hash anchors glide smoothly & auto-close the mobile drawer.
     ======================================================================== */
  const prefersReducedMotion =
    typeof window !== 'undefined' &&
    window.matchMedia &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const isCoarsePointer =
    typeof window !== 'undefined' &&
    window.matchMedia &&
    window.matchMedia('(pointer: coarse)').matches;

  const smoothState = {
    enabled: !prefersReducedMotion && !isCoarsePointer,
    currentY: 0,
    targetY: 0,
    lastWrittenY: -1,
    rafId: 0,
    lastTime: 0,
  };

  function getMaxScroll() {
    return Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
  }

  function clampScroll(value) {
    const max = getMaxScroll();
    return Math.max(0, Math.min(max, value));
  }

  function normalizeWheelDelta(event) {
    let delta = event.deltaY;
    if (event.deltaMode === 1) {
      delta *= 32;
    } else if (event.deltaMode === 2) {
      delta *= window.innerHeight * 0.85;
    }
    return Math.max(-320, Math.min(320, delta));
  }

  function hasScrollableParent(target) {
    let node = target;
    while (node && node !== document.body && node !== document.documentElement) {
      if (node.nodeType === 1) {
        const style = window.getComputedStyle(node);
        const overflowY = style.overflowY;
        if (
          (overflowY === 'auto' || overflowY === 'scroll') &&
          node.scrollHeight > node.clientHeight + 2
        ) {
          return true;
        }
      }
      node = node.parentNode;
    }
    return false;
  }

  function notifyScrollTrigger() {
    if (window.ScrollTrigger && typeof window.ScrollTrigger.update === 'function') {
      window.ScrollTrigger.update();
    }
  }

  function applyScrollY(y) {
    smoothState.lastWrittenY = y;
    window.scrollTo(0, y);
    notifyScrollTrigger();
  }

  function stepSmoothScroll(now) {
    if (!smoothState.lastTime) smoothState.lastTime = now;
    const dt = Math.min(0.05, Math.max(0.001, (now - smoothState.lastTime) / 1000));
    smoothState.lastTime = now;

    // Exponential decay: feels identical at 60Hz, 120Hz ProMotion, and 144Hz
    const lerpFactor = 1 - Math.exp(-10.5 * dt);
    const diff = smoothState.targetY - smoothState.currentY;

    if (Math.abs(diff) < 0.4) {
      smoothState.currentY = smoothState.targetY;
      smoothState.rafId = 0;
      smoothState.lastTime = 0;
      applyScrollY(smoothState.currentY);
      return;
    }

    smoothState.currentY += diff * lerpFactor;
    applyScrollY(smoothState.currentY);
    smoothState.rafId = window.requestAnimationFrame(stepSmoothScroll);
  }

  function startSmoothLoop() {
    if (!smoothState.rafId) {
      smoothState.lastTime = 0;
      smoothState.rafId = window.requestAnimationFrame(stepSmoothScroll);
    }
  }

  function cancelSmoothLoop() {
    if (smoothState.rafId) {
      window.cancelAnimationFrame(smoothState.rafId);
      smoothState.rafId = 0;
      smoothState.lastTime = 0;
    }
  }

  function smoothScrollToY(destY, durationMs) {
    const clamped = clampScroll(destY);
    if (prefersReducedMotion) {
      cancelSmoothLoop();
      smoothState.currentY = clamped;
      smoothState.targetY = clamped;
      applyScrollY(clamped);
      return;
    }

    cancelSmoothLoop();
    const startY = window.scrollY || window.pageYOffset || 0;
    const distance = clamped - startY;
    if (Math.abs(distance) < 2) return;

    const duration = Math.min(1050, Math.max(420, durationMs || Math.abs(distance) * 0.38));
    const startTime = performance.now();

    function animateAnchor(now) {
      const progress = Math.min(1, (now - startTime) / duration);
      // Smooth quartic ease-out
      const eased = 1 - Math.pow(1 - progress, 4);
      const nextY = startY + distance * eased;
      smoothState.currentY = nextY;
      smoothState.targetY = nextY;
      applyScrollY(nextY);

      if (progress < 1) {
        smoothState.rafId = window.requestAnimationFrame(animateAnchor);
      } else {
        smoothState.rafId = 0;
        smoothState.currentY = clamped;
        smoothState.targetY = clamped;
        applyScrollY(clamped);
      }
    }

    smoothState.rafId = window.requestAnimationFrame(animateAnchor);
  }

  function closeMobileNavIfOpen() {
    const openBtn = document.querySelector('.menu-button.w--open');
    if (openBtn && typeof openBtn.click === 'function') {
      openBtn.click();
    }
  }

  function initSmoothEngine() {
    smoothState.currentY = window.scrollY || 0;
    smoothState.targetY = smoothState.currentY;

    // Configure GSAP & ScrollTrigger for zero-jank mobile + desktop smoothness
    if (window.gsap && window.gsap.ticker && typeof window.gsap.ticker.lagSmoothing === 'function') {
      window.gsap.ticker.lagSmoothing(500, 33);
    }
    if (window.ScrollTrigger && typeof window.ScrollTrigger.config === 'function') {
      window.ScrollTrigger.config({
        ignoreMobileResize: true,
        autoRefreshEvents: 'visibilitychange,DOMContentLoaded,load',
      });
    }

    // Refresh ScrollTrigger once web fonts finish loading so trigger offsets are exact
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(function () {
        if (window.ScrollTrigger && typeof window.ScrollTrigger.refresh === 'function') {
          window.ScrollTrigger.refresh();
        }
      });
    }

    let resizeTimer = 0;
    let lastWidth = window.innerWidth;
    window.addEventListener(
      'resize',
      function () {
        // Ignore vertical-only mobile address bar resizes
        if (Math.abs(window.innerWidth - lastWidth) < 2) return;
        lastWidth = window.innerWidth;
        window.clearTimeout(resizeTimer);
        resizeTimer = window.setTimeout(function () {
          smoothState.currentY = window.scrollY || 0;
          smoothState.targetY = clampScroll(smoothState.currentY);
          if (window.ScrollTrigger && typeof window.ScrollTrigger.refresh === 'function') {
            window.ScrollTrigger.refresh();
          }
        }, 180);
      },
      { passive: true }
    );

    // Sync state only on external scrolls (scrollbar drag, keyboard nav), never on our own async scroll events
    window.addEventListener(
      'scroll',
      function () {
        const y = window.scrollY || window.pageYOffset || 0;
        if (!smoothState.rafId) {
          smoothState.currentY = y;
          smoothState.targetY = y;
        } else if (smoothState.lastWrittenY >= 0 && Math.abs(y - smoothState.lastWrittenY) > 48) {
          cancelSmoothLoop();
          smoothState.currentY = y;
          smoothState.targetY = y;
        }
      },
      { passive: true }
    );

    // Yield immediately to keyboard navigation or touch gestures
    window.addEventListener(
      'keydown',
      function (e) {
        if (['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', 'Home', 'End', ' '].includes(e.key)) {
          cancelSmoothLoop();
        }
      },
      { passive: true }
    );

    window.addEventListener(
      'touchstart',
      function () {
        cancelSmoothLoop();
        smoothState.enabled = false;
      },
      { passive: true }
    );

    if (smoothState.enabled) {
      window.addEventListener(
        'wheel',
        function (e) {
          if (activeModal || e.ctrlKey || e.metaKey || e.defaultPrevented) return;
          if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
          if (hasScrollableParent(e.target)) return;

          e.preventDefault();
          if (!smoothState.rafId) {
            smoothState.currentY = window.scrollY || window.pageYOffset || 0;
            smoothState.targetY = smoothState.currentY;
          }
          const delta = normalizeWheelDelta(e);
          smoothState.targetY = clampScroll(smoothState.targetY + delta * 1.1);
          startSmoothLoop();
        },
        { passive: false }
      );
    }

    // Smooth anchor navigation across Navbar, Hero, and Footer links
    document.querySelectorAll('a[href^="#"]').forEach(function (anchor) {
      anchor.addEventListener('click', function (e) {
        if (anchor.hasAttribute('data-open-inquiry')) return;
        const href = anchor.getAttribute('href');
        if (!href || href === '#') return;
        const targetEl = document.querySelector(href);
        if (!targetEl) return;

        e.preventDefault();
        closeMobileNavIfOpen();
        const rect = targetEl.getBoundingClientRect();
        const targetTop = rect.top + (window.scrollY || window.pageYOffset || 0);
        smoothScrollToY(targetTop);
      });
    });
  }

  /* ========================================================================
     2. MOBILE & TOUCH HERO THUMBNAIL BACKDROP SWITCHER
     ======================================================================== */
  function initHeroTouchSwitcher() {
    const thumbs = [
      { thumb: document.querySelector('.hero-image.one'), bg: document.querySelector('.hero-bg.one') },
      { thumb: document.querySelector('.hero-image.two'), bg: document.querySelector('.hero-bg.two') },
      { thumb: document.querySelector('.hero-image.three'), bg: document.querySelector('.hero-bg.three') },
    ].filter(function (pair) {
      return pair.thumb && pair.bg;
    });

    if (!thumbs.length) return;

    function activatePair(index) {
      thumbs.forEach(function (pair, i) {
        pair.thumb.classList.toggle('is-active-thumb', i === index);
        pair.bg.classList.toggle('is-mobile-active', i === index);
      });
    }

    thumbs.forEach(function (pair, index) {
      pair.thumb.addEventListener('click', function () {
        activatePair(index);
      });
    });
  }

  /* ========================================================================
     3. PROJECT INQUIRY MODAL ("Start a Project")
     ======================================================================== */
  function closeModal() {
    if (!activeModal) return;
    activeModal.classList.remove('is-open');
    activeModal.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
    activeModal = null;
    if (lastTrigger && typeof lastTrigger.focus === 'function') {
      lastTrigger.focus();
    }
    lastTrigger = null;
  }

  function openInquiryModal(preselectedCapability, triggerEl) {
    const modal = document.getElementById('turrn-inquiry-modal');
    if (!modal) return;
    closeMobileNavIfOpen();
    cancelSmoothLoop();

    const selectEl = document.getElementById('inquiry-capability');
    if (selectEl && preselectedCapability) {
      selectEl.value = preselectedCapability;
    }
    const form = document.getElementById('turrn-inquiry-form');
    const confirmBox = document.getElementById('turrn-inquiry-confirmation');
    const errorEl = document.getElementById('turrn-inquiry-error');
    if (form) form.hidden = false;
    if (confirmBox) confirmBox.hidden = true;
    if (errorEl) errorEl.textContent = '';

    lastTrigger = triggerEl || document.activeElement;
    activeModal = modal;
    modal.classList.add('is-open');
    modal.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
    const closeBtn = modal.querySelector('[data-modal-close]');
    if (closeBtn) closeBtn.focus();
  }

  function initTurrnInteractive() {
    initSmoothEngine();
    initHeroTouchSwitcher();

    document.querySelectorAll('[data-open-inquiry]').forEach(function (el) {
      el.addEventListener('click', function (e) {
        e.preventDefault();
        const cap = el.getAttribute('data-capability') || '';
        openInquiryModal(cap, el);
      });
    });

    const form = document.getElementById('turrn-inquiry-form');
    if (form) {
      form.addEventListener('submit', function (e) {
        e.preventDefault();
        const name = (document.getElementById('inquiry-name')?.value || '').trim();
        const email = (document.getElementById('inquiry-email')?.value || '').trim();
        const capability = document.getElementById('inquiry-capability')?.value || 'Cinematic AI Visuals';
        const brief = (document.getElementById('inquiry-brief')?.value || '').trim();
        const errorEl = document.getElementById('turrn-inquiry-error');

        if (!name) {
          if (errorEl) errorEl.textContent = 'Please enter your name or studio.';
          return;
        }
        if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
          if (errorEl) errorEl.textContent = 'Please provide a valid email address.';
          return;
        }
        if (brief.length < 12) {
          if (errorEl) errorEl.textContent = 'Share a brief note (at least 12 characters) about your idea.';
          return;
        }

        if (errorEl) errorEl.textContent = '';
        form.hidden = true;
        const confirmBox = document.getElementById('turrn-inquiry-confirmation');
        const confirmSummary = document.getElementById('turrn-inquiry-summary');
        if (confirmSummary) {
          confirmSummary.textContent = `Thank you, ${name}. Your inquiry regarding ${capability} has been logged for Turrn Studio. We reply from hello@turrnstudio.com within 2 business days.`;
        }
        if (confirmBox) confirmBox.hidden = false;
        form.reset();
      });
    }

    document.querySelectorAll('.turrn-modal-backdrop').forEach(function (backdrop) {
      backdrop.addEventListener('click', function (e) {
        if (e.target === backdrop) {
          closeModal();
        }
      });
    });

    document.querySelectorAll('[data-modal-close]').forEach(function (btn) {
      btn.addEventListener('click', closeModal);
    });

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && activeModal) {
        closeModal();
      }
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initTurrnInteractive);
  } else {
    initTurrnInteractive();
  }
})();
