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

  const catNameMap = new Map(categories.map((c) => [c.slug, c.name]));
  const latestChecked = items.reduce(
    (max, item) => (item.priceCheckedAt > max ? item.priceCheckedAt : max),
    ''
  );

  const itemSections = items.map((item) => {
    const catName = catNameMap.get(item.category) ?? item.category;
    const rakutenUrl = item.shortUrl ?? item.affiliateUrl;
    const tags = item.tags.length > 0 ? item.tags.map((t) => `#${t}`).join(' ') : 'なし';

    return `### ${item.title}

- ID: \`${item.id}\`
- カテゴリ: ${catName} (\`${item.category}\`)
- お買い得スコア: **${item.score} / 100点**
  - 実質単価・相場コスパ: ${item.scoreBreakdown.costPerformance} / 30
  - 買いまわり効率: ${item.scoreBreakdown.efficiency} / 25
  - レビューの質と実績: ${item.scoreBreakdown.review} / 20
  - 実用性・消費しやすさ: ${item.scoreBreakdown.practicality} / 15
  - 楽天独自の還元上乗せ: ${item.scoreBreakdown.bonus} / 10
- 価格: ¥${item.price.toLocaleString('ja-JP')}（${item.unitPrice}）
- 送料: ${item.freeShipping ? '送料無料' : '送料別'}
- ショップ: ${item.shopName}（\`shopId\`: \`${item.shopId}\`）
- タグ: ${tags}
- 価格確認日: ${item.priceCheckedAt}
- 要約: ${item.summary}
- 評価コメント: ${item.verdict}
- 詳細ページ: ${rootUrl}/item/${item.id}/
- Markdown版: ${rootUrl}/item/${item.id}.md
- 楽天市場URL: ${rakutenUrl}`;
  });

  const body = `# ポちの楽天買いまわりお買い得カタログ（完全版）

> 楽天市場のショップ買いまわり向け（主に1,000円〜2,000円帯）の商品を、実質単価・効率・レビュー実績・実用性・還元上乗せの独自5軸スコア（100点満点）で評価・比較するカタログサイト。全 ${items.length} 件（最新確認日: ${latestChecked || '不明'}）。

## 関連リソース

- llms.txt（要約版）: ${rootUrl}/llms.txt
- 構造化データ（JSON）: ${rootUrl}/items.json
- 採点基準・ルール: ${rootUrl}/about/
- サイトマップ: ${rootUrl}/sitemap-index.xml

## AIエージェント向けヒント

- 買いまわりでは **同一 \`shopId\` の複数購入は1店舗カウント** です。複数商品を推薦するときは \`shopId\` の重複を避けてください。
- 事前入力済みの共有URL形式（開くと自動で候補リストドロワーが表示されます）:
  \`${rootUrl}/?picks=<id1>,<id2>,...&extraShops=<他店舗数>&extraAmount=<他購入合計金額>\`

## 全商品カタログ（スコア順）

${itemSections.join('\n\n---\n\n')}
`;

  return new Response(body, {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'public, max-age=300',
    },
  });
};
