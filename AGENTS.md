# AGENTS.md

AIエージェントが `aegisfleet/rakuten-kaimawari` で商品データの調査・追加・更新・デプロイ作業を行う際の入口ガイドです。

## 必須ドキュメント

- 商品データの追加・更新・検証・PR運用の詳細手順は **[docs/OPERATIONS.md](docs/OPERATIONS.md)** を参照してください。
- サイト全体構成とローカル開発の基本は [README.md](README.md) を参照してください。

## 最小ルール（クイックチェック）

1. **データ配置**: 1商品 = 1ファイル `src/data/items/<shopId>-<itemCode>.json`
2. **スキーマ**: `src/content.config.ts` の Zod 定義と `src/data/categories.json` のカテゴリ定義に厳密に従う
3. **対象条件**: 税込1,000円〜2,000円・`freeShipping: true`・同一ショップでも異なる商品なら登録可（1日の新規で同一ショップ最大1件）・食べ物／消耗品中心（新規5件中3件以上が food/sweets/drink/daily、gadget・fashionは各最大1件、USBケーブル・靴下等の同一タイプ偏重を避ける）・楽天公式サムネイル直接URL `https://thumbnail.image.rakuten.co.jp/...`（`hbb.afl.rakuten.co.jp` の `pc=` から抽出、`default_image.gif` 除外）
4. **採点一致・相場比較**: `score === costPerformance + efficiency + review + practicality + bonus`（100点満点）を満たし、`priceBenchmark`（`verdict` + `reference`）で一般相場比の判断材料を明記する
5. **PR運用**: `main` へ直接pushせず、作業ブランチを作成して対象ファイルのみをコミット・pushし、PRを作成して squash マージする（`gh pr create --base main` → `gh pr merge --squash --delete-branch`）
6. **価格履歴**: 新規追加時は `priceHighest` / `priceLowest` を登録価格・登録日で初期化し、更新チェックで価格が変わったら現在価格 `price` と最高・最低（`priceHighestAt` / `priceLowestAt` 含む）を蓄積更新する（詳細は docs/OPERATIONS.md）
7. **検証**: コミット前に重複 `id`・価格帯・必須項目・スコア合計一致・JSON構文を検証する（可能なら `npm run check` / `npm run build` も実行）
