/* ============================================================================
   culture.js — 文化注释（中越对照短文）
   ============================================================================ */
(function (global) {
  'use strict';
  var DATA = null;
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
    if (DATA) { cb(null, DATA); return; }
    if (global.CULTURE_DATA) { DATA = global.CULTURE_DATA; cb(null, DATA); return; }
    global.DataLoader.ensureScript('data/culture-data.js', 'CULTURE_DATA', function (err) {
      if (!err) DATA = global.CULTURE_DATA;
      cb(err, DATA);
    });
  }
  function render() {
    if (!DATA && !sectionActive('culture')) return;
    load(function (err) {
      var list = $('culture-list');
      var view = $('culture-view');
      if (err && list) {
        list.innerHTML = '<p class="g-empty">' + esc(t('loadFail', 'Không tải được dữ liệu')) + '</p>';
        return;
      }
      var open = list.dataset.open;
      if (open) { openArticle(open); return; }
      view.hidden = true;
      list.hidden = false;
      list.innerHTML = DATA.culture.map(function (c) {
        return '<button class="cul-card" data-cid="' + esc(c.id) + '" type="button">' +
          '<span class="cul-ico" aria-hidden="true">' + esc(c.icon) + '</span>' +
          '<span class="cul-txt"><strong>' + esc(c.title) + '</strong>' +
          '<small>' + esc(c.titleVi) + '</small>' +
          '<span class="cul-meta">' + esc(t('culParas', c.paras.length + ' đoạn')) + '</span></span>' +
          '<svg class="dlg-go" aria-hidden="true"><use href="#i-arrow-right"/></svg></button>';
      }).join('');
      list.querySelectorAll('.cul-card').forEach(function (b) {
        b.addEventListener('click', function () { openArticle(b.dataset.cid); });
      });
    });
  }
  function openArticle(id) {
    var list = $('culture-list');
    var view = $('culture-view');
    var c = DATA.culture.find(function (x) { return x.id === id; });
    if (!c) return;
    list.hidden = true;
    view.hidden = false;
    var html = '<div class="cul-article">' +
      '<button class="cul-back" type="button">' + esc(t('dlgBack', 'Quay lại')) + '</button>' +
      '<h3 class="cul-title">' + esc(c.title) + '</h3>' +
      '<div class="cul-titlevi">' + esc(c.titleVi) + '</div>';
    c.paras.forEach(function (pa) {
      html += '<div class="cul-para"><div class="zh">' + esc(pa[0]) + '</div>' +
        '<div class="vi">' + esc(pa[1]) + '</div></div>';
    });
    html += '<div class="cul-kw"><b>' + esc(t('culKeywords', 'Từ khóa')) + ':</b> ' +
      c.keywords.map(function (k) {
        return '<span class="cul-kw-item">' + esc(k[0]) + '<small>' + esc(k[1]) + '</small></span>';
      }).join('') + '</div></div>';
    view.innerHTML = html;
    view.querySelector('.cul-back').addEventListener('click', function () {
      list.dataset.open = '';
      render();
    });
    global.scrollTo({ top: 0, behavior: 'smooth' });
  }
  global.CultureView = { render: render };
  if (global.document.readyState === 'loading') {
    global.document.addEventListener('DOMContentLoaded', render);
  } else {
    render();
  }
})(window);
