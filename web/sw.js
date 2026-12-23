/* 我爱学汉语 SW：壳+L1 预缓存（stale-while-revalidate），功能数据/音频运行时缓存。
   版本随 index.html 内容哈希变化，旧缓存自动清理。 */
var CACHE = 'yx-5537350a';
var AUDIO_CACHE = 'yx-audio-v1';
var PRECACHE = ["/", "/css/dashboard.css?v=c906e765", "/css/grammar.css?v=1e6ff6d9", "/css/refined.css?v=464c4190", "/css/style.css?v=e61cb5a6", "/css/ui.css?v=a45a368d", "/data/app-data-core.js?v=3ba2ffcd", "/data/app-data-l1.js?v=89fe75e0", "/fonts/nunito-400.woff2", "/fonts/nunito-700.woff2", "/fonts/nunito-800.woff2", "/images/apple-touch-icon.png?v=7369c765", "/images/favicon-32.png?v=ab4a13ab", "/images/icon-192.png", "/images/icon-512.png", "/images/logo-panda.png?v=915f8d70", "/index.html", "/js/app.js?v=c1297025", "/js/css-guard.js?v=b781378b", "/js/culture.js?v=fdedc981", "/js/dailyGoal.js?v=8d1514b1", "/js/data-loader.js?v=7cf22377", "/js/dialogues.js?v=fe6bc586", "/js/dictation.js?v=ebd83d12", "/js/grammar.js?v=8b0aa2c5", "/js/i18n.js?v=564127f9", "/js/pinyin.js?v=1eb73ffa", "/js/settings.js?v=280ab4eb", "/js/srs.js?v=ebc51eb7", "/js/store.js?v=24b9ce1a", "/js/strokeScore.js?v=73cfb867", "/js/ui.js?v=800dec56", "/js/wordlist.js?v=10a75e30", "/manifest.webmanifest"];

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) {
    return Promise.all(PRECACHE.map(function (u) {
      return c.add(u).catch(function () {});   // 单个失败不阻塞安装
    }));
  }).then(function () { return self.skipWaiting(); }));
});

self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.map(function (k) {
      if (k !== CACHE && k !== AUDIO_CACHE) return caches.delete(k);
    }));
  }).then(function () { return self.clients.claim(); }));
});

self.addEventListener('fetch', function (e) {
  var url = new URL(e.request.url);
  if (e.request.method !== 'GET') return;
  // 音频（同站 /audio/）：cache-first，播过的离线可播
  if (url.origin === location.origin && url.pathname.indexOf('/audio/') === 0) {
    e.respondWith(caches.open(AUDIO_CACHE).then(function (c) {
      return c.match(e.request).then(function (hit) {
        if (hit) return hit;
        return fetch(e.request).then(function (res) {
          if (res && res.ok) c.put(e.request, res.clone());
          return res;
        });
      });
    }));
    return;
  }
  if (url.origin !== location.origin) return;
  // 页面导航：network-first，离线回退缓存首页
  if (e.request.mode === 'navigate') {
    e.respondWith(fetch(e.request).catch(function () {
      return caches.match('/index.html');
    }));
    return;
  }
  // 静态资源（含懒加载功能数据）：stale-while-revalidate，运行时缓存
  e.respondWith(caches.open(CACHE).then(function (c) {
    return c.match(e.request, { ignoreSearch: false }).then(function (hit) {
      var net = fetch(e.request).then(function (res) {
        if (res && res.ok) c.put(e.request, res.clone());
        return res;
      }).catch(function () { return hit; });
      return hit || net;
    });
  }));
});
