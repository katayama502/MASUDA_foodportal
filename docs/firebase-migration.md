# Firebase 接続への移行ガイド

このプロトタイプは、本格運用が決まった段階で **Firebase（Firestore + Hosting）** に
スムーズに切り替えられるよう設計しています。画面側のコード（`public.js` / `admin.js`）は
**データアクセス層 `DataStore`（`assets/js/store-data.js`）経由でのみデータに触れる**ため、
この層の中身を差し替えるだけで移行できます。

---

## 1. なぜこの構成にしたか

| 項目 | プロトタイプ（現在） | 本番（Firebase接続後） |
|------|------------------|--------------------|
| データ保存先 | ブラウザの localStorage | Cloud Firestore |
| リアルタイム更新 | `storage` イベント / 内部通知 | Firestore `onSnapshot()` |
| 認証 | なし（手入力） | Firebase Authentication（店舗ログイン） |
| ホスティング | 静的ファイル（GitHub Pages 等・無料） | Firebase Hosting（無料枠あり） |
| 閲覧者 | ログイン不要 | ログイン不要（要件通り維持） |
| 運営コスト | ほぼ0 | 無料枠内ならほぼ0、規模拡大時に従量課金 |

閲覧（告知を見る）は移行後も**ログイン不要のまま**にできます。
書き込み（告知の登録・在庫更新）だけを認証必須にします。

---

## 2. 移行手順（概要）

### Step 1. Firebase プロジェクト作成
1. <https://console.firebase.google.com/> でプロジェクト作成
2. Firestore Database を「本番モード」で有効化
3. Authentication でメール/パスワード（または電話番号）を有効化

### Step 2. SDK の読み込み
各 HTML の `</body>` 直前に追加：

```html
<script type="module" src="assets/js/firebase-config.js"></script>
```

`assets/js/firebase-config.js`（新規・APIキーはコンソールから取得）：

```js
import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.x/firebase-app.js';
import { getFirestore } from 'https://www.gstatic.com/firebasejs/10.x/firebase-firestore.js';

const app = initializeApp({
  apiKey: '...', authDomain: '...', projectId: '...', /* ... */
});
window.__db = getFirestore(app);
```

### Step 3. `DataStore` の中身を Firestore 実装に差し替え
`store-data.js` の各メソッドを、以下の対応で置き換えます。
**メソッド名・引数・戻り値の形は変えない**こと（画面側を触らずに済みます）。

| DataStore のメソッド | Firestore 実装 |
|---------------------|----------------|
| `listOffers(opts)` | `getDocs(query(collection(db,'offers'), where(...)))` |
| `getOffer(id)` | `getDoc(doc(db,'offers',id))` |
| `addOffer(data)` | `addDoc(collection(db,'offers'), data)` |
| `updateOffer(id,patch)` | `updateDoc(doc(db,'offers',id), patch)` |
| `decrementStock(id)` | `runTransaction()` で在庫を安全に -1 |
| `markSoldOut(id)` | `updateDoc(..., {quantity:0, status:'soldout'})` |
| `removeOffer(id)` | `deleteDoc(doc(db,'offers',id))` |
| `subscribe(cb)` | `onSnapshot(query(...), snap => cb(...))` |
| `listStores()` / `addStore()` | `collection(db,'stores')` を同様に |

> メソッドが Promise を返すようになるため、画面側の呼び出しに `await` を付ける
> 軽微な調整のみが必要です（関数のインターフェイスは維持されます）。

### Step 4. デプロイ
```bash
npm install -g firebase-tools
firebase login
firebase init hosting   # 公開ディレクトリはこのリポジトリのルート
firebase deploy
```

---

## 3. データモデル（Firestore コレクション設計）

### `stores` コレクション
```
stores/{storeId}
  name: string        // 店舗名
  area: string        // エリア
  tel: string         // 電話番号
  ownerUid: string    // ログインユーザー(店舗)のUID ← 認証導入時に追加
  createdAt: timestamp
```

### `offers` コレクション
```
offers/{offerId}
  storeId: string
  storeName: string   // 一覧表示用に非正規化
  area: string
  title: string
  description: string
  originalPrice: number
  price: number
  quantity: number
  pickupFrom: string  // "17:00"
  pickupTo: string    // "19:30"
  status: 'available' | 'soldout'
  createdAt: timestamp
  updatedAt: timestamp
```

---

## 4. セキュリティルール（`firestore.rules` の例）

`firestore.rules` を参照してください。
要点：
- **読み取り（告知の閲覧）は誰でも可** → 要件「ログインなしで閲覧」を満たす
- **書き込みはログイン済みの店舗オーナーのみ** → 自店舗の告知だけ編集できる
