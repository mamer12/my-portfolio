/** The languages of the site and their addresses. Pure, so the browser code and the tests can use it. */
export const LANGS = ["en", "ar"] as const;
export type Lang = (typeof LANGS)[number];

export const DIR: Readonly<Record<Lang, "ltr" | "rtl">> = { en: "ltr", ar: "rtl" };
/** Month names as Iraqis say them, with the digits used everywhere on the site. */
export const LOCALE: Readonly<Record<Lang, string>> = { en: "en-GB", ar: "ar-IQ-u-nu-latn" };

const ROOT: Readonly<Record<Lang, string>> = { en: "", ar: "/ar" };
/** The pages that exist in every language. */
const PAGES: readonly string[] = ["/", "/cv", "/privacy"];

export const isLang = (value: string): value is Lang => LANGS.some((lang) => lang === value);
/** The language of an address: Arabic lives under /ar. */
export const langOf = (pathname: string): Lang => (/^\/ar(\/|$)/.test(pathname) ? "ar" : "en");
export const otherLang = (lang: Lang): Lang => (lang === "en" ? "ar" : "en");

/** The address of a page, such as "/privacy" or "/#contact", in one language. */
export function pathFor(lang: Lang, page: string): string {
  if (lang === "en") return page;
  return page === "/" || page.startsWith("/#") ? `${ROOT[lang]}${page.slice(1)}` : `${ROOT[lang]}${page}`;
}

/** The same page in another language. A page that does not exist leads to the first one. */
export function samePage(lang: Lang, pathname: string): string {
  const bare = pathname.replace(/^\/ar(?=\/|$)/, "").replace(/\/$/, "") || "/";
  return pathFor(lang, PAGES.includes(bare) ? bare : "/");
}
