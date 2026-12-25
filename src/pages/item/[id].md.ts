import type { APIRoute, GetStaticPaths } from 'astro';
import { getCollection } from 'astro:content';
import categories from '../../data/categories.json';

export const getStaticPaths: GetStaticPaths = async () => {
  const entries = await getCollection('items', ({ data }) => data.status === 'active');
  const allItems = entries.map((e) => e.data);

  return allItems.map((item) => ({
    params: { id: item.id },
    props: { item, allItems },
  }));
};

export const GET: APIRoute = async ({ props, site }) => {
  const base = import.meta.env.BASE_URL.replace(/\/$/, '');
  const siteOrigin = site?.toString().replace(/\/$/, '') ?? 'https://aegisfleet.github.io';
  const rootUrl = `${siteOrigin}${base}`;

  const { item, allItems } = props as {
    item: Awaited<ReturnType<typeof getCollection<'items'>>>[number]['data'];
    allItems: Awaited<ReturnType<typeof getCollection<'items'>>>[number]['data'][];
  };

  const catInfo = categories.find((c) => c.slug === item.category);
  const rakutenUrl = item.shortUrl ?? item.affiliateUrl;
  const tags = item.tags.length > 0 ? item.tags.map((t) => `#${t}`).join(' ') : 'なし';

  const sameShopItems = allItems
    .filter((other) => other.shopId === item.shopId && other.id !== item.id)
    .sort((a, b) => b.score - a.score);

  const relatedItems = allItems
    .filter((other) => other.category === item.category && other.id !== item.id)
    .sort((a, b) => b.score - a.score)
    .slice(0, 3);

  const sameShopBlock =
    sameShopItems.length > 0
      ? `\n## 同じショップの他商品（買いまわり重複注意）\n\n同一ショップでの複数購入は1店舗カウントです。\n\n${sameShopItems
          .map((o) => `- [${o.title}](${rootUrl}/item/${o.id}.md) | ${o.score}点 | ¥${o.price.toLocaleString('ja-JP')}`)
          .join('\n')}\n`
      : '';

  const relatedBlock =
    relatedItems.length > 0
      ? `\n## 同じカテゴリの高スコア商品\n\n${relatedItems
          .map((o) => `- [${o.title}](${rootUrl}/item/${o.id}.md) | ${o.score}点 | ¥${o.price.toLocaleString('ja-JP')}`)
          .join('\n')}\n`
      : '';

  const body = `# ${item.title}

> ${item.verdict}

- ID: \`${item.id}\`
- カテゴリ: ${catInfo?.name ?? item.category}（${rootUrl}/category/${item.category}/）
- 価格: ¥${item.price.toLocaleString('ja-JP')}（${item.unitPrice}）
- 送料: ${item.freeShipping ? '送料無料' : '送料別'}
- お買い得スコア: **${item.score} / 100点**
- ショップ: ${item.shopName}（\`shopId\`: \`${item.shopId}\`）
- タグ: ${tags}
- 価格確認日: ${item.priceCheckedAt}
- 詳細ページ（HTML）: ${rootUrl}/item/${item.id}/
- 楽天市場URL: ${rakutenUrl}
- 候補リスト共有URL（この商品のみ）: ${rootUrl}/?picks=${item.id}

## 要約

${item.summary}

## 5軸お買い得スコア内訳

| 評価軸 | 得点 | 配点 |
| :--- | :---: | :---: |
| 実質単価・相場コスパ | ${item.scoreBreakdown.costPerformance} | 30 |
| 買いまわり効率 | ${item.scoreBreakdown.efficiency} | 25 |
| レビューの質と実績 | ${item.scoreBreakdown.review} | 20 |
| 実用性・消費しやすさ | ${item.scoreBreakdown.practicality} | 15 |
| 楽天独自の還元上乗せ | ${item.scoreBreakdown.bonus} | 10 |
${sameShopBlock}${relatedBlock}`;

  return new Response(body, {
    headers: {
      'Content-Type': 'text/markdown; charset=utf-8',
      'Cache-Control': 'public, max-age=300',
    },
  });
};
