/**
 * Unified Site Controller
 * - Color-scheme override (System / Light / Dark) with <meta name="color-scheme">
 * - 1-frame .theme-switching guard to eliminate lagging header/link/pill transitions
 * - Scoped Giscus iframe theme synchronization
 * - Sticky header hairline & smooth back-to-top link
 * - Localhost-only Post Composer entry reveal
 */
(function () {
  'use strict';

  var STORAGE_KEY = 'color-scheme';
  var LEGACY_THEME_KEY = 'theme';
  var LEGACY_STYLE_KEY = 'site-style';
  var root = document.documentElement;
  var metaScheme = document.querySelector('meta[name="color-scheme"]');
  var osMedia = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
  var giscusOrigin = 'https://giscus.app';
  var giscusRetryTimer = 0;

  function readStoredScheme() {
    try {
      var val = localStorage.getItem(STORAGE_KEY);
      if (val === 'light' || val === 'dark') return val;
      var legacy = localStorage.getItem(LEGACY_THEME_KEY);
      if (legacy === 'light' || legacy === 'dark') return legacy;
      return null;
    } catch (e) {
      return null;
    }
  }

  function writeStoredScheme(val) {
    try {
      if (val === 'light' || val === 'dark') {
        localStorage.setItem(STORAGE_KEY, val);
      } else {
        localStorage.removeItem(STORAGE_KEY);
      }
      localStorage.removeItem(LEGACY_THEME_KEY);
      localStorage.removeItem(LEGACY_STYLE_KEY);
    } catch (e) {
      // Blocked storage should not block visual theme switching.
    }
  }

  function getOsScheme() {
    return osMedia && osMedia.matches ? 'dark' : 'light';
  }

  function getRenderedScheme() {
    return readStoredScheme() || getOsScheme();
  }

  function giscusThemeName(scheme) {
    return scheme === 'dark' ? 'dark_dimmed' : 'light';
  }

  function postGiscusTheme(scheme) {
    var frame = document.querySelector('iframe.giscus-frame');
    if (!frame || !frame.contentWindow) return false;
    try {
      frame.contentWindow.postMessage(
        { giscus: { setConfig: { theme: giscusThemeName(scheme) } } },
        giscusOrigin
      );
      return true;
    } catch (e) {
      return false;
    }
  }

  function queueGiscusTheme(scheme) {
    var target = scheme === 'dark' ? 'dark' : 'light';
    if (giscusRetryTimer) {
      window.clearTimeout(giscusRetryTimer);
    }
    var attempts = 0;
    function retry() {
      if (postGiscusTheme(target) || attempts >= 8) {
        giscusRetryTimer = 0;
        return;
      }
      attempts += 1;
      giscusRetryTimer = window.setTimeout(retry, attempts < 3 ? 100 : 500);
    }
    retry();
  }

  function applySchemeUI(suppressTransitions, notifyGiscus) {
    if (suppressTransitions) {
      root.classList.add('theme-switching');
    }

    var stored = readStoredScheme();
    var osScheme = getOsScheme();
    var rendered = stored || osScheme;

    if (metaScheme) metaScheme.content = stored || 'light dark';
    root.dataset.theme = rendered;

    var sysLabel = document.getElementById('system-scheme-label');
    if (sysLabel) {
      sysLabel.textContent = 'System (Currently ' + (osScheme === 'dark' ? 'Dark' : 'Light') + ')';
    }

    var activeChoice = stored || 'system';
    document.querySelectorAll('[data-scheme-choice]').forEach(function (btn) {
      btn.setAttribute('aria-checked', String(btn.getAttribute('data-scheme-choice') === activeChoice));
    });

    var statusEl = document.getElementById('appearance-status');
    if (statusEl) {
      if (activeChoice === 'system') {
        statusEl.textContent = '当前遵循系统偏好（' + (osScheme === 'dark' ? '深色' : '浅色') + '）；切换后将与右上角主题按钮实时同步。';
      } else {
        statusEl.textContent = '已固定为' + (activeChoice === 'dark' ? '深色' : '浅色') + '外观；可随时切回 System 跟随系统。';
      }
    }

    if (suppressTransitions && document.body) {
      void document.body.offsetHeight;
      window.requestAnimationFrame(function () {
        root.classList.remove('theme-switching');
      });
    } else if (suppressTransitions) {
      root.classList.remove('theme-switching');
    }

    if (notifyGiscus) {
      queueGiscusTheme(rendered);
    }
  }

  function initSiteController() {
    var host = window.location.hostname;
    if (host === 'localhost' || host === '127.0.0.1') {
      document.querySelectorAll('[data-composer-item]').forEach(function (item) {
        item.hidden = false;
      });
      document.querySelectorAll('[data-composer-link]').forEach(function (link) {
        link.hidden = false;
      });
    }

    var commentsWidget = document.getElementById('post-comments-widget');
    if (commentsWidget) {
      var bindFrame = function () {
        var frame = commentsWidget.querySelector('iframe.giscus-frame');
        if (!frame) return false;
        if (frame.dataset.themeSyncBound !== 'true') {
          frame.dataset.themeSyncBound = 'true';
          frame.addEventListener('load', function () {
            queueGiscusTheme(getRenderedScheme());
          });
          queueGiscusTheme(getRenderedScheme());
        }
        return true;
      };

      if (!bindFrame() && window.MutationObserver) {
        var observer = new MutationObserver(function () {
          if (bindFrame()) observer.disconnect();
        });
        observer.observe(commentsWidget, { childList: true, subtree: true });
      }
    }

    window.__syncGiscusTheme = queueGiscusTheme;

    var toggleBtn = document.getElementById('theme-toggle');
    if (toggleBtn) {
      toggleBtn.addEventListener('click', function () {
        var target = getRenderedScheme() === 'dark' ? 'light' : 'dark';
        if (target === getOsScheme()) {
          writeStoredScheme(null);
        } else {
          writeStoredScheme(target);
        }
        applySchemeUI(true, Boolean(commentsWidget));
      });
    }

    document.querySelectorAll('[data-scheme-choice]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var choice = btn.getAttribute('data-scheme-choice');
        writeStoredScheme(choice === 'system' ? null : choice);
        applySchemeUI(true, Boolean(commentsWidget));
      });
    });

    if (osMedia) {
      var onOsChange = function () {
        applySchemeUI(true, Boolean(commentsWidget));
      };
      if (typeof osMedia.addEventListener === 'function') {
        osMedia.addEventListener('change', onOsChange);
      } else if (typeof osMedia.addListener === 'function') {
        osMedia.addListener(onOsChange);
      }
    }

    window.addEventListener('storage', function (e) {
      if (e.key === STORAGE_KEY || e.key === LEGACY_THEME_KEY) {
        applySchemeUI(true, Boolean(commentsWidget));
      }
    });

    var header = document.getElementById('site-header');
    if (header) {
      var syncHeader = function () {
        header.classList.toggle('scrolled', window.scrollY > 4);
      };
      window.addEventListener('scroll', syncHeader, { passive: true });
      syncHeader();
    }

    var backToTop = document.getElementById('back-to-top-link');
    if (backToTop) {
      backToTop.addEventListener('click', function (e) {
        e.preventDefault();
        var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' });
      });
    }

    applySchemeUI(false, false);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initSiteController);
  } else {
    initSiteController();
  }
})();
