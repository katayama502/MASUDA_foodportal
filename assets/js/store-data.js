/**
 * store-data.js
 * ---------------------------------------------------------------------------
 * データアクセス層（DataStore）
 *
 * このプロトタイプでは、データをブラウザの localStorage に保存します。
 * 本番運用で Firebase(Firestore) に切り替える際は、この LocalDataStore を
 * FirestoreDataStore に置き換えるだけで、画面側のコード(public.js / admin.js)は
 * そのまま動くように設計しています。
 *
 * ▼ Firestore へ移行する場合の対応表（メソッド単位で差し替え）
 *   listOffers()            → collection('offers').where('status','==','available')...
 *   subscribe(callback)     → onSnapshot() でリアルタイム購読
 *   addOffer(data)          → addDoc()
 *   updateOffer(id, patch)  → updateDoc()
 *   removeOffer(id)         → deleteDoc()
 *   listStores()/addStore() → collection('stores') を同様に
 * ---------------------------------------------------------------------------
 */

(function (global) {
  'use strict';

  // ---- 定数 ------------------------------------------------------------
  var OFFERS_KEY = 'masuda_food_offers_v1';
  var STORES_KEY = 'masuda_food_stores_v1';
  var SEEDED_KEY = 'masuda_food_seeded_v1';

  // 益田市内のエリア（プロトタイプ用の例）
  var AREAS = ['益田駅周辺', '駅前町', '中吉田町', '高津', '安田', '匹見', 'その他'];

  // ---- ユーティリティ --------------------------------------------------
  function uid() {
    return 'id_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 8);
  }

  function nowISO() {
    return new Date().toISOString();
  }

  function read(key, fallback) {
    try {
      var raw = global.localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (e) {
      console.warn('localStorage read error', e);
      return fallback;
    }
  }

  function write(key, value) {
    try {
      global.localStorage.setItem(key, JSON.stringify(value));
    } catch (e) {
      console.warn('localStorage write error', e);
    }
  }

  // ---- 初期サンプルデータ（手入力運用のイメージ用） --------------------
  function seedData() {
    if (read(SEEDED_KEY, false)) return;

    var stores = [
      { id: 'store_1', name: '益田食堂 いろり', area: '益田駅周辺', tel: '0856-00-0001', createdAt: nowISO() },
      { id: 'store_2', name: 'ベーカリー麦の音', area: '駅前町', tel: '0856-00-0002', createdAt: nowISO() },
      { id: 'store_3', name: '海鮮処 高津川', area: '高津', tel: '0856-00-0003', createdAt: nowISO() }
    ];

    var offers = [
      {
        id: uid(), storeId: 'store_1', storeName: '益田食堂 いろり', area: '益田駅周辺',
        title: '日替わり弁当（から揚げ）', description: '本日のおかず弁当。多めに作りすぎました。',
        originalPrice: 650, price: 350, quantity: 5,
        pickupFrom: '17:00', pickupTo: '19:30',
        status: 'available', createdAt: nowISO(), updatedAt: nowISO()
      },
      {
        id: uid(), storeId: 'store_2', storeName: 'ベーカリー麦の音', area: '駅前町',
        title: '焼きたてパン詰め合わせ（5個）', description: 'クロワッサンや惣菜パンの詰め合わせ。',
        originalPrice: 900, price: 450, quantity: 3,
        pickupFrom: '18:00', pickupTo: '19:00',
        status: 'available', createdAt: nowISO(), updatedAt: nowISO()
      },
      {
        id: uid(), storeId: 'store_3', storeName: '海鮮処 高津川', area: '高津',
        title: '海鮮丼（漬けマグロ）', description: '仕入れが多かったため特別価格で。',
        originalPrice: 1200, price: 600, quantity: 0,
        pickupFrom: '18:30', pickupTo: '20:00',
        status: 'soldout', createdAt: nowISO(), updatedAt: nowISO()
      }
    ];

    write(STORES_KEY, stores);
    write(OFFERS_KEY, offers);
    write(SEEDED_KEY, true);
  }

  // ---- 内部: 変更通知（簡易リアルタイム） ------------------------------
  var listeners = [];

  function notify() {
    var offers = read(OFFERS_KEY, []);
    listeners.forEach(function (cb) {
      try { cb(offers); } catch (e) { console.warn(e); }
    });
  }

  // 別タブでの更新も即時反映（売り切れ即反映のプロトタイプ実装）
  global.addEventListener('storage', function (ev) {
    if (ev.key === OFFERS_KEY) notify();
  });

  // ---- 在庫状態の正規化 -------------------------------------------------
  function normalizeStatus(offer) {
    // 在庫が0になったら自動的に売り切れ表示にする
    if (offer.quantity <= 0 && offer.status !== 'soldout') {
      offer.status = 'soldout';
    }
    return offer;
  }

  // ---- 公開API ---------------------------------------------------------
  var DataStore = {
    AREAS: AREAS,

    init: function () {
      seedData();
      return this;
    },

    /** 全エリア一覧 */
    getAreas: function () {
      return AREAS.slice();
    },

    /** 告知一覧を取得（オプションでフィルタ） */
    listOffers: function (opts) {
      opts = opts || {};
      var offers = read(OFFERS_KEY, []).map(normalizeStatus);

      if (opts.area && opts.area !== 'all') {
        offers = offers.filter(function (o) { return o.area === opts.area; });
      }
      if (opts.onlyAvailable) {
        offers = offers.filter(function (o) { return o.status === 'available' && o.quantity > 0; });
      }
      if (opts.storeId) {
        offers = offers.filter(function (o) { return o.storeId === opts.storeId; });
      }
      if (opts.keyword) {
        var kw = opts.keyword.toLowerCase();
        offers = offers.filter(function (o) {
          return (o.title + o.description + o.storeName).toLowerCase().indexOf(kw) !== -1;
        });
      }

      // 新しい告知を上に
      offers.sort(function (a, b) { return (b.updatedAt || '').localeCompare(a.updatedAt || ''); });
      return offers;
    },

    /** 1件取得 */
    getOffer: function (id) {
      return read(OFFERS_KEY, []).filter(function (o) { return o.id === id; })[0] || null;
    },

    /** 告知を追加 */
    addOffer: function (data) {
      var offers = read(OFFERS_KEY, []);
      var store = this.getStore(data.storeId);
      var offer = normalizeStatus({
        id: uid(),
        storeId: data.storeId,
        storeName: store ? store.name : (data.storeName || ''),
        area: store ? store.area : (data.area || ''),
        title: data.title,
        description: data.description || '',
        originalPrice: Number(data.originalPrice) || 0,
        price: Number(data.price) || 0,
        quantity: Number(data.quantity) || 0,
        pickupFrom: data.pickupFrom || '',
        pickupTo: data.pickupTo || '',
        status: Number(data.quantity) > 0 ? 'available' : 'soldout',
        createdAt: nowISO(),
        updatedAt: nowISO()
      });
      offers.push(offer);
      write(OFFERS_KEY, offers);
      notify();
      return offer;
    },

    /** 告知を更新 */
    updateOffer: function (id, patch) {
      var offers = read(OFFERS_KEY, []);
      var found = null;
      offers = offers.map(function (o) {
        if (o.id === id) {
          var merged = Object.assign({}, o, patch, { updatedAt: nowISO() });
          found = normalizeStatus(merged);
          return found;
        }
        return o;
      });
      write(OFFERS_KEY, offers);
      notify();
      return found;
    },

    /** 在庫を1減らす（「1つ売れた」ボタン用） */
    decrementStock: function (id) {
      var offer = this.getOffer(id);
      if (!offer) return null;
      var q = Math.max(0, (Number(offer.quantity) || 0) - 1);
      return this.updateOffer(id, { quantity: q, status: q > 0 ? 'available' : 'soldout' });
    },

    /** 売り切れにする（即反映） */
    markSoldOut: function (id) {
      return this.updateOffer(id, { quantity: 0, status: 'soldout' });
    },

    /** 告知を削除 */
    removeOffer: function (id) {
      var offers = read(OFFERS_KEY, []).filter(function (o) { return o.id !== id; });
      write(OFFERS_KEY, offers);
      notify();
    },

    /** 店舗一覧 */
    listStores: function () {
      return read(STORES_KEY, []);
    },

    getStore: function (id) {
      return read(STORES_KEY, []).filter(function (s) { return s.id === id; })[0] || null;
    },

    /** 店舗を追加 */
    addStore: function (data) {
      var stores = read(STORES_KEY, []);
      var store = {
        id: 'store_' + uid(),
        name: data.name,
        area: data.area || 'その他',
        tel: data.tel || '',
        createdAt: nowISO()
      };
      stores.push(store);
      write(STORES_KEY, stores);
      return store;
    },

    /** リアルタイム購読（Firestore の onSnapshot 相当） */
    subscribe: function (callback) {
      listeners.push(callback);
      callback(read(OFFERS_KEY, [])); // 初回即時
      // 解除関数を返す
      return function unsubscribe() {
        listeners = listeners.filter(function (cb) { return cb !== callback; });
      };
    },

    /** プロトタイプ用: 全データ初期化 */
    resetAll: function () {
      global.localStorage.removeItem(OFFERS_KEY);
      global.localStorage.removeItem(STORES_KEY);
      global.localStorage.removeItem(SEEDED_KEY);
      seedData();
      notify();
    }
  };

  global.DataStore = DataStore.init();
})(window);
