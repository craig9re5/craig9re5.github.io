/**
 * Native Web Crypto API Post Encryption / Decryption (Zero Third-Party Dependencies)
 * - Format v2: "v2:" + Base64(salt[16] || iv[12] || AES-256-GCM ciphertext+tag)
 *   Key derivation: PBKDF2-HMAC-SHA256, 200,000 iterations
 * - Backward compatibility: Detects legacy CryptoJS "U2FsdGVkX1..." ciphertexts
 *   and lazy-loads crypto-js.min.js ONLY on demand when unlocking un-migrated v1 posts.
 */
(function (global) {
  'use strict';

  var V2_PREFIX = 'v2:';
  var SALT_BYTES = 16;
  var IV_BYTES = 12;
  var PBKDF2_ITERATIONS = 200000;
  var legacyLoaderPromise = null;

  function bytesToBase64(bytes) {
    var binary = '';
    var chunkSize = 0x8000;
    for (var i = 0; i < bytes.length; i += chunkSize) {
      binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunkSize));
    }
    return btoa(binary);
  }

  function base64ToBytes(base64) {
    var binary = atob(base64);
    var bytes = new Uint8Array(binary.length);
    for (var i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  }

  function ensureSubtle() {
    if (!global.crypto || !global.crypto.subtle) {
      throw new Error('当前环境不支持 Web Crypto API（请通过 HTTPS 或 localhost 访问）。');
    }
    return global.crypto.subtle;
  }

  async function deriveAesKey(password, salt, usages) {
    var subtle = ensureSubtle();
    var enc = new TextEncoder();
    var keyMaterial = await subtle.importKey(
      'raw',
      enc.encode(password),
      'PBKDF2',
      false,
      ['deriveKey']
    );
    return subtle.deriveKey(
      {
        name: 'PBKDF2',
        salt: salt,
        iterations: PBKDF2_ITERATIONS,
        hash: 'SHA-256'
      },
      keyMaterial,
      { name: 'AES-GCM', length: 256 },
      false,
      usages
    );
  }

  function isV2(ciphertext) {
    return typeof ciphertext === 'string' && ciphertext.indexOf(V2_PREFIX) === 0;
  }

  function isLegacy(ciphertext) {
    return typeof ciphertext === 'string' && ciphertext.indexOf('U2FsdGVkX1') === 0;
  }

  async function encrypt(plaintext, password) {
    var subtle = ensureSubtle();
    var salt = global.crypto.getRandomValues(new Uint8Array(SALT_BYTES));
    var iv = global.crypto.getRandomValues(new Uint8Array(IV_BYTES));
    var key = await deriveAesKey(password, salt, ['encrypt']);
    var encoded = new TextEncoder().encode(String(plaintext));
    var encryptedBuf = await subtle.encrypt({ name: 'AES-GCM', iv: iv }, key, encoded);
    var encryptedBytes = new Uint8Array(encryptedBuf);

    var combined = new Uint8Array(SALT_BYTES + IV_BYTES + encryptedBytes.length);
    combined.set(salt, 0);
    combined.set(iv, SALT_BYTES);
    combined.set(encryptedBytes, SALT_BYTES + IV_BYTES);
    return V2_PREFIX + bytesToBase64(combined);
  }

  function loadScriptOnce(url) {
    if (!url) return Promise.reject(new Error('缺少旧版解密组件路径。'));
    if (global.CryptoJS) return Promise.resolve(global.CryptoJS);
    if (legacyLoaderPromise) return legacyLoaderPromise;

    legacyLoaderPromise = new Promise(function (resolve, reject) {
      var script = document.createElement('script');
      script.src = url;
      script.async = true;
      script.onload = function () {
        if (global.CryptoJS) {
          resolve(global.CryptoJS);
        } else {
          legacyLoaderPromise = null;
          reject(new Error('旧版解密组件初始化失败。'));
        }
      };
      script.onerror = function () {
        legacyLoaderPromise = null;
        reject(new Error('旧版解密组件加载失败。'));
      };
      document.head.appendChild(script);
    });
    return legacyLoaderPromise;
  }

  async function decrypt(ciphertext, password, options) {
    if (!ciphertext || typeof ciphertext !== 'string') {
      throw new Error('密文为空或格式无效。');
    }

    if (isV2(ciphertext)) {
      var subtle = ensureSubtle();
      var raw = base64ToBytes(ciphertext.slice(V2_PREFIX.length));
      if (raw.length <= SALT_BYTES + IV_BYTES) {
        throw new Error('密文数据不完整。');
      }
      var salt = raw.subarray(0, SALT_BYTES);
      var iv = raw.subarray(SALT_BYTES, SALT_BYTES + IV_BYTES);
      var data = raw.subarray(SALT_BYTES + IV_BYTES);
      var key = await deriveAesKey(password, salt, ['decrypt']);
      var plainBuf = await subtle.decrypt({ name: 'AES-GCM', iv: iv }, key, data);
      return new TextDecoder().decode(plainBuf);
    }

    if (isLegacy(ciphertext)) {
      var legacyUrl = options && options.legacyScriptUrl;
      var cryptoJs = global.CryptoJS || (await loadScriptOnce(legacyUrl));
      var bytes = cryptoJs.AES.decrypt(ciphertext, password);
      var plain = bytes.toString(cryptoJs.enc.Utf8);
      if (!plain) {
        throw new Error('密码错误或旧版密文损坏。');
      }
      return plain;
    }

    throw new Error('不支持的密文格式。');
  }

  global.PostCrypto = {
    V2_PREFIX: V2_PREFIX,
    isV2: isV2,
    isLegacy: isLegacy,
    encrypt: encrypt,
    decrypt: decrypt
  };
})(window);
