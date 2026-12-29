"use client";

import "./globals.css";
import { Broken } from "@/components/sections/broken";
import { ui as ar } from "@/lib/i18n/ar/ui";
import { ui as en } from "@/lib/i18n/en/ui";
import { DIR, langOf } from "@/lib/i18n/langs";

/** When the menu, the footer or the layout itself breaks. It replaces the whole page, so it finds the language in the address. */
export default function GlobalError() {
  const lang = langOf(typeof window === "undefined" ? "/" : window.location.pathname);
  const { broken, resume } = lang === "ar" ? ar : en;
  return (
    <html lang={lang} dir={DIR[lang]}>
      <body>
        <main id="main"><Broken lang={lang} words={broken} resume={resume} /></main>
      </body>
    </html>
  );
}
