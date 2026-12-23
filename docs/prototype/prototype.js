(function () {
  'use strict';

  var STORAGE_KEY = 'color-scheme';
  var metaScheme = document.querySelector('meta[name="color-scheme"]');
  var root = document.documentElement;
  var osMedia = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;

  /* ------------------------------------------------------------------------
     Real posts mirrored from _posts/ (published: false omitted)
     IMPORTANT: posts with excerpt: "" strictly render NO summary paragraph!
     ------------------------------------------------------------------------ */
  var POSTS = [
    {
      id: 'hajimi',
      title: '所有人都低估了哈基米',
      date: '2026-08-17',
      displayDate: 'Aug 17, 2026',
      lang: 'zh-Hans',
      category: 'Notes',
      tags: [],
      encrypted: false,
      excerpt: '',
      readMeta: '1 min read',
      cover: '../../assets/posts/1020-6rb/image.webp',
      coverAlt: 'Artificial Analysis Intelligence Index comparison chart',
      coverFit: 'chart',
      href: '#note/shanghai'
    },
    {
      id: 'bitter-lesson',
      title: 'The Bitter Lesson',
      date: '2026-06-14',
      displayDate: 'Jun 14, 2026',
      lang: 'en',
      category: 'AI',
      tags: ['AI', 'essay'],
      encrypted: true,
      excerpt: '本文已加密保护，请点击标题输入密码访问内容。',
      readMeta: 'Web Crypto v2',
      cover: '',
      coverAlt: '',
      href: '#note/bitter-lesson'
    },
    {
      id: 'cod-burger',
      title: '长长鳕鱼堡报吃',
      date: '2026-05-25',
      displayDate: 'May 25, 2026',
      lang: 'zh-Hans',
      category: 'Daily',
      tags: ['daily'],
      encrypted: false,
      excerpt: '',
      readMeta: '1 min read',
      cover: '../../assets/posts/0026-b9a/mcfish.webp',
      coverAlt: 'McFish burger photo',
      href: '#note/shanghai'
    },
    {
      id: 'sushiro',
      title: '寿司郎你做得好啊',
      date: '2026-03-19',
      displayDate: 'Mar 19, 2026',
      lang: 'zh-Hans',
      category: 'Daily',
      tags: ['daily'],
      encrypted: false,
      excerpt: '焦糖鹅肝返场了',
      readMeta: '1 min read',
      cover: '',
      coverAlt: '',
      href: '#note/shanghai'
    },
    {
      id: 'hikokumin',
      title: '我又成「非国民」了？',
      date: '2026-03-09',
      displayDate: 'Mar 9, 2026',
      lang: 'zh-Hans',
      category: 'Commentary',
      tags: ['commentary', 'anime'],
      encrypted: true,
      excerpt: '本文已加密保护，请点击标题输入密码访问内容。',
      readMeta: 'Web Crypto v2',
      cover: '',
      coverAlt: '',
      href: '#note/bitter-lesson'
    },
    {
      id: 'shanghai',
      title: '为什么上海只有百年历史，却很有文化底蕴的感觉？',
      date: '2026-03-09',
      displayDate: 'Mar 9, 2026',
      lang: 'zh-Hans',
      category: 'Commentary',
      tags: ['commentary'],
      encrypted: true,
      excerpt: '本文已加密保护，请点击标题输入密码访问内容。',
      readMeta: 'Web Crypto v2',
      cover: '../../assets/posts/post-history/shanghai_the_bund.webp',
      coverAlt: 'Historic Bund waterfront in Shanghai',
      href: '#note/shanghai'
    },
    {
      id: 'pork-burger',
      title: '我的猪猪堡呢？？',
      date: '2026-03-07',
      displayDate: 'Mar 7, 2026',
      lang: 'zh-Hans',
      category: 'Daily',
      tags: ['daily'],
      encrypted: false,
      excerpt: '我爱南苏',
      readMeta: '1 min read',
      cover: '',
      coverAlt: '',
      href: '#note/shanghai'
    }
  ];

  var ANIMATION_MONTHS = [
    {
      month: '2026.12',
      label: '本月追番',
      items: [
        { title: '剧目占位 01', orig: 'Winter Title Placeholder I', studio: 'Studio A · 示例', poster: './assets/poster-1.svg' },
        { title: '剧目占位 02', orig: 'Winter Title Placeholder II', studio: 'Studio B · 示例', poster: './assets/poster-2.svg' },
        { title: '剧目占位 03', orig: 'Winter Title Placeholder III', studio: 'Studio C · 示例', poster: './assets/poster-3.svg' },
        { title: '剧目占位 04', orig: 'Winter Title Placeholder IV', studio: 'Studio D · 示例', poster: './assets/poster-4.svg' }
      ]
    },
    {
      month: '2026.10',
      label: '秋季完结',
      items: [
        { title: '剧目占位 05', orig: 'Autumn Title Placeholder V', studio: 'Studio E · 示例', poster: './assets/poster-5.svg' },
        { title: '剧目占位 06', orig: 'Autumn Title Placeholder VI', studio: 'Studio F · 示例', poster: './assets/poster-6.svg' },
        { title: '剧目占位 07', orig: 'Autumn Title Placeholder VII', studio: 'Studio G · 示例', poster: './assets/poster-7.svg' },
        { title: '剧目占位 08', orig: 'Autumn Title Placeholder VIII', studio: 'Studio H · 示例', poster: './assets/poster-8.svg' }
      ]
    }
  ];

  /* ------------------------------------------------------------------------
     Color Scheme Controller (System / Light / Dark synced with header toggle)
     ------------------------------------------------------------------------ */
  function readStoredScheme() {
    try {
      var val = localStorage.getItem(STORAGE_KEY);
      return val === 'light' || val === 'dark' ? val : null;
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
    } catch (e) {
      // Ignore storage access errors
    }
  }

  function getOsScheme() {
    return osMedia && osMedia.matches ? 'dark' : 'light';
  }

  function getRenderedScheme() {
    return readStoredScheme() || getOsScheme();
  }

  function applySchemeUI(suppressTransitions) {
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
    var radios = document.querySelectorAll('[data-scheme-choice]');
    radios.forEach(function (btn) {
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

    if (suppressTransitions) {
      void document.body.offsetHeight;
      window.requestAnimationFrame(function () {
        root.classList.remove('theme-switching');
      });
    }
  }

  var toggleBtn = document.getElementById('theme-toggle');
  if (toggleBtn) {
    toggleBtn.addEventListener('click', function () {
      var target = getRenderedScheme() === 'dark' ? 'light' : 'dark';
      if (target === getOsScheme()) {
        writeStoredScheme(null);
      } else {
        writeStoredScheme(target);
      }
      applySchemeUI(true);
    });
  }

  document.querySelectorAll('[data-scheme-choice]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var choice = btn.getAttribute('data-scheme-choice');
      if (choice === 'system') {
        writeStoredScheme(null);
      } else {
        writeStoredScheme(choice);
      }
      applySchemeUI(true);
    });
  });

  if (osMedia) {
    var onOsChange = function () {
      applySchemeUI(true);
    };
    if (typeof osMedia.addEventListener === 'function') {
      osMedia.addEventListener('change', onOsChange);
    } else if (typeof osMedia.addListener === 'function') {
      osMedia.addListener(onOsChange);
    }
  }

  window.addEventListener('storage', function (e) {
    if (e.key === STORAGE_KEY) {
      applySchemeUI(true);
    }
  });

  applySchemeUI(false);

  /* ------------------------------------------------------------------------
     Header Scrolled Hairline
     ------------------------------------------------------------------------ */
  var header = document.getElementById('site-header');
  function syncHeaderBorder() {
    if (!header) return;
    header.classList.toggle('scrolled', window.scrollY > 4);
  }
  window.addEventListener('scroll', syncHeaderBorder, { passive: true });
  syncHeaderBorder();

  /* ------------------------------------------------------------------------
     Render Animation Poster Grids
     ------------------------------------------------------------------------ */
  function createPosterCard(item) {
    var article = document.createElement('article');
    article.className = 'poster-card';

    var cover = document.createElement('div');
    cover.className = 'poster-cover';
    var img = document.createElement('img');
    img.src = item.poster;
    img.alt = item.title + ' poster placeholder';
    img.width = 480;
    img.height = 678;
    img.loading = 'lazy';
    img.decoding = 'async';
    cover.appendChild(img);

    var title = document.createElement('h3');
    title.className = 'poster-title';
    title.setAttribute('lang', 'zh-Hans');
    title.textContent = item.title;

    var orig = document.createElement('p');
    orig.className = 'poster-orig';
    orig.textContent = item.orig;

    var studio = document.createElement('p');
    studio.className = 'poster-studio';
    studio.textContent = item.studio;

    article.appendChild(cover);
    article.appendChild(title);
    article.appendChild(orig);
    article.appendChild(studio);
    return article;
  }

  var homeAnimGrid = document.getElementById('home-animation-grid');
  if (homeAnimGrid) {
    ANIMATION_MONTHS[0].items.forEach(function (item) {
      homeAnimGrid.appendChild(createPosterCard(item));
    });
  }

  var animMonthsWrap = document.getElementById('animation-months');
  if (animMonthsWrap) {
    ANIMATION_MONTHS.forEach(function (group) {
      var section = document.createElement('section');
      section.className = 'month';

      var head = document.createElement('div');
      head.className = 'sec-head';

      var h2 = document.createElement('h2');
      h2.className = 'num';
      h2.textContent = group.month;

      var asideLabel = document.createElement('span');
      asideLabel.className = 'aside';
      asideLabel.setAttribute('lang', 'zh-Hans');
      asideLabel.textContent = group.label;

      var rule = document.createElement('span');
      rule.className = 'rule';
      rule.setAttribute('aria-hidden', 'true');

      var count = document.createElement('span');
      count.className = 'aside num';
      count.textContent = group.items.length + ' titles';

      head.appendChild(h2);
      head.appendChild(asideLabel);
      head.appendChild(rule);
      head.appendChild(count);

      var grid = document.createElement('div');
      grid.className = 'poster-grid';
      group.items.forEach(function (item) {
        grid.appendChild(createPosterCard(item));
      });

      section.appendChild(head);
      section.appendChild(grid);
      animMonthsWrap.appendChild(section);
    });
  }

  /* ------------------------------------------------------------------------
     Notes Index: Categories, Tags, Search & Strict Empty-Excerpt Handling
     ------------------------------------------------------------------------ */
  var filterState = {
    category: 'All',
    tag: '',
    query: ''
  };

  var notesSearch = document.getElementById('notes-search');
  var notesCatsWrap = document.getElementById('notes-categories');
  var notesTagsWrap = document.getElementById('notes-tags');
  var notesCardsWrap = document.getElementById('notes-cards');
  var notesFilterHead = document.getElementById('notes-filter-head');
  var notesFilterKicker = document.getElementById('notes-filter-kicker');
  var notesFilterTitle = document.getElementById('notes-filter-title');
  var notesFilterCount = document.getElementById('notes-filter-count');
  var notesEmpty = document.getElementById('notes-empty');

  var CATEGORY_ORDER = ['All', 'Commentary', 'Daily', 'AI', 'Notes', 'Encrypted'];

  function countForCategory(cat) {
    if (cat === 'All') return POSTS.length;
    if (cat === 'Encrypted') return POSTS.filter(function (p) { return p.encrypted; }).length;
    return POSTS.filter(function (p) { return p.category === cat; }).length;
  }

  function uniqueTags() {
    var seen = {};
    var out = [];
    POSTS.forEach(function (p) {
      p.tags.forEach(function (t) {
        if (!seen[t]) {
          seen[t] = true;
          out.push(t);
        }
      });
    });
    return out;
  }

  function renderNotesSidebar() {
    if (notesCatsWrap) {
      notesCatsWrap.innerHTML = '';
      CATEGORY_ORDER.forEach(function (cat) {
        var count = countForCategory(cat);
        if (count === 0) return;
        var li = document.createElement('li');
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'cat-btn';
        btn.setAttribute('aria-pressed', String(filterState.category === cat && !filterState.tag));
        btn.innerHTML = '<span>' + cat + '</span><span class="cat-count num">' + count + '</span>';
        btn.addEventListener('click', function () {
          filterState.category = cat;
          filterState.tag = '';
          renderNotesSidebar();
          renderNotesCards();
        });
        li.appendChild(btn);
        notesCatsWrap.appendChild(li);
      });
    }

    if (notesTagsWrap) {
      notesTagsWrap.innerHTML = '';
      uniqueTags().forEach(function (tag) {
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'tag-btn';
        btn.textContent = tag;
        btn.setAttribute('aria-pressed', String(filterState.tag === tag));
        btn.addEventListener('click', function () {
          if (filterState.tag === tag) {
            filterState.tag = '';
          } else {
            filterState.tag = tag;
            filterState.category = 'All';
          }
          renderNotesSidebar();
          renderNotesCards();
        });
        notesTagsWrap.appendChild(btn);
      });
    }
  }

  function renderNotesCards() {
    if (!notesCardsWrap) return;
    var q = filterState.query.trim().toLowerCase();
    var filtered = POSTS.filter(function (post) {
      var catOk = filterState.category === 'All' ||
        (filterState.category === 'Encrypted' ? post.encrypted : post.category === filterState.category);
      var tagOk = !filterState.tag || post.tags.indexOf(filterState.tag) !== -1;
      var blob = (post.title + ' ' + post.excerpt + ' ' + post.category + ' ' + post.tags.join(' ') + ' ' + post.date + (post.encrypted ? ' encrypted 加密' : '')).toLowerCase();
      var qOk = !q || blob.indexOf(q) !== -1;
      return catOk && tagOk && qOk;
    });

    var isFiltered = filterState.category !== 'All' || filterState.tag !== '' || q !== '';
    if (notesFilterHead) {
      notesFilterHead.hidden = !isFiltered;
      if (isFiltered) {
        if (filterState.tag) {
          notesFilterKicker.textContent = 'TAG';
          notesFilterTitle.textContent = '#' + filterState.tag;
        } else if (filterState.category !== 'All') {
          notesFilterKicker.textContent = 'CATEGORY';
          notesFilterTitle.textContent = filterState.category;
        } else {
          notesFilterKicker.textContent = 'SEARCH';
          notesFilterTitle.textContent = '“' + filterState.query.trim() + '”';
        }
        notesFilterCount.textContent = filtered.length + (filtered.length === 1 ? ' entry' : ' entries');
      }
    }

    notesCardsWrap.innerHTML = '';
    filtered.forEach(function (post) {
      var a = document.createElement('a');
      a.className = 'w-card note-card' + (post.cover ? ' has-cover' : '');
      a.href = post.href;

      var body = document.createElement('div');
      body.className = 'note-card-body';

      var topMeta = document.createElement('div');
      topMeta.className = 'w-meta';
      var tEl = document.createElement('time');
      tEl.className = 'num';
      tEl.dateTime = post.date;
      tEl.textContent = post.displayDate;
      topMeta.appendChild(tEl);

      var sep = document.createElement('span');
      sep.setAttribute('aria-hidden', 'true');
      sep.textContent = '·';
      topMeta.appendChild(sep);

      var catSpan = document.createElement('span');
      catSpan.textContent = post.category;
      topMeta.appendChild(catSpan);

      if (post.encrypted) {
        var encSep = document.createElement('span');
        encSep.setAttribute('aria-hidden', 'true');
        encSep.textContent = '·';
        topMeta.appendChild(encSep);

        var lockWrap = document.createElement('span');
        lockWrap.className = 'lock-inline';
        lockWrap.innerHTML = '<svg viewBox="0 0 24 24" width="12" height="12" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M8 11V7.5a4 4 0 0 1 8 0V11" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg><span>Encrypted</span>';
        topMeta.appendChild(lockWrap);
      }

      var h2 = document.createElement('h2');
      h2.className = 'note-card-title';
      h2.setAttribute('lang', post.lang);
      h2.textContent = post.title;

      body.appendChild(topMeta);
      body.appendChild(h2);

      // STRICT RULE (.agents/AGENTS.md): render excerpt ONLY when non-empty!
      if (post.excerpt && post.excerpt.trim() !== '') {
        var desc = document.createElement('p');
        desc.className = 'note-card-desc';
        desc.setAttribute('lang', post.lang);
        desc.textContent = post.excerpt;
        body.appendChild(desc);
      }

      var footMeta = document.createElement('div');
      footMeta.className = 'w-meta note-card-foot';
      var parts = [post.readMeta];
      if (post.tags.length > 0) {
        parts.push(post.tags.map(function (t) { return '#' + t; }).join(' '));
      }
      footMeta.textContent = parts.join(' · ');
      body.appendChild(footMeta);

      a.appendChild(body);

      if (post.cover) {
        var coverBox = document.createElement('div');
        coverBox.className = 'note-card-cover' + (post.coverFit === 'chart' ? ' is-chart' : '');
        var img = document.createElement('img');
        img.src = post.cover;
        img.alt = post.coverAlt;
        img.loading = 'lazy';
        img.decoding = 'async';
        coverBox.appendChild(img);
        a.appendChild(coverBox);
      }

      notesCardsWrap.appendChild(a);
    });

    if (notesEmpty) {
      notesEmpty.hidden = filtered.length !== 0;
    }
  }

  function clearNotesFilters() {
    filterState.category = 'All';
    filterState.tag = '';
    filterState.query = '';
    if (notesSearch) notesSearch.value = '';
    renderNotesSidebar();
    renderNotesCards();
  }

  if (notesSearch) {
    notesSearch.addEventListener('input', function () {
      filterState.query = notesSearch.value;
      renderNotesCards();
    });
  }

  var clearBtn = document.getElementById('notes-clear-filter');
  if (clearBtn) clearBtn.addEventListener('click', clearNotesFilters);
  var resetBtn = document.getElementById('notes-reset-btn');
  if (resetBtn) resetBtn.addEventListener('click', clearNotesFilters);

  renderNotesSidebar();
  renderNotesCards();

  /* ------------------------------------------------------------------------
     Sticky TOC Builder + IntersectionObserver Scrollspy
     ------------------------------------------------------------------------ */
  var activeTocObserver = null;

  function buildToc(proseId, listId) {
    if (activeTocObserver) {
      activeTocObserver.disconnect();
      activeTocObserver = null;
    }
    var prose = document.getElementById(proseId);
    var list = document.getElementById(listId);
    if (!prose || !list) return;

    list.innerHTML = '';
    var headings = Array.prototype.slice.call(prose.querySelectorAll('h2[id], h3[id]'));
    if (!headings.length) return;

    var linkMap = {};
    headings.forEach(function (h) {
      var li = document.createElement('li');
      var a = document.createElement('a');
      a.href = '#' + h.id;
      a.textContent = h.textContent;
      if (h.tagName === 'H3') a.className = 'd3';
      a.addEventListener('click', function (e) {
        e.preventDefault();
        h.scrollIntoView({ behavior: 'smooth', block: 'start' });
        setActiveTocLink(list, a);
      });
      li.appendChild(a);
      list.appendChild(li);
      linkMap[h.id] = a;
    });

    setActiveTocLink(list, linkMap[headings[0].id]);

    if ('IntersectionObserver' in window) {
      activeTocObserver = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting && linkMap[entry.target.id]) {
            setActiveTocLink(list, linkMap[entry.target.id]);
          }
        });
      }, { rootMargin: '-76px 0px -68% 0px', threshold: 0.05 });

      headings.forEach(function (h) {
        activeTocObserver.observe(h);
      });
    }
  }

  function setActiveTocLink(list, activeLink) {
    list.querySelectorAll('a').forEach(function (el) {
      el.classList.toggle('is-active', el === activeLink);
    });
  }

  /* ------------------------------------------------------------------------
     Encrypted Post Demo Gate (#note/bitter-lesson)
     ------------------------------------------------------------------------ */
  var cryptoGate = document.getElementById('crypto-gate');
  var cryptoForm = document.getElementById('crypto-form');
  var demoPassword = document.getElementById('demo-password');
  var cryptoError = document.getElementById('crypto-error');
  var cryptoDemoBtn = document.getElementById('crypto-demo-btn');
  var cryptoRelockBtn = document.getElementById('crypto-relock-btn');
  var proseBitter = document.getElementById('prose-bitter');
  var tocBitterCard = document.getElementById('toc-bitter-card');
  var bitterStatusText = document.getElementById('bitter-status-text');
  var bitterStat = document.getElementById('bitter-stat');

  function unlockBitterDemo() {
    if (!cryptoGate || !proseBitter) return;
    cryptoGate.hidden = true;
    proseBitter.hidden = false;
    if (tocBitterCard) tocBitterCard.hidden = false;
    if (bitterStatusText) bitterStatusText.textContent = 'Unlocked (Demo)';
    if (bitterStat) bitterStat.textContent = '192 words · 1 min read · #AI #essay';
    if (cryptoError) cryptoError.hidden = true;
    buildToc('prose-bitter', 'toc-bitter');
  }

  function lockBitterDemo() {
    if (!cryptoGate || !proseBitter) return;
    cryptoGate.hidden = false;
    proseBitter.hidden = true;
    if (tocBitterCard) tocBitterCard.hidden = true;
    if (bitterStatusText) bitterStatusText.textContent = 'Encrypted';
    if (bitterStat) bitterStat.textContent = 'Web Crypto v2 · #AI #essay';
    if (demoPassword) demoPassword.value = '';
    if (cryptoError) cryptoError.hidden = true;
  }

  if (cryptoForm) {
    cryptoForm.addEventListener('submit', function (e) {
      e.preventDefault();
      var val = (demoPassword.value || '').trim().toLowerCase();
      if (val === 'demo') {
        unlockBitterDemo();
      } else if (cryptoError) {
        cryptoError.hidden = false;
        demoPassword.focus();
      }
    });
  }

  if (cryptoDemoBtn) {
    cryptoDemoBtn.addEventListener('click', unlockBitterDemo);
  }

  if (cryptoRelockBtn) {
    cryptoRelockBtn.addEventListener('click', lockBitterDemo);
  }

  /* ------------------------------------------------------------------------
     Native <dialog> Lightbox (with backdrop-click fallback)
     ------------------------------------------------------------------------ */
  var lightbox = document.getElementById('proto-lightbox');
  var lightboxImg = document.getElementById('lightbox-img');
  var lightboxCaption = document.getElementById('lightbox-caption');

  document.querySelectorAll('.lightbox-trigger').forEach(function (trigger) {
    trigger.addEventListener('click', function () {
      if (!lightbox || !lightboxImg) return;
      var src = trigger.getAttribute('data-lightbox-src');
      var cap = trigger.getAttribute('data-lightbox-caption') || '';
      var innerImg = trigger.querySelector('img');
      lightboxImg.src = src;
      lightboxImg.alt = innerImg ? innerImg.alt : '';
      if (lightboxCaption) lightboxCaption.textContent = cap;
      if (typeof lightbox.showModal === 'function') {
        lightbox.showModal();
      } else {
        lightbox.setAttribute('open', '');
      }
    });
  });

  if (lightbox) {
    lightbox.addEventListener('click', function (e) {
      if (e.target === lightbox) {
        if (typeof lightbox.close === 'function') lightbox.close();
        else lightbox.removeAttribute('open');
      }
    });
  }

  /* ------------------------------------------------------------------------
     Hash Router (#home, #notes, #note/shanghai, #note/bitter-lesson, #animation, #about)
     ------------------------------------------------------------------------ */
  var ROUTE_MAP = {
    '': { view: 'home', nav: 'home', title: 'Craig Tateishi — Editorial Redesign Prototype' },
    '#home': { view: 'home', nav: 'home', title: 'Craig Tateishi — Editorial Redesign Prototype' },
    '#notes': { view: 'notes', nav: 'notes', title: 'Notes — Craig Tateishi Prototype' },
    '#note/shanghai': { view: 'note-shanghai', nav: 'notes', title: '为什么上海只有百年历史，却很有文化底蕴的感觉？ — Prototype' },
    '#note/bitter-lesson': { view: 'note-bitter', nav: 'notes', title: 'The Bitter Lesson (Encrypted Demo) — Prototype' },
    '#animation': { view: 'animation', nav: 'animation', title: 'Animation — Craig Tateishi Prototype' },
    '#about': { view: 'about', nav: 'about', title: 'About Me — Craig Tateishi Prototype' }
  };

  function navigateToHash(hash, shouldScroll) {
    var route = ROUTE_MAP[hash] || ROUTE_MAP['#home'];
    document.querySelectorAll('.view').forEach(function (el) {
      el.hidden = el.getAttribute('data-view') !== route.view;
      el.classList.toggle('is-active', !el.hidden);
    });

    document.querySelectorAll('.nav-list a').forEach(function (a) {
      if (a.getAttribute('data-route') === route.nav) {
        a.setAttribute('aria-current', 'page');
      } else {
        a.removeAttribute('aria-current');
      }
    });

    document.title = route.title;

    if (route.view === 'note-shanghai') {
      buildToc('prose-shanghai', 'toc-shanghai');
    } else if (route.view === 'note-bitter' && proseBitter && !proseBitter.hidden) {
      buildToc('prose-bitter', 'toc-bitter');
    } else if (activeTocObserver) {
      activeTocObserver.disconnect();
      activeTocObserver = null;
    }

    if (shouldScroll) {
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  }

  document.addEventListener('click', function (e) {
    var presetLink = e.target.closest('[data-preset-tag]');
    if (presetLink) {
      filterState.tag = presetLink.getAttribute('data-preset-tag') || '';
      filterState.category = 'All';
      renderNotesSidebar();
      renderNotesCards();
    }
  });

  var backToTop = document.getElementById('back-to-top-link');
  if (backToTop) {
    backToTop.addEventListener('click', function (e) {
      e.preventDefault();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  }

  window.addEventListener('hashchange', function () {
    navigateToHash(window.location.hash, true);
  });

  navigateToHash(window.location.hash, false);
})();
