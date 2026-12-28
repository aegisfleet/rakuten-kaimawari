import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const scoreBreakdownSchema = z.object({
  costPerformance: z.number().min(0).max(30),
  efficiency: z.number().min(0).max(25),
  review: z.number().min(0).max(20),
  practicality: z.number().min(0).max(15),
  bonus: z.number().min(0).max(10),
});

const priceBenchmarkSchema = z.object({
  verdict: z.enum(['cheaper', 'average', 'higher']),
  reference: z.string().min(1),
});

const items = defineCollection({
  loader: glob({ pattern: '**/*.json', base: './src/data/items' }),
  schema: z.object({
    id: z.string().min(1),
    title: z.string().min(1),
    price: z.number().int().min(1000).max(5000),
    priceHighest: z.number().int().min(1).max(100000).optional(),
    priceHighestAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
    priceLowest: z.number().int().min(1).max(100000).optional(),
    priceLowestAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
    freeShipping: z.boolean(),
    category: z.enum([
      'sweets',
      'food',
      'drink',
      'daily',
      'beauty',
      'fashion',
      'gadget',
      'digital',
      'other',
    ]),
    tags: z.array(z.string()).default([]),
    shopId: z.string().min(1),
    shopName: z.string().min(1),
    shopUrl: z.string().url().optional(),
    affiliateUrl: z.string().url(),
    shortUrl: z.string().url().optional(),
    imageUrl: z.string().url().optional(),
    commissionRate: z.number().min(0).max(50).optional(),
    summary: z.string().min(1),
    unitPrice: z.string().min(1),
    priceBenchmark: priceBenchmarkSchema.optional(),
    verdict: z.string().min(1),
    score: z.number().int().min(0).max(100),
    scoreBreakdown: scoreBreakdownSchema,
    addedAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
    priceCheckedAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    status: z.enum(['active', 'archived']).default('active'),
  }),
});

export const collections = { items };
