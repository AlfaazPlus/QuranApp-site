import { defineCollection } from "astro:content";
import { glob } from "astro/loaders";
import { z } from "astro/zod";

// One MDX file per guide and locale: src/content/guides/<guide>/<lang>.mdx.
// Only fields the page frame and JSON-LD need live here; everything else is free-form MDX.
const guides = defineCollection({
  loader: glob({ pattern: "**/*.mdx", base: "./src/content/guides" }),
  schema: z.object({
    title: z.string(),
    description: z.string(),
    keywords: z.string().optional(),
    breadcrumb: z.string(),
    h1: z.string(),
    summary: z.string(),
    takeaways: z.array(z.string()).default([]),
    faqs: z.array(z.object({ q: z.string(), a: z.string() })).default([]),
  }),
});

export const collections = { guides };
