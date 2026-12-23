---
layout: page
title: About Me
permalink: /about/
lang: zh-Hans
hide_page_heading: true
---

<header class="page-head about-head">
  <div>
    <h1 class="page-title">About Me</h1>
    <p class="page-subtitle" lang="ja">{{ site.title }} ({{ site.author_handle }}) · {{ site.description }} · <a class="inline-link" href="mailto:{{ site.email | default: 'craig9re5@gmail.com' }}">{{ site.email | default: 'craig9re5@gmail.com' }}</a></p>
  </div>
  <div class="head-actions">
    <a class="mono-link" href="{{ site.github_url | default: 'https://github.com/craig9re5' }}" target="_blank" rel="noopener noreferrer">GitHub <span aria-hidden="true">&#8599;</span></a>
    <a class="mono-link" href="{{ site.library_url | default: 'https://craig9re5.github.io/SwimLibrary/' }}" target="_blank" rel="noopener noreferrer">SwimLibrary <span aria-hidden="true">&#8599;</span></a>
  </div>
</header>

<section class="chap" aria-labelledby="about-profile-h">
  <div class="chap-head">
    <h2 id="about-profile-h">Profile</h2>
  </div>
  <div class="chap-body">
    <div class="about-profile-lead">
      <img class="avatar" src="{{ '/assets/avatar.webp' | relative_url }}" alt="{{ site.title }} avatar" width="60" height="60" decoding="async">
      <blockquote class="about-epigraph">我现在已经不做自己的梦了，有时候我觉得我是你。</blockquote>
    </div>
    <dl class="rows">
      <dt>Name</dt>
      <dd>{{ site.title }} / <span lang="ja">{{ site.author_handle }}</span></dd>
      <dt>Languages</dt>
      <dd>中文 / English / 日本語</dd>
      <dt>Focus</dt>
      <dd>随笔记录、日常观察、动画与轻量化个人工具。</dd>
    </dl>
  </div>
</section>

<section class="chap" aria-labelledby="about-timeline-h">
  <div class="chap-head">
    <h2 id="about-timeline-h">Timeline</h2>
    <p class="chap-note">Projects &amp; Archive</p>
  </div>
  <div class="chap-body">
    <ul class="timeline-list">
      <li class="timeline-item">
        <div class="org-badge" aria-hidden="true"><span>CW</span></div>
        <div class="tl-main">
          <h3 class="tl-org">MyWeb Notebook</h3>
          <p class="tl-role">Personal Blog &amp; Static Archive</p>
          <p class="tl-detail">基于 Jekyll 搭建的个人双语随笔站，配套本地发帖工具与浏览器端 Web Crypto v2 加密阅读。</p>
        </div>
        <div class="tl-aside num">
          <span>2026 — Present</span>
          <span>GitHub Pages</span>
        </div>
      </li>

      <li class="timeline-item">
        <div class="org-badge" aria-hidden="true"><span>SL</span></div>
        <div class="tl-main">
          <h3 class="tl-org">SwimLibrary <span class="proj-cjk">拾页书馆</span></h3>
          <p class="tl-role">Companion Reading Space</p>
          <p class="tl-detail">独立部署的个人阅读与藏书整理页面，作为博客外的延展空间。</p>
        </div>
        <div class="tl-aside num">
          <span>2026 — Present</span>
          <span>Web</span>
        </div>
      </li>
    </ul>
  </div>
</section>

<section class="chap" aria-labelledby="about-interests-h">
  <div class="chap-head">
    <h2 id="about-interests-h">Interests</h2>
  </div>
  <div class="chap-body">
    <dl class="rows">
      <dt>Reading &amp; Notes</dt>
      <dd>城市史、社会观察、随笔与长篇阅读摘记。</dd>
      <dt>Animation</dt>
      <dd>季度追番与完结片单归档，偶尔写观后短评。</dd>
      <dt>Tools &amp; Systems</dt>
      <dd>轻量静态站设计、排版细节、AI 工具与本地工作流。</dd>
      <dt>Everyday &amp; Food</dt>
      <dd>寿司郎、汉堡评测与值得记住的日常瞬间。</dd>
    </dl>
  </div>
</section>

<section class="chap" aria-labelledby="about-links-h">
  <div class="chap-head">
    <h2 id="about-links-h">Links</h2>
  </div>
  <div class="chap-body">
    <dl class="rows">
      <dt>SwimLibrary</dt>
      <dd><a class="inline-link" href="{{ site.library_url | default: 'https://craig9re5.github.io/SwimLibrary/' }}" target="_blank" rel="noopener noreferrer">craig9re5.github.io/SwimLibrary/ &#8599;</a></dd>
      <dt>GitHub</dt>
      <dd><a class="inline-link" href="{{ site.github_url | default: 'https://github.com/craig9re5' }}" target="_blank" rel="noopener noreferrer">@{{ site.github_username | default: 'craig9re5' }} &#8599;</a></dd>
      <dt>Bilibili</dt>
      <dd><a class="inline-link" href="{{ site.bilibili_url | default: 'https://space.bilibili.com/1005535595' }}" target="_blank" rel="noopener noreferrer">space.bilibili.com/1005535595 &#8599;</a></dd>
      <dt>Email</dt>
      <dd><a class="inline-link" href="mailto:{{ site.email | default: 'craig9re5@gmail.com' }}">{{ site.email | default: 'craig9re5@gmail.com' }}</a></dd>
      <dt>RSS</dt>
      <dd><a class="inline-link" href="{{ '/feed.xml' | relative_url }}">/feed.xml</a></dd>
    </dl>
  </div>
</section>

<section class="chap" aria-labelledby="about-colophon-h">
  <div class="chap-head">
    <h2 id="about-colophon-h">Colophon</h2>
  </div>
  <div class="chap-body">
    <dl class="rows">
      <dt>Stack</dt>
      <dd>Jekyll · Newsreader &amp; Figtree (self-hosted WOFF2) · Web Crypto v2 · Giscus</dd>
      <dt>Appearance</dt>
      <dd>
        <div class="appearance-control" role="radiogroup" aria-label="Color scheme preference">
          <button type="button" class="appearance-btn" role="radio" data-scheme-choice="system" aria-checked="true">
            <span id="system-scheme-label">System</span>
          </button>
          <button type="button" class="appearance-btn" role="radio" data-scheme-choice="light" aria-checked="false">Light</button>
          <button type="button" class="appearance-btn" role="radio" data-scheme-choice="dark" aria-checked="false">Dark</button>
        </div>
        <p class="appearance-note" id="appearance-status" aria-live="polite">当前遵循系统配色偏好；切换后将与右上角主题按钮实时同步。</p>
      </dd>
    </dl>
  </div>
</section>
