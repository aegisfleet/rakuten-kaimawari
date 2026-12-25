import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';
import categories from '../data/categories.json';

export const GET: APIRoute = async ({ site }) => {
  const base = import.meta.env.BASE_URL.replace(/\/$/, '');
  const siteOrigin = site?.toString().replace(/\/$/, '') ?? 'https://aegisfleet.github.io';
  const rootUrl = `${siteOrigin}${base}`;

  const entries = await getCollection('items', ({ data }) => data.status === 'active');
  const items = entries
    .map((entry) => entry.data)
    .sort((a, b) => b.score - a.score || a.price - b.price);

  const latestChecked = items.reduce(
    (max, item) => (item.priceCheckedAt > max ? item.priceCheckedAt : max),
    ''
  );

  const categoryLines = categories.map((cat) => {
    const count = items.filter((item) => item.category === cat.slug).length;
    return `- [${cat.name}](${rootUrl}/category/${cat.slug}/): ${count}件`;
  });

  const itemLines = items.map(
    (item) =>
      `- [${item.title}](${rootUrl}/item/${item.id}.md) | ${item.score}点 | ¥${item.price.toLocaleString('ja-JP')}（${item.unitPrice}） | [詳細HTML](${rootUrl}/item/${item.id}/) — ${item.verdict}`
  );

  const body = `# ポちの楽天買いまわりお買い得カタログ

> 楽天市場のショップ買いまわり向け（主に1,000円〜2,000円帯）の商品を、実質単価・効率・レビュー実績・実用性・還元上乗せの独自5軸スコア（100点満点）で評価・比較する静的カタログサイト。現在 ${items.length} 件の有効商品を掲載しています（最新確認日: ${latestChecked || '不明'}）。

## マシン可読リソース

- [llms-full.txt](${rootUrl}/llms-full.txt): 全商品の詳細情報・5軸スコア内訳・購入URLを含む完全版Markdownカタログ
- [items.json](${rootUrl}/items.json): 全商品の構造化JSON配列（\`id\`, \`title\`, \`price\`, \`freeShipping\`, \`category\`, \`tags\`, \`shopId\`, \`shopName\`, \`affiliateUrl\`, \`shortUrl\`, \`imageUrl\`, \`summary\`, \`unitPrice\`, \`verdict\`, \`score\`, \`scoreBreakdown\`, \`priceCheckedAt\`）
- [sitemap-index.xml](${rootUrl}/sitemap-index.xml): サイト全体のXMLサイトマップ

## 主要ページ

- [トップページ](${rootUrl}/): キーワード検索・複合絞り込み・比較モーダル・買いまわり店舗カウンター
- [採点基準・ルール](${rootUrl}/about/): 5軸100点満点の評価基準とショップ買いまわり基本ルール
- [お気に入り一覧](${rootUrl}/favorites/): ブラウザ保存のお気に入り商品リスト

## カテゴリ一覧

${categoryLines.join('\n')}

## AIエージェント向け活用ガイド

- **独自スコア（100点満点）**:
  - \`costPerformance\`（30点）: 実質単価・相場コスパ
  - \`efficiency\`（25点）: 買いまわり効率（1,000〜1,200円台・送料無料・メール便対応など）
  - \`review\`（20点）: レビューの質と実績
  - \`practicality\`（15点）: 実用性・消費しやすさ
  - \`bonus\`（10点）: 楽天独自の還元上乗せ（スーパーDEALや独自倍率）
- **買いまわりルール**: 1ショップ税込1,000円以上が対象。同一 \`shopId\` の複数商品は **1店舗カウント** となるため、おすすめ提案時は \`shopId\` が重複しないように選んでください。獲得上限は一般的な目安として 7,000pt で試算しています。
- **事前入力済みの共有URL生成**: ユーザーへ複数商品をまとめて提案する際は、以下のURL形式でリンクを渡すとページを開いた直後に「買いまわり候補リスト」ドロワーが自動で開き、商品一覧・合計金額・ポイント試算を確認できます。
  - \`${rootUrl}/?picks=<id1>,<id2>,...&extraShops=<他店舗数>&extraAmount=<他購入合計金額>\`

## 掲載商品一覧（スコア順）

${itemLines.join('\n')}
`;

  return new Response(body, {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'public, max-age=300',
    },
  });
};
