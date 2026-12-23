(() => {
  'use strict';

  const GH_TOKEN_KEY = 'post_composer_gh_token';
  const ENGINE_STORAGE_KEY = 'post_composer_engine_choice';
  const STATS_ENDPOINT_KEY = 'blog_admin_stats_endpoint';
  const STATS_TOKEN_KEY = 'blog_admin_stats_token';
  const STRATEGY_KEY = 'blog_admin_commit_strategy';
  const SCHEME_KEY = 'blog_admin_scheme';

  const GH_OWNER = 'craig9re5';
  const GH_REPO = 'craig9re5.github.io';
  const GH_BRANCH = 'main';
  const ENCRYPTED_SIG = '::ENCRYPTED::';
  const LOCKED_EXCERPT = '本文已加密保护，请点击标题输入密码访问内容。';
  const LOCKED_BODY = '> 本文已加密保护，请在浏览器中输入密码访问。';

  const isLocalHost = ['localhost', '127.0.0.1'].includes(window.location.hostname) ||
    /^(192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.)/.test(window.location.hostname);

  const state = {
    engine: 'local',
    requestToken: '',
    githubToken: localStorage.getItem(GH_TOKEN_KEY) || '',
    statsEndpoint: localStorage.getItem(STATS_ENDPOINT_KEY) || '',
    statsToken: localStorage.getItem(STATS_TOKEN_KEY) || '',
    statsTokenConfigured: false,
    strategy: localStorage.getItem(STRATEGY_KEY) || 'queue',
    posts: [],             // { fileName, raw, title, date, lang, tags, published, encFormat, hasEncExcerpt, excerpt, body, urlPath }
    origPosts: new Map(),  // fileName -> raw markdown before queued changes
    siteConfig: { site_closed: false, site_closed_message: 'This site is temporarily closed.', analytics_endpoint: '' },
    origSiteConfig: null,
    configSha: '',
    statsData: null,       // fetched from Worker or null
    demoMode: false,
    range: '30d',
    view: 'dashboard',
    filter: 'all',
    tag: '',
    search: '',
    sort: { col: 'date', dir: 'descending' },
    selected: new Set(),
    pendingPostUpdates: new Map(), // fileName -> { desc, markdown, hidden? }
    pendingSiteConfig: null,       // { ...partial }
    cryptoTargets: [],
    cryptoAction: 'encrypt'
  };

  /* ---------------- Progressive enhancement fallbacks ---------------- */
  const supportsNativeSwitch = 'switch' in HTMLInputElement.prototype;
  function applySwitchStyle(input) {
    if (supportsNativeSwitch) {
      input.setAttribute('switch', '');
    } else {
      input.setAttribute('role', 'switch');
      input.classList.add('switch-fallback');
    }
  }
  document.querySelectorAll('.proto-switch').forEach(applySwitchStyle);

  if (!('closedBy' in HTMLDialogElement.prototype)) {
    const outside = (e, d) => {
      const r = d.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };
    document.querySelectorAll('dialog[closedby="any"]').forEach((d) => {
      let downOut = false;
      d.addEventListener('pointerdown', (e) => { downOut = outside(e, d); });
      d.addEventListener('pointerup', (e) => { if (downOut && outside(e, d)) d.close(); });
    });
  }

  /* ---------------- Helpers ---------------- */
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[c]));

  const fmtNum = (n) => new Intl.NumberFormat('zh-CN').format(Number(n) || 0);
  const collator = new Intl.Collator('zh-Hans', { numeric: true, sensitivity: 'base' });
  const toastBox = document.getElementById('toast-container');

  function toast(msg, kind = 'ok') {
    const el = document.createElement('div');
    el.className = 'toast' + (kind === 'warn' ? ' warn' : kind === 'err' ? ' err' : '');
    el.textContent = msg;
    toastBox.appendChild(el);
    setTimeout(() => el.remove(), 3600);
  }

  function yamlString(value) {
    return JSON.stringify(String(value ?? ''));
  }

  function parseScalar(raw) {
    const t = String(raw || '').trim();
    if (!t) return '';
    if (t.startsWith('"') && t.endsWith('"')) {
      try { return String(JSON.parse(t)); } catch { return t.slice(1, -1); }
    }
    if (t.startsWith("'") && t.endsWith("'")) {
      return t.slice(1, -1).replace(/''/g, "'");
    }
    return t;
  }

  function derivePostUrlPath(fileName, dateStr) {
    const m = String(fileName).match(/^(\d{4})-(\d{2})-(\d{2})-(.+)\.md$/);
    if (!m) return '/';
    const dMatch = String(dateStr || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
    const y = dMatch ? dMatch[1] : m[1];
    const mo = dMatch ? dMatch[2] : m[2];
    const da = dMatch ? dMatch[3] : m[3];
    return `/${y}/${mo}/${da}/${m[4]}/`;
  }

  function parsePostDocument(fileName, rawSource) {
    const normalized = String(rawSource || '').replace(/^\uFEFF/, '').replace(/\r\n/g, '\n');
    const m = normalized.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
    const fm = m ? m[1] : '';
    const body = m ? m[2].trim() : normalized.trim();
    const lines = fm ? fm.split('\n') : [];

    const fields = {};
    const tags = [];
    let inTags = false;
    for (const line of lines) {
      if (inTags) {
        const item = line.match(/^\s*-\s*(.+)$/);
        if (item) { tags.push(parseScalar(item[1])); continue; }
        if (!line.trim()) continue;
        inTags = false;
      }
      const kv = line.match(/^([A-Za-z0-9_-]+):\s*(.*)$/);
      if (!kv) continue;
      const [, key, val] = kv;
      if (key === 'tags') {
        const vt = val.trim();
        if (!vt) { inTags = true; }
        else if (vt.startsWith('[') && vt.endsWith(']')) {
          vt.slice(1, -1).split(',').map((s) => parseScalar(s)).filter(Boolean).forEach((t) => tags.push(t));
        } else {
          tags.push(parseScalar(vt));
        }
      } else {
        fields[key] = parseScalar(val);
      }
    }

    const encData = fields.encrypted_data || '';
    const isEnc = fields.encrypted === 'true' || Boolean(encData);
    let encFormat = 'none';
    if (isEnc) {
      if (window.PostCrypto && window.PostCrypto.isV2(encData)) encFormat = 'v2';
      else if (window.PostCrypto && window.PostCrypto.isLegacy(encData)) encFormat = 'v1';
      else encFormat = 'v2';
    }

    const dateFull = fields.date || fileName.slice(0, 10);
    const dateDay = (dateFull.match(/^\d{4}-\d{2}-\d{2}/) || [fileName.slice(0, 10)])[0];
    return {
      fileName,
      raw: normalized,
      fields,
      title: fields.title || fileName.replace(/\.md$/, ''),
      date: dateDay,
      dateFull,
      lang: fields.lang || 'zh-Hans',
      tags,
      published: fields.published !== 'false',
      encFormat,
      encData,
      encExcerpt: fields.encrypted_excerpt || '',
      hasEncExcerpt: Boolean(fields.encrypted_excerpt),
      excerpt: fields.excerpt || '',
      body,
      urlPath: derivePostUrlPath(fileName, dateFull)
    };
  }

  /** Safely toggles `published: false` in frontmatter without touching any ciphertext lines. */
  function rewritePublishedFlag(rawSource, hidden) {
    const normalized = String(rawSource || '').replace(/^\uFEFF/, '').replace(/\r\n/g, '\n');
    const m = normalized.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
    if (!m) return normalized;
    const fmLines = m[1].split('\n').filter((line) => !/^published\s*:/.test(line));
    if (hidden) fmLines.push('published: false');
    const body = m[2].replace(/^\n+/, '');
    return `---\n${fmLines.join('\n').trimEnd()}\n---\n\n${body.endsWith('\n') ? body : body + '\n'}`;
  }

  function buildPostMarkdownFromFields(post, overrides) {
    const mergedFields = { ...post.fields, ...overrides.fields };
    const tags = overrides.tags ?? post.tags;
    const body = overrides.body ?? post.body;
    const lines = ['---'];
    const order = ['layout', 'title', 'date', 'encrypted', 'encrypted_data', 'encrypted_excerpt', 'excerpt', 'lang'];
    const used = new Set();

    for (const key of order) {
      if (mergedFields[key] === undefined || mergedFields[key] === null || mergedFields[key] === '') {
        if (key === 'excerpt') {
          lines.push('excerpt: ""');
          used.add(key);
        }
        continue;
      }
      if (key === 'layout' || key === 'date' || key === 'lang' || key === 'encrypted') {
        lines.push(`${key}: ${mergedFields[key]}`);
      } else {
        lines.push(`${key}: ${yamlString(mergedFields[key])}`);
      }
      used.add(key);
    }

    if (tags.length > 0) {
      lines.push('tags:');
      tags.forEach((t) => lines.push(`  - ${yamlString(t)}`));
    }
    used.add('tags');

    if (mergedFields.published === 'false') {
      lines.push('published: false');
    }
    used.add('published');

    for (const [k, v] of Object.entries(mergedFields)) {
      if (!used.has(k) && v !== undefined && v !== '') {
        lines.push(`${k}: ${yamlString(v)}`);
      }
    }

    lines.push('---', '', body.trim(), '');
    return lines.join('\n');
  }

  function parseSiteConfigText(raw) {
    const normalized = String(raw || '').replace(/^\uFEFF/, '').replace(/\r\n/g, '\n');
    const get = (key, def) => {
      const m = normalized.match(new RegExp(`^${key}:\\s*(.*?)\\s*$`, 'm'));
      return m ? parseScalar(m[1]) : def;
    };
    return {
      site_closed: get('site_closed', 'false').toLowerCase() === 'true',
      site_closed_message: get('site_closed_message', 'This site is temporarily closed.'),
      analytics_endpoint: get('analytics_endpoint', '')
    };
  }

  function patchSiteConfigText(raw, updates) {
    const lines = String(raw || '').replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').split('\n');
    const serialized = {};
    if ('site_closed' in updates) serialized.site_closed = updates.site_closed ? 'true' : 'false';
    if ('site_closed_message' in updates) serialized.site_closed_message = yamlString(updates.site_closed_message || 'This site is temporarily closed.');
    if ('analytics_endpoint' in updates) serialized.analytics_endpoint = yamlString((updates.analytics_endpoint || '').trim().replace(/\/+$/, ''));
    const seen = new Set();
    const out = lines.map((line) => {
      for (const k of Object.keys(serialized)) {
        if (new RegExp(`^${k}\\s*:`).test(line)) {
          seen.add(k);
          return `${k}: ${serialized[k]}`;
        }
      }
      return line;
    });
    for (const [k, v] of Object.entries(serialized)) {
      if (!seen.has(k)) out.push(`${k}: ${v}`);
    }
    return out.join('\n').replace(/\n*$/, '\n');
  }

  /* ---------------- Theme ---------------- */
  const metaScheme = document.querySelector('meta[name="color-scheme"]');
  const osDarkQuery = window.matchMedia('(prefers-color-scheme: dark)');
  const effectiveScheme = () => (metaScheme.content === 'light' || metaScheme.content === 'dark') ? metaScheme.content : (osDarkQuery.matches ? 'dark' : 'light');

  function syncThemeRadios() {
    const saved = localStorage.getItem(SCHEME_KEY);
    const mode = saved === 'light' || saved === 'dark' ? saved : 'system';
    document.querySelectorAll('input[name="scheme"]').forEach((r) => { r.checked = r.value === mode; });
    const hint = document.getElementById('system-scheme-hint');
    if (hint) hint.textContent = `当前系统：${osDarkQuery.matches ? '深色' : '浅色'}`;
  }
  function setScheme(mode) {
    if (mode === 'system') localStorage.removeItem(SCHEME_KEY);
    else localStorage.setItem(SCHEME_KEY, mode);
    metaScheme.content = mode === 'system' ? 'light dark' : mode;
    syncThemeRadios();
  }
  document.getElementById('theme-toggle-btn').addEventListener('click', () => {
    const target = effectiveScheme() === 'dark' ? 'light' : 'dark';
    const sys = osDarkQuery.matches ? 'dark' : 'light';
    setScheme(target === sys ? 'system' : target);
  });
  document.querySelectorAll('input[name="scheme"]').forEach((r) => r.addEventListener('change', () => { if (r.checked) setScheme(r.value); }));
  osDarkQuery.addEventListener('change', syncThemeRadios);
  syncThemeRadios();

  /* ---------------- GitHub Cloud API Helpers ---------------- */
  async function ghRequest(path, options = {}) {
    if (!state.githubToken) throw new Error('尚未配置 GitHub Token。');
    const resp = await fetch(`https://api.github.com${path}`, {
      ...options,
      headers: {
        'Accept': 'application/vnd.github+json',
        'Authorization': `Bearer ${state.githubToken}`,
        'X-GitHub-Api-Version': '2022-11-28',
        ...(options.body ? { 'Content-Type': 'application/json' } : {}),
        ...(options.headers || {})
      }
    });
    if (!resp.ok) {
      const text = await resp.text().catch(() => '');
      throw new Error(`GitHub API ${resp.status}: ${text.slice(0, 140) || resp.statusText}`);
    }
    return resp.json();
  }

  function b64ToUtf8(b64) {
    const bin = atob(b64.replace(/\s+/g, ''));
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new TextDecoder().decode(bytes);
  }

  /** Atomic multi-file commit via GitHub Git Data API (single commit on main). */
  async function ghBatchCommit(fileEntries, commitMessage) {
    const refData = await ghRequest(`/repos/${GH_OWNER}/${GH_REPO}/git/ref/heads/${GH_BRANCH}`);
    const latestCommitSha = refData.object.sha;
    const commitData = await ghRequest(`/repos/${GH_OWNER}/${GH_REPO}/git/commits/${latestCommitSha}`);
    const baseTreeSha = commitData.tree.sha;

    const treeItems = [];
    for (const entry of fileEntries) {
      const blob = await ghRequest(`/repos/${GH_OWNER}/${GH_REPO}/git/blobs`, {
        method: 'POST',
        body: JSON.stringify({ content: entry.content, encoding: 'utf-8' })
      });
      treeItems.push({ path: entry.path, mode: '100644', type: 'blob', sha: blob.sha });
    }

    const tree = await ghRequest(`/repos/${GH_OWNER}/${GH_REPO}/git/trees`, {
      method: 'POST',
      body: JSON.stringify({ base_tree: baseTreeSha, tree: treeItems })
    });

    const newCommit = await ghRequest(`/repos/${GH_OWNER}/${GH_REPO}/git/commits`, {
      method: 'POST',
      body: JSON.stringify({ message: commitMessage, tree: tree.sha, parents: [latestCommitSha] })
    });

    await ghRequest(`/repos/${GH_OWNER}/${GH_REPO}/git/refs/heads/${GH_BRANCH}`, {
      method: 'PATCH',
      body: JSON.stringify({ sha: newCommit.sha })
    });

    return { ok: true, commitSha: newCommit.sha };
  }

  /* ---------------- Data Loading ---------------- */
  function updateEngineUI() {
    const pill = document.getElementById('engine-status-pill');
    const modeLabel = document.getElementById('sidebar-mode-label');
    if (state.engine === 'local') {
      pill.textContent = '本地 Git 模式';
      pill.className = 'pill pill-ok topbar-engine-pill';
      modeLabel.textContent = '本地 Python Git · 单次合并提交';
    } else {
      pill.textContent = state.githubToken ? '云端 GitHub API' : '云端未授权';
      pill.className = `pill ${state.githubToken ? 'pill-accent' : 'pill-warn'} topbar-engine-pill`;
      modeLabel.textContent = state.githubToken ? '云端 GitHub API · 原子提交' : '需输入 GitHub Token';
    }
    document.querySelectorAll('input[name="engine"]').forEach((r) => { r.checked = r.value === state.engine; });
    document.getElementById('cloud-auth-banner').hidden = !(state.engine === 'cloud' && !state.githubToken);
  }

  async function detectEngine() {
    const preferred = localStorage.getItem(ENGINE_STORAGE_KEY);
    if (preferred === 'cloud' && !isLocalHost) {
      state.engine = 'cloud';
      updateEngineUI();
      return;
    }
    if (isLocalHost) {
      try {
        const res = await fetch('/status', { cache: 'no-store' });
        if (res.ok) {
          const data = await res.json();
          if (data.ok && data.service === 'post-composer' && data.requestToken) {
            state.engine = 'local';
            state.requestToken = data.requestToken;
            updateEngineUI();
            return;
          }
        }
      } catch { /* fallback to cloud */ }
    }
    state.engine = 'cloud';
    updateEngineUI();
  }

  async function loadRepositoryData() {
    state.origPosts.clear();
    if (state.engine === 'local') {
      const headers = { 'X-Post-Composer-Token': state.requestToken };
      const [postsRes, cfgRes] = await Promise.all([
        fetch('/api/posts', { headers }),
        fetch('/api/site-config', { headers })
      ]);
      const postsJson = await postsRes.json();
      if (!postsJson.ok) throw new Error(postsJson.message || '读取文章失败');
      state.posts = (postsJson.posts || []).map((p) => {
        state.origPosts.set(p.fileName, p.source);
        return parsePostDocument(p.fileName, p.source);
      });
      if (cfgRes.ok) {
        const cfgJson = await cfgRes.json();
        if (cfgJson.ok && cfgJson.siteConfig) {
          state.siteConfig = { ...cfgJson.siteConfig };
          state.origSiteConfig = { ...cfgJson.siteConfig };
          state.statsTokenConfigured = Boolean(cfgJson.siteConfig.statsTokenConfigured);
        }
      }
    } else {
      if (!state.githubToken) {
        state.posts = [];
        renderAll();
        return;
      }
      const [dirList, cfgFile] = await Promise.all([
        ghRequest(`/repos/${GH_OWNER}/${GH_REPO}/contents/_posts?ref=${GH_BRANCH}`),
        ghRequest(`/repos/${GH_OWNER}/${GH_REPO}/contents/_config.yml?ref=${GH_BRANCH}`)
      ]);
      const mdFiles = (Array.isArray(dirList) ? dirList : []).filter((f) => f.type === 'file' && f.name.endsWith('.md'));
      const fetchedPosts = await Promise.all(mdFiles.map(async (f) => {
        const detail = await ghRequest(`/repos/${GH_OWNER}/${GH_REPO}/contents/_posts/${encodeURIComponent(f.name)}?ref=${GH_BRANCH}`);
        const src = b64ToUtf8(detail.content || '');
        state.origPosts.set(f.name, src);
        return parsePostDocument(f.name, src);
      }));
      state.posts = fetchedPosts;
      state.configSha = cfgFile.sha || '';
      const cfgRaw = b64ToUtf8(cfgFile.content || '');
      state.siteConfig = parseSiteConfigText(cfgRaw);
      state.origSiteConfig = { ...state.siteConfig };
      state.origConfigRaw = cfgRaw;
    }

    if (!state.statsEndpoint && state.siteConfig.analytics_endpoint) {
      state.statsEndpoint = state.siteConfig.analytics_endpoint;
    }

    syncSettingsUI();
    renderAll();
    if (state.statsEndpoint) {
      fetchRealStats().catch(() => {});
    }
  }

  /* ---------------- Analytics ---------------- */
  function generateDemoStats(rangeKey) {
    const days = rangeKey === '7d' ? 7 : rangeKey === '90d' ? 90 : 30;
    const base = new Date();
    const series = [];
    for (let i = days - 1; i >= 0; i--) {
      const d = new Date(base.getTime() - i * 86400000);
      const wave = Math.sin(i * 0.42 + days * 0.1) * 0.32 + Math.cos(i * 0.19) * 0.2 + 1;
      const pv = Math.round(85 * wave + (i % 7 === 0 ? 42 : 0));
      series.push({ day: d.toISOString().slice(0, 10), pv, uv: Math.round(pv * 0.67), unlocks: Math.round(pv * 0.22) });
    }
    const totals = series.reduce((acc, s) => ({
      views: acc.views + s.pv, uniques: acc.uniques + s.uv, unlocks: acc.unlocks + s.unlocks
    }), { views: 0, uniques: 0, unlocks: 0 });
    const pages = state.posts.slice(0, 6).map((p, idx) => ({
      path: p.urlPath,
      views: Math.max(40, Math.round((totals.views * 0.28) / (idx + 1))),
      uniques: Math.max(25, Math.round((totals.uniques * 0.28) / (idx + 1))),
      unlocks: Math.max(8, Math.round((totals.unlocks * 0.28) / (idx + 1)))
    }));
    return {
      ok: true,
      demo: true,
      totals,
      series,
      pages,
      referrers: [
        { domain: 'direct', visits: Math.round(totals.uniques * 0.42) },
        { domain: 'github.com', visits: Math.round(totals.uniques * 0.24) },
        { domain: 'google.com', visits: Math.round(totals.uniques * 0.18) },
        { domain: 'x.com', visits: Math.round(totals.uniques * 0.11) },
        { domain: 'other', visits: Math.round(totals.uniques * 0.05) }
      ]
    };
  }

  async function fetchRealStats() {
    if (!state.statsEndpoint) return;
    const ep = state.statsEndpoint.replace(/\/+$/, '');
    let url = '';
    const headers = {};
    if (state.engine === 'local') {
      url = `/api/stats/proxy?endpoint=${encodeURIComponent(ep)}&range=${encodeURIComponent(state.range)}`;
      headers['X-Post-Composer-Token'] = state.requestToken;
      if (state.statsToken) headers['X-Stats-Token'] = state.statsToken;
    } else {
      url = `${ep}/api/stats?range=${encodeURIComponent(state.range)}`;
      if (state.statsToken) headers['Authorization'] = `Bearer ${state.statsToken}`;
    }
    const resp = await fetch(url, { headers });
    const data = await resp.json();
    if (!resp.ok || !data.ok) throw new Error(data.message || `HTTP ${resp.status}`);
    state.statsData = data;
    state.demoMode = false;
    renderDashboard();
  }

  function getActiveStats() {
    if (state.demoMode) return generateDemoStats(state.range);
    return state.statsData;
  }

  function pageMetricsFor(post) {
    const active = getActiveStats();
    if (!active || !Array.isArray(active.pages)) return null;
    return active.pages.find((pg) => pg.path === post.urlPath) || { views: 0, uniques: 0, unlocks: 0 };
  }

  /* ---------------- Staging Queue & Atomic Push ---------------- */
  function pendingItemsList() {
    const items = [];
    for (const [fileName, entry] of state.pendingPostUpdates.entries()) {
      items.push({ key: `post:${fileName}`, path: `_posts/${fileName}`, desc: entry.desc });
    }
    if (state.pendingSiteConfig) {
      items.push({ key: 'config:_config.yml', path: '_config.yml', desc: '更新站点配置（site_closed / analytics_endpoint）' });
    }
    return items;
  }

  function updateStagingUI() {
    const items = pendingItemsList();
    document.getElementById('staging-count').textContent = String(items.length);
    document.getElementById('staging-bar').hidden = items.length === 0;
  }

  async function queueOrPush(desc) {
    updateStagingUI();
    if (state.strategy === 'instant') {
      await executeCommitPush(`chore(admin): ${desc}`);
    } else {
      toast(`已加入待推送队列：${desc}`);
    }
  }

  async function executeCommitPush(commitMessage) {
    const updates = [];
    const ghFiles = [];
    for (const [fileName, entry] of state.pendingPostUpdates.entries()) {
      updates.push({ fileName, markdown: entry.markdown });
      ghFiles.push({ path: `_posts/${fileName}`, content: entry.markdown });
    }
    const siteCfg = state.pendingSiteConfig ? { ...state.pendingSiteConfig } : null;
    if (siteCfg && state.engine === 'cloud') {
      ghFiles.push({ path: '_config.yml', content: patchSiteConfigText(state.origConfigRaw || '', siteCfg) });
    }

    if (state.engine === 'local') {
      const resp = await fetch('/api/posts/batch-update', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Post-Composer-Token': state.requestToken
        },
        body: JSON.stringify({ updates, siteConfig: siteCfg, commitMessage, push: true })
      });
      const result = await resp.json();
      if (!resp.ok || !result.ok) {
        throw new Error(result.message || '提交推送失败');
      }
      toast(result.message || '已合并提交并推送至 origin/main');
    } else {
      await ghBatchCommit(ghFiles, commitMessage);
      toast(`已通过 GitHub API 原子提交 ${ghFiles.length} 个文件`);
    }

    state.pendingPostUpdates.clear();
    state.pendingSiteConfig = null;
    updateStagingUI();
    await loadRepositoryData();
  }

  async function undoAllChanges() {
    state.pendingPostUpdates.clear();
    state.pendingSiteConfig = null;
    updateStagingUI();
    await loadRepositoryData();
    toast('已撤销全部未推送变更');
  }

  /* ---------------- Navigation ---------------- */
  const VIEW_TITLES = {
    dashboard: '总览与数据',
    posts: '文章管理',
    security: '加密与安全',
    settings: '站点设置'
  };

  function switchView(view) {
    state.view = view;
    document.getElementById('topbar-title').textContent = VIEW_TITLES[view];
    Object.keys(VIEW_TITLES).forEach((k) => {
      document.getElementById('view-' + k).hidden = k !== view;
    });
    document.querySelectorAll('[data-view]').forEach((btn) => {
      if (btn.dataset.view === view) btn.setAttribute('aria-current', 'page');
      else btn.removeAttribute('aria-current');
    });
    renderAll();
  }

  document.querySelectorAll('[data-view], [data-goto-view]').forEach((btn) => {
    btn.addEventListener('click', () => switchView(btn.dataset.view || btn.dataset.gotoView));
  });

  /* ---------------- Render: Dashboard ---------------- */
  function renderDashboard() {
    const total = state.posts.length;
    const pub = state.posts.filter((p) => p.published).length;
    const hid = total - pub;
    const v2 = state.posts.filter((p) => p.encFormat === 'v2').length;
    const v1 = state.posts.filter((p) => p.encFormat === 'v1').length;
    const plain = state.posts.filter((p) => p.encFormat === 'none').length;
    const untagged = state.posts.filter((p) => p.tags.length === 0).length;

    document.getElementById('nav-posts-badge').textContent = String(total);
    const secBadge = document.getElementById('nav-sec-badge');
    secBadge.textContent = String(plain || v1);
    secBadge.hidden = (plain + v1) === 0;

    const activeStats = getActiveStats();
    const hasStats = Boolean(activeStats && activeStats.totals);
    const totals = hasStats ? activeStats.totals : { views: 0, uniques: 0, unlocks: 0 };
    const unlockPct = totals.views > 0 ? ((totals.unlocks / totals.views) * 100).toFixed(1) + '%' : '—';

    document.getElementById('kpi-grid').innerHTML = `
      <div class="kpi-card">
        <div class="kpi-label"><span>近 ${state.range.replace('d', ' 天')} 浏览量 (PV)</span>${state.demoMode ? '<span class="pill pill-demo" style="padding:1px 6px;font-size:10px;">演示</span>' : ''}</div>
        <div class="kpi-val">${hasStats ? fmtNum(totals.views) : '—'}</div>
        <div class="kpi-meta">${hasStats ? (state.demoMode ? '示例趋势，非真实流量' : '来自 Cloudflare D1 实时聚合') : '接入 Worker 后自动显示'}</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label"><span>独立访客 (UV)</span></div>
        <div class="kpi-val">${hasStats ? fmtNum(totals.uniques) : '—'}</div>
        <div class="kpi-meta">${hasStats ? `人均 ${(totals.views / Math.max(1, totals.uniques)).toFixed(2)} 页` : '按天去重、不存 IP'}</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label"><span>文章状态（真实）</span></div>
        <div class="kpi-val">${pub}<span class="muted" style="font-size:17px;font-weight:500;"> / ${total}</span></div>
        <div class="kpi-meta"><span class="pill pill-ok">公开 ${pub}</span><span class="pill pill-muted">隐藏 ${hid}</span></div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label"><span>加密文章解锁率</span></div>
        <div class="kpi-val">${unlockPct}</div>
        <div class="kpi-meta">${hasStats ? `${fmtNum(totals.unlocks)} 次成功解锁` : `v2: ${v2} · v1: ${v1} · 明文: ${plain}`}</div>
      </div>
    `;

    document.getElementById('stats-mode-badge').hidden = !state.demoMode;
    document.getElementById('toggle-demo-stats-btn').hidden = Boolean(state.statsData);
    document.getElementById('toggle-demo-stats-btn').textContent = state.demoMode ? '退出演示' : '预览演示图表';
    document.getElementById('stats-empty-state').hidden = hasStats;
    document.getElementById('stats-chart-section').hidden = !hasStats;
    if (hasStats) renderTrendChart(activeStats.series || []);

    // Donut (Real post counts)
    const circ = 2 * Math.PI * 38;
    const pubLen = total ? (pub / total) * circ : 0;
    document.getElementById('donut-container').innerHTML = `
      <svg width="96" height="96" viewBox="0 0 100 100" aria-label="公开与隐藏文章占比">
        <circle cx="50" cy="50" r="38" fill="none" stroke="var(--bg-chip)" stroke-width="12"/>
        <circle cx="50" cy="50" r="38" fill="none" stroke="var(--accent)" stroke-width="12"
          stroke-dasharray="${pubLen} ${Math.max(0, circ - pubLen)}" stroke-dashoffset="${circ * 0.25}" stroke-linecap="round"/>
        <text x="50" y="48" text-anchor="middle" fill="var(--ink-primary)" font-size="18" font-weight="700">${total}</text>
        <text x="50" y="63" text-anchor="middle" fill="var(--ink-muted)" font-size="10">总文章</text>
      </svg>
      <div style="display:flex;flex-direction:column;gap:7px;font-size:13px;">
        <div style="display:flex;align-items:center;gap:8px;"><i class="legend-swatch" style="background:var(--accent)"></i><span>公开显示</span><strong class="tabular">${pub}</strong></div>
        <div style="display:flex;align-items:center;gap:8px;"><i class="legend-swatch" style="background:var(--bg-chip)"></i><span>已隐藏</span><strong class="tabular">${hid}</strong></div>
        <div style="display:flex;align-items:center;gap:8px;"><i class="legend-swatch" style="background:var(--warn)"></i><span>v1 保留 / 明文</span><strong class="tabular">${v1} / ${plain}</strong></div>
      </div>
    `;

    document.getElementById('health-list').innerHTML = `
      <div class="health-item">
        <span>站点总开关</span>
        <span class="pill ${state.siteConfig.site_closed ? 'pill-danger' : 'pill-ok'}">${state.siteConfig.site_closed ? '维护关闭中' : '对外开放中'}</span>
      </div>
      <div class="health-item">
        <span>加密覆盖</span>
        <button type="button" class="btn btn-ghost btn-sm" id="health-sec-btn">v2: ${v2} · v1: ${v1} · 明文: ${plain}</button>
      </div>
      <div class="health-item">
        <span>缺标签文章</span>
        <button type="button" class="btn btn-ghost btn-sm" id="health-untag-btn">${untagged} 篇</button>
      </div>
    `;
    document.getElementById('health-sec-btn').addEventListener('click', () => switchView('security'));
    document.getElementById('health-untag-btn').addEventListener('click', () => { state.filter = 'untagged'; switchView('posts'); });

    // Top posts
    const topEl = document.getElementById('top-posts-list');
    if (hasStats && (activeStats.pages || []).length > 0) {
      const top = activeStats.pages.slice(0, 5);
      const maxV = Math.max(1, top[0].views);
      topEl.innerHTML = top.map((pg) => {
        const match = state.posts.find((p) => p.urlPath === pg.path);
        const label = match ? match.title : pg.path;
        const href = match ? `./index.html?edit=${encodeURIComponent(match.fileName)}` : '#';
        return `<a class="rank-link" href="${href}"><div class="rank-top"><span class="rank-title">${esc(label)}</span><span class="mono muted small">${fmtNum(pg.views)}</span></div><div class="bar-track"><div class="bar-fill" style="inline-size:${(pg.views / maxV) * 100}%;"></div></div></a>`;
      }).join('');
    } else {
      const recent = [...state.posts].sort((a, b) => collator.compare(b.date, a.date)).slice(0, 5);
      document.getElementById('top-posts-desc').textContent = '尚未接入统计数据，暂显示最近更新文章';
      topEl.innerHTML = recent.map((p) => `
        <a class="rank-link" href="./index.html?edit=${encodeURIComponent(p.fileName)}">
          <div class="rank-top"><span class="rank-title">${esc(p.title)}</span><span class="mono muted small">${esc(p.date)}</span></div>
        </a>
      `).join('') || '<p class="muted small">暂无文章。</p>';
    }

    // Referrers
    const refEl = document.getElementById('referrers-list');
    if (hasStats && (activeStats.referrers || []).length > 0) {
      const maxR = Math.max(1, ...activeStats.referrers.map((r) => r.visits));
      refEl.innerHTML = activeStats.referrers.slice(0, 6).map((r) => `
        <div style="display:flex;flex-direction:column;gap:5px;">
          <div class="rank-top"><span style="color:var(--ink-primary);font-weight:500;">${esc(r.domain === 'direct' ? '直接访问 (Direct)' : r.domain)}</span><span class="mono muted small">${fmtNum(r.visits)}</span></div>
          <div class="bar-track"><div class="bar-fill" style="inline-size:${(r.visits / maxR) * 100}%;background:var(--series-uv);"></div></div>
        </div>
      `).join('');
    } else {
      refEl.innerHTML = '<p class="muted small" style="padding:14px 0;">接入 Cloudflare Worker + D1 后，这里将展示来源域名分布（不记录完整 URL 或个人信息）。</p>';
    }
  }

  function renderTrendChart(series) {
    const svg = document.getElementById('trend-svg');
    const tip = document.getElementById('chart-tooltip');
    if (!series.length) { svg.innerHTML = ''; return; }
    const W = 720, H = 250, PL = 42, PR = 14, PT = 14, PB = 28;
    const innerW = W - PL - PR;
    const innerH = H - PT - PB;
    const maxY = Math.max(20, Math.ceil(Math.max(...series.map((s) => s.pv)) * 1.15 / 10) * 10);
    const xOf = (i) => PL + (i / Math.max(1, series.length - 1)) * innerW;
    const yOf = (v) => PT + innerH - (v / maxY) * innerH;
    const linePath = (k) => series.map((s, i) => `${i === 0 ? 'M' : 'L'}${xOf(i).toFixed(1)},${yOf(s[k] || 0).toFixed(1)}`).join(' ');
    const areaPath = (k) => `${linePath(k)} L${xOf(series.length - 1).toFixed(1)},${PT + innerH} L${xOf(0).toFixed(1)},${PT + innerH} Z`;
    const step = Math.max(1, Math.ceil(series.length / 7));

    svg.innerHTML = `
      <defs>
        <linearGradient id="pvGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="var(--accent)" stop-opacity="0.25"/>
          <stop offset="100%" stop-color="var(--accent)" stop-opacity="0.01"/>
        </linearGradient>
      </defs>
      ${[0, 0.25, 0.5, 0.75, 1].map((t) => {
        const y = PT + innerH - t * innerH;
        return `<line x1="${PL}" y1="${y}" x2="${W - PR}" y2="${y}" stroke="var(--border)" stroke-dasharray="3 3"/><text x="${PL - 8}" y="${y + 4}" text-anchor="end" fill="var(--ink-faint)" font-size="11" font-family="var(--font-mono)">${Math.round(maxY * t)}</text>`;
      }).join('')}
      ${series.map((s, i) => (i % step === 0 || i === series.length - 1)
        ? `<text x="${xOf(i)}" y="${H - 6}" text-anchor="middle" fill="var(--ink-faint)" font-size="10.5" font-family="var(--font-mono)">${esc(s.day.slice(5))}</text>`
        : '').join('')}
      <path d="${areaPath('pv')}" fill="url(#pvGrad)"/>
      <path d="${linePath('pv')}" fill="none" stroke="var(--accent)" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"/>
      <path d="${linePath('uv')}" fill="none" stroke="var(--series-uv)" stroke-width="1.8" stroke-dasharray="4 3" stroke-linejoin="round"/>
      <path d="${linePath('unlocks')}" fill="none" stroke="var(--series-unlock)" stroke-width="1.8" stroke-linejoin="round"/>
      <line id="chart-cross" x1="0" y1="${PT}" x2="0" y2="${PT + innerH}" stroke="var(--border-strong)" stroke-width="1" opacity="0"/>
      <circle id="chart-dot" r="4.5" fill="var(--accent)" stroke="var(--bg-surface)" stroke-width="2" opacity="0"/>
      <rect id="chart-hit" x="${PL}" y="${PT}" width="${innerW}" height="${innerH}" fill="transparent" style="cursor:crosshair;"/>
    `;

    const hit = svg.querySelector('#chart-hit');
    const cross = svg.querySelector('#chart-cross');
    const dot = svg.querySelector('#chart-dot');
    hit.addEventListener('pointermove', (e) => {
      const r = svg.getBoundingClientRect();
      const relX = ((e.clientX - r.left) / r.width) * W;
      const idx = Math.max(0, Math.min(series.length - 1, Math.round(((relX - PL) / innerW) * (series.length - 1))));
      const pt = series[idx];
      const cx = xOf(idx);
      const cy = yOf(pt.pv || 0);
      cross.setAttribute('x1', cx); cross.setAttribute('x2', cx); cross.setAttribute('opacity', '1');
      dot.setAttribute('cx', cx); dot.setAttribute('cy', cy); dot.setAttribute('opacity', '1');
      const xPct = Math.max(13, Math.min(87, (cx / W) * 100));
      const yPct = (cy / H) * 100;
      tip.hidden = false;
      tip.style.left = `${xPct}%`;
      if (yPct < 42) { tip.style.top = `${yPct + 6}%`; tip.style.transform = 'translate(-50%, 8%)'; }
      else { tip.style.top = `${yPct}%`; tip.style.transform = 'translate(-50%, -112%)'; }
      tip.innerHTML = `<strong>${esc(pt.day)}</strong><div class="chart-tip-row"><span style="color:var(--accent)">PV</span><span>${pt.pv}</span></div><div class="chart-tip-row"><span style="color:var(--series-uv)">UV</span><span>${pt.uv}</span></div><div class="chart-tip-row"><span style="color:var(--series-unlock)">解锁</span><span>${pt.unlocks}</span></div>`;
    });
    hit.addEventListener('pointerleave', () => {
      cross.setAttribute('opacity', '0'); dot.setAttribute('opacity', '0'); tip.hidden = true;
    });
  }

  document.getElementById('toggle-demo-stats-btn').addEventListener('click', () => { state.demoMode = !state.demoMode; renderDashboard(); });
  document.getElementById('empty-preview-demo-btn').addEventListener('click', () => { state.demoMode = true; renderDashboard(); });
  document.querySelectorAll('#range-tabs [role="tab"]').forEach((tab) => {
    tab.addEventListener('click', () => {
      state.range = tab.dataset.range;
      document.querySelectorAll('#range-tabs [role="tab"]').forEach((t) => t.setAttribute('aria-selected', String(t === tab)));
      if (state.statsEndpoint && !state.demoMode) fetchRealStats().catch((e) => toast(e.message, 'err'));
      else renderDashboard();
    });
  });

  /* ---------------- Render: Posts Table ---------------- */
  function encBadgeHtml(fmt) {
    if (fmt === 'v2') return '<span class="pill pill-accent">🔒 v2</span>';
    if (fmt === 'v1') return '<span class="pill pill-warn">v1 旧版</span>';
    return '<span class="pill pill-muted">未加密</span>';
  }

  function matchesFilter(p) {
    if (state.filter === 'published' && !p.published) return false;
    if (state.filter === 'hidden' && p.published) return false;
    if (state.filter === 'v2' && p.encFormat !== 'v2') return false;
    if (state.filter === 'v1' && p.encFormat !== 'v1') return false;
    if (state.filter === 'plain' && p.encFormat !== 'none') return false;
    if (state.filter === 'untagged' && p.tags.length > 0) return false;
    if (state.tag && !p.tags.includes(state.tag)) return false;
    if (state.search) {
      const blob = `${p.title} ${p.fileName} ${p.tags.join(' ')} ${p.date}`.toLowerCase();
      if (!blob.includes(state.search.toLowerCase())) return false;
    }
    return true;
  }

  function renderPostsView() {
    const counts = {
      all: state.posts.length,
      published: state.posts.filter((p) => p.published).length,
      hidden: state.posts.filter((p) => !p.published).length,
      v2: state.posts.filter((p) => p.encFormat === 'v2').length,
      v1: state.posts.filter((p) => p.encFormat === 'v1').length,
      plain: state.posts.filter((p) => p.encFormat === 'none').length,
      untagged: state.posts.filter((p) => p.tags.length === 0).length
    };
    const chips = [['all', '全部'], ['published', '已公开'], ['hidden', '已隐藏'], ['v2', 'v2 加密'], ['v1', 'v1 旧版'], ['plain', '未加密'], ['untagged', '无标签']];
    document.getElementById('post-filter-chips').innerHTML = chips.map(([k, label]) =>
      `<button type="button" class="filter-chip" data-filter="${k}" aria-pressed="${state.filter === k}"><span>${label}</span><span class="count">${counts[k]}</span></button>`
    ).join('');
    document.querySelectorAll('#post-filter-chips .filter-chip').forEach((c) => {
      c.addEventListener('click', () => { state.filter = c.dataset.filter; renderPostsView(); });
    });

    const tagSelect = document.getElementById('post-tag-select');
    const tags = [...new Set(state.posts.flatMap((p) => p.tags))].sort();
    tagSelect.innerHTML = '<option value="">全部标签</option>' + tags.map((t) => `<option value="${esc(t)}"${state.tag === t ? ' selected' : ''}>#${esc(t)}</option>`).join('');

    const filtered = state.posts.filter(matchesFilter);
    const factor = state.sort.dir === 'ascending' ? 1 : -1;
    filtered.sort((a, b) => {
      const col = state.sort.col;
      if (col === 'views') return factor * ((pageMetricsFor(a)?.views || 0) - (pageMetricsFor(b)?.views || 0));
      if (col === 'unlockRate') {
        const ma = pageMetricsFor(a); const mb = pageMetricsFor(b);
        const ra = ma && ma.views ? ma.unlocks / ma.views : 0;
        const rb = mb && mb.views ? mb.unlocks / mb.views : 0;
        return factor * (ra - rb);
      }
      return factor * collator.compare(a[col], b[col]);
    });

    const maxV = Math.max(1, ...state.posts.map((p) => pageMetricsFor(p)?.views || 0));
    const tbody = document.getElementById('posts-tbody');
    document.getElementById('posts-empty').hidden = filtered.length > 0;

    tbody.innerHTML = filtered.map((p) => {
      const m = pageMetricsFor(p);
      const pvText = m ? fmtNum(m.views) : '—';
      const rateText = m && m.views ? `${Math.round((m.unlocks / m.views) * 100)}%` : '—';
      const sel = state.selected.has(p.fileName);
      const isPending = state.pendingPostUpdates.has(p.fileName);
      return `
        <tr data-file="${esc(p.fileName)}" class="${sel ? 'is-selected' : ''}">
          <td data-label="选择">
            <input type="checkbox" class="row-check row-sel" data-file="${esc(p.fileName)}"${sel ? ' checked' : ''} aria-label="选择 ${esc(p.title)}">
          </td>
          <th scope="row">
            <a class="post-cell-title" href="./index.html?edit=${encodeURIComponent(p.fileName)}">${esc(p.title)}</a>
            <div class="post-cell-meta">
              <span class="mono">${esc(p.fileName.replace(/\.md$/, ''))}</span>
              ${isPending ? '<span class="pill pill-accent" style="padding:0 6px;font-size:10px;">待推送</span>' : ''}
              ${p.tags.map((t) => `<span class="tag-dot">#${esc(t)}</span>`).join('')}
            </div>
          </th>
          <td data-label="可见状态">
            <label class="switch-label">
              <input type="checkbox" class="proto-switch pub-toggle" data-file="${esc(p.fileName)}"${p.published ? ' checked' : ''} aria-label="切换 ${esc(p.title)} 的公开状态">
              <span class="${p.published ? '' : 'muted'}">${p.published ? '公开' : '隐藏'}</span>
            </label>
          </td>
          <td data-label="加密保护">
            <button type="button" data-crypto="${esc(p.fileName)}" title="${p.encFormat === 'v1' ? '旧版 v1 按约定暂不动' : '点击管理 Web Crypto v2 加密'}">${encBadgeHtml(p.encFormat)}</button>
          </td>
          <td data-label="日期" class="mono muted" style="white-space:nowrap;">${esc(p.date)}</td>
          <td data-label="浏览量 PV">
            <div class="mini-bar">
              <span class="mono" style="min-inline-size:32px;">${pvText}</span>
              ${m ? `<div class="bar-track"><div class="bar-fill" style="inline-size:${(m.views / maxV) * 100}%;"></div></div>` : ''}
            </div>
          </td>
          <td data-label="解锁率" class="mono muted">${rateText}</td>
          <td data-label="操作" style="text-align:end;white-space:nowrap;">
            <a class="btn btn-secondary btn-sm" href="./index.html?edit=${encodeURIComponent(p.fileName)}">编辑</a>
          </td>
        </tr>
      `;
    }).join('');

    tbody.querySelectorAll('.proto-switch').forEach(applySwitchStyle);
    tbody.querySelectorAll('.pub-toggle').forEach((chk) => {
      chk.addEventListener('change', async () => {
        const p = state.posts.find((x) => x.fileName === chk.dataset.file);
        if (!p) return;
        p.published = chk.checked;
        p.raw = rewritePublishedFlag(p.raw, !p.published);
        p.fields.published = p.published ? undefined : 'false';
        state.pendingPostUpdates.set(p.fileName, {
          desc: `${p.published ? '公开' : '隐藏'}《${p.title}》`,
          markdown: p.raw
        });
        renderAll();
        try { await queueOrPush(`${p.published ? '公开' : '隐藏'}《${p.title}》`); }
        catch (err) { toast(err.message, 'err'); }
      });
    });
    tbody.querySelectorAll('[data-crypto]').forEach((b) => {
      b.addEventListener('click', () => openCryptoDialog([b.dataset.crypto]));
    });
    tbody.querySelectorAll('.row-sel').forEach((chk) => {
      chk.addEventListener('change', () => {
        if (chk.checked) state.selected.add(chk.dataset.file);
        else state.selected.delete(chk.dataset.file);
        chk.closest('tr').classList.toggle('is-selected', chk.checked);
        updateBatchBar();
      });
    });

    const selectAll = document.getElementById('select-all-posts');
    selectAll.checked = filtered.length > 0 && filtered.every((p) => state.selected.has(p.fileName));
    updateBatchBar();
  }

  function updateBatchBar() {
    document.getElementById('batch-count').textContent = String(state.selected.size);
    document.getElementById('batch-bar').hidden = state.selected.size === 0;
  }

  document.getElementById('post-search-input').addEventListener('input', (e) => { state.search = e.target.value.trim(); renderPostsView(); });
  document.getElementById('post-tag-select').addEventListener('change', (e) => { state.tag = e.target.value; renderPostsView(); });
  document.getElementById('select-all-posts').addEventListener('change', (e) => {
    state.posts.filter(matchesFilter).forEach((p) => e.target.checked ? state.selected.add(p.fileName) : state.selected.delete(p.fileName));
    renderPostsView();
  });

  const postsTable = document.getElementById('posts-table');
  function handleSort(button) {
    const th = button.closest('th');
    const col = button.dataset.sortCol;
    const dir = th.getAttribute('aria-sort') === 'ascending' ? 'descending' : 'ascending';
    for (const h of postsTable.tHead.rows[0].cells) h.removeAttribute('aria-sort');
    th.setAttribute('aria-sort', dir);
    state.sort = { col, dir };
    const sel = document.getElementById('post-sort-select');
    if (sel && [...sel.options].some((o) => o.value === `${col}:${dir}`)) sel.value = `${col}:${dir}`;
    renderPostsView();
    document.getElementById('sort-status').textContent = `已按${button.textContent.trim()}${dir === 'ascending' ? '升序' : '降序'}排列`;
  }
  postsTable.addEventListener('command', (e) => { if (e.command === '--sort') handleSort(e.source); });
  if (!('commandForElement' in HTMLButtonElement.prototype)) {
    postsTable.querySelectorAll('button[command="--sort"]').forEach((btn) => btn.addEventListener('click', () => handleSort(btn)));
  }
  document.getElementById('post-sort-select').addEventListener('change', (e) => {
    const [col, dir] = e.target.value.split(':');
    state.sort = { col, dir };
    for (const h of postsTable.tHead.rows[0].cells) h.removeAttribute('aria-sort');
    const btn = postsTable.querySelector(`button[data-sort-col="${col}"]`);
    if (btn) btn.closest('th').setAttribute('aria-sort', dir);
    renderPostsView();
  });

  async function batchSetVisibility(hidden) {
    const targets = state.posts.filter((p) => state.selected.has(p.fileName) && p.published === hidden);
    if (!targets.length) { toast('所选文章已处于目标状态'); return; }
    targets.forEach((p) => {
      p.published = !hidden;
      p.raw = rewritePublishedFlag(p.raw, hidden);
      p.fields.published = hidden ? 'false' : undefined;
      state.pendingPostUpdates.set(p.fileName, {
        desc: `${hidden ? '隐藏' : '公开'}《${p.title}》`,
        markdown: p.raw
      });
    });
    state.selected.clear();
    renderAll();
    try { await queueOrPush(`批量${hidden ? '隐藏' : '公开'} ${targets.length} 篇文章`); }
    catch (err) { toast(err.message, 'err'); }
  }
  document.getElementById('batch-publish-btn').addEventListener('click', () => batchSetVisibility(false));
  document.getElementById('batch-hide-btn').addEventListener('click', () => batchSetVisibility(true));
  document.getElementById('batch-encrypt-btn').addEventListener('click', () => {
    if (state.selected.size) openCryptoDialog([...state.selected]);
  });
  document.getElementById('batch-export-btn').addEventListener('click', () => {
    const rows = state.posts.filter((p) => state.selected.has(p.fileName)).map((p) => ({
      fileName: p.fileName, title: p.title, date: p.date, published: p.published, encFormat: p.encFormat, tags: p.tags
    }));
    const blob = new Blob([JSON.stringify(rows, null, 2)], { type: 'application/json' });
    const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: 'posts-manifest.json' });
    a.click();
    URL.revokeObjectURL(a.href);
    toast(`已导出 ${rows.length} 篇文章元数据`);
  });
  document.getElementById('batch-clear-btn').addEventListener('click', () => { state.selected.clear(); renderPostsView(); });

  /* ---------------- Render: Security View ---------------- */
  function renderSecurityView() {
    const v2 = state.posts.filter((p) => p.encFormat === 'v2').length;
    const v1 = state.posts.filter((p) => p.encFormat === 'v1').length;
    const plain = state.posts.filter((p) => p.encFormat === 'none').length;

    document.getElementById('security-kpi-grid').innerHTML = `
      <div class="kpi-card"><div class="kpi-label">Web Crypto v2</div><div class="kpi-val" style="color:var(--accent);">${v2}</div><div class="kpi-meta">AES-256-GCM · 200k PBKDF2</div></div>
      <div class="kpi-card"><div class="kpi-label">旧版 v1 (CryptoJS)</div><div class="kpi-val" style="color:${v1 ? 'var(--warn)' : 'var(--ok)'};">${v1}</div><div class="kpi-meta">${v1 ? '按当前约定暂保持不动' : '无旧版密文'}</div></div>
      <div class="kpi-card"><div class="kpi-label">明文未加密</div><div class="kpi-val">${plain}</div><div class="kpi-meta">${plain ? '可随时一键上锁' : '全站均已加密保护'}</div></div>
    `;
    const banner = document.getElementById('v1-info-banner');
    banner.hidden = v1 === 0;
    document.getElementById('v1-banner-count').textContent = String(v1);

    document.getElementById('security-tbody').innerHTML = state.posts.map((p) => `
      <tr>
        <th scope="row" style="font-weight:600;color:var(--ink-primary);">${esc(p.title)}<div class="small faint mono">${esc(p.fileName)}</div></th>
        <td data-label="加密格式">${encBadgeHtml(p.encFormat)}</td>
        <td data-label="摘要保护">${p.encFormat !== 'none' ? (p.hasEncExcerpt ? '<span class="pill pill-ok">已加密</span>' : '<span class="pill pill-muted">为空</span>') : '<span class="pill pill-muted">—</span>'}</td>
        <td data-label="可见性"><span class="pill ${p.published ? 'pill-ok' : 'pill-muted'}">${p.published ? '公开' : '隐藏'}</span></td>
        <td data-label="操作" style="text-align:end;">
          ${p.encFormat === 'v1'
            ? '<span class="small muted">已保留原样</span>'
            : `<button type="button" class="btn btn-secondary btn-sm" data-sec-crypto="${esc(p.fileName)}">${p.encFormat === 'v2' ? '改密 / 解锁' : 'v2 上锁'}</button>`}
        </td>
      </tr>
    `).join('');
    document.querySelectorAll('[data-sec-crypto]').forEach((b) => b.addEventListener('click', () => openCryptoDialog([b.dataset.secCrypto])));
  }
  document.getElementById('rotate-all-v2-btn').addEventListener('click', () => {
    const list = state.posts.filter((p) => p.encFormat === 'v2').map((p) => p.fileName);
    if (list.length) openCryptoDialog(list);
    else toast('当前没有 v2 加密文章', 'warn');
  });

  /* ---------------- Real Web Crypto v2 Dialog ---------------- */
  const cryptoDialog = document.getElementById('crypto-dialog');
  const oldPwd = document.getElementById('crypto-old-pwd');
  const newPwd = document.getElementById('crypto-new-pwd');
  const confirmPwd = document.getElementById('crypto-confirm-pwd');
  const cryptoErr = document.getElementById('crypto-err');
  const cryptoProgress = document.getElementById('crypto-progress');

  newPwd.addEventListener('input', () => {
    const v = newPwd.value;
    let score = 0;
    if (v.length >= 6) score += 25;
    if (v.length >= 10) score += 25;
    if (/[A-Z]/.test(v) && /[a-z]/.test(v)) score += 25;
    if (/[0-9]/.test(v) || /[^A-Za-z0-9]/.test(v)) score += 25;
    const fill = document.getElementById('crypto-strength-fill');
    fill.style.inlineSize = score + '%';
    fill.style.background = score >= 75 ? 'var(--ok)' : score >= 50 ? 'var(--warn)' : 'var(--danger)';
  });

  function openCryptoDialog(fileList) {
    // Safety rule: skip v1 posts per user request
    const v1Skipped = [];
    const eligible = [];
    for (const f of fileList) {
      const p = state.posts.find((x) => x.fileName === f);
      if (!p) continue;
      if (p.encFormat === 'v1') v1Skipped.push(p.title);
      else eligible.push(p);
    }
    if (!eligible.length) {
      toast('所选为旧版 v1 文章，已按约定保持不动', 'warn');
      return;
    }
    if (v1Skipped.length) toast(`已自动跳过 ${v1Skipped.length} 篇旧版 v1 文章`, 'warn');

    state.cryptoTargets = eligible.map((p) => p.fileName);
    const hasV2 = eligible.some((p) => p.encFormat === 'v2');
    document.getElementById('crypto-target-count').textContent = String(eligible.length);
    document.getElementById('crypto-target-list').innerHTML = eligible.map((p) => `<div>• ${esc(p.title)} <span class="faint">(${p.encFormat})</span></div>`).join('');
    document.getElementById('crypto-old-wrap').hidden = !hasV2;
    document.getElementById('crypto-unlock-btn').hidden = !(eligible.length === 1 && eligible[0].encFormat === 'v2');
    oldPwd.value = ''; newPwd.value = ''; confirmPwd.value = '';
    document.getElementById('crypto-strength-fill').style.inlineSize = '0%';
    cryptoErr.hidden = true;
    cryptoProgress.hidden = true;
    cryptoDialog.showModal();
  }

  cryptoDialog.addEventListener('close', () => {
    oldPwd.value = ''; newPwd.value = ''; confirmPwd.value = '';
  });

  document.getElementById('crypto-apply-btn').addEventListener('click', async () => {
    const applyBtn = document.getElementById('crypto-apply-btn');
    cryptoErr.hidden = true;
    const np = newPwd.value.trim();
    const cp = confirmPwd.value.trim();
    const op = oldPwd.value.trim();
    if (!window.PostCrypto) { cryptoErr.textContent = 'Web Crypto 组件未加载。'; cryptoErr.hidden = false; return; }
    if (!np) { cryptoErr.textContent = '请输入新密码。'; cryptoErr.hidden = false; return; }
    if (np !== cp) { cryptoErr.textContent = '两次输入的新密码不一致。'; cryptoErr.hidden = false; return; }

    const targets = state.posts.filter((p) => state.cryptoTargets.includes(p.fileName));
    if (targets.some((p) => p.encFormat === 'v2') && !op) {
      cryptoErr.textContent = '包含已加密 v2 文章，请输入原密码以解密验证。';
      cryptoErr.hidden = false;
      return;
    }

    applyBtn.disabled = true;
    cryptoProgress.hidden = false;
    let okCount = 0;
    const skipped = [];

    try {
      for (const p of targets) {
        cryptoProgress.textContent = `正在处理 (${okCount + skipped.length + 1}/${targets.length})：${p.title}…`;
        let plainBody = p.body;
        let plainExcerpt = p.encFormat === 'none' ? (p.excerpt || '') : '';

        if (p.encFormat === 'v2') {
          try {
            const dec = await window.PostCrypto.decrypt(p.encData, op);
            if (!dec.startsWith(ENCRYPTED_SIG + '\n')) throw new Error('签名不匹配');
            plainBody = dec.slice((ENCRYPTED_SIG + '\n').length);
            if (p.encExcerpt) {
              const decEx = await window.PostCrypto.decrypt(p.encExcerpt, op);
              if (decEx.startsWith(ENCRYPTED_SIG + '\n')) plainExcerpt = decEx.slice((ENCRYPTED_SIG + '\n').length);
            }
          } catch {
            skipped.push(p.title);
            continue;
          }
        }

        const newCipher = await window.PostCrypto.encrypt(`${ENCRYPTED_SIG}\n${plainBody}`, np);
        const verifyBody = await window.PostCrypto.decrypt(newCipher, np);
        if (verifyBody !== `${ENCRYPTED_SIG}\n${plainBody}`) throw new Error(`${p.fileName} 回环验证失败`);

        let newEncEx = '';
        if (plainExcerpt) {
          newEncEx = await window.PostCrypto.encrypt(`${ENCRYPTED_SIG}\n${plainExcerpt}`, np);
          const verifyEx = await window.PostCrypto.decrypt(newEncEx, np);
          if (verifyEx !== `${ENCRYPTED_SIG}\n${plainExcerpt}`) throw new Error(`${p.fileName} 摘要回环验证失败`);
        }

        const newFields = {
          encrypted: 'true',
          encrypted_data: newCipher,
          encrypted_excerpt: newEncEx || undefined,
          excerpt: LOCKED_EXCERPT,
          published: p.published ? undefined : 'false'
        };
        const updatedMd = buildPostMarkdownFromFields(p, { fields: newFields, body: LOCKED_BODY });
        const reparsed = parsePostDocument(p.fileName, updatedMd);
        Object.assign(p, reparsed);
        state.pendingPostUpdates.set(p.fileName, { desc: `v2 加密/改密《${p.title}》`, markdown: updatedMd });
        okCount++;
      }

      if (okCount === 0) {
        cryptoErr.textContent = '原密码验证未通过，未修改任何文章。';
        cryptoErr.hidden = false;
      } else {
        cryptoDialog.close();
        state.selected.clear();
        renderAll();
        if (skipped.length) toast(`已完成 ${okCount} 篇；跳过 ${skipped.length} 篇（原密码不匹配）`, 'warn');
        await queueOrPush(`v2 加密/改密 ${okCount} 篇文章`);
      }
    } catch (err) {
      cryptoErr.textContent = err.message || String(err);
      cryptoErr.hidden = false;
    } finally {
      applyBtn.disabled = false;
      cryptoProgress.hidden = true;
    }
  });

  document.getElementById('crypto-unlock-btn').addEventListener('click', async () => {
    const p = state.posts.find((x) => x.fileName === state.cryptoTargets[0]);
    if (!p || p.encFormat !== 'v2') return;
    const op = oldPwd.value.trim();
    if (!op) { cryptoErr.textContent = '请先输入原密码以解密移除锁。'; cryptoErr.hidden = false; return; }
    try {
      const dec = await window.PostCrypto.decrypt(p.encData, op);
      if (!dec.startsWith(ENCRYPTED_SIG + '\n')) throw new Error('密码错误或密文损坏');
      const plainBody = dec.slice((ENCRYPTED_SIG + '\n').length);
      let plainExcerpt = '';
      if (p.encExcerpt) {
        const decEx = await window.PostCrypto.decrypt(p.encExcerpt, op);
        if (decEx.startsWith(ENCRYPTED_SIG + '\n')) plainExcerpt = decEx.slice((ENCRYPTED_SIG + '\n').length);
      }
      const updatedMd = buildPostMarkdownFromFields(p, {
        fields: { encrypted: '', encrypted_data: '', encrypted_excerpt: '', excerpt: plainExcerpt, published: p.published ? undefined : 'false' },
        body: plainBody
      });
      Object.assign(p, parsePostDocument(p.fileName, updatedMd));
      state.pendingPostUpdates.set(p.fileName, { desc: `移除加密锁《${p.title}》`, markdown: updatedMd });
      cryptoDialog.close();
      renderAll();
      await queueOrPush(`移除《${p.title}》加密锁`);
    } catch (err) {
      cryptoErr.textContent = '解密失败，请确认原密码是否正确。';
      cryptoErr.hidden = false;
    }
  });

  /* ---------------- Staging Review Dialog ---------------- */
  const commitDialog = document.getElementById('commit-dialog');
  document.getElementById('staging-undo-btn').addEventListener('click', () => undoAllChanges().catch((e) => toast(e.message, 'err')));
  document.getElementById('staging-review-btn').addEventListener('click', () => {
    const items = pendingItemsList();
    document.getElementById('commit-diff-list').innerHTML = items.map((c) => `
      <div class="diff-item">
        <div><strong style="color:var(--ink-primary);">${esc(c.desc)}</strong><div class="small faint mono">${esc(c.path)}</div></div>
        <span class="pill pill-accent">待提交</span>
      </div>
    `).join('');
    document.getElementById('commit-msg-input').value = `chore(admin): apply ${items.length} updates`;
    document.getElementById('commit-err').hidden = true;
    commitDialog.showModal();
  });
  document.getElementById('commit-clear-btn').addEventListener('click', () => {
    commitDialog.close();
    undoAllChanges().catch((e) => toast(e.message, 'err'));
  });
  document.getElementById('commit-push-btn').addEventListener('click', async () => {
    const btn = document.getElementById('commit-push-btn');
    const errEl = document.getElementById('commit-err');
    errEl.hidden = true;
    btn.disabled = true;
    btn.textContent = '正在推送…';
    try {
      await executeCommitPush(document.getElementById('commit-msg-input').value.trim() || 'chore(admin): batch update');
      commitDialog.close();
    } catch (err) {
      errEl.textContent = err.message || String(err);
      errEl.hidden = false;
    } finally {
      btn.disabled = false;
      btn.textContent = '合并提交并推送';
    }
  });

  /* ---------------- Settings ---------------- */
  function syncSettingsUI() {
    const closed = Boolean(state.siteConfig.site_closed);
    document.getElementById('site-closed-switch').checked = closed;
    document.getElementById('setting-site-label').textContent = closed ? '站点当前处于维护关闭状态' : '博客当前对外开放';
    document.getElementById('sidebar-site-status').textContent = closed ? '站点维护中' : '站点已开放';
    document.getElementById('sidebar-site-dot').classList.toggle('closed', closed);
    document.getElementById('site-closed-msg').value = state.siteConfig.site_closed_message || 'This site is temporarily closed.';
    document.getElementById('cfg-analytics-endpoint').value = state.siteConfig.analytics_endpoint || '';
    document.getElementById('commit-strategy-select').value = state.strategy;
    document.getElementById('setting-gh-token').value = state.githubToken;
    document.getElementById('stats-endpoint-input').value = state.statsEndpoint;
    document.getElementById('stats-token-input').value = state.statsToken;
    const statsTokenInput = document.getElementById('stats-token-input');
    const statsMsg = document.getElementById('stats-test-msg');
    if (state.engine === 'local' && state.statsTokenConfigured && !state.statsToken) {
      statsTokenInput.placeholder = '已使用本地安全配置（tmp/stats-local.json），留空即可';
      if (statsMsg && !statsMsg.textContent) {
        statsMsg.textContent = '✓ 已自动从本地 tmp/stats-local.json 读取统计密钥，总览看板可直接连接。';
        statsMsg.style.color = 'var(--ok)';
      }
    } else {
      statsTokenInput.placeholder = '仅保存在当前浏览器 localStorage';
    }
  }

  function queueSiteConfigPatch(patch, desc) {
    state.siteConfig = { ...state.siteConfig, ...patch };
    state.pendingSiteConfig = { ...(state.pendingSiteConfig || {}), ...patch };
    syncSettingsUI();
    renderDashboard();
    queueOrPush(desc).catch((e) => toast(e.message, 'err'));
  }

  document.getElementById('site-closed-switch').addEventListener('change', (e) => {
    queueSiteConfigPatch({ site_closed: e.target.checked }, e.target.checked ? '开启站点维护关闭' : '重新开放个人博客');
  });
  document.getElementById('site-closed-msg').addEventListener('change', (e) => {
    queueSiteConfigPatch({ site_closed_message: e.target.value.trim() }, '更新维护公告文案');
  });
  document.getElementById('cfg-analytics-endpoint').addEventListener('change', (e) => {
    const val = e.target.value.trim().replace(/\/+$/, '');
    if (val && !val.startsWith('https://')) { toast('统计上报端点必须以 https:// 开头', 'err'); return; }
    queueSiteConfigPatch({ analytics_endpoint: val }, '更新 _config.yml 统计端点');
  });
  document.getElementById('commit-strategy-select').addEventListener('change', (e) => {
    state.strategy = e.target.value;
    localStorage.setItem(STRATEGY_KEY, state.strategy);
    toast(state.strategy === 'queue' ? '已切换为：待推送队列合并提交' : '已切换为：每次操作立即推送');
  });
  document.querySelectorAll('input[name="engine"]').forEach((r) => {
    r.addEventListener('change', () => {
      if (!r.checked) return;
      state.engine = r.value;
      localStorage.setItem(ENGINE_STORAGE_KEY, r.value);
      updateEngineUI();
      loadRepositoryData().catch((e) => toast(e.message, 'err'));
    });
  });

  function saveGhToken(tok) {
    state.githubToken = tok.trim();
    if (state.githubToken) localStorage.setItem(GH_TOKEN_KEY, state.githubToken);
    else localStorage.removeItem(GH_TOKEN_KEY);
    updateEngineUI();
    syncSettingsUI();
    loadRepositoryData().then(() => toast('已同步仓库数据')).catch((e) => toast(e.message, 'err'));
  }
  document.getElementById('save-gh-token-btn').addEventListener('click', () => saveGhToken(document.getElementById('setting-gh-token').value));
  document.getElementById('clear-gh-token-btn').addEventListener('click', () => saveGhToken(''));
  document.getElementById('banner-token-save-btn').addEventListener('click', () => saveGhToken(document.getElementById('banner-token-input').value));

  document.getElementById('save-stats-cfg-btn').addEventListener('click', async () => {
    const ep = document.getElementById('stats-endpoint-input').value.trim().replace(/\/+$/, '');
    const tk = document.getElementById('stats-token-input').value.trim();
    state.statsEndpoint = ep;
    state.statsToken = tk;
    localStorage.setItem(STATS_ENDPOINT_KEY, ep);
    localStorage.setItem(STATS_TOKEN_KEY, tk);
    if (!ep) { state.statsData = null; renderDashboard(); toast('已清空统计端点'); return; }
    try { await fetchRealStats(); toast('已成功拉取真实统计数据'); }
    catch (err) { toast(`拉取失败：${err.message}`, 'err'); }
  });

  document.getElementById('test-stats-btn').addEventListener('click', async () => {
    const msg = document.getElementById('stats-test-msg');
    const ep = document.getElementById('stats-endpoint-input').value.trim().replace(/\/+$/, '');
    if (!ep) { msg.textContent = '请先填写 Worker 端点 URL。'; msg.style.color = 'var(--warn)'; return; }
    msg.textContent = '正在探测 /api/health…';
    msg.style.color = 'var(--ink-muted)';
    try {
      const url = state.engine === 'local'
        ? `/api/stats/proxy?endpoint=${encodeURIComponent(ep)}&mode=health`
        : `${ep}/api/health`;
      const headers = state.engine === 'local' ? { 'X-Post-Composer-Token': state.requestToken } : {};
      const resp = await fetch(url, { headers });
      const data = await resp.json();
      if (!resp.ok || !data.ok) throw new Error(data.message || `HTTP ${resp.status}`);
      msg.textContent = `✓ 连通成功（${data.service || 'ok'} · ${data.date || ''}）`;
      msg.style.color = 'var(--ok)';
    } catch (err) {
      msg.textContent = `✗ 连通失败：${err.message}`;
      msg.style.color = 'var(--danger)';
    }
  });

  document.getElementById('export-csv-btn').addEventListener('click', () => {
    const rows = [['fileName', 'title', 'date', 'published', 'encryption', 'views', 'uniques', 'unlocks'].join(',')];
    state.posts.forEach((p) => {
      const m = pageMetricsFor(p) || { views: 0, uniques: 0, unlocks: 0 };
      rows.push([p.fileName, `"${p.title.replace(/"/g, '""')}"`, p.date, p.published, p.encFormat, m.views, m.uniques, m.unlocks].join(','));
    });
    const blob = new Blob(['\uFEFF' + rows.join('\n')], { type: 'text/csv;charset=utf-8' });
    const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: 'craig-blog-posts.csv' });
    a.click();
    URL.revokeObjectURL(a.href);
    toast('已导出文章与统计 CSV');
  });

  document.getElementById('refresh-btn').addEventListener('click', () => {
    loadRepositoryData().then(() => toast('已刷新最新仓库数据')).catch((e) => toast(e.message, 'err'));
  });

  function renderAll() {
    renderDashboard();
    renderPostsView();
    renderSecurityView();
    updateStagingUI();
  }

  /* ---------------- Boot ---------------- */
  (async () => {
    await detectEngine();
    try {
      await loadRepositoryData();
    } catch (err) {
      toast(`加载失败：${err.message}`, 'err');
      renderAll();
    }
  })();
})();
