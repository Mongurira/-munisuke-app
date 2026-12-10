# ムニ助電卓

時計付きのシンプルな電卓アプリです。画面の上に現在の時刻、その下に電卓があります。
iPad / iPhone のホーム画面に追加すると、アプリのように全画面で使えます(オフラインでも動きます)。

## GitHub Pages で公開する

1. GitHub のリポジトリで **Settings → Pages** を開く
2. **Build and deployment** の Source を「Deploy from a branch」にする
3. Branch で公開したいブランチ(例: `main`)と `/ (root)` を選んで **Save**
4. 数分後に `https://<ユーザー名>.github.io/-munisuke-app/` で開けるようになります

## iPad のホーム画面に追加する

1. iPad の **Safari** で上の URL を開く
2. 共有ボタン(□に↑)をタップ
3. 「**ホーム画面に追加**」を選んで「追加」
4. ホーム画面の「ムニ助電卓」アイコンから起動すると全画面で表示されます

## 使い方

- `AC` / `C` : 全部消す / 入力中の数字だけ消す
- `±` : プラス・マイナス切り替え
- `%` : パーセント(`100 + 10 %` → 10 のように、足し算・引き算では前の数の◯%)
- `=` を続けて押すと、直前の計算をくり返します
- 外付けキーボードの数字・`+ - * /`・Enter・Esc・Backspace も使えます

## ファイル構成

| ファイル | 内容 |
| --- | --- |
| `index.html` | 画面 |
| `style.css` | 見た目 |
| `app.js` | 時計と電卓の処理 |
| `manifest.webmanifest` | ホーム画面用アプリ情報 |
| `sw.js` | オフライン用キャッシュ(ファイルを更新したら `CACHE` の番号を上げる) |
| `icons/` | アイコン画像 |
| `tools/make_icons.py` | アイコンを作り直すスクリプト(`python3 tools/make_icons.py`、Pillow が必要) |

---

# ムニスケ温湿度計(`ondo/`)

SwitchBot 温湿度計プラスの温度・湿度を表示し、状態によってムニスケの動きとセリフが変わるページです。
`https://<ユーザー名>.github.io/-munisuke-app/ondo/` で開けます。iPad の Safari で開いて「ホーム画面に追加」すると全画面で使えます(電卓とは別のアイコンになります)。

| 状態 | ムニスケ |
| --- | --- |
| 18℃未満 | ブルブル震える |
| 28℃超え | 暑そうにバテる |
| 湿度40%未満 | カラカラでジタバタ「お水ちょうだい〜」 |
| 湿度40〜60% | のんびりゆらゆら、たまに手を振る |
| 湿度60%超え | ご機嫌でダンス |

温度がつらいとき(18℃未満・28℃超え)は温度の動きを優先し、セリフで湿度のことも言います。
動きの確認は `ondo/?t=15&h=50` のように温度・湿度を URL に付けると、その値で表示できます。

## データの取得

- `.github/workflows/switchbot.yml` が 10 分ごと(GitHub の混雑で遅れることあり)に `tools/fetch_switchbot.py` を実行し、
  SwitchBot API v1.1 のデバイス一覧から温湿度計プラス(MeterPlus)を自動で探して温度・湿度を取得します
- 保存するのは `ondo/data.json` の温度・湿度・取得時刻だけで、main にコミットされます
- 認証はリポジトリのシークレット `SWITCHBOT_TOKEN` / `SWITCHBOT_SECRET` を使います。トークン・シークレット・デバイスID はログやファイルに出しません
- Actions 画面の「ムニスケ温湿度計 データ取得」→「Run workflow」で手動実行もできます
- GitHub の定期実行(schedule)は動かない・遅れることがあるため、**Cloudflare Workers の Cron Triggers(10分ごと)から起動**しています(schedule も予備として残しています)
  - Worker のコードは `cloudflare/worker.js`。GitHub API の workflow_dispatch を呼ぶだけで、URL にアクセスされても 404 を返します
  - Worker の暗号化シークレット `GH_TOKEN` に、fine-grained トークン(対象 -munisuke-app のみ、権限 Actions: Read and write のみ、期限 2027-12-10)を保存しています
  - SwitchBot のトークン・シークレットは GitHub のシークレットの中だけで使い、Cloudflare には渡しません
  - 何度起動されても、前回の取得から4分以内なら SwitchBot には問い合わせません(API の使いすぎ防止)
  - トークンの期限が切れると更新が止まります。GitHub で「Regenerate token」して、Cloudflare の `GH_TOKEN` を入れ替えてください

| ファイル | 内容 |
| --- | --- |
| `ondo/index.html` / `style.css` / `app.js` | 温湿度計の画面・見た目・動き |
| `ondo/manifest.webmanifest` / `ondo/icons/` | ホーム画面用アプリ情報とアイコン |
| `ondo/data.json` | 取得した温度・湿度(自動で更新) |
| `tools/fetch_switchbot.py` | SwitchBot から値を取得するスクリプト |
| `tools/make_ondo_icons.py` | 温湿度計のアイコンを作り直すスクリプト |
