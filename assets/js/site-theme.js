/**
 * Global Site Controller (Consolidated)
 * - On-demand Editorial / Classic stylesheet loader & live switcher
 * - Light / Dark theme controller & scoped Giscus theme sync
 * - Back-to-top button (rAF-throttled)
 * - Classic-only .site-nav cursor spotlight (auto-paused in Editorial mode)
 * - Lightweight mobile menu fallback for browsers without native Popover API
 */
(function () {
  'use strict';

  var STYLE_KEY = 'site-style';
  var THEME_KEY = 'theme';
  var DEFAULT_STYLE = 'editorial';

  function normalizedStyle(style) {
    return style === 'classic' ? 'classic' : 'editorial';
  }

  function normalizedTheme(theme) {
    return theme === 'dark' ? 'dark' : 'light';
  }

  function ensureStylesheet(id, href) {
    var existing = document.getElementById(id);
    if (existing) {
      existing.disabled = false;
      existing.media = 'all';
      return existing;
    }
    if (!href) return null;
    var link = document.createElement('link');
    link.id = id;
    link.rel = 'stylesheet';
    link.href = href;
    document.head.appendChild(link);
    return link;
  }

  function whenLoaded(links, callback) {
    var pending = links.filter(function (link) {
      return link && !link.sheet;
    });
    if (!pending.length) {
      callback();
      return;
    }
    var remaining = pending.length;
    function done() {
      remaining -= 1;
      if (remaining <= 0) callback();
    }
    pending.forEach(function (link) {
      link.addEventListener('load', done, { once: true });
      link.addEventListener('error', done, { once: true });
    });
  }

  function applyStyle(style, persist) {
    var root = document.documentElement;
    var nextStyle = normalizedStyle(style);
    root.setAttribute('data-style', nextStyle);

    var sheets = window.__siteStylesheets || {};
    var isClassic = nextStyle === 'classic';

    if (isClassic) {
      var classicA = ensureStylesheet('css-classic-base', sheets.classicBase);
      var classicB = ensureStylesheet('css-classic-custom', sheets.classicCustom);
      whenLoaded([classicA, classicB], function () {
        if (document.documentElement.getAttribute('data-style') !== 'classic') return;
        var editorialCss = document.getElementById('css-editorial');
        if (editorialCss) editorialCss.disabled = true;
      });
    } else {
      var editorialCss = ensureStylesheet('css-editorial', sheets.editorial);
      whenLoaded([editorialCss], function () {
        if (document.documentElement.getAttribute('data-style') === 'classic') return;
        var classicA = document.getElementById('css-classic-base');
        var classicB = document.getElementById('css-classic-custom');
        if (classicA) classicA.disabled = true;
        if (classicB) classicB.disabled = true;
      });
    }

    if (persist) {
      try {
        localStorage.setItem(STYLE_KEY, nextStyle);
      } catch (error) {
        // Blocked storage should not stop visual style switching.
      }
    }

    syncStyleControls(nextStyle);

    try {
      window.dispatchEvent(new CustomEvent('site:stylechange', { detail: { style: nextStyle } }));
    } catch (e) {
      // Ignore if CustomEvent unavailable
    }
    return nextStyle;
  }

  function syncStyleControls(style) {
    var current = normalizedStyle(style || document.documentElement.getAttribute('data-style') || DEFAULT_STYLE);
    document.querySelectorAll('[data-style-option]').forEach(function (btn) {
      var active = btn.getAttribute('data-style-option') === current;
      btn.setAttribute('aria-pressed', String(active));
      btn.classList.toggle('is-active', active);
    });

    var note = document.getElementById('style-status-note');
    if (note) {
      note.textContent = current === 'editorial' ? '期刊纸面' : '经典玻璃';
    }
  }

  /* ---------------- Back to Top ---------------- */
  function initBackToTop() {
    var btn = document.getElementById('back-to-top');
    if (!btn) return;

    var ticking = false;
    function updateVisibility() {
      var visible = window.scrollY > 300;
      btn.classList.toggle('is-visible', visible);
      btn.setAttribute('aria-hidden', String(!visible));
      btn.tabIndex = visible ? 0 : -1;
      ticking = false;
    }

    btn.hidden = false;
    updateVisibility();

    window.addEventListener(
      'scroll',
      function () {
        if (!ticking) {
          ticking = true;
          requestAnimationFrame(updateVisibility);
        }
      },
      { passive: true }
    );

    btn.addEventListener('click', function () {
      var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' });
    });
  }

  /* ---------------- Classic-Only .site-nav Spotlight ---------------- */
  function initClassicSpotlight() {
    var nav = document.querySelector('.site-nav');
    if (!nav) return;

    var spotlightQuery = window.matchMedia(
      '(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)'
    );
    var frameId = 0;
    var rect = null;
    var lastX = -999;
    var lastY = -999;
    var geometryDirty = true;
    var tracking = false;
    var hovering = false;

    function isClassicActive() {
      return document.documentElement.getAttribute('data-style') === 'classic';
    }

    function update() {
      frameId = 0;
      if (!hovering || !tracking) return;
      if (geometryDirty || !rect) {
        rect = nav.getBoundingClientRect();
        geometryDirty = false;
      }
      nav.style.setProperty('--mouse-x', (lastX - rect.left).toFixed(1) + 'px');
      nav.style.setProperty('--mouse-y', (lastY - rect.top).toFixed(1) + 'px');
    }

    function schedule() {
      if (!frameId && hovering) {
        frameId = requestAnimationFrame(update);
      }
    }

    function onEnter() {
      hovering = true;
      geometryDirty = true;
    }

    function onLeave() {
      hovering = false;
      nav.style.removeProperty('--mouse-x');
      nav.style.removeProperty('--mouse-y');
    }

    function onMove(event) {
      lastX = event.clientX;
      lastY = event.clientY;
      hovering = true;
      schedule();
    }

    function onGeometryChange() {
      geometryDirty = true;
      if (hovering) schedule();
    }

    function startTracking() {
      if (tracking) return;
      tracking = true;
      nav.addEventListener('pointerenter', onEnter, { passive: true });
      nav.addEventListener('pointerleave', onLeave, { passive: true });
      nav.addEventListener('pointermove', onMove, { passive: true });
      window.addEventListener('scroll', onGeometryChange, { passive: true });
      window.addEventListener('resize', onGeometryChange, { passive: true });
    }

    function stopTracking() {
      if (!tracking) return;
      tracking = false;
      hovering = false;
      nav.removeEventListener('pointerenter', onEnter);
      nav.removeEventListener('pointerleave', onLeave);
      nav.removeEventListener('pointermove', onMove);
      window.removeEventListener('scroll', onGeometryChange);
      window.removeEventListener('resize', onGeometryChange);
      if (frameId) {
        cancelAnimationFrame(frameId);
        frameId = 0;
      }
      nav.style.removeProperty('--mouse-x');
      nav.style.removeProperty('--mouse-y');
    }

    function sync() {
      if (isClassicActive() && spotlightQuery.matches) {
        startTracking();
      } else {
        stopTracking();
      }
    }

    if (spotlightQuery.addEventListener) {
      spotlightQuery.addEventListener('change', sync);
    }
    window.addEventListener('site:stylechange', sync);
    sync();
  }

  /* ---------------- Mobile Menu Fallback (No Popover Support) ---------------- */
  function initPopoverFallback() {
    if ('popover' in HTMLElement.prototype) return;
    var btn = document.getElementById('ed-menu-btn');
    var menu = document.getElementById('ed-site-menu');
    if (!btn || !menu) return;

    btn.addEventListener('click', function () {
      var open = menu.classList.toggle('is-open');
      btn.setAttribute('aria-expanded', String(open));
    });

    document.addEventListener('click', function (event) {
      if (!menu.classList.contains('is-open')) return;
      if (menu.contains(event.target) || btn.contains(event.target)) return;
      menu.classList.remove('is-open');
      btn.setAttribute('aria-expanded', 'false');
    });
  }

  function initSiteController() {
    var host = window.location.hostname;
    if (host === 'localhost' || host === '127.0.0.1') {
      document.querySelectorAll('#nav-composer-link, [data-composer-link]').forEach(function (link) {
        link.hidden = false;
      });
      document.querySelectorAll('[data-composer-item]').forEach(function (item) {
        item.hidden = false;
      });
    }

    var root = document.documentElement;
    var toggleButtons = Array.prototype.slice.call(document.querySelectorAll('#theme-toggle, [data-theme-toggle]'));
    var mediaQuery = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
    var giscusOrigin = 'https://giscus.app';
    var giscusRetryTimer = 0;

    function getStoredTheme() {
      try {
        return localStorage.getItem(THEME_KEY);
      } catch (error) {
        return null;
      }
    }

    function giscusTheme(theme) {
      return normalizedTheme(theme) === 'dark' ? 'dark_dimmed' : 'light';
    }

    function syncToggleState(theme) {
      var isDark = normalizedTheme(theme) === 'dark';
      toggleButtons.forEach(function (btn) {
        btn.setAttribute('aria-pressed', String(isDark));
        btn.setAttribute('aria-label', isDark ? 'Switch to light mode' : 'Switch to dark mode');
      });
    }

    function postGiscusTheme(theme) {
      var frame = document.querySelector('iframe.giscus-frame');
      if (!frame || !frame.contentWindow) return false;
      try {
        frame.contentWindow.postMessage(
          { giscus: { setConfig: { theme: giscusTheme(theme) } } },
          giscusOrigin
        );
        return true;
      } catch (error) {
        return false;
      }
    }

    function queueGiscusTheme(theme) {
      var nextTheme = normalizedTheme(theme);
      if (giscusRetryTimer) {
        window.clearTimeout(giscusRetryTimer);
      }
      var attempts = 0;
      function retry() {
        if (postGiscusTheme(nextTheme) || attempts >= 8) {
          giscusRetryTimer = 0;
          return;
        }
        attempts += 1;
        giscusRetryTimer = window.setTimeout(retry, attempts < 3 ? 100 : 500);
      }
      retry();
    }

    // Scoped Giscus observer: ONLY runs on pages that actually have #post-comments-widget,
    // and disconnects as soon as the iframe is bound.
    var commentsWidget = document.getElementById('post-comments-widget');
    if (commentsWidget) {
      var bindFrame = function () {
        var frame = commentsWidget.querySelector('iframe.giscus-frame');
        if (!frame) return false;
        if (frame.dataset.themeSyncBound !== 'true') {
          frame.dataset.themeSyncBound = 'true';
          frame.addEventListener('load', function () {
            queueGiscusTheme(root.getAttribute('data-theme'));
          });
          queueGiscusTheme(root.getAttribute('data-theme'));
        }
        return true;
      };

      if (!bindFrame() && window.MutationObserver) {
        var giscusObserver = new MutationObserver(function () {
          if (bindFrame()) {
            giscusObserver.disconnect();
          }
        });
        giscusObserver.observe(commentsWidget, { childList: true, subtree: true });
      }
    }

    if (mediaQuery && typeof mediaQuery.addEventListener === 'function') {
      mediaQuery.addEventListener('change', function (event) {
        if (getStoredTheme()) return;
        var next = event.matches ? 'dark' : 'light';
        root.setAttribute('data-theme', next);
        syncToggleState(next);
        if (commentsWidget) queueGiscusTheme(next);
      });
    }

    window.addEventListener('storage', function (event) {
      if (event.key === STYLE_KEY && (event.newValue === 'classic' || event.newValue === 'editorial')) {
        applyStyle(event.newValue, false);
      } else if (event.key === THEME_KEY && (event.newValue === 'light' || event.newValue === 'dark')) {
        root.setAttribute('data-theme', event.newValue);
        syncToggleState(event.newValue);
        if (commentsWidget) queueGiscusTheme(event.newValue);
      }
    });

    window.__syncGiscusTheme = queueGiscusTheme;
    window.__siteStyle = {
      get: function () {
        return normalizedStyle(root.getAttribute('data-style') || DEFAULT_STYLE);
      },
      set: function (next) {
        return applyStyle(next, true);
      }
    };

    syncToggleState(root.getAttribute('data-theme'));
    syncStyleControls(root.getAttribute('data-style'));

    toggleButtons.forEach(function (btn) {
      btn.addEventListener('click', function () {
        var currentTheme = normalizedTheme(root.getAttribute('data-theme'));
        var nextTheme = currentTheme === 'dark' ? 'light' : 'dark';
        root.setAttribute('data-theme', nextTheme);
        try {
          localStorage.setItem(THEME_KEY, nextTheme);
        } catch (error) {
          // Blocked storage should not block theme switching.
        }
        syncToggleState(nextTheme);
        if (commentsWidget) queueGiscusTheme(nextTheme);
      });
    });

    document.addEventListener('click', function (event) {
      var styleBtn = event.target.closest('[data-style-option]');
      if (!styleBtn) return;
      applyStyle(styleBtn.getAttribute('data-style-option'), true);
    });

    initBackToTop();
    initClassicSpotlight();
    initPopoverFallback();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initSiteController);
  } else {
    initSiteController();
  }
})();
