import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';

export const GET: APIRoute = async () => {
  const entries = await getCollection('items', ({ data }) => data.status === 'active');
  const items = entries
    .map((entry) => entry.data)
    .sort((a, b) => b.score - a.score || a.price - b.price);

  return new Response(JSON.stringify(items), {
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'public, max-age=300',
    },
  });
};
