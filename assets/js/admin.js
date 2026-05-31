/**
 * admin.js — 店舗管理画面のロジック（手入力プロトタイプ）
 * 告知の登録・在庫の更新・売り切れ操作・削除ができる。
 *
 * セキュリティ注記: innerHTML に挿入するデータはすべて esc() 関数でエスケープ済みです。
 */
(function () {
  'use strict';

  var offerForm   = document.getElementById('offerForm');
  var storeForm   = document.getElementById('storeForm');
  var storeSelect = document.getElementById('storeSelect');
  var newStoreArea = document.getElementById('newStoreArea');
  var adminList   = document.getElementById('adminList');
  var resetFormBtn = document.getElementById('resetFormBtn');
  var resetAllBtn = document.getElementById('resetAllBtn');

  // 店舗選択の永続化キー
  var LAST_STORE_KEY = 'masuda_admin_last_store';

  // すべての動的データはこの関数でエスケープしてからHTMLに挿入する
  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function yen(n) { return '\u00a5' + Number(n).toLocaleString('ja-JP'); }

  // ---- 店舗セレクトボックス ----
  function fillStoreSelect() {
    var stores = DataStore.listStores();
    var savedId = localStorage.getItem(LAST_STORE_KEY) || '';

    if (stores.length === 0) {
      storeSelect.innerHTML = '<option value="">\uff08\u5e97\u8217\u3092\u5148\u306b\u8ffd\u52a0\u3057\u3066\u304f\u3060\u3055\u3044\uff09</option>';
      return;
    }
    storeSelect.innerHTML = stores.map(function (s) {
      var sel = s.id === savedId ? ' selected' : '';
      return '<option value="' + esc(s.id) + '"' + sel + '>' + esc(s.name) + '\uff08' + esc(s.area) + '\uff09</option>';
    }).join('');
  }

  // 店舗選択変更時に永続化
  storeSelect.addEventListener('change', function () {
    localStorage.setItem(LAST_STORE_KEY, storeSelect.value);
  });

  function fillAreaSelect() {
    newStoreArea.innerHTML = DataStore.getAreas().map(function (a) {
      return '<option value="' + esc(a) + '">' + esc(a) + '</option>';
    }).join('');
  }

  function fillCategorySelect() {
    var sel = document.getElementById('category');
    if (!sel) return;
    sel.innerHTML = DataStore.getCategories().map(function (c) {
      return '<option value="' + esc(c) + '">' + esc(c) + '</option>';
    }).join('');
  }

  // ---- 告知一覧の描画（在庫管理） ----
  function renderAdminList() {
    var offers = DataStore.listOffers({ todayOnly: false });
    if (offers.length === 0) {
      adminList.innerHTML = '<p class="hint">\u307e\u3060\u544a\u77e5\u304c\u3042\u308a\u307e\u305b\u3093\u3002\u4e0a\u306e\u30d5\u30a9\u30fc\u30e0\u304b\u3089\u767b\u9332\u3057\u3066\u304f\u3060\u3055\u3044\u3002</p>';
      return;
    }

    var today = DataStore.today();

    adminList.innerHTML = offers.map(function (o) {
      var soldout  = o.status === 'soldout' || o.quantity <= 0;
      var isOld    = o.createdAt && o.createdAt.slice(0, 10) < today;
      var expiryNote = isOld ? '<span class="expire-badge">\u671f\u9650\u5207\u308c</span>' : '<span class="expire-badge today">\u672c\u65e5\u9650\u308a</span>';

      // 在庫バー
      var stockBarHTML = '';
      if (!soldout) {
        var pct = Math.min(100, (o.quantity / 10) * 100);
        stockBarHTML = '<div class="stock-bar"><div class="stock-bar-fill' + (o.quantity <= 2 ? ' low' : '') + '" style="width:' + pct + '%"></div></div>';
      }

      return '' +
        '<div class="admin-item' + (soldout ? ' soldout' : '') + (isOld ? ' expired' : '') + '">' +
          '<div class="ai-main">' +
            '<div class="ai-title">' +
              esc(o.title) +
              ' <span class="pill ' + (soldout ? 'soldout">\u58f2\u308a\u5207\u308c' : 'available">\u8ca9\u58f2\u4e2d') + '</span>' +
              expiryNote +
            '</div>' +
            '<div class="ai-sub">' +
              esc(o.storeName) + '\u30fb' + esc(o.area) +
              (o.category ? '\u00a0|\u00a0' + esc(o.category) : '') +
              '\u00a0|\u00a0' + esc(yen(o.price)) +
              (o.originalPrice > o.price ? '\uff08\u901a\u5e38 ' + esc(yen(o.originalPrice)) + '\uff09' : '') +
              '\u00a0|\u00a0\u6b8b\u308a <strong>' + Number(o.quantity) + '</strong>\u500b' +
              (o.pickupFrom ? '\u00a0|\u00a0\u53d7\u53d6 ' + esc(o.pickupFrom) + '\u301c' + esc(o.pickupTo) : '') +
            '</div>' +
            stockBarHTML +
          '</div>' +
          '<div class="ai-actions">' +
            (soldout
              ? '<button class="btn btn-outline btn-sm" data-act="restock" data-id="' + esc(o.id) + '">\u5728\u5eab\u3092\u623b\u3059(+1)</button>'
              : '<button class="btn btn-primary btn-sm" data-act="dec" data-id="' + esc(o.id) + '" title="\u5728\u5eab\u30921\u6e1b\u3089\u3059">\ud83d\udecb\ufe0f 1\u3064\u58f2\u308c\u305f</button>' +
                '<button class="btn btn-warning btn-sm" data-act="soldout" data-id="' + esc(o.id) + '" title="\u5373\u6642\u58f2\u308a\u5207\u308c\u306b\u3059\u308b">\u274c \u58f2\u308a\u5207\u308c</button>') +
            '<button class="btn btn-ghost btn-sm" data-act="remove" data-id="' + esc(o.id) + '" title="\u3053\u306e\u544a\u77e5\u3092\u524a\u9664">\ud83d\uddd1 \u524a\u9664</button>' +
          '</div>' +
        '</div>';
    }).join('');
  }

  // ---- 一覧のボタン操作（イベント委譲） ----
  adminList.addEventListener('click', function (e) {
    var btn = e.target.closest('button[data-act]');
    if (!btn) return;
    var id  = btn.getAttribute('data-id');
    var act = btn.getAttribute('data-act');

    if (act === 'dec') {
      var updated = DataStore.decrementStock(id);
      if (updated && updated.quantity === 0) {
        showToast('\u58f2\u308a\u5207\u308c\u306b\u306a\u308a\u307e\u3057\u305f\u3002\u958b\u89a7\u30da\u30fc\u30b8\u306b\u5373\u6642\u53cd\u6620\u3055\u308c\u307e\u3059\u3002', 'warning');
      } else {
        showToast('\u5728\u5eab\u30921\u6e1b\u3089\u3057\u307e\u3057\u305f\u3002', 'success');
      }
    } else if (act === 'soldout') {
      DataStore.markSoldOut(id);
      showToast('\u58f2\u308a\u5207\u308c\u306b\u3057\u307e\u3057\u305f\u3002\u958b\u89a7\u30da\u30fc\u30b8\u306b\u5373\u6642\u53cd\u6620\u3055\u308c\u307e\u3059\u3002', 'warning');
    } else if (act === 'restock') {
      var o = DataStore.getOffer(id);
      DataStore.updateOffer(id, { quantity: (o.quantity || 0) + 1, status: 'available' });
      showToast('\u5728\u5eab\u30921\u5897\u3084\u3057\u307e\u3057\u305f\u3002', 'success');
    } else if (act === 'remove') {
      if (confirm('\u3053\u306e\u544a\u77e5\u3092\u524a\u9664\u3057\u307e\u3059\u304b\uff1f')) {
        DataStore.removeOffer(id);
        showToast('\u544a\u77e5\u3092\u524a\u9664\u3057\u307e\u3057\u305f\u3002', 'info');
      }
    }
    renderAdminList();
  });

  // ---- 告知の登録 ----
  offerForm.addEventListener('submit', function (e) {
    e.preventDefault();
    var storeId = storeSelect.value;
    if (!storeId) { alert('\u5148\u306b\u5e97\u8217\u3092\u8ffd\u52a0\u3057\u3066\u304f\u3060\u3055\u3044\u3002'); return; }

    var priceEl    = document.getElementById('price');
    var origEl     = document.getElementById('originalPrice');
    var price      = Number(priceEl.value);
    var original   = Number(origEl.value) || price;

    if (original > 0 && original < price) {
      if (!confirm('\u901a\u5e38\u4fa1\u683c\u304c\u8ca9\u58f2\u4fa1\u683c\u3088\u308a\u4f4e\u304f\u306a\u3063\u3066\u3044\u307e\u3059\u3002\u3053\u306e\u307e\u307e\u767b\u9332\u3057\u307e\u3059\u304b\uff1f')) return;
    }

    var catEl = document.getElementById('category');

    DataStore.addOffer({
      storeId:       storeId,
      title:         document.getElementById('title').value.trim(),
      category:      catEl ? catEl.value : 'その他',
      description:   document.getElementById('description').value.trim(),
      originalPrice: original,
      price:         price,
      quantity:      Number(document.getElementById('quantity').value),
      pickupFrom:    document.getElementById('pickupFrom').value,
      pickupTo:      document.getElementById('pickupTo').value
    });

    localStorage.setItem(LAST_STORE_KEY, storeId);
    offerForm.reset();
    // 店舗選択を復元
    storeSelect.value = storeId;
    renderAdminList();
    showToast('\u544a\u77e5\u3092\u767b\u9332\u3057\u307e\u3057\u305f\u3002\u958b\u89a7\u30da\u30fc\u30b8\u306b\u5373\u6642\u53cd\u6620\u3055\u308c\u307e\u3059\u3002', 'success');
  });

  resetFormBtn.addEventListener('click', function () {
    offerForm.reset();
    // 店舗選択だけ保持
    var savedId = localStorage.getItem(LAST_STORE_KEY);
    if (savedId) storeSelect.value = savedId;
  });

  // ---- 店舗の追加 ----
  storeForm.addEventListener('submit', function (e) {
    e.preventDefault();
    var name = document.getElementById('newStoreName').value.trim();
    if (!name) return;
    DataStore.addStore({
      name: name,
      area: newStoreArea.value,
      tel:  document.getElementById('newStoreTel').value.trim()
    });
    storeForm.reset();
    fillStoreSelect();
    showToast('\u5e97\u8217\u300c' + name + '\u300d\u3092\u767b\u9332\u3057\u307e\u3057\u305f\u3002', 'success');
  });

  // ---- 全リセット ----
  resetAllBtn.addEventListener('click', function () {
    if (confirm('\u5168\u30c7\u30fc\u30bf\u3092\u6d88\u3057\u3066\u3001\u30b5\u30f3\u30d7\u30eb\u30c7\u30fc\u30bf\u306b\u623b\u3057\u307e\u3059\u3002\u3088\u308d\u3057\u3044\u3067\u3059\u304b\uff1f')) {
      localStorage.removeItem(LAST_STORE_KEY);
      DataStore.resetAll();
      fillStoreSelect();
      renderAdminList();
      showToast('\u30b5\u30f3\u30d7\u30eb\u30c7\u30fc\u30bf\u306b\u623b\u3057\u307e\u3057\u305f\u3002', 'info');
    }
  });

  // ---- トースト通知 ----
  function showToast(msg, type) {
    var container = document.getElementById('toastContainer');
    if (!container) return;
    var toast = document.createElement('div');
    toast.className = 'toast toast-' + (type || 'info');
    toast.textContent = msg;
    container.appendChild(toast);
    // アニメーション後に削除
    setTimeout(function () { toast.classList.add('toast-hide'); }, 2500);
    setTimeout(function () { if (toast.parentNode) toast.parentNode.removeChild(toast); }, 3000);
  }

  // ---- 初期化 ----
  fillStoreSelect();
  fillAreaSelect();
  fillCategorySelect();
  renderAdminList();

  // 他タブでの在庫変化も反映
  DataStore.subscribe(function () { renderAdminList(); });
})();
