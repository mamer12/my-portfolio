import type { Metadata } from "next";
import type { Article } from "@/lib/articles";
import { site } from "@/lib/content";
import { LANGS, copyFor, pathFor, type Lang } from "@/lib/i18n";

const OG_LOCALE: Readonly<Record<Lang, string>> = { en: "en_GB", ar: "ar_IQ" };

const address = (lang: Lang, page: string): string => `${site.url}${pathFor(lang, page)}`.replace(/\/$/, "");

/** The address of a page for search engines, and the same page in every language. Readers of neither get English. */
export const addressesOf = (lang: Lang, page: string): NonNullable<Metadata["alternates"]> => ({
  canonical: address(lang, page),
  languages: {
    ...Object.fromEntries(LANGS.map((one) => [one, address(one, page)])),
    "x-default": address("en", page),
  },
});

interface Card {
  readonly title: string;
  readonly description: string;
  readonly type?: "profile" | "website";
}

/** What a shared link shows. A page that names its own card must name all of it: Next does not merge the parts. */
function cardFor(lang: Lang, page: string, { title, description, type = "website" }: Card): Pick<Metadata, "openGraph" | "twitter"> {
  const { comma, person } = copyFor(lang);
  const picture = `${site.url}/og-image.jpg`;
  return {
    openGraph: {
      type,
      locale: OG_LOCALE[lang],
      alternateLocale: LANGS.filter((one) => one !== lang).map((one) => OG_LOCALE[one]),
      url: address(lang, page),
      title,
      description,
      siteName: person.name,
      images: [{ url: picture, width: 1200, height: 630, alt: `${person.name}${comma}${person.role}` }],
    },
    twitter: { card: "summary_large_image", title, description, images: [picture], creator: "@mamer12" },
  };
}

export function metadataFor(lang: Lang): Metadata {
  const { person, seo } = copyFor(lang);
  const title = `${person.name} | ${person.role}`;
  const { description } = seo;
  return {
    metadataBase: new URL(site.url),
    title: {
      default: title,
      template: `%s | ${person.name}`,
    },
    description,
    applicationName: person.name,
    authors: [{ name: person.name, url: site.url }],
    creator: person.name,
    publisher: person.name,
    category: "technology",
    formatDetection: {
      email: false,
      address: false,
      telephone: false,
    },
    ...cardFor(lang, "/", { title, description, type: "profile" }),
    robots: {
      index: true,
      follow: true,
      googleBot: {
        index: true,
        follow: true,
        "max-video-preview": -1,
        "max-image-preview": "large",
        "max-snippet": -1,
      },
    },
    icons: {
      icon: [
        { url: "/favicon.ico" },
        { url: "/favicon-16x16.png", sizes: "16x16", type: "image/png" },
        { url: "/favicon-32x32.png", sizes: "32x32", type: "image/png" },
      ],
      apple: [
        { url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" },
      ],
    },
    manifest: "/site.webmanifest",
    alternates: addressesOf(lang, "/"),
    verification: {
      google: "t4Ta58_fANjak8Ye7Nn8e_sYeUBkLg38KPl2BY8oQIA",
    },
  };
}

const pageTitle = (lang: Lang, title: string): string => `${title} | ${copyFor(lang).person.name}`;

/** The résumé in plain words: the page that answers a search for the skills in it. */
export function cvMetadata(lang: Lang): Metadata {
  const { comma, cv, person } = copyFor(lang);
  const { description } = cv;
  const title = `${cv.title}${comma}${person.role}`;
  return {
    title,
    description,
    alternates: addressesOf(lang, "/cv"),
    ...cardFor(lang, "/cv", { title: pageTitle(lang, title), description }),
  };
}

export function privacyMetadata(lang: Lang): Metadata {
  const { title, description } = copyFor(lang).privacy;
  return {
    title,
    description,
    alternates: addressesOf(lang, "/privacy"),
    ...cardFor(lang, "/privacy", { title: pageTitle(lang, title), description }),
  };
}

/** Only in the language it is written in, so it names no other. */
export function articleMetadata({ path, title, description, published, picture, share }: Article): Metadata {
  const { person } = copyFor("en");
  const url = `${site.url}${path}`;
  const images = [{ url: `${site.url}${share}`, width: 1200, height: 630, alt: picture.alt }];
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: { type: "article", locale: OG_LOCALE.en, url, title, description, siteName: person.name, publishedTime: published, authors: [site.url], images },
    twitter: { card: "summary_large_image", title, description, images: images.map((image) => image.url), creator: "@mamer12" },
  };
}

/** A page that does not exist is nobody's other language and has nothing to share. Next adds "noindex" to it by itself. */
export const missingMetadata: Metadata = {
  title: { absolute: LANGS.map((lang) => copyFor(lang).ui.missing.title).join(" | ") },
  alternates: {},
  openGraph: null,
  twitter: null,
};

export const viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  userScalable: true,
  themeColor: "#060817",
};
