---
layout: page
title: Archive
permalink: /archive/
page_class: archive-page
lang: en-US
hide_page_heading: true
---

<header class="archive-cover">
  <div class="archive-cover-inner">
    <nav class="ed-breadcrumbs editorial-only" aria-label="Breadcrumbs">
      <ol>
        <li><a href="{{ '/' | relative_url }}">Blog</a></li>
        <li><a href="{{ '/archive/' | relative_url }}" aria-current="page">Archive</a></li>
      </ol>
    </nav>
    <h1 class="archive-title">Archive</h1>
    <p class="archive-lead editorial-only" id="archive-result-summary" data-total="{{ site.posts.size }}">{{ site.posts.size }} published essays, notes, and dispatches.</p>

    {% if site.posts.size > 0 %}
    <search>
      <div class="archive-search-wrap">
        <div class="archive-search-input-box">
          <svg class="archive-search-icon" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M15.5 14h-.79l-.28-.27A6.471 6.471 0 0 0 16 9.5 6.5 6.5 0 1 0 9.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14z"/>
          </svg>
          <input id="archive-search" type="search" placeholder="Search title, #tag, or year..." aria-label="Search posts" autocorrect="off" autocapitalize="none" spellcheck="false">
        </div>
      </div>

      {% if site.tags and site.tags.size > 0 %}
      <div class="archive-tag-bar" role="group" aria-label="Filter posts by topic">
        <button type="button" class="archive-tag-chip is-active" data-tag-filter="" data-tag-label="" aria-pressed="true">
          <span>All</span>
          <span class="archive-tag-count">{{ site.posts.size }}</span>
        </button>
        {% for tag_pair in site.tags %}
        {% assign tag_label = tag_pair[0] %}
        {% assign tag_slug = tag_label | downcase %}
        <button type="button" class="archive-tag-chip" data-tag-filter="{{ tag_slug | escape }}" data-tag-label="{{ tag_label | escape }}" aria-pressed="false">
          <span>#{{ tag_label }}</span>
          <span class="archive-tag-count">{{ tag_pair[1].size }}</span>
        </button>
        {% endfor %}
      </div>
      {% endif %}
    </search>
    {% endif %}
  </div>
</header>

<div class="archive-body-band">
  {% if site.posts.size > 0 %}
  <ul class="archive-list archive-timeline" data-local-post-list="archive">
    {% for post in site.posts %}
    {% assign post_tags_joined = '' %}
    {% assign post_tags_search = '' %}
    {% if post.tags and post.tags.size > 0 %}
      {% assign post_tags_joined = post.tags | join: '|' | downcase %}
      {% capture post_tags_search %}{% for t in post.tags %}{{ t }} #{{ t }} {% endfor %}{% endcapture %}
    {% endif %}
    {% capture post_search_blob %}{{ post.title }} {{ post.excerpt | strip_html }} {{ post_tags_search }} {{ post.date | date: "%Y-%m-%d %b %B %Y" }}{% if post.encrypted %} encrypted 加密{% endif %}{% endcapture %}
    <li class="archive-item" data-local-post-item data-post-file="{{ post.name | escape }}" data-tags="{{ post_tags_joined | escape }}" data-search-text="{{ post_search_blob | strip_newlines | downcase | escape }}">
      <time class="archive-date" datetime="{{ post.date | date_to_xmlschema }}">{{ post.date | date: "%b %-d, %Y" }}</time>
      <div class="archive-entry">
        <div class="archive-entry-head">
          <a href="{{ post.url | relative_url }}" lang="{{ post.lang | default: 'en' }}">{{ post.title }}</a>
          {% if post.encrypted %}
          <span class="archive-item-badge editorial-only">Encrypted</span>
          {% elsif post.tags and post.tags.size > 0 %}
          <button type="button" class="archive-item-badge archive-tag-trigger editorial-only" data-tag-jump="{{ post.tags.first | downcase | escape }}" aria-label="Filter by #{{ post.tags.first | escape }}">#{{ post.tags.first }}</button>
          {% endif %}
        </div>
        {% assign archive_excerpt = post.excerpt | strip_html | strip %}
        {% if archive_excerpt != "" %}
        <p lang="{{ post.lang | default: 'en' }}">{{ archive_excerpt | truncate: 170 }}</p>
        {% endif %}
      </div>
    </li>
    {% endfor %}
  </ul>
  <div class="empty-state archive-filter-empty" id="archive-filter-empty" role="status" aria-live="polite" hidden>
    <p id="archive-filter-empty-text">No posts match that search.</p>
    <button type="button" class="button-link button-link-secondary archive-reset-btn" id="archive-reset-btn">Show all posts</button>
  </div>
  {% else %}
  <p class="empty-state">No posts yet. Add a Markdown file to the _posts folder and it will appear here automatically.</p>
  {% endif %}
</div>

<script>
  (function () {
    var searchInput = document.getElementById("archive-search");
    var archiveItems = Array.prototype.slice.call(document.querySelectorAll(".archive-item"));
    var tagChips = Array.prototype.slice.call(document.querySelectorAll("[data-tag-filter]"));
    var emptyState = document.getElementById("archive-filter-empty");
    var resetBtn = document.getElementById("archive-reset-btn");
    var summaryEl = document.getElementById("archive-result-summary");
    var totalPosts = summaryEl ? Number(summaryEl.getAttribute("data-total")) || archiveItems.length : archiveItems.length;
    var activeTag = "";

    if (!archiveItems.length || !searchInput) {
      return;
    }

    try {
      var initParams = new URLSearchParams(window.location.search);
      var urlTag = (initParams.get("tag") || "").trim().toLowerCase();
      var urlQuery = initParams.get("q") || "";
      if (urlTag) {
        activeTag = urlTag;
      }
      if (urlQuery) {
        searchInput.value = urlQuery;
      }
    } catch (e) {
      // Ignore malformed query params
    }

    function activeTagDisplay() {
      for (var i = 0; i < tagChips.length; i += 1) {
        if (tagChips[i].getAttribute("data-tag-filter") === activeTag) {
          return tagChips[i].getAttribute("data-tag-label") || activeTag;
        }
      }
      return activeTag;
    }

    function syncUrlState() {
      if (!window.history || typeof window.history.replaceState !== "function") {
        return;
      }
      try {
        var params = new URLSearchParams(window.location.search);
        var query = searchInput.value.trim();
        if (activeTag) {
          params.set("tag", activeTag);
        } else {
          params.delete("tag");
        }
        if (query) {
          params.set("q", query);
        } else {
          params.delete("q");
        }
        var qs = params.toString();
        var nextUrl = window.location.pathname + (qs ? "?" + qs : "") + window.location.hash;
        window.history.replaceState(null, "", nextUrl);
      } catch (e) {
        // Ignore history restrictions
      }
    }

    function applyFilter(syncUrl) {
      var query = searchInput.value.trim().toLowerCase();
      var visibleCount = 0;

      archiveItems.forEach(function (item) {
        var rawTags = item.getAttribute("data-tags") || "";
        var itemTags = rawTags ? rawTags.split("|") : [];
        var matchesTag = !activeTag || itemTags.indexOf(activeTag) !== -1;
        var searchText = (item.getAttribute("data-search-text") || "").toLowerCase();
        var matchesQuery = !query || searchText.indexOf(query) !== -1;
        var matches = matchesTag && matchesQuery;
        item.hidden = !matches;
        item.classList.toggle("is-filtered-out", !matches);
        if (matches) {
          visibleCount += 1;
        }
      });

      tagChips.forEach(function (chip) {
        var chipTag = chip.getAttribute("data-tag-filter") || "";
        var isCurrent = chipTag === activeTag;
        chip.classList.toggle("is-active", isCurrent);
        chip.setAttribute("aria-pressed", String(isCurrent));
      });

      if (summaryEl) {
        if (!activeTag && !query) {
          summaryEl.textContent = totalPosts + " published essays, notes, and dispatches.";
        } else {
          var suffix = activeTag ? " · #" + activeTagDisplay() : "";
          summaryEl.textContent = "Showing " + visibleCount + " of " + totalPosts + " posts" + suffix + ".";
        }
      }

      if (emptyState) {
        emptyState.hidden = visibleCount !== 0;
      }

      if (syncUrl) {
        syncUrlState();
      }
    }

    searchInput.addEventListener("input", function () {
      applyFilter(true);
    });

    tagChips.forEach(function (chip) {
      chip.addEventListener("click", function () {
        var clickedTag = chip.getAttribute("data-tag-filter") || "";
        activeTag = activeTag === clickedTag && clickedTag !== "" ? "" : clickedTag;
        applyFilter(true);
      });
    });

    document.addEventListener("click", function (event) {
      var jumpBtn = event.target.closest("[data-tag-jump]");
      if (!jumpBtn) return;
      var targetTag = (jumpBtn.getAttribute("data-tag-jump") || "").toLowerCase();
      activeTag = activeTag === targetTag ? "" : targetTag;
      applyFilter(true);
    });

    if (resetBtn) {
      resetBtn.addEventListener("click", function () {
        activeTag = "";
        searchInput.value = "";
        applyFilter(true);
        searchInput.focus();
      });
    }

    applyFilter(false);
  })();
</script>
