/**
 * admin.js — 店舗管理画面のロジック（手入力プロトタイプ）
 * 告知の登録・在庫の更新・売り切れ操作・削除ができる。
 */
(function () {
  'use strict';

  var offerForm = document.getElementById('offerForm');
  var storeForm = document.getElementById('storeForm');
  var storeSelect = document.getElementById('storeSelect');
  var newStoreArea = document.getElementById('newStoreArea');
  var adminList = document.getElementById('adminList');
  var resetFormBtn = document.getElementById('resetFormBtn');
  var resetAllBtn = document.getElementById('resetAllBtn');

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }
  function yen(n) { return '¥' + Number(n).toLocaleString('ja-JP'); }

  // ---- セレクトボックスの再生成 ----
  function fillStoreSelect() {
    var stores = DataStore.listStores();
    if (stores.length === 0) {
      storeSelect.innerHTML = '<option value="">（店舗を先に追加してください）</option>';
      return;
    }
    storeSelect.innerHTML = stores.map(function (s) {
      return '<option value="' + esc(s.id) + '">' + esc(s.name) + '（' + esc(s.area) + '）</option>';
    }).join('');
  }

  function fillAreaSelect() {
    newStoreArea.innerHTML = DataStore.getAreas().map(function (a) {
      return '<option value="' + esc(a) + '">' + esc(a) + '</option>';
    }).join('');
  }

  // ---- 告知一覧の描画 ----
  function renderAdminList() {
    var offers = DataStore.listOffers();
    if (offers.length === 0) {
      adminList.innerHTML = '<p class="hint">まだ告知がありません。上のフォームから登録してください。</p>';
      return;
    }
    adminList.innerHTML = offers.map(function (o) {
      var soldout = o.status === 'soldout' || o.quantity <= 0;
      return '' +
        '<div class="admin-item' + (soldout ? ' soldout' : '') + '">' +
          '<div class="ai-main">' +
            '<div class="ai-title">' + esc(o.title) +
              ' <span class="pill ' + (soldout ? 'soldout">売り切れ' : 'available">販売中') + '</span>' +
            '</div>' +
            '<div class="ai-sub">' +
              esc(o.storeName) + '・' + esc(o.area) + '｜' +
              yen(o.price) + '（通常 ' + yen(o.originalPrice) + '）｜残り <strong>' + o.quantity + '</strong>個' +
            '</div>' +
          '</div>' +
          '<div class="ai-actions">' +
            (soldout
              ? '<button class="btn btn-outline btn-sm" data-act="restock" data-id="' + o.id + '">在庫を戻す(+1)</button>'
              : '<button class="btn btn-primary btn-sm" data-act="dec" data-id="' + o.id + '">1つ売れた</button>' +
                '<button class="btn btn-danger btn-sm" data-act="soldout" data-id="' + o.id + '">売り切れ</button>') +
            '<button class="btn btn-ghost btn-sm" data-act="remove" data-id="' + o.id + '">削除</button>' +
          '</div>' +
        '</div>';
    }).join('');
  }

  // ---- 一覧のボタン操作（イベント委譲） ----
  adminList.addEventListener('click', function (e) {
    var btn = e.target.closest('button[data-act]');
    if (!btn) return;
    var id = btn.getAttribute('data-id');
    var act = btn.getAttribute('data-act');

    if (act === 'dec') DataStore.decrementStock(id);
    else if (act === 'soldout') DataStore.markSoldOut(id);
    else if (act === 'restock') {
      var o = DataStore.getOffer(id);
      DataStore.updateOffer(id, { quantity: (o.quantity || 0) + 1, status: 'available' });
    } else if (act === 'remove') {
      if (confirm('この告知を削除しますか？')) DataStore.removeOffer(id);
    }
    renderAdminList();
  });

  // ---- 告知の登録 ----
  offerForm.addEventListener('submit', function (e) {
    e.preventDefault();
    var storeId = storeSelect.value;
    if (!storeId) { alert('先に店舗を追加してください。'); return; }

    var price = Number(document.getElementById('price').value);
    var original = Number(document.getElementById('originalPrice').value) || price;
    if (original < price) {
      if (!confirm('通常価格が販売価格より低くなっています。このまま登録しますか？')) return;
    }

    DataStore.addOffer({
      storeId: storeId,
      title: document.getElementById('title').value.trim(),
      description: document.getElementById('description').value.trim(),
      originalPrice: original,
      price: price,
      quantity: Number(document.getElementById('quantity').value),
      pickupFrom: document.getElementById('pickupFrom').value,
      pickupTo: document.getElementById('pickupTo').value
    });

    offerForm.reset();
    renderAdminList();
    alert('告知を登録しました。閲覧ページに即時反映されます。');
  });

  resetFormBtn.addEventListener('click', function () { offerForm.reset(); });

  // ---- 店舗の追加 ----
  storeForm.addEventListener('submit', function (e) {
    e.preventDefault();
    var name = document.getElementById('newStoreName').value.trim();
    if (!name) return;
    DataStore.addStore({
      name: name,
      area: newStoreArea.value,
      tel: document.getElementById('newStoreTel').value.trim()
    });
    storeForm.reset();
    fillStoreSelect();
    alert('店舗「' + name + '」を登録しました。');
  });

  // ---- 全リセット ----
  resetAllBtn.addEventListener('click', function () {
    if (confirm('全データを消して、サンプルデータに戻します。よろしいですか？')) {
      DataStore.resetAll();
      fillStoreSelect();
      renderAdminList();
    }
  });

  // ---- 初期化 ----
  fillStoreSelect();
  fillAreaSelect();
  renderAdminList();
  // 他タブでの在庫変化も反映
  DataStore.subscribe(function () { renderAdminList(); });
})();
