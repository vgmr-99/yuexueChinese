/* ============================================================================
   grammar.js — 语法卡片流（方向 A 骨架 + 方向 B 中越对比栏）
   ----------------------------------------------------------------------------
   - 数据：data/grammar.json（tools/build_grammar.py 生成）
   - 每卡：公式槽位条 → 中越对比（蓝=越语 / 红=中文）→ 语序映射 → 错误警示
           → 例句 → 内联小测（答对计复习量，不进 SRS 词库）
   ============================================================================ */
(function (global) {
  'use strict';

  var DATA = null;
  var currentLevel = '1';
  var mode = 'patterns';          // patterns | classifiers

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

  function sectionActive(id) {
    var s = document.getElementById(id);
    return !!(s && s.classList.contains('active'));
  }
  function load(cb) {
    if (window.GRAMMAR_DATA) { DATA = window.GRAMMAR_DATA; cb(null, DATA); return; }
    global.DataLoader.ensureScript('data/grammar-data.js', 'GRAMMAR_DATA', function (err) {
      if (!err) DATA = window.GRAMMAR_DATA;
      cb(err, DATA);
    });
  }

  /* 五模式容器：每次渲染同步确定显隐，只显示当前模式（防快速切换残留叠加） */
  var MODE_BOX = { patterns: 'grammar-list', classifiers: 'cls-list',
    radicals: 'rad-list', exam: 'exam-area', idioms: 'idioms-list' };
  var MODE_DATA = { patterns: ['data/grammar-data.js'],
    classifiers: ['data/classifiers-data.js'],
    radicals: ['data/radicals-data.js'],
    exam: ['data/exam-data.js', 'data/reading-data.js'],
    idioms: ['data/idioms-data.js'] };
  var FAILED = {};   // 数据加载失败标记：显示提示而非无限骨架，切回时重试
  function showOnly(m) {
    Object.keys(MODE_BOX).forEach(function (k) {
      var el = $(MODE_BOX[k]);
      if (el) el.hidden = k !== m;
    });
    if (m !== 'patterns') {
      var tabs = $('grammar-level-tabs');
      if (tabs) tabs.innerHTML = '';
    }
  }
  function skeleton() {
    return (window.UI && window.UI.skeletonHtml)
      ? window.UI.skeletonHtml(t('loading', 'Đang tải…'))
      : '<p class="g-empty">' + esc(t('loading', 'Đang tải…')) + '</p>';
  }
  function loadFailHtml() {
    return '<p class="g-empty">' +
      esc(t('loadFail', 'Không tải được dữ liệu')) + '</p>';
  }
  function clearFailed(m) {
    (MODE_DATA[m] || []).forEach(function (p) { delete FAILED[p]; });
  }

  /* 模式数据懒加载：返回 'ready'|'loading'|'error'。
     异步回调仅在仍是当前模式时重渲染——快速跳着点时旧模式数据晚到
     不得藏掉/覆盖当前模式（此前 pill 与内容不一致、主区空白的根因） */
  function needData(path, name, forMode, retry) {
    if (global[name]) return 'ready';
    if (FAILED[path]) return 'error';
    global.DataLoader.ensureScript(path, name, function (err) {
      if (err) FAILED[path] = true;
      if (mode === forMode) retry();
    });
    return 'loading';
  }

  function renderTabs() {
    var box = $('grammar-level-tabs');
    if (!box || !DATA) return;
    var counts = DATA.meta.levels;
    box.innerHTML = Object.keys(counts).map(function (lv) {
      return '<button class="level-tab' + (lv === currentLevel ? ' active' : '') +
        '" data-glevel="' + lv + '">HSK ' + lv +
        '<span class="lvl-count">' + counts[lv] + '</span></button>';
    }).join('');
    box.querySelectorAll('[data-glevel]').forEach(function (b) {
      b.addEventListener('click', function () {
        currentLevel = b.dataset.glevel;
        renderTabs();
        renderList();
      });
    });
  }

  function formulaHtml(pattern) {
    return pattern.map(function (seg) {
      var txt = seg[0], hot = seg[1];
      if (txt === '，') return '<span class="fx-comma">，</span>';
      return hot
        ? '<span class="fx fx-hot">' + esc(txt) + '</span>'
        : '<span class="fx">' + esc(txt) + '</span>';
    }).join('<span class="fx-plus">+</span>');
  }

  function cardHtml(g) {
    var html = '<div class="g-card" data-gid="' + esc(g.id) + '">';

    html += '<div class="g-head"><div class="g-title">' + esc(g.title) +
      '</div><span class="g-lvl">HSK ' + g.level + '</span></div>';
    html += '<div class="g-titlevi">' + esc(g.titleVi) + '</div>';

    html += '<div class="g-formula">' + formulaHtml(g.pattern) + '</div>';
    html += '<div class="g-patternvi">' + esc(g.patternVi) + '</div>';

    var c = g.contrast;
    html += '<div class="g-contrast">' +
      '<div class="g-c-row g-c-vi"><div class="g-c-lang">' + esc(t('cVi', 'Tiếng Việt')) + '</div>' +
      '<div class="g-c-text">' + esc(c.vi[0]) + '</div>' +
      '<div class="g-c-note">' + esc(c.vi[1]) + '</div></div>' +
      '<div class="g-c-row g-c-zh"><div class="g-c-lang">' + esc(t('cZh', 'Tiếng Trung')) + '</div>' +
      '<div class="g-c-text">' + esc(c.zh[0]) + '</div>' +
      '<div class="g-c-note">' + esc(c.zh[1]) + '</div></div>';
    if (c.order) {
      html += '<div class="g-order"><span>' + esc(c.order[0]) + '</span>' +
        '<span class="g-order-arrow">→</span><span>' + esc(c.order[1]) + '</span></div>';
    }
    html += '</div>';

    if (g.warn) {
      html += '<div class="g-warn"><svg class="g-warn-ico" aria-hidden="true" viewBox="0 0 24 24">' +
        '<path d="M12 3 2 21h20L12 3zm0 8v4m0 4h.01"/></svg>' +
        '<div class="g-warn-t"><b>' + esc(t('commonMistake', 'Lỗi hay gặp')) + '：</b>' + esc(g.warn) + '</div></div>';
    }

    g.examples.forEach(function (ex) {
      html += '<div class="g-ex">' +
        '<div class="g-ex-zh">' + esc(ex[0]) + '</div>' +
        '<div class="g-ex-py">' + esc(ex[1]) + '</div>' +
        '<div class="g-ex-vi">' + esc(ex[2]) + '</div></div>';
    });

    var q = g.quiz[0];
    html += '<div class="g-quiz" data-gid="' + esc(g.id) + '">' +
      '<div class="g-quiz-q">' + esc(q[0]) + '</div>' +
      '<div class="g-quiz-opts">' + q[1].map(function (opt, i) {
        return '<button class="g-quiz-opt" data-i="' + i + '">' + esc(opt) + '</button>';
      }).join('') + '</div>' +
      '<div class="g-quiz-fb" hidden></div></div>';

    html += '</div>';
    return html;
  }

  function renderRadicals() {
    if (mode !== 'radicals') return;
    var radBox = $('rad-list');
    if (!radBox) return;
    showOnly('radicals');
    var st = needData('data/radicals-data.js', 'RADICALS_DATA', 'radicals', renderRadicals);
    if (st !== 'ready') {
      radBox.innerHTML = st === 'error' ? loadFailHtml() : skeleton();
      bindMode();
      return;
    }
    var R = global.RADICALS_DATA;
    if (!R) {
      radBox.innerHTML = '<p class="g-empty">' + esc(t('loadFail', 'Không tải được dữ liệu')) + '</p>';
      return;
    }
    radBox.innerHTML = '<p class="cls-lead">' + esc(t('radLead',
      'Bộ thủ là「chìa khóa」để nhớ chữ Hán: cùng một bộ thủ thường cùng một nhóm nghĩa.')) + '</p>' +
      R.radicals.map(function (r) {
        var html = '<div class="rad-card" data-rid="' + esc(r.id) + '">' +
          '<div class="rad-head"><span class="rad-big">' + esc(r.rad) + '</span>' +
          '<span class="rad-name">' + esc(r.nameVi) + '</span></div>' +
          '<div class="rad-mean">' + esc(r.meaningVi) + '</div>' +
          '<div class="rad-chars">';
        r.chars.forEach(function (c) {
          html += '<button class="rad-char" type="button">' +
            '<b>' + esc(c[0]) + '</b><small>' + esc(c[1]) + '</small>' +
            '<span>' + esc(c[3]) + '</span></button>';
        });
        html += '</div>' +
          '<div class="rad-src">' + esc(t('radSrc', 'Gốc chữ')) + ': ' +
          r.chars.map(function (c) { return esc(c[0]) + ' ' + esc(c[4]); }).join(' · ') + '</div>' +
          '</div>';
        return html;
      }).join('');
    // 点代表字朗读（词库单字音频优先，TTS 兜底）
    radBox.querySelectorAll('.rad-char').forEach(function (b) {
      b.addEventListener('click', function () {
        var ch = b.querySelector('b').textContent;
        if (global.appSpeak) global.appSpeak(ch);
      });
    });
    bindMode();
  }

  /* ------------------------------------------------------------ 成语 */
  function renderIdioms() {
    if (mode !== 'idioms') return;
    var idiomsBox = $('idioms-list');
    if (!idiomsBox) return;
    showOnly('idioms');
    var st = needData('data/idioms-data.js', 'IDIOMS_DATA', 'idioms', renderIdioms);
    if (st !== 'ready') {
      idiomsBox.innerHTML = st === 'error' ? loadFailHtml() : skeleton();
      bindMode();
      return;
    }
    var D = global.IDIOMS_DATA;
    if (!D) {
      idiomsBox.innerHTML = '<p class="g-empty">' + esc(t('loadFail', 'Không tải được dữ liệu')) + '</p>';
      return;
    }
    idiomsBox.innerHTML = '<p class="cls-lead">' + esc(t('idiomsLead',
      'Thành ngữ không thể dịch từng chữ — hãy nhớ nghĩa thực và ví dụ.')) + '</p>' +
      D.idioms.map(function (i) {
        return '<div class="idm-card" data-iid="' + esc(i.id) + '">' +
          '<div class="idm-head"><span class="idm-big">' + esc(i.idiom) + '</span>' +
          '<span class="idm-py">' + esc(i.pinyin) + '</span></div>' +
          '<div class="idm-row"><b>' + esc(t('idmLiteral', 'Nghĩa từng chữ')) + ':</b> ' + esc(i.literalVi) + '</div>' +
          '<div class="idm-row"><b>' + esc(t('idmMeaning', 'Nghĩa thực')) + ':</b> ' + esc(i.meaningVi) + '</div>' +
          '<div class="idm-ex"><div class="zh">' + esc(i.example[0]) + '</div>' +
          '<div class="py">' + esc(i.example[1]) + '</div>' +
          '<div class="vi">' + esc(i.example[2]) + '</div></div>' +
          '<div class="idm-syn"><b>' + esc(t('idmSyn', 'Liên quan')) + ':</b> ' + esc(i.synonym) + '</div>' +
          '</div>';
      }).join('');
    // 点成语朗读
    idiomsBox.querySelectorAll('.idm-big').forEach(function (b) {
      b.style.cursor = 'pointer';
      b.addEventListener('click', function () {
        if (global.appSpeak) global.appSpeak(b.textContent);
      });
    });
    bindMode();
  }

  /* ------------------------------------------------------------ HSK 模拟题 */
  var examState = { level: '1', idx: 0, right: 0, wrongList: [] };
  var examFocus = null;   // B1 直达定位：'reading' | 'exam' | null
  var reenterArmed = false;

  function renderExam() {
    if (mode !== 'exam') return;
    var examBox = $('exam-area');
    if (!examBox) return;
    showOnly('exam');
    // 两份数据都发起请求（不用 || 短路），任一未到先骨架屏，到齐必重渲染
    var examSt = needData('data/exam-data.js', 'EXAM_DATA', 'exam', renderExam);
    var readingSt = needData('data/reading-data.js', 'READING_DATA', 'exam', renderExam);
    if (examSt !== 'ready' || readingSt !== 'ready') {
      examBox.innerHTML = (examSt === 'error' || readingSt === 'error')
        ? loadFailHtml() : skeleton();
      bindMode();
      return;
    }
    var EX = global.EXAM_DATA;
    if (!EX) {
      examBox.innerHTML = '<p class="g-empty">' + esc(t('loadFail', 'Không tải được dữ liệu')) + '</p>';
      return;
    }
    // 起始页：选级别
    examBox.innerHTML = '<div class="exam-intro"' +
      (examFocus ? ' data-exam-focus="' + examFocus + '"' : '') + '>' +
      '<h3 class="exam-title">' + esc(t('examTitle', 'Đề mô phỏng HSK')) + '</h3>' +
      '<p class="exam-lead">' + esc(t('examLead', 'Chọn cấp độ và bắt đầu — trả lời từng câu, xem giải thích ngay lập tức.')) + '</p>' +
      '<div class="exam-lvls">' +
      Object.keys(EX.meta.levels).map(function (lv) {
        var n = EX.meta.levels[lv];
        return '<button class="exam-lvl-btn' + (n === 0 ? ' empty' : '') + '" data-elvl="' + lv + '"' +
          (n === 0 ? ' disabled' : '') + ' type="button">HSK ' + lv +
          '<small>' + (n === 0 ? esc(t('examComing', 'Sắp có')) : n + ' ' + esc(t('examQs', 'câu'))) + '</small></button>';
      }).join('') + '</div></div>';
    examBox.querySelectorAll('[data-elvl]').forEach(function (b) {
      b.addEventListener('click', function () {
        renderExamStart(b.dataset.elvl);
      });
    });
    bindMode();
  }

  /* 选级后的二级入口：填空题 / 阅读理解 */
  function renderExamStart(lv) {
    var examBox = $('exam-area');
    var EX = global.EXAM_DATA;
    var rd = global.READING_DATA;
    var qs = EX.exam.filter(function (e) { return String(e.level) === lv; });
    var rs = rd ? rd.reading.filter(function (r) { return String(r.level) === lv; }) : [];
    var html = '<div class="exam-intro">' +
      '<button class="exam-back" type="button" style="margin-bottom:12px">' + esc(t('examBack', 'Chọn cấp khác')) + '</button>' +
      '<h3 class="exam-title">HSK ' + esc(lv) + '</h3>';
    if (qs.length) {
      html += '<button class="exam-reading-btn" data-kind="fill" type="button">' +
        esc(t('examFillKind', 'Chọn từ điền chỗ trống')) +
        '<small>' + qs.length + ' ' + esc(t('examQs', 'câu')) + '</small></button>';
    }
    rs.forEach(function (r) {
      html += '<button class="exam-reading-btn" data-rid="' + esc(r.id) + '" type="button">' +
        esc(r.title) + '<small>' + esc(t('examReading', 'Đọc hiểu')) + ' · 3 ' + esc(t('examQs', 'câu')) + '</small></button>';
    });
    html += '</div>';
    examBox.innerHTML = html;
    examBox.querySelector('.exam-back').addEventListener('click', renderExam);
    if (examFocus) {
      var focusEl = examFocus === 'reading'
        ? examBox.querySelector('[data-rid]')
        : examBox.querySelector('[data-kind="fill"]');
      examFocus = null;
      if (focusEl) {
        focusEl.classList.add('exam-focus-target');
        setTimeout(function () {
          focusEl.scrollIntoView({ block: 'center', behavior: 'smooth' });
          focusEl.focus({ preventScroll: true });
        }, 60);
      }
    }
    var fillBtn = examBox.querySelector('[data-kind="fill"]');
    if (fillBtn) fillBtn.addEventListener('click', function () {
      examState = { level: lv, idx: 0, right: 0, wrongList: [] };
      renderExamQuestion();
    });
    examBox.querySelectorAll('[data-rid]').forEach(function (b) {
      b.addEventListener('click', function () {
        var r = rs.find(function (x) { return x.id === b.dataset.rid; });
        examState = { level: lv, reading: r, idx: 0, right: 0, wrongList: [] };
        renderExamReading();
      });
    });
  }

  /* 阅读理解：短文 + 逐题 */
  function renderExamReading() {
    var examBox = $('exam-area');
    var r = examState.reading;
    var i = examState.idx;
    if (i >= r.questions.length) { renderExamResult(r.questions.map(function (q) { return { zh: q[0], options: q[2], answer: q[3] }; })); return; }
    var q = r.questions[i];
    var html = '<div class="exam-q">' +
      '<div class="exam-progress"><span>' + (i + 1) + '/' + r.questions.length + '</span>' +
      '<div class="exam-mp"><i style="width:' + Math.round(i / r.questions.length * 100) + '%"></i></div>' +
      '<span class="exam-score">' + examState.right + ' ✓</span></div>' +
      '<div class="exam-reading-title">' + esc(r.title) + '</div>' +
      '<div class="exam-passage">' + esc(r.passage) + '</div>' +
      '<details class="exam-passage-sum"><summary>' + esc(t('examSummaryVi', 'Tóm tắt tiếng Việt')) + '</summary>' +
      esc(r.summaryVi) + '</details>' +
      '<div class="exam-zh" style="font-size:1.05rem">' + esc(q[0]) + '</div>' +
      '<div class="exam-py">' + esc(q[1]) + '</div>' +
      '<div class="exam-opts">' + q[2].map(function (o, oi) {
        return '<button class="exam-opt" data-oi="' + oi + '" type="button">' + esc(o) + '</button>';
      }).join('') + '</div>' +
      '<div class="exam-fb" hidden></div>' +
      '<button class="exam-next" hidden type="button"></button>' +
      '</div>';
    examBox.innerHTML = html;
    var fb = examBox.querySelector('.exam-fb');
    var next = examBox.querySelector('.exam-next');
    var opts = examBox.querySelectorAll('.exam-opt');
    var answered = false;  // 防重复答题：局部变量，换题自动重置（勿挂常驻容器 dataset，残留会挡住后续所有题）
    opts.forEach(function (btn) {
      btn.addEventListener('click', function () {
        if (answered) return;
        answered = true;
        var oi = +btn.dataset.oi;
        var ok = oi === q[3];
        opts[q[3]].classList.add('right');
        if (!ok) btn.classList.add('wrong');
        if (ok) examState.right++;
        else examState.wrongList.push({ zh: q[0], options: q[2], answer: q[3] });
        fb.hidden = false;
        fb.className = 'exam-fb ' + (ok ? 'ok' : 'err');
        fb.innerHTML = '<b>' + (ok ? esc(t('quizRight', 'Đúng rồi!')) : esc(t('quizWrong', 'Chưa đúng'))) + '</b> ' +
          esc(q[4]) + '<br><small>' + esc(q[5]) + '</small>';
        next.hidden = false;
        next.textContent = i + 1 >= r.questions.length
          ? esc(t('examFinish', 'Xem kết quả'))
          : esc(t('examNext', 'Câu tiếp theo →'));
        if (global.DailyGoal && ok) global.DailyGoal.record('review', 1);
      });
    });
    next.addEventListener('click', function () {
      examState.idx++;
      renderExamReading();
    });
  }

  function renderExamQuestion() {
    var examBox = $('exam-area');
    var EX = global.EXAM_DATA;
    var qs = EX.exam.filter(function (e) { return String(e.level) === examState.level; });
    var i = examState.idx;
    if (i >= qs.length) { renderExamResult(qs); return; }
    var q = qs[i];
    var html = '<div class="exam-q">' +
      '<div class="exam-progress"><span>' + (i + 1) + '/' + qs.length + '</span>' +
      '<div class="exam-mp"><i style="width:' + Math.round(i / qs.length * 100) + '%"></i></div>' +
      '<span class="exam-score">' + examState.right + ' ✓</span></div>' +
      '<div class="exam-zh">' + esc(q.zh) + '</div>' +
      '<div class="exam-py">' + esc(q.pinyin) + '</div>' +
      '<div class="exam-vi">' + esc(q.vi) + '</div>' +
      '<div class="exam-opts">' + q.options.map(function (o, oi) {
        return '<button class="exam-opt" data-oi="' + oi + '" type="button">' + esc(o) + '</button>';
      }).join('') + '</div>' +
      '<div class="exam-fb" hidden></div>' +
      '<button class="exam-next" hidden type="button">' + esc(t('examNext', 'Câu tiếp theo →')) + '</button>' +
      '</div>';
    examBox.innerHTML = html;

    var fb = examBox.querySelector('.exam-fb');
    var next = examBox.querySelector('.exam-next');
    var opts = examBox.querySelectorAll('.exam-opt');
    var answered = false;  // 防重复答题：局部变量，换题自动重置（勿挂常驻容器 dataset，残留会挡住后续所有题）
    opts.forEach(function (btn) {
      btn.addEventListener('click', function () {
        if (answered) return;
        answered = true;
        var oi = +btn.dataset.oi;
        var ok = oi === q.answer;
        opts[q.answer].classList.add('right');
        if (!ok) btn.classList.add('wrong');
        if (ok) examState.right++;
        else examState.wrongList.push(q);
        fb.hidden = false;
        fb.className = 'exam-fb ' + (ok ? 'ok' : 'err');
        fb.innerHTML = '<b>' + (ok ? esc(t('quizRight', 'Đúng rồi!')) : esc(t('quizWrong', 'Chưa đúng'))) + '</b> ' +
          esc(q.explain) + '<br><small>' + esc(q.explainVi) + '</small>';
        next.hidden = false;
        next.textContent = i + 1 >= qs.length
          ? esc(t('examFinish', 'Xem kết quả'))
          : esc(t('examNext', 'Câu tiếp theo →'));
        if (global.DailyGoal && ok) global.DailyGoal.record('review', 1);
      });
    });
    next.addEventListener('click', function () {
      examState.idx++;
      renderExamQuestion();
    });
  }

  function renderExamResult(qs) {
    var examBox = $('exam-area');
    var total = qs.length;
    var pct = Math.round(examState.right / total * 100);
    var pass = pct >= 70;
    var html = '<div class="exam-result">' +
      '<div class="exam-ring" style="--p:' + pct + '"><b>' + examState.right + '/' + total + '</b></div>' +
      '<div class="exam-verdict ' + (pass ? 'pass' : 'fail') + '">' +
      (pass ? esc(t('examPass', 'Tốt lắm!')) : esc(t('examRetry', 'Chưa đạt — thử lại nhé'))) +
      '</div>';
    if (examState.wrongList.length) {
      html += '<div class="exam-wrong"><div class="exam-wrong-t">' + esc(t('examWrong', 'Câu sai')) + '</div>' +
        examState.wrongList.map(function (q) {
          return '<div class="exam-wrong-item"><div class="zh">' + esc(q.zh) + '</div>' +
            '<div class="ans">' + esc(t('examAnswer', 'Đáp án')) + ': ' + esc(q.options[q.answer]) + '</div></div>';
        }).join('') + '</div>';
    }
    html += '<button class="exam-restart" type="button">' + esc(t('examRestart', 'Làm lại')) + '</button>' +
      '<button class="exam-back" type="button">' + esc(t('examBack', 'Chọn cấp khác')) + '</button></div>';
    examBox.innerHTML = html;
    examBox.querySelector('.exam-restart').addEventListener('click', function () {
      examState.idx = 0;
      examState.right = 0;
      examState.wrongList = [];
      if (examState.reading) renderExamReading();
      else renderExamQuestion();
    });
    examBox.querySelector('.exam-back').addEventListener('click', renderExam);
  }

  function renderList() {
    if (mode !== 'patterns') return;
    var box = $('grammar-list');
    if (!box) return;
    showOnly('patterns');
    if (!DATA) { box.innerHTML = skeleton(); return; }
    var items = DATA.grammar.filter(function (g) { return String(g.level) === currentLevel; });
    if (!items.length) {
      box.innerHTML = '<p class="g-empty">' + esc(t('grammarEmpty', 'Cấp này đang cập nhật')) + '</p>';
      return;
    }
    box.innerHTML = items.map(cardHtml).join('');
    box.querySelectorAll('.g-quiz').forEach(function (qz) {
      var gid = qz.dataset.gid;
      var g = DATA.grammar.find(function (x) { return x.id === gid; });
      var q = g.quiz[0];
      var fb = qz.querySelector('.g-quiz-fb');
      qz.querySelectorAll('.g-quiz-opt').forEach(function (btn) {
        btn.addEventListener('click', function () {
          if (qz.dataset.done) return;
          qz.dataset.done = '1';
          var i = +btn.dataset.i;
          btn.classList.add(i === q[2] ? 'right' : 'wrong');
          var right = qz.querySelectorAll('.g-quiz-opt')[q[2]];
          if (right) right.classList.add('right');
          fb.hidden = false;
          fb.textContent = i === q[2]
            ? t('quizRight', 'Đúng rồi!')
            : t('quizWrong', 'Chưa đúng — đáp án tô xanh');
          if (global.DailyGoal) global.DailyGoal.record('review', 1);
        });
      });
    });
  }

  function render() {
    // 非 patterns 模式不依赖 grammar DATA，不能被 DATA/分区守卫吞掉：
    // 阅读/考试一级入口在分区激活时序里调用，吞掉即主区空白
    if (mode === 'classifiers') { renderClassifiers(); bindMode(); return; }
    if (mode === 'radicals') { renderRadicals(); bindMode(); return; }
    if (mode === 'exam') { renderExam(); bindMode(); return; }
    if (mode === 'idioms') { renderIdioms(); bindMode(); return; }
    if (!DATA && !sectionActive('grammar')) return;
    showOnly('patterns');
    if (!DATA) {
      var b0 = $('grammar-list');
      if (b0 && !b0.innerHTML) b0.innerHTML = skeleton();
    }
    load(function (err) {
      if (mode !== 'patterns') return;   // 已切走：晚到回调不得覆盖当前模式
      if (err) {
        var box = $('grammar-list');
        if (box) box.innerHTML = loadFailHtml();
        return;
      }
      renderTabs();
      renderList();
    });
  }

  /* ------------------------------------------------------------ 模式切换 */
  function bindMode() {
    document.querySelectorAll('[data-gmode]').forEach(function (b) {
      b.onclick = function () {
        var m = b.dataset.gmode;
        // A·测验重入：答题中点当前 pill → 二次点击确认重新开始（手机友好）
        if (m === mode) {
          if ((MODE_DATA[mode] || []).some(function (p) { return FAILED[p]; })) {
            clearFailed(mode);
            render();
            return;
          }
          if (mode === 'exam' && examState && examState.idx > 0) {
            if (reenterArmed) {
              reenterArmed = false;
              examState.idx = 0;
              examState.right = 0;
              examState.wrongList = [];
              renderExam();
            } else {
              reenterArmed = true;
              setTimeout(function () { reenterArmed = false; }, 4000);
              if (global.showToast) global.showToast(t('examReenter', 'Bấm lần nữa để làm lại'));
            }
          }
          return;
        }
        reenterArmed = false;
        mode = m;
        clearFailed(m);
        document.querySelectorAll('[data-gmode]').forEach(function (x) {
          x.classList.toggle('on', x.dataset.gmode === mode);
        });
        render();
      };
    });
  }

  /* ------------------------------------------------------------ 量词网格 */
  function renderClassifiers() {
    if (mode !== 'classifiers') return;
    var clsBox = $('cls-list');
    if (!clsBox) return;
    showOnly('classifiers');
    var st = needData('data/classifiers-data.js', 'CLASSIFIERS_DATA', 'classifiers', renderClassifiers);
    if (st !== 'ready') {
      clsBox.innerHTML = st === 'error' ? loadFailHtml() : skeleton();
      bindMode();
      return;
    }
    var C = global.CLASSIFIERS_DATA;
    if (!C) {
      clsBox.innerHTML = '<p class="g-empty">' + esc(t('loadFail', 'Không tải được dữ liệu')) + '</p>';
      return;
    }
    clsBox.innerHTML = '<p class="cls-lead">' + esc(t('clsLead',
      'Mỗi danh từ tiếng Trung「ghép cặp」với một lượng từ riêng — hãy nhớ chúng như từ vựng.')) + '</p>' +
      C.classifiers.map(function (c) {
        var html = '<div class="cls-card" data-cid="' + esc(c.id) + '">' +
          '<div class="cls-head"><span class="cls-big">' + esc(c.cls) + '</span>' +
          '<span class="cls-py">' + esc(c.pinyin) + '</span></div>' +
          '<div class="cls-mean">' + esc(c.meaningVi) + '</div>' +
          '<div class="cls-nouns">';
        c.nouns.forEach(function (n) {
          html += '<button class="cls-noun" type="button">' + esc(n[0]) +
            '<small>' + esc(n[2]) + '</small></button>';
        });
        html += '</div>' +
          '<div class="cls-ex"><div class="zh">' + esc(c.example[0]) + '</div>' +
          '<div class="py">' + esc(c.example[1]) + '</div>' +
          '<div class="vi">' + esc(c.example[2]) + '</div></div>' +
          '</div>';
        return html;
      }).join('');
    // 点搭配词朗读
    clsBox.querySelectorAll('.cls-noun').forEach(function (b) {
      b.addEventListener('click', function () {
        var card = b.closest('.cls-card');
        var c = C.classifiers.find(function (x) { return x.id === card.dataset.cid; });
        var hit = c.nouns.find(function (n) { return n[0] === b.textContent.split('\n')[0].trim(); })
          || c.nouns.find(function (n) { return b.textContent.indexOf(n[0]) === 0; });
        if (hit && global.appSpeak) global.appSpeak(hit[0]);
      });
    });
    bindMode();
  }

  /* B1：更多面板阅读/考试一级入口直达（focus 决定选级后定位处） */
  function openExam(focus) {
    examFocus = (focus === 'reading' || focus === 'exam') ? focus : null;
    mode = 'exam';
    clearFailed('exam');
    document.querySelectorAll('[data-gmode]').forEach(function (x) {
      x.classList.toggle('on', x.dataset.gmode === mode);
    });
    renderExam();
    bindMode();
  }

  global.GrammarView = { render: render, openExam: openExam };
  if (global.document.readyState === 'loading') {
    global.document.addEventListener('DOMContentLoaded', function () { render(); bindMode(); });
  } else {
    render();
    bindMode();
  }
})(window);
