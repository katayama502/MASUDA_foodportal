/**
 * public.js — 公開ページ（告知一覧）のロジック
 * ログイン不要で閲覧できる。リアルタイムに更新を反映する。
 *
 * セキュリティ注記: innerHTML に挿入するデータはすべて esc() 関数でエスケープ済みです。
 */
(function () {
  'use strict';

  var grid          = document.getElementById('offerGrid');
  var searchInput   = document.getElementById('searchInput');
  var areaFilter    = document.getElementById('areaFilter');
  var categoryFilter = document.getElementById('categoryFilter');
  var availableOnly = document.getElementById('availableOnly');
  var todayOnlyChk  = document.getElementById('todayOnly');
  var countBadge    = document.getElementById('countBadge');
  var todayLabel    = document.getElementById('todayLabel');

  // ---- 今日の日付ラベル ----
  if (todayLabel) {
    var d = new Date();
    var w = ['日', '月', '火', '水', '木', '金', '土'][d.getDay()];
    todayLabel.textContent = d.getFullYear() + '年' + (d.getMonth() + 1) + '月' + d.getDate() + '日（' + w + '）の告知';
  }

  // ---- フィルタオプション生成 ----
  function buildAreaOptions() {
    var opts = ['<option value="all">すべてのエリア</option>'];
    DataStore.getAreas().forEach(function (a) {
      opts.push('<option value="' + esc(a) + '">' + esc(a) + '</option>');
    });
    areaFilter.innerHTML = opts.join('');
  }

  function buildCategoryOptions() {
    var opts = ['<option value="all">すべてのカテゴリ</option>'];
    DataStore.getCategories().forEach(function (c) {
      opts.push('<option value="' + esc(c) + '">' + esc(c) + '</option>');
    });
    categoryFilter.innerHTML = opts.join('');
  }

  // ---- ユーティリティ ----
  // すべての動的データはこの関数でエスケープしてからHTMLに挿入する
  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function yen(n) {
    return '\u00a5' + Number(n).toLocaleString('ja-JP');
  }

  function discountPercent(original, price) {
    if (!original || original <= 0 || price >= original) return 0;
    return Math.round((1 - price / original) * 100);
  }

  function pickupText(from, to) {
    if (!from && !to) return '';
    if (from && to) return from + '\u301c' + to;
    if (from) return from + '\u301c';
    return '\u301c' + to;
  }

  function stockDots(quantity) {
    var max = 5;
    var filled = Math.min(quantity, max);
    var dots = '';
    for (var i = 0; i < max; i++) {
      dots += '<span class="stock-dot' + (i < filled ? ' filled' : '') + '"></span>';
    }
    return '<span class="stock-dots" aria-hidden="true">' + dots + '</span>';
  }

  // ---- カード1枚のHTML（全データはesc()でサニタイズ済み） ----
  function cardHTML(o) {
    var soldout  = o.status === 'soldout' || o.quantity <= 0;
    var off      = discountPercent(o.originalPrice, o.price);
    var lowStock = !soldout && o.quantity > 0 && o.quantity <= 2;
    var pickup   = pickupText(o.pickupFrom, o.pickupTo);
    var category = o.category || '';

    var timeStr = '';
    if (o.createdAt) {
      var cd = new Date(o.createdAt);
      timeStr = String(cd.getHours()).padStart(2, '0') + ':' + String(cd.getMinutes()).padStart(2, '0') + '\u9803 \u544a\u77e5';
    }

    return '' +
      '<article class="card' + (soldout ? ' soldout' : '') + '" role="listitem">' +
        (soldout ? '<span class="status-ribbon">\u58f2\u308a\u5207\u308c</span>' : '') +
        (!soldout && lowStock ? '<span class="low-badge">\u6b8b\u308a\u308f\u305a\u304b\uff01</span>' : '') +
        '<div class="store-row">' +
          '<span class="area-tag">' + esc(o.area) + '</span>' +
          (category ? '<span class="category-tag">' + esc(category) + '</span>' : '') +
          '<span class="store-name">' + esc(o.storeName) + '</span>' +
        '</div>' +
        '<h3 class="card-title">' + esc(o.title) + '</h3>' +
        (o.description ? '<p class="desc">' + esc(o.description) + '</p>' : '') +
        '<div class="price-row">' +
          '<span class="price-now">' + esc(yen(o.price)) + '<small>\u7a0e\u8fbc</small></span>' +
          (o.originalPrice > o.price
            ? '<span class="price-old">' + esc(yen(o.originalPrice)) + '</span>'
            : '') +
          (off > 0
            ? '<span class="discount-badge">' + off + '%OFF</span>'
            : '') +
        '</div>' +
        '<div class="meta-row">' +
          '<span class="pickup-time">' +
            (pickup ? '<span class="pickup-icon" aria-hidden="true">\ud83d\udd52</span> ' + esc(pickup) : '') +
          '</span>' +
          '<span class="stock-info">' +
            (soldout
              ? '<span class="stock-label soldout">\u58f2\u308a\u5207\u308c</span>'
              : '<span class="stock-label' + (lowStock ? ' low' : '') + '">\u6b8b\u308a ' + Number(o.quantity) + '\u500b</span>' +
                stockDots(o.quantity)) +
          '</span>' +
        '</div>' +
        '<div class="card-footer">' +
          '<span class="card-time">' + esc(timeStr) + '</span>' +
        '</div>' +
      '</article>';
  }

  // ---- 描画 ----
  function render() {
    var opts = {
      area:          areaFilter.value,
      category:      categoryFilter ? categoryFilter.value : 'all',
      keyword:       searchInput.value.trim(),
      onlyAvailable: availableOnly.checked,
      todayOnly:     todayOnlyChk ? todayOnlyChk.checked : true
    };
    var offers = DataStore.listOffers(opts);

    var available   = offers.filter(function (o) { return o.status === 'available' && o.quantity > 0; });
    var soldoutCount = offers.length - available.length;

    countBadge.textContent = '\u8ca9\u58f2\u4e2d ' + available.length + '\u4ef6' +
      (soldoutCount > 0 ? '\uff08\u58f2\u308a\u5207\u308c\u542b\u3080 ' + offers.length + '\u4ef6\uff09' : '');

    if (offers.length === 0) {
      grid.removeAttribute('role');
      grid.innerHTML =
        '<div class="empty" style="grid-column:1/-1" role="status">' +
          '<span class="big" aria-hidden="true">\ud83c\udf43</span>' +
          '<p>\u6761\u4ef6\u306b\u5408\u3046\u544a\u77e5\u306f\u4eca\u306e\u3068\u3053\u308d\u3042\u308a\u307e\u305b\u3093\u3002</p>' +
          '<p class="hint">\u6642\u9593\u3092\u304a\u3044\u3066\u3001\u307e\u305f\u306e\u305e\u3044\u3066\u307f\u3066\u304f\u3060\u3055\u3044\u3002</p>' +
        '</div>';
      return;
    }
    grid.setAttribute('role', 'list');
    grid.innerHTML = offers.map(cardHTML).join('');
  }

  // ---- イベント ----
  searchInput.addEventListener('input', render);
  areaFilter.addEventListener('change', render);
  if (categoryFilter) categoryFilter.addEventListener('change', render);
  availableOnly.addEventListener('change', render);
  if (todayOnlyChk) todayOnlyChk.addEventListener('change', render);

  var clearFiltersBtn = document.getElementById('clearFilters');
  if (clearFiltersBtn) {
    clearFiltersBtn.addEventListener('click', function () {
      searchInput.value = '';
      areaFilter.value = 'all';
      if (categoryFilter) categoryFilter.value = 'all';
      availableOnly.checked = false;
      if (todayOnlyChk) todayOnlyChk.checked = true;
      render();
    });
  }

  // リアルタイム購読（他タブ・管理画面の更新を即反映）
  DataStore.subscribe(function () { render(); });

  // 初期化
  buildAreaOptions();
  buildCategoryOptions();
  render();
})();
