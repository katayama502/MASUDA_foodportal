# Netlify デプロイ詳細ガイド

「益田おすそわけ（MASUDA_foodportal）」を Netlify で公開するための手順書です。

---

## 目次

1. [GitHub リポジトリの準備](#1-github-リポジトリの準備)
2. [Netlify アカウントの作成と連携](#2-netlify-アカウントの作成と連携)
3. [デプロイの確認](#3-デプロイの確認)
4. [カスタムドメインの設定](#4-カスタムドメインの設定)
5. [プレビューデプロイの活用](#5-プレビューデプロイの活用)
6. [将来の Firebase 連携時の変更点](#6-将来の-firebase-連携時の変更点)
7. [トラブルシューティング](#7-トラブルシューティング)

---

## 1. GitHub リポジトリの準備

### 1-1. リポジトリを作成する

```bash
# ローカルでリポジトリを初期化
git init
git add .
git commit -m "Initial commit: MASUDA_foodportal prototype"
```

GitHub.com で新規リポジトリを作成し、プッシュします：

```bash
git remote add origin https://github.com/<your-username>/masudafoodportal.git
git branch -M main
git push -u origin main
```

### 1-2. ブランチ戦略（推奨）

| ブランチ | 用途 |
|---------|------|
| `main` | 本番公開（Netlify が自動デプロイ） |
| `dev` / `feature/*` | 開発・機能追加（プレビューデプロイが生成される） |

### 1-3. `.gitignore` の確認

以下のファイルは Git 管理外にすることを推奨します：

```gitignore
# Netlify の自動生成ファイル
.netlify/

# Firebase の秘密情報（将来の移行時に注意）
assets/js/firebase-config.js
.firebaserc
firebase.json

# OS / エディタ生成ファイル
.DS_Store
Thumbs.db
.vscode/settings.json
```

---

## 2. Netlify アカウントの作成と連携

### 2-1. サインアップ

1. [https://app.netlify.com/](https://app.netlify.com/) にアクセス
2. **"Sign up"** → **"GitHub でサインアップ"** を選択（GitHub アカウントを使うと連携が楽）
3. Netlify が GitHub へのアクセス許可を求めるので承認する

### 2-2. サイトの追加

1. ダッシュボードで **"Add new site"** → **"Import an existing project"** をクリック
2. **"Deploy with GitHub"** を選択
3. リポジトリ一覧から `masudafoodportal` を選択
4. ビルド設定画面：

   | 項目 | 設定値 |
   |------|--------|
   | Branch to deploy | `main` |
   | Base directory | （空欄） |
   | Build command | （空欄）※静的サイトのためビルド不要 |
   | Publish directory | `.` |

5. **"Deploy site"** をクリック → 数十秒でデプロイ完了

### 2-3. デプロイ後の自動 URL

Netlify がランダムな URL を自動生成します（例: `https://amazing-banach-4f3d2a.netlify.app`）。
この URL は後からカスタムドメインに変更できます。

---

## 3. デプロイの確認

### 3-1. 基本動作の確認

デプロイ完了後、以下の URL が正常に動作することを確認します：

- `https://<your-site>.netlify.app/` → 公開告知一覧（`index.html`）
- `https://<your-site>.netlify.app/store` → 店舗管理ページ（`/store` → `store.html` にリダイレクト）
- `https://<your-site>.netlify.app/admin` → 店舗管理ページ（`/admin` → `store.html` にリダイレクト）

### 3-2. セキュリティヘッダーの確認

ブラウザの開発者ツール（F12）→ Network タブ → レスポンスヘッダーに以下が含まれていれば OK：

```
X-Frame-Options: DENY
X-Content-Type-Options: nosniff
Referrer-Policy: strict-origin-when-cross-origin
Strict-Transport-Security: max-age=31536000; includeSubDomains; preload
```

オンラインツール [https://securityheaders.com/](https://securityheaders.com/) でも確認できます。

### 3-3. localStorage の動作確認

プロトタイプでは localStorage を使用します。Netlify 上でも以下を確認します：

1. `/store` で店舗を追加・告知を登録
2. `/`（公開ページ）に戻り、登録した告知が表示される
3. 別タブで `/` を開いても告知が反映される（同一ブラウザ内のみ）

> **注意**: 別の PC やスマートフォンからアクセスしても、登録したデータは見えません。
> これはプロトタイプの制約です。本番運用には Firebase への移行が必要です。

---

## 4. カスタムドメインの設定

### 4-1. ドメインを取得する

島根県益田市向けのサービスであれば、以下のようなドメインが候補です：

- `masuda-osusowake.jp`
- `foodportal-masuda.net`
- `osusowake.masuda.jp`（`masuda.jp` が取得できる場合）

ドメインは [お名前.com](https://www.onamae.com/)、[Cloudflare Registrar](https://www.cloudflare.com/products/registrar/) などで取得できます。

### 4-2. Netlify にカスタムドメインを設定

1. Netlify ダッシュボード → 対象サイト → **"Domain settings"**
2. **"Add custom domain"** → ドメイン名を入力 → **"Verify"**
3. DNS 設定の指示に従う（2 種類の方法があります）：

**方法 A：ネームサーバーを Netlify に変更（推奨・簡単）**

ドメイン管理会社のダッシュボードで、ネームサーバーを Netlify のものに変更：
```
dns1.p01.nsone.net
dns2.p01.nsone.net
dns3.p01.nsone.net
dns4.p01.nsone.net
```

**方法 B：CNAME レコードで設定（既存 DNS を維持したい場合）**

```
CNAME  www  <your-site>.netlify.app.
A      @    75.2.60.5
```

### 4-3. HTTPS の自動設定

カスタムドメインを追加すると、Netlify が **Let's Encrypt** を使って SSL 証明書を
自動で発行・更新します。設定後は自動的に HTTPS でアクセスされます。

---

## 5. プレビューデプロイの活用

### 5-1. プレビューデプロイとは

`main` 以外のブランチ（`dev`、`feature/*` など）にプッシュすると、
Netlify が本番とは別の一時 URL を自動生成します。

例：`https://deploy-preview-3--amazing-banach-4f3d2a.netlify.app/`

### 5-2. 活用シナリオ

**新機能の確認**：
```bash
git checkout -b feature/add-store-map
# … 地図機能を実装 …
git push origin feature/add-store-map
# → Netlify がプレビュー URL を生成
# → 実際の環境で動作確認してから main にマージ
```

**店舗オーナーへのデモ**：
- プレビュー URL を共有することで、本番環境を壊さずに新機能を見てもらえる
- フィードバックを反映してから `main` にマージ

### 5-3. GitHub との連携（Pull Request）

GitHub で Pull Request を作成すると、Netlify が PR にコメントでプレビュー URL を投稿します：

```
Deploy Preview for masuda-osusowake ready!
Preview: https://deploy-preview-5--amazing-banach-4f3d2a.netlify.app
```

これにより、コードレビューと実機確認を同時に行えます。

---

## 6. 将来の Firebase 連携時の変更点

Firebase（Firestore）に移行する際、Netlify の設定で変更が必要な箇所を事前に把握しておきます。

### 6-1. `netlify.toml` の CSP ヘッダー更新

現在の `Content-Security-Policy` はすでに Firebase のドメインを許可しています：

```toml
Content-Security-Policy = "... connect-src 'self' https://*.googleapis.com https://*.firebaseio.com; ..."
```

Firebase 接続後に追加が必要になる可能性があるドメイン：

```
https://firestore.googleapis.com
https://<project-id>.firebaseapp.com
https://identitytoolkit.googleapis.com  # Authentication 用
```

必要に応じて `connect-src` に追加してください。

### 6-2. 環境変数の設定

Firebase の API キー等をソースコードに直書きしないために、
Netlify の環境変数機能を使います：

1. Netlify ダッシュボード → "Site settings" → "Environment variables"
2. 以下を追加：

   | キー | 値 |
   |------|-----|
   | `FIREBASE_API_KEY` | Firebase コンソールから取得 |
   | `FIREBASE_PROJECT_ID` | Firebase プロジェクト ID |
   | `FIREBASE_AUTH_DOMAIN` | `<project-id>.firebaseapp.com` |

3. `assets/js/firebase-config.js` でビルド時に埋め込む、
   またはサーバーレス関数（Netlify Functions）で安全に渡す

> **注意**: 静的サイトの場合、`FIREBASE_API_KEY` などはブラウザから見えます。
> Firebase の API キー自体は公開しても問題ありませんが、
> Firestore のセキュリティルール（`firestore.rules`）で
> 適切にアクセス制御を設定することが重要です。

### 6-3. Firebase Hosting への移行を検討する場合

Firebase に移行した段階で、**Firebase Hosting** に乗り換えることも選択肢です：

| 比較項目 | Netlify | Firebase Hosting |
|---------|---------|-----------------|
| 無料枠 | 100 GB/月・300 分ビルド | 10 GB/月・360 MB/日 |
| CDN | グローバル | グローバル |
| HTTPS | 自動 | 自動 |
| カスタムドメイン | ○ | ○ |
| Firebase との統合 | 追加設定必要 | シームレス |
| デプロイコマンド | `git push` | `firebase deploy` |

Netlify は GitHub 連携の使いやすさが優れており、Firebase との統合が完了するまで
Netlify を使い続けることも現実的です。

---

## 7. トラブルシューティング

### Q. デプロイしたのに `/store` にアクセスできない（404 になる）

`netlify.toml` の `[[redirects]]` 設定を確認してください。ファイルがリポジトリルートに
存在し、正しく記述されているか確認します：

```toml
[[redirects]]
  from = "/store"
  to = "/store.html"
  status = 200
```

Netlify のデプロイログ（ダッシュボード → "Deploys" → 最新のデプロイ → "Deploy log"）
で `netlify.toml` が読み込まれているか確認できます。

### Q. サイトにアクセスすると HTTPS にならない

カスタムドメインを設定している場合、DNS の伝播に最大 48 時間かかることがあります。
"Domain settings" → "HTTPS" セクションで証明書の状態を確認してください。

### Q. localStorage のデータが消えた

- ブラウザのキャッシュ・Cookie をクリアした場合、localStorage も削除されます
- シークレットモード（プライベートブラウジング）では、ウィンドウを閉じるとデータが消えます
- これはプロトタイプの制約です。本番運用には Firebase への移行が必要です

### Q. セキュリティヘッダーが反映されない

`_headers` ファイルと `netlify.toml` の両方に設定がある場合、`_headers` が優先されます。
意図しない上書きが発生していないか確認してください。

Netlify のヘッダー確認ツール：
ダッシュボード → "Site settings" → "Headers" セクション

---

## 参考リンク

- [Netlify 公式ドキュメント](https://docs.netlify.com/)
- [netlify.toml リファレンス](https://docs.netlify.com/configure-builds/file-based-configuration/)
- [Netlify カスタムドメイン設定ガイド](https://docs.netlify.com/domains-https/custom-domains/)
- [Netlify セキュリティヘッダー](https://docs.netlify.com/routing/headers/)
- [Firebase 移行ガイド](firebase-migration.md)
