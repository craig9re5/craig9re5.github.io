/**
 * Post Page Enhancements
 * - Dynamic Scrollspy TOC (#post-toc-card / #post-toc-list) including decrypted content
 * - Local-environment 'Edit this post' shortcut link
 * - Code block wrappers with language badges & copy-to-clipboard buttons
 * - Responsive table wrappers
 * - Accessible native <dialog> image lightbox
 */
(function () {
  'use strict';

  var tocObserver = null;

  function setActiveTocLink(list, activeLink) {
    list.querySelectorAll('a').forEach(function (el) {
      var isCurrent = el === activeLink;
      el.classList.toggle('is-active', isCurrent);
      el.setAttribute('aria-current', isCurrent ? 'true' : 'false');
    });
  }

  function refreshEditorialToc() {
    if (tocObserver) {
      tocObserver.disconnect();
      tocObserver = null;
    }

    var tocCard = document.getElementById('post-toc-card');
    var tocList = document.getElementById('post-toc-list');
    var body = document.getElementById('decrypted-post-body');
    if (!body || body.style.display === 'none') {
      body = document.getElementById('post-content-body');
    }

    if (!tocCard || !tocList || !body) return;

    var headings = Array.prototype.slice.call(body.querySelectorAll('h2, h3')).filter(function (h) {
      return (h.textContent || '').trim().length > 0;
    });

    tocList.innerHTML = '';

    if (headings.length < 2) {
      tocCard.hidden = true;
      return;
    }

    var usedIds = {};
    var linkMap = {};
    var firstLink = null;

    headings.forEach(function (h, index) {
      var id = h.id;
      if (!id || usedIds[id]) {
        id = 'section-' + (index + 1);
      }
      while (usedIds[id]) {
        id += '-' + (index + 1);
      }
      usedIds[id] = true;
      h.id = id;

      var li = document.createElement('li');
      var a = document.createElement('a');
      a.href = '#' + id;
      a.textContent = h.textContent.trim();
      if (h.tagName === 'H3') a.className = 'd3';

      a.addEventListener('click', function (e) {
        e.preventDefault();
        h.scrollIntoView({ behavior: 'smooth', block: 'start' });
        setActiveTocLink(tocList, a);
      });

      li.appendChild(a);
      tocList.appendChild(li);
      linkMap[id] = a;
      if (!firstLink) firstLink = a;
    });

    tocCard.hidden = false;
    if (firstLink) setActiveTocLink(tocList, firstLink);

    if ('IntersectionObserver' in window) {
      tocObserver = new IntersectionObserver(
        function (entries) {
          entries.forEach(function (entry) {
            if (entry.isIntersecting && linkMap[entry.target.id]) {
              setActiveTocLink(tocList, linkMap[entry.target.id]);
            }
          });
        },
        { rootMargin: '-76px 0px -68% 0px', threshold: 0.05 }
      );

      headings.forEach(function (h) {
        tocObserver.observe(h);
      });
    }
  }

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
      var sources = [
        code ? code.className : '',
        pre.className || '',
        pre.closest('.highlighter-rouge') ? pre.closest('.highlighter-rouge').className : ''
      ];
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
      langBadge.textContent = lang ? lang.toLowerCase() : 'code';
      header.appendChild(langBadge);

      pre.setAttribute('tabindex', '0');
      pre.setAttribute('role', 'region');
      pre.setAttribute('aria-labelledby', badgeId);

      var copyBtn = document.createElement('button');
      copyBtn.type = 'button';
      copyBtn.className = 'code-copy-btn';
      copyBtn.setAttribute('aria-label', 'Copy code to clipboard');
      var copyIconHtml =
        '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M16 1H4c-1.1 0-2 .9-2 2v14h2V3h12V1zm3 4H8c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h11c1.1 0 2-.9 2-2V7c0-1.1-.9-2-2-2zm0 16H8V7h11v14z"/></svg><span>Copy</span>';
      copyBtn.innerHTML = copyIconHtml;

      copyBtn.addEventListener('click', function () {
        var textToCopy = (code || pre).innerText;
        if (!navigator.clipboard || typeof navigator.clipboard.writeText !== 'function') return;
        navigator.clipboard
          .writeText(textToCopy)
          .then(function () {
            copyBtn.classList.add('is-copied');
            copyBtn.innerHTML =
              '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z"/></svg><span>Copied</span>';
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

  function enhancePostTables() {
    document.querySelectorAll('.post-body table').forEach(function (table, idx) {
      if (table.closest('.table-wrapper')) return;
      var wrapper = document.createElement('div');
      wrapper.className = 'table-wrapper';
      wrapper.setAttribute('tabindex', '0');
      wrapper.setAttribute('role', 'region');
      var caption = table.querySelector('caption');
      if (caption) {
        if (!caption.id) caption.id = 'post-table-caption-' + (idx + 1);
        wrapper.setAttribute('aria-labelledby', caption.id);
      } else {
        wrapper.setAttribute('aria-label', 'Scrollable data table');
      }
      table.parentNode.insertBefore(wrapper, table);
      wrapper.appendChild(table);
    });
  }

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

    dialog.addEventListener('click', function (event) {
      if (event.target === dialog) {
        if (typeof dialog.close === 'function') dialog.close();
        else dialog.removeAttribute('open');
      }
    });
  }

  function enhancePostImages() {
    initImageLightbox();
    var dialog = document.getElementById('post-image-lightbox');
    if (!dialog || typeof dialog.showModal !== 'function') return;

    document.querySelectorAll('.post-body img').forEach(function (img) {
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

  window.enhanceCodeBlocks = enhanceCodeBlocks;
  window.enhancePostTables = enhancePostTables;
  window.enhancePostImages = enhancePostImages;
  window.refreshEditorialToc = refreshEditorialToc;

  function bootPostPage() {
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
