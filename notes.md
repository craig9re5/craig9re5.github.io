---
layout: default
title: Notes
permalink: /notes/
lang: zh-Hans
---

<div class="banner">
  <img src="{{ '/assets/img/notes-banner.svg' | relative_url }}" alt="" width="1600" height="520" decoding="async">
  <div class="banner-fade" aria-hidden="true"></div>
</div>

<div class="container shell">
  <aside class="side" aria-label="Notes sidebar">
    {% include notes-profile-card.html %}

    {% if site.posts.size > 0 %}
    <search class="w-card box">
      <label class="w-title" for="notes-search">Search</label>
      <div class="search-field">
        <svg class="search-icon" viewBox="0 0 24 24" width="14" height="14" aria-hidden="true">
          <circle cx="11" cy="11" r="6.5" fill="none" stroke="currentColor" stroke-width="1.8"/>
          <path d="m16 16 4.2 4.2" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>
        </svg>
        <input id="notes-search" type="search" placeholder="Search title, #tag, or year..." autocomplete="off" autocorrect="off" autocapitalize="none" spellcheck="false">
      </div>
    </search>

    <div class="w-card box">
      <h2 class="w-title">Categories</h2>
      <ul class="cat-list" id="notes-categories">
        <li>
          <button type="button" class="cat-btn" data-category-filter="all" aria-pressed="true">
            <span>All</span>
            <span class="cat-count num">{{ site.posts.size }}</span>
          </button>
        </li>
      </ul>
    </div>

    {% if site.tags and site.tags.size > 0 %}
    <div class="w-card box">
      <h2 class="w-title">Tags</h2>
      <div class="tag-cloud" role="group" aria-label="Filter notes by tag">
        {% for tag_pair in site.tags %}
        {% assign tag_label = tag_pair[0] %}
        {% assign tag_slug = tag_label | downcase %}
        <button type="button" class="tag-btn" data-tag-filter="{{ tag_slug | escape }}" data-tag-label="{{ tag_label | escape }}" aria-pressed="false">{{ tag_label }}</button>
        {% endfor %}
      </div>
    </div>
    {% endif %}
    {% endif %}
  </aside>

  <div class="notes-main">
    <div class="w-card head" id="notes-filter-head" hidden aria-live="polite">
      <button type="button" class="back-link-btn" id="notes-clear-filter">&#8592; All notes</button>
      <p class="filter-kicker" id="notes-filter-kicker">FILTER</p>
      <h1 class="filter-title" id="notes-filter-title">All Notes</h1>
      <p class="filter-count num" id="notes-filter-count">{{ site.posts.size }} entries</p>
    </div>

    {% if site.posts.size > 0 %}
    <div class="cards" id="notes-cards">
      {% for post in site.posts %}
      {% assign post_lang = post.lang | default: 'zh-Hans' %}
      {% assign post_cat = 'Notes' %}
      {% if post.tags and post.tags.size > 0 %}
        {% assign post_cat = post.tags.first | capitalize %}
      {% endif %}
      {% assign post_cat_slug = post_cat | downcase %}
      {% assign post_tags_joined = '' %}
      {% assign post_tags_search = '' %}
      {% if post.tags and post.tags.size > 0 %}
        {% assign post_tags_joined = post.tags | join: '|' | downcase %}
        {% capture post_tags_search %}{% for t in post.tags %}{{ t }} #{{ t }} {% endfor %}{% endcapture %}
      {% endif %}
      {% assign card_excerpt = post.excerpt | strip_html | strip %}
      {% assign clean_body = post.content | strip_html %}
      {% if post.encrypted %}
        {% assign card_read_meta = 'Web Crypto v2' %}
      {% elsif post_lang == 'zh-Hans' or post_lang == 'zh' or post_lang == 'ja' %}
        {% assign est_min = clean_body | size | divided_by: 350 | at_least: 1 %}
        {% assign card_read_meta = est_min | append: ' min read' %}
      {% else %}
        {% assign est_min = clean_body | number_of_words | divided_by: 200 | at_least: 1 %}
        {% assign card_read_meta = est_min | append: ' min read' %}
      {% endif %}
      {% assign card_cover = post.cover | default: post.hero_image %}
      {% capture search_blob %}{{ post.title }} {{ card_excerpt }} {{ post_cat }} {{ post_tags_search }} {{ post.date | date: "%Y-%m-%d %b %B %Y" }}{% if post.encrypted %} encrypted 加密{% endif %}{% endcapture %}
      <a
        class="w-card note-card{% if card_cover %} has-cover{% endif %}"
        href="{{ post.url | relative_url }}"
        data-note-card
        data-category="{{ post_cat_slug | escape }}"
        data-category-label="{{ post_cat | escape }}"
        data-encrypted="{% if post.encrypted %}true{% else %}false{% endif %}"
        data-tags="{{ post_tags_joined | escape }}"
        data-search-text="{{ search_blob | strip_newlines | downcase | escape }}"
      >
        <div class="note-card-body">
          <div class="w-meta">
            <time class="num" datetime="{{ post.date | date_to_xmlschema }}">{{ post.date | date: "%b %-d, %Y" }}</time>
            <span aria-hidden="true">·</span>
            <span>{{ post_cat }}</span>
            {% if post.encrypted %}
            <span aria-hidden="true">·</span>
            <span class="lock-inline">
              <svg viewBox="0 0 24 24" width="12" height="12" aria-hidden="true">
                <rect x="5" y="11" width="14" height="10" rx="2" fill="none" stroke="currentColor" stroke-width="1.8"/>
                <path d="M8 11V7.5a4 4 0 0 1 8 0V11" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>
              </svg>
              <span>Encrypted</span>
            </span>
            {% endif %}
          </div>

          <h2 class="note-card-title" lang="{{ post_lang }}">{{ post.title }}</h2>

          {% if card_excerpt != "" %}
          <p class="note-card-desc" lang="{{ post_lang }}">{{ card_excerpt | truncate: 170 }}</p>
          {% endif %}

          <div class="w-meta note-card-foot">
            <span>{{ card_read_meta }}</span>
            {% if post.tags and post.tags.size > 0 %}
            <span aria-hidden="true">·</span>
            <span>{% for t in post.tags %}#{{ t }}{% unless forloop.last %} {% endunless %}{% endfor %}</span>
            {% endif %}
          </div>
        </div>

        {% if card_cover %}
        <div class="note-card-cover">
          <img src="{{ card_cover | relative_url }}" alt="{{ post.title | escape }}" loading="lazy" decoding="async">
        </div>
        {% endif %}
      </a>
      {% endfor %}
    </div>

    <div class="w-card empty-card" id="notes-empty" hidden role="status" aria-live="polite">
      <p>没有找到匹配的文章。</p>
      <button type="button" class="subtle-btn" id="notes-reset-btn">显示全部文章</button>
    </div>
    {% else %}
    <div class="w-card empty-card">
      <p>No notes yet. Add a Markdown file to <code>_posts/</code> to publish here.</p>
    </div>
    {% endif %}
  </div>
</div>

<script>
  (function () {
    var cards = Array.prototype.slice.call(document.querySelectorAll('[data-note-card]'));
    var searchInput = document.getElementById('notes-search');
    var catsList = document.getElementById('notes-categories');
    var tagButtons = Array.prototype.slice.call(document.querySelectorAll('[data-tag-filter]'));
    var filterHead = document.getElementById('notes-filter-head');
    var filterKicker = document.getElementById('notes-filter-kicker');
    var filterTitle = document.getElementById('notes-filter-title');
    var filterCount = document.getElementById('notes-filter-count');
    var clearBtn = document.getElementById('notes-clear-filter');
    var resetBtn = document.getElementById('notes-reset-btn');
    var emptyCard = document.getElementById('notes-empty');

    if (!cards.length) return;

    var catCounts = {};
    var catLabels = {};
    var encryptedCount = 0;

    cards.forEach(function (card) {
      var slug = card.getAttribute('data-category') || 'notes';
      var label = card.getAttribute('data-category-label') || 'Notes';
      catCounts[slug] = (catCounts[slug] || 0) + 1;
      catLabels[slug] = label;
      if (card.getAttribute('data-encrypted') === 'true') {
        encryptedCount += 1;
      }
    });

    if (catsList) {
      Object.keys(catCounts).sort().forEach(function (slug) {
        var li = document.createElement('li');
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'cat-btn';
        btn.setAttribute('data-category-filter', slug);
        btn.setAttribute('aria-pressed', 'false');
        btn.innerHTML = '<span></span><span class="cat-count num"></span>';
        btn.children[0].textContent = catLabels[slug];
        btn.children[1].textContent = String(catCounts[slug]);
        li.appendChild(btn);
        catsList.appendChild(li);
      });

      if (encryptedCount > 0) {
        var encLi = document.createElement('li');
        var encBtn = document.createElement('button');
        encBtn.type = 'button';
        encBtn.className = 'cat-btn';
        encBtn.setAttribute('data-category-filter', 'encrypted');
        encBtn.setAttribute('aria-pressed', 'false');
        encBtn.innerHTML = '<span>Encrypted</span><span class="cat-count num">' + encryptedCount + '</span>';
        encLi.appendChild(encBtn);
        catsList.appendChild(encLi);
      }
    }

    var catButtons = Array.prototype.slice.call(document.querySelectorAll('[data-category-filter]'));
    var state = { category: 'all', tag: '', query: '' };

    try {
      var initParams = new URLSearchParams(window.location.search);
      var urlCat = (initParams.get('category') || '').trim().toLowerCase();
      var urlTag = (initParams.get('tag') || '').trim().toLowerCase();
      var urlQ = initParams.get('q') || '';
      if (urlCat) state.category = urlCat;
      if (urlTag) state.tag = urlTag;
      if (urlQ && searchInput) {
        state.query = urlQ;
        searchInput.value = urlQ;
      }
    } catch (e) {}

    function syncUrl() {
      if (!window.history || typeof window.history.replaceState !== 'function') return;
      try {
        var params = new URLSearchParams(window.location.search);
        if (state.category && state.category !== 'all') params.set('category', state.category);
        else params.delete('category');
        if (state.tag) params.set('tag', state.tag);
        else params.delete('tag');
        var qTrim = state.query.trim();
        if (qTrim) params.set('q', qTrim);
        else params.delete('q');
        var qs = params.toString();
        window.history.replaceState(null, '', window.location.pathname + (qs ? '?' + qs : '') + window.location.hash);
      } catch (e) {}
    }

    function tagLabelFor(slug) {
      for (var i = 0; i < tagButtons.length; i += 1) {
        if (tagButtons[i].getAttribute('data-tag-filter') === slug) {
          return tagButtons[i].getAttribute('data-tag-label') || slug;
        }
      }
      return slug;
    }

    function applyFilter(updateHistory) {
      var q = state.query.trim().toLowerCase();
      var visible = 0;

      cards.forEach(function (card) {
        var cat = card.getAttribute('data-category') || '';
        var isEnc = card.getAttribute('data-encrypted') === 'true';
        var rawTags = card.getAttribute('data-tags') || '';
        var tags = rawTags ? rawTags.split('|') : [];
        var blob = card.getAttribute('data-search-text') || '';

        var catOk = state.category === 'all' ||
          (state.category === 'encrypted' ? isEnc : cat === state.category);
        var tagOk = !state.tag || tags.indexOf(state.tag) !== -1;
        var qOk = !q || blob.indexOf(q) !== -1;
        var match = catOk && tagOk && qOk;
        card.hidden = !match;
        if (match) visible += 1;
      });

      catButtons.forEach(function (btn) {
        var val = btn.getAttribute('data-category-filter');
        btn.setAttribute('aria-pressed', String(val === state.category && !state.tag));
      });

      tagButtons.forEach(function (btn) {
        var val = btn.getAttribute('data-tag-filter');
        btn.setAttribute('aria-pressed', String(val === state.tag));
      });

      var isFiltered = state.category !== 'all' || state.tag !== '' || q !== '';
      if (filterHead) {
        filterHead.hidden = !isFiltered;
        if (isFiltered) {
          if (state.tag) {
            filterKicker.textContent = 'TAG';
            filterTitle.textContent = '#' + tagLabelFor(state.tag);
          } else if (state.category !== 'all') {
            filterKicker.textContent = 'CATEGORY';
            filterTitle.textContent = state.category === 'encrypted' ? 'Encrypted' : (catLabels[state.category] || state.category);
          } else {
            filterKicker.textContent = 'SEARCH';
            filterTitle.textContent = '“' + state.query.trim() + '”';
          }
          filterCount.textContent = visible + (visible === 1 ? ' entry' : ' entries');
        }
      }

      if (emptyCard) emptyCard.hidden = visible !== 0;
      if (updateHistory) syncUrl();
    }

    function clearAll() {
      state.category = 'all';
      state.tag = '';
      state.query = '';
      if (searchInput) searchInput.value = '';
      applyFilter(true);
    }

    catButtons.forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.category = btn.getAttribute('data-category-filter') || 'all';
        state.tag = '';
        applyFilter(true);
      });
    });

    tagButtons.forEach(function (btn) {
      btn.addEventListener('click', function () {
        var clicked = btn.getAttribute('data-tag-filter') || '';
        if (state.tag === clicked) {
          state.tag = '';
        } else {
          state.tag = clicked;
          state.category = 'all';
        }
        applyFilter(true);
      });
    });

    if (searchInput) {
      searchInput.addEventListener('input', function () {
        state.query = searchInput.value;
        applyFilter(true);
      });
    }

    if (clearBtn) clearBtn.addEventListener('click', clearAll);
    if (resetBtn) resetBtn.addEventListener('click', clearAll);

    applyFilter(false);
  })();
</script>
