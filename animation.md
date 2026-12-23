---
layout: page
title: Animation
permalink: /animation/
lang: zh-Hans
hide_page_heading: true
---

<header class="page-head">
  <h1 class="page-title">Animation</h1>
</header>

<div class="animation-months">
  {% for group in site.data.animation %}
  <section class="month" aria-labelledby="anim-month-{{ group.month | slugify }}">
    <div class="sec-head">
      <h2 class="num" id="anim-month-{{ group.month | slugify }}">{{ group.month }}</h2>
      {% if group.label %}<span class="aside">{{ group.label }}</span>{% endif %}
      <span class="rule" aria-hidden="true"></span>
      <span class="aside num">{{ group.items.size }} {% if group.items.size == 1 %}title{% else %}titles{% endif %}</span>
    </div>

    <div class="poster-grid">
      {% for item in group.items %}
      {% if item.url %}
      <a class="poster-card" href="{{ item.url }}" target="_blank" rel="noopener noreferrer">
        <div class="poster-cover">
          <img src="{{ item.poster | relative_url }}" alt="{{ item.title | escape }}" width="480" height="678" loading="lazy" decoding="async">
        </div>
        <h3 class="poster-title">{{ item.title }}</h3>
        {% if item.original %}<p class="poster-orig">{{ item.original }}</p>{% endif %}
        {% if item.studio %}<p class="poster-studio">{{ item.studio }}</p>{% endif %}
      </a>
      {% else %}
      <article class="poster-card">
        <div class="poster-cover">
          <img src="{{ item.poster | relative_url }}" alt="{{ item.title | escape }}" width="480" height="678" loading="lazy" decoding="async">
        </div>
        <h3 class="poster-title">{{ item.title }}</h3>
        {% if item.original %}<p class="poster-orig">{{ item.original }}</p>{% endif %}
        {% if item.studio %}<p class="poster-studio">{{ item.studio }}</p>{% endif %}
      </article>
      {% endif %}
      {% endfor %}
    </div>
  </section>
  {% endfor %}
</div>
