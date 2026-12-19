/**
 * Single place for product naming and copy that appears in several spots.
 * The product name is a working title (naming is part of the assignment).
 */
export const site = {
  /** Public origin of the web app, used for absolute share links and OG image URLs. */
  url: (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/$/, ""),
  productName: "Meterline Cost Check",
  company: "Meterline",
  tagline: "Find out what your LLM bill should actually cost.",
  description:
    "Describe your LLM workloads and get a line-by-line breakdown of cheaper models, caching, batch and routing savings, priced from official provider rates.",
} as const;
