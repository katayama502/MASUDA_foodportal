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
  var OFFERS_KEY  = 'masuda_food_offers_v2';
  var STORES_KEY  = 'masuda_food_stores_v2';
  var SEEDED_KEY  = 'masuda_food_seeded_date_v2'; // 日付ごとに再シードするため日付を記録

  // 益田市内のエリア（プロトタイプ用の例）
  var AREAS = ['益田駅周辺', '駅前町', '中吉田町', '高津', '安田', '匹見', 'その他'];

  // ---- ユーティリティ --------------------------------------------------
  function uid() {
    return 'id_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 8);
  }

  function nowISO() {
    return new Date().toISOString();
  }

  /** 今日の日付を "YYYY-MM-DD" 形式で返す */
  function todayStr() {
    var d = new Date();
    var y = d.getFullYear();
    var m = String(d.getMonth() + 1).padStart(2, '0');
    var dd = String(d.getDate()).padStart(2, '0');
    return y + '-' + m + '-' + dd;
  }

  /** ISO文字列から日付部分("YYYY-MM-DD")を取り出す */
  function isoToDate(iso) {
    return iso ? iso.slice(0, 10) : '';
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

  // ---- 古い告知（前日以前）の自動クリーンアップ ----------------------
  function cleanupOldOffers() {
    var today = todayStr();
    var offers = read(OFFERS_KEY, []);
    var cleaned = offers.filter(function (o) {
      // createdAt が今日以外の告知は削除
      return isoToDate(o.createdAt) >= today;
    });
    if (cleaned.length !== offers.length) {
      write(OFFERS_KEY, cleaned);
    }
    return cleaned;
  }

  // ---- 初期サンプルデータ（今日の日付で動的に生成） -------------------
  function seedData() {
    var today = todayStr();
    var seededDate = read(SEEDED_KEY, '');

    // すでに今日シード済みならスキップ（日付が変わったら再シード）
    if (seededDate === today) return;

    // 既存のデータをクリア（日付をまたいだ場合の古いデータ除去）
    global.localStorage.removeItem(OFFERS_KEY);

    var todayISO = new Date().toISOString();
    // 固定店舗は残す（既存があれば上書きしない）
    var existingStores = read(STORES_KEY, []);
    if (existingStores.length === 0) {
      var stores = [
        { id: 'store_1', name: '益田食堂 いろり',   area: '益田駅周辺', tel: '0856-00-0001', createdAt: todayISO },
        { id: 'store_2', name: 'ベーカリー麦の音',   area: '駅前町',     tel: '0856-00-0002', createdAt: todayISO },
        { id: 'store_3', name: '海鮮処 高津川',      area: '高津',       tel: '0856-00-0003', createdAt: todayISO }
      ];
      write(STORES_KEY, stores);
    }

    // 告知の createdAt / updatedAt を「今日」の日付で生成
    function makeISO(hh, mm) {
      var d = new Date();
      d.setHours(hh, mm, 0, 0);
      return d.toISOString();
    }

    var offers = [
      {
        id: uid(), storeId: 'store_1', storeName: '益田食堂 いろり', area: '益田駅周辺',
        title: '日替わり弁当（から揚げ）', category: 'お弁当',
        description: '本日のおかず弁当。多めに作りすぎました。ご飯大盛も対応可。',
        originalPrice: 650, price: 350, quantity: 5,
        pickupFrom: '17:00', pickupTo: '19:30',
        status: 'available', createdAt: makeISO(11, 30), updatedAt: makeISO(11, 30)
      },
      {
        id: uid(), storeId: 'store_2', storeName: 'ベーカリー麦の音', area: '駅前町',
        title: '焼きたてパン詰め合わせ（5個）', category: 'パン',
        description: 'クロワッサンや惣菜パンの詰め合わせ。焼きたての香りそのままに。',
        originalPrice: 900, price: 450, quantity: 3,
        pickupFrom: '18:00', pickupTo: '19:00',
        status: 'available', createdAt: makeISO(10, 0), updatedAt: makeISO(10, 0)
      },
      {
        id: uid(), storeId: 'store_3', storeName: '海鮮処 高津川', area: '高津',
        title: '海鮮丼（漬けマグロ）', category: '海鮮',
        description: '仕入れが多かったため特別価格で。新鮮なマグロをたっぷり使用。',
        originalPrice: 1200, price: 600, quantity: 0,
        pickupFrom: '18:30', pickupTo: '20:00',
        status: 'soldout', createdAt: makeISO(9, 0), updatedAt: makeISO(9, 0)
      },
      {
        id: uid(), storeId: 'store_1', storeName: '益田食堂 いろり', area: '益田駅周辺',
        title: 'お惣菜セット（3品）', category: 'お惣菜',
        description: 'ひじき煮・きんぴらごぼう・かぼちゃ煮物の3品セット。',
        originalPrice: 500, price: 250, quantity: 2,
        pickupFrom: '16:00', pickupTo: '18:00',
        status: 'available', createdAt: makeISO(12, 0), updatedAt: makeISO(12, 0)
      }
    ];

    write(OFFERS_KEY, offers);
    write(SEEDED_KEY, today);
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
    if (offer.quantity <= 0 && offer.status !== 'soldout') {
      offer.status = 'soldout';
    }
    return offer;
  }

  // ---- カテゴリ一覧 ----------------------------------------------------
  var CATEGORIES = ['お弁当', 'お惣菜', 'パン', '海鮮', 'スイーツ', '定食', 'その他'];

  // ---- 公開API ---------------------------------------------------------
  var DataStore = {
    AREAS: AREAS,
    CATEGORIES: CATEGORIES,

    init: function () {
      cleanupOldOffers();
      seedData();
      return this;
    },

    /** 今日の日付文字列を返す */
    today: todayStr,

    /** 全エリア一覧 */
    getAreas: function () {
      return AREAS.slice();
    },

    /** カテゴリ一覧 */
    getCategories: function () {
      return CATEGORIES.slice();
    },

    /** 告知一覧を取得（オプションでフィルタ） */
    listOffers: function (opts) {
      opts = opts || {};
      var today = todayStr();
      var offers = read(OFFERS_KEY, []).map(normalizeStatus);

      // 今日の告知のみ（前日以前を除外）
      if (opts.todayOnly !== false) {
        offers = offers.filter(function (o) {
          return isoToDate(o.createdAt) >= today;
        });
      }

      if (opts.area && opts.area !== 'all') {
        offers = offers.filter(function (o) { return o.area === opts.area; });
      }
      if (opts.category && opts.category !== 'all') {
        offers = offers.filter(function (o) { return o.category === opts.category; });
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
          return (o.title + (o.description || '') + o.storeName).toLowerCase().indexOf(kw) !== -1;
        });
      }

      // 新しい告知を上に（販売中を先に）
      offers.sort(function (a, b) {
        var aAvail = a.status === 'available' ? 0 : 1;
        var bAvail = b.status === 'available' ? 0 : 1;
        if (aAvail !== bAvail) return aAvail - bAvail;
        return (b.updatedAt || '').localeCompare(a.updatedAt || '');
      });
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
        category: data.category || 'その他',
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
      return function unsubscribe() {
        listeners = listeners.filter(function (cb) { return cb !== callback; });
      };
    },

    /** プロトタイプ用: 全データ初期化（サンプルデータに戻す） */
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
