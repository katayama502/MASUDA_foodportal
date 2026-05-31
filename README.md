# 益田おすそわけ（MASUDA_foodportal）

島根県益田市の飲食店向け **食品ロス削減プラットフォーム** のプロトタイプです。

飲食店がその日に余った料理を「おトクな価格」で告知し、買いに行ける人が
通常より安く購入できる仕組みを目指します。廃棄コストを減らして店舗が潤い、
子どもや忙しい世代が「体に良くて美味しいもの」を食べられる循環をつくります。

---

## 🎯 コンセプト

- **店舗**：「今この商品が余っています」を告知（手入力）
- **利用者**：その日に買いに行ける人が、通常価格より安く購入
- **閲覧はログイン不要**：誰でもすぐ告知を見られる
- **売り切れ即反映**：在庫が0になると自動で「売り切れ」表示
- **低コスト運用**：静的サイトなので無料〜低コストでホスティング可能

---

## 📂 構成

```
MASUDA_foodportal/
├── index.html              … 公開ページ（告知一覧／ログイン不要）
├── store.html              … 店舗管理ページ（告知の登録・在庫管理／手入力）
├── netlify.toml            … Netlify ホスティング設定（セキュリティヘッダー・リダイレクト）
├── _headers                … Netlify ヘッダーファイル（netlify.toml と組み合わせて強化）
├── assets/
│   ├── css/style.css
│   └── js/
│       ├── store-data.js   … データアクセス層（DataStore）★差し替えポイント
│       ├── public.js       … 公開ページのロジック
│       └── admin.js        … 店舗管理ページのロジック
├── firestore.rules         … 本番移行用 Firestore セキュリティルール
└── docs/
    ├── firebase-migration.md  … Firebase 接続への移行ガイド
    └── netlify-deploy.md      … Netlify デプロイ詳細ガイド
```

---

## 🚀 動かし方（プロトタイプ）

サーバー不要です。以下のいずれかで開けます。

**A. そのままブラウザで開く**
`index.html` をダブルクリック。

**B. 簡易サーバーで開く（推奨）**
```bash
# リポジトリのルートで
python3 -m http.server 8000
# → ブラウザで http://localhost:8000/ を開く
```

### 使い方
1. `index.html`（告知を見る）… エリアや商品名で絞り込み、おトクな告知を閲覧
2. `store.html`（店舗の方はこちら）… 店舗を追加 → 告知を登録 → 「1つ売れた」「売り切れ」で在庫管理
3. 在庫を0にすると、閲覧ページに**即時で売り切れが反映**されます（別タブでも反映）

> プロトタイプのデータは、その端末のブラウザ（localStorage）にのみ保存されます。
> 「サンプルデータに戻す」ボタンでいつでも初期化できます。

---

## ☁️ Netlify でのデプロイ

### ワンクリックデプロイ（最速）

GitHub リポジトリと Netlify を連携することで、`main` ブランチへのプッシュが
自動デプロイされます。

1. [Netlify](https://app.netlify.com/) にサインアップ（GitHub アカウントで可）
2. **"Add new site" → "Import an existing project"** をクリック
3. GitHub を選択し、本リポジトリを選択
4. ビルド設定はそのまま（静的サイトのため不要）→ **Deploy site** をクリック
5. 数十秒でデプロイ完了。自動生成された URL でアクセス可能

詳細な手順は **[docs/netlify-deploy.md](docs/netlify-deploy.md)** を参照してください。

### URL 構造

| URL | 実体ファイル | 説明 |
|-----|-------------|------|
| `/` | `index.html` | 公開告知一覧（ログイン不要） |
| `/store` | `store.html` | 店舗管理ページ（200リダイレクト） |
| `/admin` | `store.html` | 管理ページの別名（200リダイレクト） |

`netlify.toml` の `[[redirects]]` 設定により、`.html` 拡張子なしの URL
（`/store`、`/admin`）でもアクセスできます。これは **200 リダイレクト（URL を変えずに内部で転送）**
なので、ブラウザのアドレスバーの URL はそのまま維持されます。

### `netlify.toml` について

リポジトリルートの `netlify.toml` には以下が設定されています：

| 設定 | 内容 |
|------|------|
| `[build] publish = "."` | リポジトリルートをそのまま公開 |
| `X-Frame-Options: DENY` | クリックジャッキング対策 |
| `X-Content-Type-Options: nosniff` | MIME スニッフィング対策 |
| `Referrer-Policy` | リファラ情報の漏洩防止 |
| `Strict-Transport-Security` | HTTPS 強制（1年間） |
| `Content-Security-Policy` | XSS 対策・外部リソース制限 |
| `/store` → `store.html` (200) | 拡張子なし URL のサポート |
| `/admin` → `store.html` (200) | 管理ページの別名アクセス |

### Netlify 運用時の注意事項

- **localStorage はブラウザ単位の保存**です。Netlify でホストしても、異なるブラウザ・
  端末間でデータは共有されません。
- プロトタイプ段階では、告知の登録・確認を**同じブラウザ上**で行ってください。
- 複数人で共有するには **Firebase（Firestore）への移行**が必要です（[移行ガイド参照](docs/firebase-migration.md)）。
- Netlify の無料プランは帯域幅 100 GB/月・ビルド 300 分/月の制限があります。
  静的サイトのみのため通常は無料枠内で運用できます。

---

## 🛤️ 開発ロードマップ

| フェーズ | 内容 | 状態 |
|---------|------|------|
| **1. プロトタイプ** | 手入力運用・静的サイト・localStorage | ✅ 本リポジトリ |
| **1.5. Netlify 公開** | GitHub 連携・自動デプロイ・セキュリティヘッダー | ✅ `netlify.toml` 整備済み |
| **2. Firebase 接続** | Firestore でデータ共有・店舗ログイン認証 | 📄 [移行ガイド](docs/firebase-migration.md) |
| **3. 機能拡張** | 通知・お気に入り・地図・アクセス解析 など | 💡 構想 |

データ層（`DataStore`）を抽象化しているため、フェーズ2では
`store-data.js` の中身を Firestore 実装に差し替えるだけで、画面はそのまま動きます。
詳細は **[docs/firebase-migration.md](docs/firebase-migration.md)** を参照してください。

---

## 💡 今後の検討事項（メモ）

- 店舗向けの本人確認・利用規約
- 食品衛生面の注意書き（受取時間・アレルギー表示など）
- 決済（現地払い前提か、事前決済を入れるか）
- 利用者への通知（LINE連携など、コストを抑えた手段）
