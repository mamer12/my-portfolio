import type { MetadataRoute } from "next";
import { articles } from "@/lib/articles";
import { site } from "@/lib/content";
import { LANGS } from "@/lib/i18n";
import { addressesOf } from "./metadata";

const PAGES = [
  { page: "/", changeFrequency: "monthly", priority: 1 },
  { page: "/cv", changeFrequency: "monthly", priority: 0.8 },
  { page: "/privacy", changeFrequency: "yearly", priority: 0.2 },
] as const;

export default function sitemap(): MetadataRoute.Sitemap {
  const pages = PAGES.flatMap(({ page, ...rest }) =>
    LANGS.map((lang) => {
      const { canonical, languages } = addressesOf(lang, page);
      return { url: String(canonical), ...rest, alternates: { languages: languages as Record<string, string> } };
    }),
  );
  const writing = Object.values(articles).map(({ path, published }) => ({ url: `${site.url}${path}`, lastModified: published, priority: 0.8 }));
  return [...pages, ...writing];
}
