/* ============================================================================
   ui.js — UI 优化第一阶段：深色三档、答题音效/震动、底栏指示条、骨架屏 HTML。
   主题模式存 localStorage vietchinese.theme（auto/light/dark，默认 auto）；
   <head> 内联脚本在 CSS 前已把 data-theme-mode 写到 <html> 防闪烁。
   ============================================================================ */
(function (global) {
  'use strict';
  var THEME_KEY = 'vietchinese.theme';
  var SOUND_KEY = 'vietchinese.soundFx';

  function themeMode() {
    try {
      var m = localStorage.getItem(THEME_KEY);
      return (m === 'light' || m === 'dark') ? m : 'auto';
    } catch (e) { return 'auto'; }
  }
  function applyTheme(mode) {
    document.documentElement.setAttribute('data-theme-mode', mode);
    var dark = mode === 'dark' ||
      (mode === 'auto' && global.matchMedia &&
       global.matchMedia('(prefers-color-scheme: dark)').matches);
    document.querySelectorAll('meta[name="theme-color"]').forEach(function (m) {
      m.setAttribute('content', dark ? '#e07363' : '#b44334');
    });
    document.querySelectorAll('[data-theme-set]').forEach(function (b) {
      b.classList.toggle('on', b.dataset.themeSet === mode);
      b.setAttribute('aria-pressed', b.dataset.themeSet === mode ? 'true' : 'false');
    });
  }
  function setTheme(mode) {
    try { localStorage.setItem(THEME_KEY, mode); } catch (e) {}
    applyTheme(mode);
  }

  /* 答题音效：WebAudio 合成短音（答对上行双音 / 答错低音），默认开、音量小 */
  var audioCtx = null;
  function soundOn() {
    try { return localStorage.getItem(SOUND_KEY) !== '0'; } catch (e) { return true; }
  }
  function tone(freq, at, dur) {
    var o = audioCtx.createOscillator(), g = audioCtx.createGain();
    o.type = 'sine'; o.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(0.08, at + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    o.connect(g); g.connect(audioCtx.destination);
    o.start(at); o.stop(at + dur + 0.02);
  }
  function answerFx(ok) {
    if (navigator.vibrate) { try { navigator.vibrate(ok ? 10 : [10, 40, 10]); } catch (e) {} }
    if (!soundOn()) return;
    try {
      var AC = global.AudioContext || global.webkitAudioContext;
      if (!AC) return;
      if (!audioCtx) audioCtx = new AC();
      if (audioCtx.state === 'suspended') audioCtx.resume();
      var t = audioCtx.currentTime;
      if (ok) { tone(880, t, 0.12); tone(1318, t + 0.09, 0.16); }
      else { tone(220, t, 0.2); }
    } catch (e) {}
  }

  /* 骨架屏 HTML（懒加载分区共用） */
  function skeletonHtml(label) {
    var card = '<div class="sk-card"><div class="sk-line sk-w40"></div>' +
      '<div class="sk-line sk-w90"></div><div class="sk-line sk-w70"></div></div>';
    return '<div class="g-skeleton" role="status" aria-label="' +
      String(label || 'Đang tải…').replace(/"/g, '&quot;') + '">' +
      card + card + card + '</div>';
  }

  /* 底栏胶囊指示条：跟随 .nav-btn.active 滑动 */
  function initNavIndicator() {
    var nav = document.querySelector('.nav');
    if (!nav || nav.querySelector('.nav-indicator')) return;
    var ind = document.createElement('span');
    ind.className = 'nav-indicator';
    ind.setAttribute('aria-hidden', 'true');
    nav.insertBefore(ind, nav.firstChild);
    var lastKey = null;
    function move() {
      var act = nav.querySelector('.nav-btn.active');
      if (!act) {
        lastKey = null;
        if (ind.classList.contains('on')) ind.classList.remove('on');
        return;
      }
      var nr = nav.getBoundingClientRect(), br = act.getBoundingClientRect();
      var w = Math.max(44, br.width - 18);
      var x = br.left - nr.left + (br.width - w) / 2;
      // 纵向按按钮实际矩形：上下各留 2px，胶囊完整包裹图标+文字且不进安全区。
      // 原来只设 width/translateX，CSS 写死 height:30px，按钮约 50px 高，
      // 胶囊只渲染上半部分（微光截图反馈）。
      var y = br.top - nr.top + 2;
      var h = Math.max(30, br.height - 4);
      var key = (act.dataset.section || act.id || '') + '|' +
        Math.round(w) + '|' + Math.round(x) + '|' +
        Math.round(y) + '|' + Math.round(h);
      if (key === lastKey && ind.classList.contains('on')) return;
      lastKey = key;
      ind.style.width = w + 'px';
      ind.style.top = y + 'px';
      ind.style.height = h + 'px';
      ind.style.transform = 'translateX(' + x + 'px)';
      // 防自触发：ind 在 nav 子树内，无条件 classList.add('on') 会被
      // 下面的 MutationObserver 再次捕获 -> move -> add -> …微任务死循环卡死整页。
      // 只在状态真变化时改 class，observer 回调再过滤 ind 自身的 mutation。
      if (!ind.classList.contains('on')) ind.classList.add('on');
    }
    new MutationObserver(function (muts) {
      for (var i = 0; i < muts.length; i++) {
        if (muts[i].target !== ind) { move(); return; }
      }
    }).observe(nav,
      { attributes: true, attributeFilter: ['class'], subtree: true });
    global.addEventListener('resize', move);
    move();
  }

  function init() {
    applyTheme(themeMode());
    if (global.matchMedia) {
      var mq = global.matchMedia('(prefers-color-scheme: dark)');
      var onChange = function () { if (themeMode() === 'auto') applyTheme('auto'); };
      if (mq.addEventListener) mq.addEventListener('change', onChange);
      else if (mq.addListener) mq.addListener(onChange);
    }
    document.querySelectorAll('[data-theme-set]').forEach(function (b) {
      b.addEventListener('click', function () { setTheme(b.dataset.themeSet); });
    });
    var sw = document.getElementById('sound-fx-toggle');
    if (sw) {
      sw.checked = soundOn();
      sw.addEventListener('change', function () {
        try { localStorage.setItem(SOUND_KEY, sw.checked ? '1' : '0'); } catch (e) {}
        if (sw.checked) answerFx(true);
      });
    }
    initNavIndicator();
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else { init(); }

  global.UI = { setTheme: setTheme, themeMode: themeMode,
                answerFx: answerFx, skeletonHtml: skeletonHtml };
})(window);
