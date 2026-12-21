/**
 * Post Page Enhancements (Consolidated Post-Only Runtime)
 * - Unified Reading Progress Bar (CSS scroll-timeline for Editorial + rAF fallback / Classic)
 * - Share link copy (Invoker Commands + click fallback)
 * - Dynamic Scrollspy TOC for post headings (including post-decryption content)
 * - Local-environment 'Edit this post' shortcut link
 * - Code block wrappers with language badges & copy-to-clipboard buttons
 * - Responsive table wrapper & accessible <dialog> image lightbox
 */
(function () {
  'use strict';

  function isEditorialStyle() {
    return document.documentElement.getAttribute('data-style') !== 'classic';
  }

  /* ---------------- Unified Reading Progress ---------------- */
  function initReadingProgress() {
    var bar = document.getElementById('reading-progress');
    if (!bar) return;

    var supportsScrollTimeline = CSS.supports && CSS.supports('animation-timeline', 'scroll()');
    var ticking = false;

    function updateBar() {
      ticking = false;
      var editorial = isEditorialStyle();
      if (editorial && supportsScrollTimeline) {
        bar.style.width = '';
        bar.style.transform = '';
        return;
      }
      var scrollable = document.documentElement.scrollHeight - window.innerHeight;
      var ratio = scrollable > 0 ? Math.min(1, Math.max(0, window.scrollY / scrollable)) : 0;
      if (editorial) {
        bar.style.width = '';
        bar.style.transform = 'scaleX(' + ratio + ')';
      } else {
        bar.style.transform = '';
        bar.style.width = (ratio * 100).toFixed(2) + '%';
      }
    }

    window.addEventListener(
      'scroll',
      function () {
        if (isEditorialStyle() && supportsScrollTimeline) return;
        if (!ticking) {
          ticking = true;
          requestAnimationFrame(updateBar);
        }
      },
      { passive: true }
    );

    window.addEventListener('site:stylechange', updateBar);
    updateBar();
  }

  /* ---------------- Share Link Copy (Invoker Commands + Fallback) ---------------- */
  function initCopyButtons() {
    var shareInput = document.getElementById('ed-share-url');
    if (shareInput) {
      shareInput.value = window.location.href;
    }

    var timers = new WeakMap();
    var lastMessage = '';

    function report(button, ok) {
      var tip = button.nextElementSibling;
      clearTimeout(timers.get(button));
      button.removeAttribute('data-copied');
      button.removeAttribute('data-failed');

      var message = ok ? 'Copied' : 'Copy failed';
      if (message === lastMessage) {
        message += '\u00A0';
      }
      lastMessage = message;

      if (tip) tip.textContent = '';
      void button.offsetWidth;
      button.setAttribute(ok ? 'data-copied' : 'data-failed', '');
      if (tip) {
        requestAnimationFrame(function () {
          tip.textContent = message;
        });
      }

      timers.set(
        button,
        setTimeout(function () {
          button.removeAttribute('data-copied');
          button.removeAttribute('data-failed');
          if (tip) tip.textContent = '';
        }, 2000)
      );
    }

    function legacyCopy(text) {
      var field = Object.assign(document.createElement('textarea'), { value: text });
      field.setAttribute('readonly', '');
      field.style.cssText = 'position:fixed;inset-block-start:0;opacity:0';
      document.body.append(field);
      field.select();
      try {
        return document.execCommand('copy');
      } finally {
        field.remove();
      }
    }

    async function copy(button, target) {
      var text = target.matches('input, textarea') ? target.value : target.innerText.trim();
      if (!text) return;
      try {
        if (!navigator.clipboard || typeof navigator.clipboard.writeText !== 'function') {
          throw new Error('Clipboard API unavailable');
        }
        await navigator.clipboard.writeText(text);
        report(button, true);
      } catch (err) {
        report(button, legacyCopy(text));
      }
    }

    document.addEventListener(
      'command',
      function (event) {
        if (event.command && event.command.indexOf('--copy') === 0) {
          copy(event.source, event.target);
        }
      },
      true
    );

    if (!('CommandEvent' in window)) {
      document.addEventListener('click', function (event) {
        var button = event.target.closest('button[command^="--copy"]');
        if (!button) return;
        var target = document.getElementById(button.getAttribute('commandfor'));
        if (target) copy(button, target);
      });
    }
  }

  /* ---------------- Dynamic Post TOC & Scrollspy ---------------- */
  var tocCleanup = null;

  function buildArrowSvg() {
    var svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 16 16');
    svg.setAttribute('width', '10');
    svg.setAttribute('height', '10');
    svg.setAttribute('aria-hidden', 'true');
    var path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('d', 'M3.5 8h8.2M8.4 4.5 12 8l-3.6 3.5');
    path.setAttribute('fill', 'none');
    path.setAttribute('stroke', 'currentColor');
    path.setAttribute('stroke-width', '1.8');
    path.setAttribute('stroke-linecap', 'round');
    path.setAttribute('stroke-linejoin', 'round');
    svg.appendChild(path);
    return svg;
  }

  function refreshEditorialToc() {
    if (typeof tocCleanup === 'function') {
      tocCleanup();
      tocCleanup = null;
    }

    var tocCard = document.getElementById('ed-toc-card');
    var tocNav = tocCard ? tocCard.querySelector('.ed-toc-nav') : null;
    var tocList = document.getElementById('ed-toc-list');
    var body = document.getElementById('decrypted-post-body');
    if (!body || body.style.display === 'none') {
      body = document.getElementById('post-content-body');
    }

    if (!tocCard || !tocNav || !tocList || !body) return;

    var headings = Array.prototype.slice.call(body.querySelectorAll('h2, h3')).filter(function (h) {
      return (h.textContent || '').trim().length > 0;
    });

    tocList.innerHTML = '';

    if (headings.length < 2) {
      tocCard.hidden = true;
      return;
    }

    var contentLang = body.getAttribute('lang') || document.documentElement.lang || 'zh-Hans';
    var usedIds = new Set();
    var h2Index = 0;

    var links = headings.map(function (heading, index) {
      var id = heading.id;
      if (!id || usedIds.has(id)) {
        id = 'section-' + (index + 1);
      }
      while (usedIds.has(id) || (document.getElementById(id) && document.getElementById(id) !== heading)) {
        id += '-' + (index + 1);
      }
      usedIds.add(id);
      heading.id = id;
      heading.setAttribute('tabindex', '-1');
      heading.classList.add('ed-toc-target');

      var li = document.createElement('li');
      var isSub = heading.tagName === 'H3';
      if (!isSub) h2Index += 1;
      if (isSub) li.className = 'ed-toc-subitem';

      var a = document.createElement('a');
      a.className = 'ed-toc-link';
      a.href = '#' + id;
      a.setAttribute('lang', contentLang);

      var indicator = document.createElement('span');
      indicator.className = 'ed-toc-indicator';
      indicator.setAttribute('aria-hidden', 'true');
      indicator.appendChild(buildArrowSvg());

      var label = document.createElement('span');
      label.className = 'ed-toc-label';
      var rawText = heading.textContent.trim();
      label.textContent = isSub || /^\d+[.、\s]/.test(rawText) ? rawText : h2Index + '. ' + rawText;

      a.appendChild(indicator);
      a.appendChild(label);
      li.appendChild(a);
      tocList.appendChild(li);
      return a;
    });

    tocCard.hidden = false;

    var supportsNative = CSS.supports && CSS.supports('scroll-target-group', 'auto');

    function setActiveLink(activeLink, manageFallbackClass) {
      links.forEach(function (link) {
        var isActive = link === activeLink;
        link.setAttribute('aria-current', isActive ? 'true' : 'false');
        if (manageFallbackClass) {
          link.classList.toggle('target-current', isActive);
        }
      });
    }

    if (supportsNative) {
      var nativeTimer = 0;
      var syncNative = function () {
        var current = tocNav.querySelector('a:target-current');
        if (current) {
          links.forEach(function (link) {
            link.classList.remove('target-current');
            link.setAttribute('aria-current', link === current ? 'true' : 'false');
          });
        } else if (window.scrollY < 180) {
          setActiveLink(links[0], true);
        } else {
          links.forEach(function (link) {
            link.classList.remove('target-current');
          });
        }
      };

      var scheduleSync = function () {
        clearTimeout(nativeTimer);
        requestAnimationFrame(function () {
          requestAnimationFrame(syncNative);
        });
        nativeTimer = setTimeout(syncNative, 90);
      };

      syncNative();
      document.addEventListener('scrollend', syncNative);
      window.addEventListener('scroll', scheduleSync, { passive: true });
      window.addEventListener('hashchange', scheduleSync);

      tocCleanup = function () {
        clearTimeout(nativeTimer);
        document.removeEventListener('scrollend', syncNative);
        window.removeEventListener('scroll', scheduleSync);
        window.removeEventListener('hashchange', scheduleSync);
      };
      return;
    }

    var activeId = headings[0].id;
    function applyById(id) {
      activeId = id;
      var matched = null;
      links.forEach(function (link) {
        if (link.getAttribute('href') === '#' + id) matched = link;
      });
      setActiveLink(matched || links[0], true);
    }

    var observer = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) applyById(entry.target.id);
        });
      },
      { rootMargin: '-30% 0px -56% 0px', threshold: 0 }
    );

    headings.forEach(function (h) {
      observer.observe(h);
    });

    function onFallbackScroll() {
      if (window.scrollY < 180 && activeId !== headings[0].id) {
        applyById(headings[0].id);
      } else if (
        window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 40 &&
        activeId !== headings[headings.length - 1].id
      ) {
        applyById(headings[headings.length - 1].id);
      }
    }

    window.addEventListener('scroll', onFallbackScroll, { passive: true });
    applyById(headings[0].id);

    tocCleanup = function () {
      observer.disconnect();
      window.removeEventListener('scroll', onFallbackScroll);
    };
  }

  /* ---------------- Local Post Edit Link ---------------- */
  function initLocalEdit() {
    var host = window.location.hostname;
    if (host !== 'localhost' && host !== '127.0.0.1') return;

    var container = document.getElementById('post-local-edit');
    if (!container) return;

    var fileName = container.getAttribute('data-post-file');
    var link = container.querySelector('.post-local-edit-link');
    if (!fileName || !link) return;

    link.href = 'http://127.0.0.1:4173/post-composer.html?edit=' + encodeURIComponent(fileName);
    container.hidden = false;
  }

  /* ---------------- Code Block Enhancement ---------------- */
  var codeBlockCounter = 0;

  function enhanceCodeBlocks() {
    document.querySelectorAll('.post-body pre').forEach(function (pre) {
      if (pre.closest('.code-block-wrapper')) return;

      codeBlockCounter += 1;
      var wrapper = document.createElement('div');
      wrapper.className = 'code-block-wrapper';
      pre.parentNode.insertBefore(wrapper, pre);
      wrapper.appendChild(pre);

      var code = pre.querySelector('code');
      var lang = '';
      var sources = [code ? code.className : '', pre.className || ''];
      for (var s = 0; s < sources.length && !lang; s++) {
        var classes = sources[s].split(/\s+/);
        for (var i = 0; i < classes.length; i++) {
          if (classes[i].indexOf('language-') === 0) {
            lang = classes[i].replace('language-', '');
            break;
          }
        }
      }

      var header = document.createElement('div');
      header.className = 'code-block-header';

      var badgeId = 'code-lang-badge-' + codeBlockCounter;
      var langBadge = document.createElement('span');
      langBadge.id = badgeId;
      langBadge.className = 'code-lang-badge';
      langBadge.textContent = lang ? lang.toUpperCase() : 'CODE';
      header.appendChild(langBadge);

      pre.setAttribute('tabindex', '0');
      pre.setAttribute('role', 'region');
      pre.setAttribute('aria-labelledby', badgeId);

      var copyBtn = document.createElement('button');
      copyBtn.type = 'button';
      copyBtn.className = 'code-copy-btn';
      copyBtn.setAttribute('aria-label', 'Copy code to clipboard');
      var copyIconHtml =
        '<svg class="copy-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M16 1H4c-1.1 0-2 .9-2 2v14h2V3h12V1zm3 4H8c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h11c1.1 0 2-.9 2-2V7c0-1.1-.9-2-2-2zm0 16H8V7h11v14z"/></svg><span class="copy-text">Copy</span>';
      copyBtn.innerHTML = copyIconHtml;

      copyBtn.addEventListener('click', function () {
        var textToCopy = (code || pre).innerText;
        navigator.clipboard
          .writeText(textToCopy)
          .then(function () {
            copyBtn.classList.add('is-copied');
            copyBtn.innerHTML =
              '<svg class="check-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z"/></svg><span class="copy-text">Copied!</span>';
            setTimeout(function () {
              copyBtn.classList.remove('is-copied');
              copyBtn.innerHTML = copyIconHtml;
            }, 2000);
          })
          .catch(function () {});
      });

      header.appendChild(copyBtn);
      wrapper.insertBefore(header, pre);
    });
  }

  /* ---------------- Responsive Table Wrapper ---------------- */
  function enhancePostTables() {
    document.querySelectorAll('.post-body table').forEach(function (table, idx) {
      if (table.closest('.table-wrapper')) return;
      var wrapper = document.createElement('div');
      wrapper.className = 'table-wrapper';
      wrapper.setAttribute('tabindex', '0');
      wrapper.setAttribute('role', 'region');
      var caption = table.querySelector('caption');
      if (caption) {
        if (!caption.id) caption.id = 'ed-table-caption-' + (idx + 1);
        wrapper.setAttribute('aria-labelledby', caption.id);
      } else {
        wrapper.setAttribute('aria-label', 'Scrollable data table');
      }
      table.parentNode.insertBefore(wrapper, table);
      wrapper.appendChild(table);
    });
  }

  /* ---------------- Accessible Article Image Lightbox ---------------- */
  var lightboxBound = false;

  function openLightboxForImage(img) {
    var dialog = document.getElementById('post-image-lightbox');
    var modalImg = document.getElementById('post-lightbox-img');
    var captionEl = document.getElementById('post-lightbox-caption');
    if (!dialog || !modalImg || typeof dialog.showModal !== 'function') return;

    var src = img.currentSrc || img.getAttribute('src') || '';
    if (!src) return;

    var alt = (img.getAttribute('alt') || '').trim();
    var figure = img.closest('figure');
    var figcap = figure ? figure.querySelector('figcaption') : null;
    var captionText = figcap ? figcap.textContent.trim() : alt && alt !== 'image' && alt !== 'image.png' ? alt : '';

    modalImg.src = src;
    modalImg.alt = alt || captionText || 'Expanded article image';

    if (captionEl) {
      captionEl.textContent = captionText;
      captionEl.hidden = !captionText;
    }

    if (!dialog.open) {
      dialog.showModal();
    }
  }

  function initImageLightbox() {
    if (lightboxBound) return;
    var dialog = document.getElementById('post-image-lightbox');
    if (!dialog) return;
    lightboxBound = true;

    if (!('closedBy' in HTMLDialogElement.prototype)) {
      dialog.addEventListener('click', function (event) {
        if (event.target !== dialog) return;
        var rect = dialog.getBoundingClientRect();
        var inside =
          rect.top <= event.clientY &&
          event.clientY <= rect.top + rect.height &&
          rect.left <= event.clientX &&
          event.clientX <= rect.left + rect.width;
        if (!inside) dialog.close();
      });
    }
  }

  function enhancePostImages() {
    initImageLightbox();
    var dialog = document.getElementById('post-image-lightbox');
    if (!dialog || typeof dialog.showModal !== 'function') return;

    document.querySelectorAll('.post-body img, .post-hero-image').forEach(function (img) {
      if (img.closest('a, button, .post-zoom-trigger')) return;

      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'post-zoom-trigger';
      var alt = (img.getAttribute('alt') || '').trim();
      btn.setAttribute(
        'aria-label',
        alt && alt !== 'image' && alt !== 'image.png' ? 'Expand image: ' + alt : 'Expand image'
      );

      img.parentNode.insertBefore(btn, img);
      btn.appendChild(img);

      btn.addEventListener('click', function () {
        openLightboxForImage(img);
      });
    });
  }

  // Export for dynamic content (e.g. encrypted post decryption)
  window.enhanceCodeBlocks = enhanceCodeBlocks;
  window.enhancePostTables = enhancePostTables;
  window.enhancePostImages = enhancePostImages;
  window.refreshEditorialToc = refreshEditorialToc;

  function bootPostPage() {
    initReadingProgress();
    initCopyButtons();
    initLocalEdit();
    enhanceCodeBlocks();
    enhancePostTables();
    enhancePostImages();
    refreshEditorialToc();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bootPostPage);
  } else {
    bootPostPage();
  }
})();
