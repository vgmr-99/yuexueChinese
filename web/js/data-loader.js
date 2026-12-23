/* ============================================================================
   data-loader.js — app-data 分片按需加载器
   ----------------------------------------------------------------------------
   配套 tools/split_appdata.py 生成的 app-data-core.js + app-data-l{1..6}.js。

   职责：
   1. app.js 启动前确保 HSK1 已加载（首屏只需要它）
   2. 用户切到某个等级时，按需注入该等级的 script
   3. 保持 window.APP_DATA.levels[lv] 接口与拆包前完全一致，app.js 零改动

   对外 API：
   - window.DataLoader.ensure(level, callback)   确保某等级已加载，回调
   - window.DataLoader.has(level)                是否已加载
   - window.DataLoader.loaded()                  已加载等级列表
   ============================================================================ */
(function (global) {
  'use strict';

  var LOADED = {};        // {'1': true, ...}
  var LOADING = {};       // {'2': [callbacks]}
  var VERSION = '';       // 从 core 的 script 标签 URL 取 ?v= 哈希

  function detectVersion() {
    var scripts = document.querySelectorAll('script[src*="app-data-core"]');
    if (!scripts.length) return '';
    var m = scripts[0].src.match(/[?&]v=([0-9a-f]+)/);
    return m ? m[1] : '';
  }

  function dataUrl(name) {
    if (!VERSION) VERSION = detectVersion();   // 延迟检测：core 的 script 标签在后面
    return 'data/' + name + (VERSION ? '.js?v=' + VERSION : '.js');
  }

  /** 已经在 DOM 里就认为已加载（core 内联了 l1 的情况） */
  function has(level) {
    return !!(global.APP_DATA && global.APP_DATA.levels && global.APP_DATA.levels[String(level)]);
  }

  function loaded() {
    return Object.keys(global.APP_DATA ? global.APP_DATA.levels : {});
  }

  /**
   * 确保某等级数据可用。
   * @param {number|string} level 1-6
   * @param {function} cb 回调 function(err)
   */
  function ensure(level, cb) {
    level = String(level);
    if (has(level)) { cb && cb(null); return; }

    if (LOADING[level]) {
      LOADING[level].push(cb);
      return;
    }

    LOADING[level] = [cb].filter(Boolean);
    var s = document.createElement('script');
    s.src = dataUrl('app-data-l' + level);
    s.charset = 'utf-8';
    s.onload = function () {
      var list = LOADING[level];
      delete LOADING[level];
      if (!has(level)) {
        var err = new Error('分片加载后仍无数据: level ' + level);
        list.forEach(function (f) { f(err); });
      } else {
        list.forEach(function (f) { f(null); });
      }
    };
    s.onerror = function () {
      var list = LOADING[level];
      delete LOADING[level];
      var err = new Error('分片加载失败: ' + s.src);
      list.forEach(function (f) { f(err); });
    };
    document.head.appendChild(s);
  }

  /** 后台静默加载剩余等级：首屏只用 HSK1，其余空闲时补齐，
   *  保证 allWords()/wordIndex() 等跨级功能拿到完整词表。 */
  function preloadRest() {
    ['2', '3', '4', '5', '6'].forEach(function (lv) {
      if (!has(lv)) ensure(lv, function () { /* 静默 */ });
    });
  }


  /* ---- 功能数据懒加载（优化3）：进对应功能才注入 script ---- */
  var SCRIPT_LOADING = {};
  function ensureScript(path, globalName, cb) {
    if (global[globalName]) { cb && cb(null); return; }
    if (SCRIPT_LOADING[path]) { SCRIPT_LOADING[path].push(cb); return; }
    SCRIPT_LOADING[path] = [cb].filter(Boolean);
    var v = (global.__LAZY_V__ || {})[path];
    var s = document.createElement('script');
    s.src = path + (v ? '?v=' + v : '');
    s.charset = 'utf-8';
    s.onload = function () {
      var list = SCRIPT_LOADING[path];
      delete SCRIPT_LOADING[path];
      var err = global[globalName] ? null : new Error('加载后仍无数据: ' + path);
      list.forEach(function (f) { f(err); });
    };
    s.onerror = function () {
      var list = SCRIPT_LOADING[path];
      delete SCRIPT_LOADING[path];
      list.forEach(function (f) { f(new Error('加载失败: ' + path)); });
    };
    document.head.appendChild(s);
  }

  global.DataLoader = {
    ensure: ensure,
    ensureScript: ensureScript,
    has: has,
    loaded: loaded,
    preloadRest: preloadRest,
    init: function () {
      VERSION = detectVersion();
      // 首屏渲染完成后再后台补齐，不阻塞首屏
      var start = function () {
        if (global.requestIdleCallback) global.requestIdleCallback(preloadRest, { timeout: 3000 });
        else setTimeout(preloadRest, 1500);
      };
      if (document.readyState === 'complete') start();
      else global.addEventListener('load', start);
    }
  };
  global.DataLoader.init();
})(window);
