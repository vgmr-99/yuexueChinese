/* ============================================================================
   dialogues.js — 情景对话（方向 C：任务式）
   ----------------------------------------------------------------------------
   - 数据：data/dialogues.json（tools/build_dialogues.py 生成）
   - 列表 → 点开情景：任务头（目标+进度）→ 对话气泡流（a=对方 / me=学员）
     → 解锁句型卡 → 任务清单（点勾，进度条实时更新）
   - 朗读：点气泡调 speak()（无预生成音频时走系统 TTS 兜底）
   ============================================================================ */
(function (global) {
  'use strict';

  var DATA = null;
  var current = null;      // 当前打开的情景
  var taskState = {};      // {did: [bool,...]}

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
  function speak(text, opts) {
    if (global.appSpeak) global.appSpeak(text, opts);
  }

  function sectionActive(id) {
    var s = document.getElementById(id);
    return !!(s && s.classList.contains('active'));
  }
  function load(cb) {
    if (window.DIALOGUES_DATA) { DATA = window.DIALOGUES_DATA; cb(null, DATA); return; }
    global.DataLoader.ensureScript('data/dialogues-data.js', 'DIALOGUES_DATA', function (err) {
      if (!err) DATA = window.DIALOGUES_DATA;
      cb(err, DATA);
    });
  }

  /* ------------------------------------------------------------ 列表 */
  function renderList() {
    var box = $('dialogues-list');
    var view = $('dialogue-view');
    if (!box || !DATA) return;
    view.hidden = true;
    box.hidden = false;
    box.innerHTML = DATA.dialogues.map(function (d) {
      return '<button class="dlg-card" data-did="' + esc(d.id) + '">' +
        '<span class="dlg-ico" aria-hidden="true">' + esc(d.icon) + '</span>' +
        '<span class="dlg-card-txt"><strong>' + esc(d.title) + '</strong>' +
        '<small>' + esc(d.titleVi) + '</small>' +
        '<span class="dlg-meta">' + d.turns.length + ' ' + esc(t('dlgTurns', 'lượt')) +
        ' · ' + d.unlocks.length + ' ' + esc(t('dlgPatterns', 'mẫu câu')) + '</span></span>' +
        '<svg class="dlg-go" aria-hidden="true"><use href="#i-arrow-right"/></svg></button>';
    }).join('');
    box.querySelectorAll('.dlg-card').forEach(function (b) {
      b.addEventListener('click', function () {
        var d = DATA.dialogues.find(function (x) { return x.id === b.dataset.did; });
        openDialogue(d);
      });
    });
  }

  /* ------------------------------------------------------------ 详情 */
  function doneCount(d) {
    var st = taskState[d.id] || d.tasks.map(function (x) { return !!x[1]; });
    return st.filter(Boolean).length;
  }

  function openDialogue(d) {
    current = d;
    if (!taskState[d.id]) {
      taskState[d.id] = d.tasks.map(function (x) { return !!x[1]; });
    }
    var box = $('dialogues-list');
    var view = $('dialogue-view');
    box.hidden = true;
    view.hidden = false;

    var html = '';

    // 任务头
    var done = doneCount(d);
    var pct = Math.round(done / d.tasks.length * 100);
    html += '<div class="dlg-mission">' +
      '<div class="dlg-mission-tag">' + esc(t('dlgMission', 'Nhiệm vụ')) + '</div>' +
      '<div class="dlg-mission-title">' + esc(d.title) + '</div>' +
      '<div class="dlg-mission-goal">' + esc(d.goal) + '</div>' +
      '<div class="dlg-mission-progress"><span>' + pct + '%</span>' +
      '<div class="dlg-mp-bar"><i style="width:' + pct + '%"></i></div>' +
      '<span>' + done + '/' + d.tasks.length + '</span></div>' +
      '<button class="dlg-back" type="button">' + esc(t('dlgBack', 'Quay lại')) + '</button>' +
      '</div>';

    // 对话气泡
    html += '<div class="dlg-chat">';
    d.turns.forEach(function (tr, i) {
      var cls = tr.who === 'me' ? 'me' : 'other';
      html += '<div class="dlg-turn ' + cls + '" data-i="' + i + '">' +
        '<div class="dlg-bubble" role="button" tabindex="0">' +
        '<div class="dlg-zh">' + esc(tr.zh) + '</div>' +
        '<div class="dlg-py">' + esc(tr.pinyin) + '</div>' +
        '<div class="dlg-vi">' + esc(tr.vi) + '</div></div></div>';
    });
    html += '</div>';

    // 解锁句型
    d.unlocks.forEach(function (u) {
      html += '<div class="dlg-unlock">' +
        '<div class="dlg-u-head"><span class="dlg-u-badge">' + esc(t('dlgUnlocked', 'Đã mở khóa')) + '</span>' +
        '<div class="dlg-u-title">' + esc(u.title) + '</div></div>' +
        '<div class="dlg-u-titlevi">' + esc(u.titleVi) + '</div>' +
        '<div class="dlg-u-pattern">' + esc(u.pattern) + '</div>' +
        '<div class="dlg-u-explain">' + esc(u.explain) + '</div>' +
        u.examples.map(function (ex) {
          return '<div class="dlg-u-ex"><div class="zh">' + esc(ex[0]) + '</div>' + esc(ex[1]) + '</div>';
        }).join('') +
        '</div>';
    });

    // 任务清单
    html += '<div class="dlg-tasks"><div class="dlg-t-title">' + esc(t('dlgTasks', 'Nhiệm vụ của bạn')) + '</div>';
    d.tasks.forEach(function (task, i) {
      var isDone = taskState[d.id][i];
      html += '<button class="dlg-task' + (isDone ? ' done' : '') + '" data-i="' + i + '" type="button">' +
        '<span class="dlg-t-check">' + (isDone ? '<svg viewBox="0 0 24 24"><path d="M4 12l5 5L20 6"/></svg>' : '') + '</span>' +
        esc(task[0]) + '</button>';
    });
    html += '</div>';

    view.innerHTML = html;

    // 返回
    view.querySelector('.dlg-back').addEventListener('click', renderList);

    // 点气泡朗读：优先预生成音频（build_dialogue_audio.py），无文件时 speak() 自动回退 TTS
    view.querySelectorAll('.dlg-bubble').forEach(function (b) {
      var i = +b.closest('.dlg-turn').dataset.i;
      var activate = function () { speak(d.turns[i].zh, { src: d.turns[i].src }); };
      b.addEventListener('click', activate);
      b.addEventListener('keydown', function (e) { if (e.key === 'Enter') activate(); });
    });

    // 任务勾选
    view.querySelectorAll('.dlg-task').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var i = +btn.dataset.i;
        taskState[d.id][i] = !taskState[d.id][i];
        var done2 = taskState[d.id].filter(Boolean).length;
        var pct2 = Math.round(done2 / d.tasks.length * 100);
        var bar = view.querySelector('.dlg-mp-bar i');
        if (bar) bar.style.width = pct2 + '%';
        var nums = view.querySelectorAll('.dlg-mission-progress span');
        if (nums[0]) nums[0].textContent = pct2 + '%';
        if (nums[1]) nums[1].textContent = done2 + '/' + d.tasks.length;
        btn.classList.toggle('done', taskState[d.id][i]);
        var chk = btn.querySelector('.dlg-t-check');
        chk.innerHTML = taskState[d.id][i]
          ? '<svg viewBox="0 0 24 24"><path d="M4 12l5 5L20 6"/></svg>' : '';
        if (global.DailyGoal && taskState[d.id][i]) global.DailyGoal.record('review', 1);
      });
    });

    global.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function render() {
    if (!DATA && !sectionActive('dialogues')) return;
    load(function (err) {
      var box = $('dialogues-list');
      if (err && box) {
        box.innerHTML = '<p class="g-empty">' + esc(t('loadFail', 'Không tải được dữ liệu')) + '</p>';
        return;
      }
      renderList();
    });
  }

  global.DialoguesView = { render: render };
  if (global.document.readyState === 'loading') {
    global.document.addEventListener('DOMContentLoaded', render);
  } else {
    render();
  }
})(window);
