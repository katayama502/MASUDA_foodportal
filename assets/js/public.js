/**
 * public.js — 公開ページ（告知一覧）のロジック
 * ログイン不要で閲覧できる。リアルタイムに更新を反映する。
 */
(function () {
  'use strict';

  var grid = document.getElementById('offerGrid');
  var searchInput = document.getElementById('searchInput');
  var areaFilter = document.getElementById('areaFilter');
  var availableOnly = document.getElementById('availableOnly');
  var countBadge = document.getElementById('countBadge');

  // ---- エリアフィルタを生成 ----
  function buildAreaOptions() {
    var opts = ['<option value="all">すべてのエリア</option>'];
    DataStore.getAreas().forEach(function (a) {
      opts.push('<option value="' + esc(a) + '">' + esc(a) + '</option>');
    });
    areaFilter.innerHTML = opts.join('');
  }

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function yen(n) {
    return '¥' + Number(n).toLocaleString('ja-JP');
  }

  function discountPercent(original, price) {
    if (!original || original <= 0 || price >= original) return 0;
    return Math.round((1 - price / original) * 100);
  }

  // ---- カード1枚のHTML ----
  function cardHTML(o) {
    var soldout = o.status === 'soldout' || o.quantity <= 0;
    var off = discountPercent(o.originalPrice, o.price);
    var lowStock = !soldout && o.quantity > 0 && o.quantity <= 2;

    var pickup = (o.pickupFrom || o.pickupTo)
      ? '🕒 受取 ' + esc(o.pickupFrom) + '〜' + esc(o.pickupTo)
      : '';

    return '' +
      '<article class="card' + (soldout ? ' soldout' : '') + '">' +
        (soldout ? '<span class="status-ribbon">売り切れ</span>' : '') +
        '<div class="store-row">' +
          '<span class="area-tag">' + esc(o.area) + '</span>' +
          '<span>' + esc(o.storeName) + '</span>' +
        '</div>' +
        '<h3>' + esc(o.title) + '</h3>' +
        '<p class="desc">' + esc(o.description || '') + '</p>' +
        '<div class="price-row">' +
          '<span class="price-now">' + yen(o.price) + '<small>税込</small></span>' +
          (o.originalPrice > o.price ? '<span class="price-old">' + yen(o.originalPrice) + '</span>' : '') +
          (off > 0 ? '<span class="discount-badge">' + off + '%OFF</span>' : '') +
        '</div>' +
        '<div class="meta-row">' +
          '<span>' + pickup + '</span>' +
          (soldout
            ? '<span class="stock low">残り0</span>'
            : '<span class="stock' + (lowStock ? ' low' : '') + '">残り ' + o.quantity + '個</span>') +
        '</div>' +
      '</article>';
  }

  // ---- 描画 ----
  function render() {
    var offers = DataStore.listOffers({
      area: areaFilter.value,
      keyword: searchInput.value.trim(),
      onlyAvailable: availableOnly.checked
    });

    countBadge.textContent = offers.length + '件の告知';

    if (offers.length === 0) {
      grid.innerHTML =
        '<div class="empty" style="grid-column:1/-1">' +
          '<span class="big">🍃</span>' +
          '条件に合う告知は今のところありません。<br>時間をおいて、またのぞいてみてください。' +
        '</div>';
      return;
    }
    grid.innerHTML = offers.map(cardHTML).join('');
  }

  // ---- イベント ----
  searchInput.addEventListener('input', render);
  areaFilter.addEventListener('change', render);
  availableOnly.addEventListener('change', render);

  // リアルタイム購読（他タブ・管理画面の更新を即反映）
  DataStore.subscribe(function () { render(); });

  // 初期化
  buildAreaOptions();
  render();
})();
