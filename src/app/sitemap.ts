import type { MetadataRoute } from "next";
import { LANGS } from "@/lib/i18n";
import { addressesOf } from "./metadata";

const PAGES = [
  { page: "/", changeFrequency: "monthly", priority: 1 },
  { page: "/cv", changeFrequency: "monthly", priority: 0.8 },
  { page: "/privacy", changeFrequency: "yearly", priority: 0.2 },
] as const;

export default function sitemap(): MetadataRoute.Sitemap {
  return PAGES.flatMap(({ page, ...rest }) =>
    LANGS.map((lang) => {
      const { canonical, languages } = addressesOf(lang, page);
      return { url: String(canonical), ...rest, alternates: { languages: languages as Record<string, string> } };
    }),
  );
}
