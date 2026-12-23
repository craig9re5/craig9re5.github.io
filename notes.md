---
layout: page
title: Notes
permalink: /notes/
lang: zh-Hans
hide_page_heading: true
---

<header class="page-head notes-head">
  <h1 class="page-title">Notes</h1>
  <span class="notes-count num" id="notes-count" data-total="{{ site.posts.size }}">{{ site.posts.size }} {% if site.posts.size == 1 %}entry{% else %}entries{% endif %}</span>
</header>

{% if site.posts.size > 0 %}
{% assign encrypted_posts = site.posts | where: "encrypted", true %}
<div class="notes-toolbar">
  <search class="notes-search-wrap">
    <label class="sr-only" for="notes-search">Search notes</label>
    <div class="search-field">
      <svg class="search-icon" viewBox="0 0 24 24" width="14" height="14" aria-hidden="true">
        <circle cx="11" cy="11" r="6.5" fill="none" stroke="currentColor" stroke-width="1.8"/>
        <path d="m16 16 4.2 4.2" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>
      </svg>
      <input id="notes-search" type="search" placeholder="Search title, #tag, or year..." autocomplete="off" autocorrect="off" autocapitalize="none" spellcheck="false">
    </div>
  </search>

  <div class="notes-filter-strip" role="group" aria-label="Filter notes">
    <button type="button" class="filter-pill" data-filter-type="all" data-filter-value="" aria-pressed="true">All</button>
    {% if site.tags and site.tags.size > 0 %}
      {% for tag_pair in site.tags %}
      {% assign tag_label = tag_pair[0] %}
      {% assign tag_slug = tag_label | downcase %}
      <button type="button" class="filter-pill" data-filter-type="tag" data-filter-value="{{ tag_slug | escape }}" data-filter-label="{{ tag_label | escape }}" aria-pressed="false">#{{ tag_label }}</button>
      {% endfor %}
    {% endif %}
    {% if encrypted_posts.size > 0 %}
    <button type="button" class="filter-pill" data-filter-type="encrypted" data-filter-value="encrypted" aria-pressed="false">Encrypted</button>
    {% endif %}
    <button type="button" class="filter-reset-link" id="notes-clear-filter" hidden>Reset</button>
  </div>
</div>

{% assign posts_by_year = site.posts | group_by_exp: "post", "post.date | date: '%Y'" %}
<div class="notes-years" id="notes-years">
  {% for year_group in posts_by_year %}
  <section class="chap notes-year-chap" data-year-group="{{ year_group.name }}" aria-labelledby="notes-year-{{ year_group.name }}">
    <div class="chap-head">
      <h2 class="num" id="notes-year-{{ year_group.name }}">{{ year_group.name }}</h2>
    </div>
    <div class="chap-body">
      <ul class="note-entries">
        {% for post in year_group.items %}
        {% assign post_lang = post.lang | default: 'zh-Hans' %}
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
        {% capture search_blob %}{{ post.title }} {{ card_excerpt }} {{ post_tags_search }} {{ post.date | date: "%Y-%m-%d %b %B %Y" }}{% if post.encrypted %} encrypted 加密{% endif %}{% endcapture %}
        <li
          class="note-entry"
          data-note-card
          data-encrypted="{% if post.encrypted %}true{% else %}false{% endif %}"
          data-tags="{{ post_tags_joined | escape }}"
          data-search-text="{{ search_blob | strip_newlines | downcase | escape }}"
        >
          <a class="note-entry-title" href="{{ post.url | relative_url }}" lang="{{ post_lang }}">{{ post.title }}</a>
          {% if card_excerpt != "" %}
          <p class="note-entry-excerpt" lang="{{ post_lang }}">{{ card_excerpt | truncate: 170 }}</p>
          {% endif %}
          <div class="note-entry-meta num">
            <time datetime="{{ post.date | date_to_xmlschema }}">{{ post.date | date: "%b %-d, %Y" }}</time>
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
            <span aria-hidden="true">·</span>
            <span>{{ card_read_meta }}</span>
            {% if post.tags and post.tags.size > 0 %}
            <span aria-hidden="true">·</span>
            <span class="note-entry-tags">{% for t in post.tags %}<span class="note-entry-tag">#{{ t }}</span>{% endfor %}</span>
            {% endif %}
          </div>
        </li>
        {% endfor %}
      </ul>
    </div>
  </section>
  {% endfor %}
</div>

<div class="notes-empty" id="notes-empty" hidden role="status" aria-live="polite">
  <p>没有找到匹配的文章。</p>
  <button type="button" class="subtle-btn" id="notes-reset-btn">显示全部文章</button>
</div>
{% else %}
<p class="empty-state">No notes yet. Add a Markdown file to <code>_posts/</code> to publish here.</p>
{% endif %}

<script>
  (function () {
    var entries = Array.prototype.slice.call(document.querySelectorAll('[data-note-card]'));
    var yearSections = Array.prototype.slice.call(document.querySelectorAll('.notes-year-chap'));
    var searchInput = document.getElementById('notes-search');
    var filterPills = Array.prototype.slice.call(document.querySelectorAll('.filter-pill'));
    var countEl = document.getElementById('notes-count');
    var totalCount = countEl ? Number(countEl.getAttribute('data-total')) || entries.length : entries.length;
    var clearBtn = document.getElementById('notes-clear-filter');
    var resetBtn = document.getElementById('notes-reset-btn');
    var emptyEl = document.getElementById('notes-empty');

    if (!entries.length) return;

    var state = { mode: 'all', tag: '', query: '' };

    try {
      var initParams = new URLSearchParams(window.location.search);
      var urlCat = (initParams.get('category') || '').trim().toLowerCase();
      var urlTag = (initParams.get('tag') || '').trim().toLowerCase();
      var urlQ = initParams.get('q') || '';
      if (urlTag) {
        state.mode = 'tag';
        state.tag = urlTag;
      } else if (urlCat === 'encrypted') {
        state.mode = 'encrypted';
      } else if (urlCat && urlCat !== 'all') {
        state.mode = 'tag';
        state.tag = urlCat;
      }
      if (urlQ && searchInput) {
        state.query = urlQ;
        searchInput.value = urlQ;
      }
    } catch (e) {}

    function syncUrl() {
      if (!window.history || typeof window.history.replaceState !== 'function') return;
      try {
        var params = new URLSearchParams(window.location.search);
        params.delete('category');
        if (state.mode === 'tag' && state.tag) params.set('tag', state.tag);
        else params.delete('tag');
        if (state.mode === 'encrypted') params.set('category', 'encrypted');
        var qTrim = state.query.trim();
        if (qTrim) params.set('q', qTrim);
        else params.delete('q');
        var qs = params.toString();
        window.history.replaceState(null, '', window.location.pathname + (qs ? '?' + qs : '') + window.location.hash);
      } catch (e) {}
    }

    function applyFilter(updateHistory) {
      var q = state.query.trim().toLowerCase();
      var visible = 0;

      entries.forEach(function (entry) {
        var isEnc = entry.getAttribute('data-encrypted') === 'true';
        var rawTags = entry.getAttribute('data-tags') || '';
        var tags = rawTags ? rawTags.split('|') : [];
        var blob = entry.getAttribute('data-search-text') || '';

        var modeOk = state.mode === 'all' ||
          (state.mode === 'encrypted' ? isEnc : tags.indexOf(state.tag) !== -1);
        var qOk = !q || blob.indexOf(q) !== -1;
        var match = modeOk && qOk;
        entry.hidden = !match;
        if (match) visible += 1;
      });

      yearSections.forEach(function (section) {
        var hasVisible = Boolean(section.querySelector('[data-note-card]:not([hidden])'));
        section.hidden = !hasVisible;
      });

      filterPills.forEach(function (pill) {
        var type = pill.getAttribute('data-filter-type');
        var val = pill.getAttribute('data-filter-value') || '';
        var active = (type === 'all' && state.mode === 'all') ||
          (type === 'encrypted' && state.mode === 'encrypted') ||
          (type === 'tag' && state.mode === 'tag' && val === state.tag);
        pill.setAttribute('aria-pressed', String(active));
      });

      var isFiltered = state.mode !== 'all' || q !== '';
      if (clearBtn) clearBtn.hidden = !isFiltered;

      if (countEl) {
        if (!isFiltered) {
          countEl.textContent = totalCount + (totalCount === 1 ? ' entry' : ' entries');
        } else {
          countEl.textContent = 'Showing ' + visible + ' of ' + totalCount;
        }
      }

      if (emptyEl) emptyEl.hidden = visible !== 0;
      if (updateHistory) syncUrl();
    }

    function clearAll() {
      state.mode = 'all';
      state.tag = '';
      state.query = '';
      if (searchInput) searchInput.value = '';
      applyFilter(true);
    }

    filterPills.forEach(function (pill) {
      pill.addEventListener('click', function () {
        var type = pill.getAttribute('data-filter-type');
        var val = pill.getAttribute('data-filter-value') || '';
        if (type === 'all') {
          state.mode = 'all';
          state.tag = '';
        } else if (type === 'encrypted') {
          state.mode = state.mode === 'encrypted' ? 'all' : 'encrypted';
          state.tag = '';
        } else if (type === 'tag') {
          if (state.mode === 'tag' && state.tag === val) {
            state.mode = 'all';
            state.tag = '';
          } else {
            state.mode = 'tag';
            state.tag = val;
          }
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
