"use client";

import { usePathname } from "next/navigation";
import { DIR, otherLang, samePage, type Lang } from "@/lib/i18n/langs";

/** Each language is offered in its own words. */
const NAMES: Readonly<Record<Lang, string>> = { en: "English", ar: "العربية" };

interface LanguageLinkProps {
  readonly lang: Lang;
  readonly className: string;
  /** The section on screen, if the link should lead to the same one. */
  readonly section?: string;
}

/** The same page in the other language. It is in the HTML, so it also works before, and without, JavaScript. */
export function LanguageLink({ lang, className, section }: LanguageLinkProps) {
  const other = otherLang(lang);
  const page = samePage(other, usePathname());
  return (
    <a className={className} href={section ? `${page}#${section}` : page} lang={other} hrefLang={other}>
      <span dir={DIR[other]}>{NAMES[other]}</span>
    </a>
  );
}
