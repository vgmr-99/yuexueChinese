/* ============================================================================
   wordlist.js — 自定义词单（MVP）
   ----------------------------------------------------------------------------
   - 存储：localStorage 'vietchinese.wordlists' = [{id, name, words:[hanzi...]}]
   - 入口 1：词卡弹窗「加入词单」→ 卡内展开选择面板（现有词单 + 新建）
   - 入口 2：设置页「我的词单」管理卡（展开看词 / 移除词 / 删除词单）
   - 词单只是收藏组织，不影响 SRS 复习逻辑
   ============================================================================ */
(function (global) {
  'use strict';

  var KEY = 'vietchinese.wordlists';

  function $(s) { return document.getElementById(s); }
  function t(key, fb) {
    var v = global.I18N && global.I18N.t ? global.I18N.t(key) : '';
    return (v && v !== key) ? v : fb;
  }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  /* ------------------------------------------------------------ 存储 */
  function all() {
    try {
      var raw = global.localStorage.getItem(KEY);
      var arr = raw ? JSON.parse(raw) : [];
      return Array.isArray(arr) ? arr : [];
    } catch (e) { return []; }
  }
  function save(list) {
    try { global.localStorage.setItem(KEY, JSON.stringify(list)); } catch (e) { /* 忽略 */ }
  }
  function byId(id) {
    return all().find(function (l) { return l.id === id; }) || null;
  }
  function uid() { return 'wl_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }

  function create(name) {
    var list = all();
    var l = { id: uid(), name: String(name || '').trim().slice(0, 30), words: [] };
    if (!l.name) return null;
    list.push(l);
    save(list);
    return l;
  }
  function addWord(id, word) {
    var list = all();
    var l = list.find(function (x) { return x.id === id; });
    if (!l) return false;
    if (l.words.indexOf(word) === -1) l.words.push(word);
    save(list);
    return true;
  }
  function removeWord(id, word) {
    var list = all();
    var l = list.find(function (x) { return x.id === id; });
    if (!l) return;
    l.words = l.words.filter(function (w) { return w !== word; });
    save(list);
  }
  function del(id) {
    save(all().filter(function (x) { return x.id !== id; }));
  }
  function listsOf(word) {
    return all().filter(function (l) { return l.words.indexOf(word) !== -1; });
  }

  /* ------------------------------------------------------------ 词卡面板 */
  function togglePanel() {
    var panel = $('vm-wl-panel');
    if (!panel) return;
    if (!panel.hidden) { panel.hidden = true; return; }
    var word = ($('vm-hanzi') || {}).textContent || '';
    word = word.trim();
    var inLists = {};
    listsOf(word).forEach(function (l) { inLists[l.id] = true; });
    panel.innerHTML = listsOf.length === 0 ? '' :
      all().map(function (l) {
        var has = !!inLists[l.id];
        return '<button class="vm-wl-item' + (has ? ' in' : '') + '" data-wlid="' + esc(l.id) + '" type="button">' +
          '<span>' + esc(l.name) + '</span><em>' + (has ? '✓' : '+') + '</em></button>';
      }).join('') +
      '<div class="vm-wl-new"><input id="vm-wl-name" maxlength="30" placeholder="' +
      esc(t('wlNewName', 'Tên danh sách mới')) + '">' +
      '<button id="vm-wl-create" type="button">' + esc(t('wlCreate', 'Tạo')) + '</button></div>';
    panel.hidden = false;

    panel.querySelectorAll('.vm-wl-item').forEach(function (b) {
      b.addEventListener('click', function () {
        var id = b.dataset.wlid;
        if (inLists[id]) {
          removeWord(id, word);
          b.classList.remove('in');
          b.querySelector('em').textContent = '+';
        } else {
          addWord(id, word);
          b.classList.add('in');
          b.querySelector('em').textContent = '✓';
        }
        renderManager();
      });
    });
    var createBtn = $('vm-wl-create');
    if (createBtn) createBtn.addEventListener('click', function () {
      var name = ($('vm-wl-name') || {}).value || '';
      var l = create(name);
      if (l) {
        addWord(l.id, word);
        togglePanel();          // 关
        togglePanel();          // 重开（刷新列表）
        renderManager();
      }
    });
  }

  /* ------------------------------------------------------------ 设置页管理 */
  function renderManager() {
    var box = $('wl-manager');
    if (!box) return;
    var lists = all();
    if (!lists.length) {
      box.innerHTML = '<p class="wl-empty">' + esc(t('wlEmpty',
        'Chưa có danh sách nào — mở thẻ từ và bấm「Thêm vào danh sách」.')) + '</p>';
      return;
    }
    box.innerHTML = lists.map(function (l) {
      var open = l.id === box.dataset.open;
      var html = '<div class="wl-item" data-wlid="' + esc(l.id) + '">' +
        '<button class="wl-head" type="button">' +
        '<strong>' + esc(l.name) + '</strong>' +
        '<span class="wl-count">' + l.words.length + ' ' + esc(t('wlWords', 'từ')) + '</span></button>' +
        '<button class="wl-del" type="button" aria-label="delete">✕</button>';
      if (open && l.words.length) {
        html += '<div class="wl-words">' + l.words.map(function (w) {
          return '<span class="wl-word">' + esc(w) +
            '<button class="wl-word-x" data-w="' + esc(w) + '" type="button">✕</button></span>';
        }).join('') + '</div>';
      }
      html += '</div>';
      return html;
    }).join('');

    box.querySelectorAll('.wl-head').forEach(function (b) {
      b.addEventListener('click', function () {
        var item = b.closest('.wl-item');
        box.dataset.open = box.dataset.open === item.dataset.wlid ? '' : item.dataset.wlid;
        renderManager();
      });
    });
    box.querySelectorAll('.wl-del').forEach(function (b) {
      b.addEventListener('click', function () {
        if (!global.confirm(t('wlDelConfirm', 'Xóa danh sách này?'))) return;
        del(b.closest('.wl-item').dataset.wlid);
        renderManager();
      });
    });
    box.querySelectorAll('.wl-word-x').forEach(function (b) {
      b.addEventListener('click', function () {
        removeWord(b.closest('.wl-item').dataset.wlid, b.dataset.w);
        renderManager();
      });
    });
  }

  /* ------------------------------------------------------------ 初始化 */
  function init() {
    var btn = $('vm-wl-btn');
    var panel = $('vm-wl-panel');
    if (btn && panel) {
      btn.addEventListener('click', togglePanel);
      // 换词时收起面板（与 translate.js 的重置逻辑一致）
      var hanzi = $('vm-hanzi');
      if (hanzi && global.MutationObserver) {
        new global.MutationObserver(function () {
          if (!panel.hidden) panel.hidden = true;
        }).observe(hanzi, { childList: true, characterData: true, subtree: true });
      }
    }
    renderManager();
  }

  global.WordList = {
    all: all, create: create, addWord: addWord,
    removeWord: removeWord, del: del, renderManager: renderManager
  };
  if (global.document.readyState === 'loading') {
    global.document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})(window);
