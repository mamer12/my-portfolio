import "@/styles/article.css";
import type { ReactNode } from "react";
import type { Article } from "@/lib/articles";
import { site } from "@/lib/content";
import { LOCALE, copyFor } from "@/lib/i18n";

/** Articles are written in English. */
const LANG = "en";

function PostingData({ article }: { readonly article: Article }) {
  const address = `${site.url}${article.path}`;
  const author = { "@id": `${site.url}/#person` };
  const posting = {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    "@id": `${address}#article`,
    headline: article.title,
    description: article.description,
    image: `${site.url}${article.share}`,
    datePublished: article.published,
    inLanguage: LANG,
    mainEntityOfPage: address,
    author,
    publisher: author,
  };
  // "<" is escaped, so no text can ever close this element early
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(posting).replaceAll("<", "\\u003c") }} />;
}

/** The frame of an article: title, who and when, picture, then its words. */
export function ArticlePage({ article, children }: { readonly article: Article; readonly children: ReactNode }) {
  const { title, published, picture } = article;
  const date = new Intl.DateTimeFormat(LOCALE[LANG], { dateStyle: "long", timeZone: "UTC" }).format(new Date(published));
  return (
    <div className="plain">
      <PostingData article={article} />
      <article className="article">
        <h1>{title}</h1>
        <p className="article-by">{copyFor(LANG).person.name}, <time dateTime={published}>{date}</time></p>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={picture.src} alt={picture.alt} width={picture.width} height={picture.height} fetchPriority="high" />
        {children}
      </article>
    </div>
  );
}
