# 運用マニュアル（AIエージェント向け）

`aegisfleet/rakuten-kaimawari`（ポちの楽天買いまわりお買い得カタログ）において、AIエージェントが商品データの調査・追加・既存更新・検証・GitHub反映を安全かつ一貫して行うための運用マニュアルです。

## 1. リポジトリ概要

- **リポジトリ**: `aegisfleet/rakuten-kaimawari`（Public）
- **公開サイト**: `https://aegisfleet.github.io/rakuten-kaimawari/`
- **技術スタック**: Astro `^7.5.3` / Tailwind CSS v4（`@tailwindcss/vite`）/ TypeScript `^6.0.0` / Nanostores
- **デプロイ**: `main` ブランチへのマージをトリガーに `.github/workflows/deploy.yml` が `npm run build` を実行し、GitHub Pages へ自動デプロイ
- **主なファイル構成**:
  - `src/content.config.ts`: 商品コレクションの Zod スキーマ定義
  - `src/data/categories.json`: カテゴリ一覧（`sweets`, `food`, `drink`, `daily`, `beauty`, `fashion`, `gadget`, `digital`, `other`）
  - `src/data/items/*.json`: 商品データ本体（1商品 = 1 JSONファイル）
  - `src/pages/items.json.ts`, `llms.txt.ts`, `llms-full.txt.ts`: 商品データから自動生成されるエンドポイント

## 2. 1日あたりの運用目安（日次メンテナンス）

件数は固定とし、日によって変動させません（2026-12-26決定）。

- **既存商品の更新チェック**: **1日 10件（ローテーション）**
  - `status: "active"` の商品から `priceCheckedAt` が古い順に選定する。
  - 100件規模なら約10日で全件1周でき、お買い物マラソン・スーパーSALE前の価格／送料／在庫切れ検知に間に合う。
- **新規商品の調査・追加**: **1日 5件**
  - 買いまわりで選びやすい食べ物・消耗品を中心にする: 5件中3件以上を `food` / `sweets` / `drink` / `daily` から選ぶ。
  - `gadget` と `fashion` は各最大1件まで。安いUSBケーブルや靴下のような同一商品タイプばかりにならないよう、既に複数登録のあるタイプは原則追加せず、商品タイプを分散させる。
  - 品質基準は下げてまで件数を埋めない。条件を満たす候補が足りない場合は、不足分と理由を完了報告に記載する。

## 3. 商品選定ルール（新規追加・更新共通）

### 必須条件
- **価格帯**: 原則として **税込 1,000円〜2,000円**（スキーマ上の上限は 5,000円だが、カタログ方針は 1,000円〜2,000円帯）
- **送料**: `freeShipping: true`（送料無料・メール便／ネコポス含む）
  - 楽天アフィリエイトの商品リンク作成画面で「送料別」と表示される場合は、タイトルに「送料無料」と書かれていても除外する。
- **ショップ重複は許容**: 同一ショップでも異なる商品なら登録してよい（2026-12-26変更）。ただし1日の新規追加で同一ショップは最大1件までとし、既存と同ショップの場合は商品タイプの異なるものを選ぶ。同一商品（同一 `id`）の重複登録は禁止。
- **商品画像**: 楽天公式サムネイルの直接URL（`https://thumbnail.image.rakuten.co.jp/...`）を使用する。
  - 楽天アフィリエイトの商品リンク作成画面から `https://hbb.afl.rakuten.co.jp/hgb/...` を取得した場合は、クエリパラメータ `pc=` の値（URLデコード済み）を抽出して保存する（`hbb.afl.rakuten.co.jp` は Private DNS や広告ブロッカーで画像がブロックされやすいため、`<img>` には使用しない）。
  - `default_image.gif` や画像利用不可の商品は除外する。
- **確認不能データの捏造禁止**: 認証必須画面やアクセス制限等で価格・画像・アフィリエイトURLが確認できない場合は、推測で埋めずスキップし、完了報告に理由を記載する。

### 既存商品で条件を外れた場合の扱い
- 税込2,000円超・送料無料外れ・販売終了／在庫切れになった場合は、ファイルを削除せず **`"status": "archived"`** に更新し、`priceCheckedAt` を当日の日付にする（変更理由を `verdict` または PR 本文に記載）。
- 確認できたアクティブ商品は、変更の有無にかかわらず `priceCheckedAt` を当日の日付（`YYYY-MM-DD`）へ更新する。

### 価格履歴（過去最高・過去最低・現在）の蓄積
- 各商品に `priceHighest` / `priceHighestAt`（過去最高価格とその確認日）、`priceLowest` / `priceLowestAt`（過去最低価格とその確認日）を持ち、現在の価格は `price` が表す（2026-12-28導入）。
- 新規追加時は最高・最低とも登録価格で初期化し、確認日は登録日にする。
- 更新チェックで価格が変わっていたら `price` を新しい価格へ更新し、最高を超えたら `priceHighest` と `priceHighestAt`、最低を下回ったら `priceLowest` と `priceLowestAt` を当日の日付で更新する。同額の場合は最高・最低・その日付を変更しない。
- 2,000円超で archived 化する場合も、確認した価格を `price` と最高・最低へ反映してから archived 化する（スキーマ上限5,000円を超える価格の場合は `price` は据え置き、`priceHighest` のみ更新する）。

## 4. JSONスキーマとファイル命名規則

- **ファイル名**: `src/data/items/<shopId>-<itemCode>.json`
- **ID**: ファイル名の拡張子を除いた `<shopId>-<itemCode>` と一致させる

| フィールド | 型 | 必須 | 内容・制約 |
| --- | --- | :---: | --- |
| `id` | string | ○ | `<shopId>-<itemCode>` |
| `title` | string | ○ | 読みやすく整理した商品名（過度な装飾ワードを削る） |
| `price` | int | ○ | 現在の税込価格（運用基準: `1000`〜`2000`、Zod制約: `1000`〜`5000`） |
| `priceHighest` / `priceHighestAt` | int / string | △ | 過去最高価格とその確認日（新規追加時は登録価格・登録日で初期化） |
| `priceLowest` / `priceLowestAt` | int / string | △ | 過去最低価格とその確認日（新規追加時は登録価格・登録日で初期化） |
| `freeShipping` | boolean | ○ | 運用基準は `true` |
| `category` | enum | ○ | `sweets` / `food` / `drink` / `daily` / `beauty` / `fashion`（靴下・ハンカチ・エコバッグ等の衣類・ファッション小物） / `gadget`（スマホ周辺機器・充電器・フィルム等） / `digital`（楽券・eギフト専用） / `other` |
| `tags` | string[] | ○ | 検索・絞り込み用タグ（例: `["1000円ポッキリ", "メール便"]`） |
| `shopId` | string | ○ | `item.rakuten.co.jp/<shopId>/<itemCode>/` の `<shopId>`。同一ショップの複数登録可（異なる商品に限る） |
| `shopName` | string | ○ | 楽天市場上のショップ名 |
| `shopUrl` | url | △ | `https://www.rakuten.co.jp/<shopId>/` |
| `affiliateUrl` | url | ○ | 楽天アフィリエイトの `hb.afl.rakuten.co.jp` リンク |
| `shortUrl` | url | △ | 短縮URL（`https://a.r10.to/...`） |
| `imageUrl` | url | △ | 公式商品画像の直接URL（`https://thumbnail.image.rakuten.co.jp/...`） |
| `commissionRate` | number | △ | アフィリエイト料率（%・0〜50） |
| `summary` | string | ○ | 内容量・特徴・レビュー件数の簡潔な要約 |
| `unitPrice` | string | ○ | 実質単価の目安（例: `1包あたり約9.0円`） |
| `priceBenchmark` | object | △ | 一般相場との比較（`verdict`: `cheaper`/`average`/`higher`、`reference`: 具体的な比較対象と相場目安）。新規追加・更新時は原則記入 |
| `verdict` | string | ○ | 買いまわり目線での評価コメント |
| `score` | int | ○ | `0`〜`100`。`scoreBreakdown` の5項目合計と厳密一致 |
| `scoreBreakdown` | object | ○ | 下記「5. 採点基準」参照 |
| `addedAt` | string | △ | 初回登録日 `YYYY-MM-DD`（新規追加時に当日を設定。既存商品の更新チェック時は変更しない） |
| `priceCheckedAt` | string | ○ | 最終確認日 `YYYY-MM-DD` |
| `status` | enum | ○ | `"active"` または `"archived"` |

### JSON例
```json
{
  "id": "maruiwa-m01",
  "title": "マルイワ食品 ふりかけ 5種類セット（個包装・メール便）",
  "price": 1000,
  "priceHighest": 1000,
  "priceHighestAt": "2026-12-25",
  "priceLowest": 1000,
  "priceLowestAt": "2026-12-25",
  "freeShipping": true,
  "category": "food",
  "tags": ["1000円ポッキリ", "メール便", "ふりかけ"],
  "shopId": "maruiwa",
  "shopName": "マルイワ食品 楽天市場店",
  "shopUrl": "https://www.rakuten.co.jp/maruiwa",
  "affiliateUrl": "https://hb.afl.rakuten.co.jp/ichiba/...",
  "shortUrl": "https://a.r10.to/TCAxjC",
  "imageUrl": "https://thumbnail.image.rakuten.co.jp/@0_mall/maruiwa/cabinet/...jpg?_ex=240x240",
  "commissionRate": 20.0,
  "summary": "お弁当や毎日の食卓に便利な5種類の個包装ふりかけ詰め合わせ。レビュー1,400件超・メール便送料無料1,000円。",
  "unitPrice": "1種あたり200円",
  "priceBenchmark": {
    "verdict": "average",
    "reference": "スーパーの個包装ふりかけ（150〜250円/袋）とほぼ同等・送料無料で食べ比べ向き"
  },
  "verdict": "食べ比べできて常温保存もOK。レビュー実績が厚く1,000円ポッキリで店舗数を埋めやすい厳選食品枠。",
  "score": 86,
  "scoreBreakdown": {
    "costPerformance": 25,
    "efficiency": 25,
    "review": 17,
    "practicality": 13,
    "bonus": 6
  },
  "addedAt": "2026-12-25",
  "priceCheckedAt": "2026-12-25",
  "status": "active"
}
```

## 5. 5軸100点「お買い得スコア」採点基準

| 評価軸（キー） | 配点 | 採点目安 |
| --- | :---: | --- |
| 実質単価・相場コスパ（`costPerformance`） | 30点 | 1個・100g・1食あたりの単価と一般相場の比較 |
| 買いまわり効率（`efficiency`） | 25点 | 税込1,000〜1,200円台・送料無料・メール便対応など |
| レビューの質と実績（`review`） | 20点 | レビュー件数・評価点・構造的な欠陥レビューの有無 |
| 実用性・消費しやすさ（`practicality`） | 15点 | 日用品・常備食などムダ買いになりにくいか |
| 楽天独自の還元上乗せ（`bonus`） | 10点 | スーパーDEAL・ポイント倍率・アフィリエイト料率などの加点 |

- **必須制約**: `score === costPerformance + efficiency + review + practicality + bonus`

## 6. 検証コマンド（PR作成前に必ず実行）

### Pythonによる全件整合性チェック（Node環境がないVMでも実行可能）
```bash
python3 - << 'EOF'
import json, re
from pathlib import Path

valid_cats = {c["slug"] for c in json.loads(Path("src/data/categories.json").read_text(encoding="utf-8"))}
required = {
    "id", "title", "price", "freeShipping", "category", "tags",
    "shopId", "shopName", "affiliateUrl", "summary", "unitPrice",
    "verdict", "score", "scoreBreakdown", "priceCheckedAt", "status",
}
limits = {
    "costPerformance": 30, "efficiency": 25, "review": 20,
    "practicality": 15, "bonus": 10,
}

seen_shops = {}
seen_ids = set()
cats = {}
active = 0

for fp in sorted(Path("src/data/items").glob("*.json")):
    d = json.loads(fp.read_text(encoding="utf-8"))
    missing = required - d.keys()
    assert not missing, f"{fp.name}: missing {missing}"
    assert d["id"] == fp.stem, f"{fp.name}: id mismatch ({d['id']})"
    assert d["id"] not in seen_ids, f"duplicate id: {d['id']}"
    seen_ids.add(d["id"])
    seen_shops[d["shopId"]] = fp.name  # 同一ショップの複数登録は許容（異なる商品）
    assert isinstance(d["price"], int) and 1000 <= d["price"] <= 5000, f"{fp.name}: invalid price {d['price']}"
    assert d["category"] in valid_cats, f"{fp.name}: invalid category {d['category']}"
    assert d["status"] in {"active", "archived"}, f"{fp.name}: invalid status {d['status']}"
    assert re.fullmatch(r"\d{4}-\d{2}-\d{2}", d["priceCheckedAt"]), f"{fp.name}: invalid date"
    if d.get("priceHighest") is not None and d.get("priceLowest") is not None:
        assert d["priceLowest"] <= d["price"] <= d["priceHighest"], f"{fp.name}: price history inconsistent"
    bd = d["scoreBreakdown"]
    for k, mx in limits.items():
        assert isinstance(bd.get(k), (int, float)) and 0 <= bd[k] <= mx, f"{fp.name}: invalid {k}"
    assert d["score"] == sum(bd[k] for k in limits), f"{fp.name}: score mismatch"
    if d.get("imageUrl"):
        assert "default_image.gif" not in d["imageUrl"], f"{fp.name}: default_image.gif used"
        assert "hbb.afl.rakuten.co.jp" not in d["imageUrl"], f"{fp.name}: use direct thumbnail.image.rakuten.co.jp URL"
    if d.get("priceBenchmark"):
        bm = d["priceBenchmark"]
        assert bm.get("verdict") in {"cheaper", "average", "higher"}, f"{fp.name}: invalid priceBenchmark.verdict"
        assert isinstance(bm.get("reference"), str) and bm["reference"].strip(), f"{fp.name}: empty priceBenchmark.reference"
    cats[d["category"]] = cats.get(d["category"], 0) + 1
    if d["status"] == "active":
        active += 1

print(f"OK: {len(seen_ids)} items ({active} active), {len(seen_shops)} unique shops")
print(f"Categories: {dict(sorted(cats.items()))}")
EOF
```

### Node.js環境がある場合（ビルド＆型チェック）
```bash
npm install
npm run check
npm run build
```

## 7. Git / PR マージ手順

実行環境によっては `main` ブランチへの直接 `push` が制限されるため、**常に作業ブランチ → PR → squash マージ** で反映する。

```bash
# 1. 最新化
gh repo clone aegisfleet/rakuten-kaimawari
cd rakuten-kaimawari
git checkout main && git pull --rebase origin main

# 2. 作業ブランチ作成（日付は当日 YYYY-MM-DD）
BRANCH="chore/daily-items-update-$(date +%Y-%m-%d)"
git checkout -b "$BRANCH"

# 3. 変更対象のみステージ・コミット（無関係なファイルに触れない）
git add src/data/items/*.json
git commit -m "chore(data): update and add kaimawari items ($(date +%Y-%m-%d))"

# 4. push・PR作成・squashマージ・ブランチ削除
git push -u origin "$BRANCH"
PR_URL=$(gh pr create --base main --head "$BRANCH" \
  --title "chore(data): update and add kaimawari items ($(date +%Y-%m-%d))" \
  --body "日次の商品更新チェックおよび新規追加です。")
gh pr merge "$PR_URL" --squash --delete-branch
```

### `gh` 認証エラー時の扱い
- VM環境がリセットされて `gh` が未認証になった場合は、作業差分を破棄せず未pushの旨と再認証が必要な旨を報告する。

## 8. 完了報告テンプレート（推奨）

スマートフォンでも読みやすい箇条書き中心のインライン形式で報告する。

- **更新チェック**: ○件確認（価格変更 / ポイント変更 / `archived` 化などの要点）
- **新規追加**: ○件（商品名・ショップ名・税込価格・カテゴリ・スコア）
- **スキップ・注意点**: あれば理由を記載（取得不可、送料別判定など）
- **反映結果**: PR番号・マージコミットハッシュ（例: `PR #12` / `abc1234`）と全登録件数・ユニークショップ数

## 9. 楽天API連携メモ（将来の自動化向け）

2026年5月以降、旧 `app.rakuten.co.jp` エンドポイントは廃止・移行済みのため、価格追従スクリプトを GitHub Actions 等で組む場合は以下を前提とする。

- 新エンドポイント系: `openapi.rakuten.co.jp`
- 認証情報: **`applicationId` と `accessKey` の両方**が必要
- レート制限対策: `429` 回避のため、リクエスト間隔は 1.2〜1.5秒程度あける
