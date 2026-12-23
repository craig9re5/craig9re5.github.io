/**
 * Lightweight Privacy-Friendly Blog Analytics Beacon (Zero Cookies, No PII)
 * - Enabled only when site.analytics_endpoint is configured in _config.yml.
 * - Respects Do Not Track (DNT) and skips localhost/webdriver traffic.
 * - Exposes window.__trackPostUnlock() for encrypted post unlock events.
 */
(function () {
  'use strict';

  var config = window.__siteAnalytics;
  if (!config || !config.endpoint) return;

  var endpoint = String(config.endpoint).replace(/\/+$/, '');
  var host = window.location.hostname;
  if (host === 'localhost' || host === '127.0.0.1' || host === '::1') return;
  if (navigator.webdriver) return;
  if (navigator.doNotTrack === '1' || window.doNotTrack === '1') return;

  function detectDevice() {
    var w = window.innerWidth || screen.width || 1280;
    if (w < 640) return 'mobile';
    if (w < 1024) return 'tablet';
    return 'desktop';
  }

  function extractReferrerHost() {
    if (!document.referrer) return 'direct';
    try {
      var refUrl = new URL(document.referrer);
      if (refUrl.hostname === host) return 'internal';
      return refUrl.hostname.replace(/^www\./, '').toLowerCase();
    } catch (e) {
      return 'direct';
    }
  }

  function send(type) {
    var payload = JSON.stringify({
      type: type,
      path: window.location.pathname || '/',
      ref: type === 'view' ? extractReferrerHost() : 'internal',
      device: detectDevice()
    });
    var url = endpoint + '/api/track';

    if (navigator.sendBeacon) {
      try {
        var blob = new Blob([payload], { type: 'application/json' });
        if (navigator.sendBeacon(url, blob)) return;
      } catch (e) {
        // Fallback to fetch below
      }
    }

    fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: payload,
      keepalive: true,
      mode: 'cors',
      credentials: 'omit'
    }).catch(function () {});
  }

  send('view');

  var unlockSent = false;
  window.__trackPostUnlock = function () {
    if (unlockSent) return;
    unlockSent = true;
    send('unlock');
  };
})();
