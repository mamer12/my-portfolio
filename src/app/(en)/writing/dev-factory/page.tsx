import type { Metadata } from "next";
import { articleMetadata } from "@/app/metadata";
import { DevFactoryArticle } from "@/components/articles/dev-factory";
import { articles } from "@/lib/articles";

export const metadata: Metadata = articleMetadata(articles.devFactory);

export default function DevFactoryArticlePage() {
  return <DevFactoryArticle />;
}
