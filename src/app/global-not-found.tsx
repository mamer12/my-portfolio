import type { Metadata } from "next";
import { Alexandria } from "next/font/google";
import "./globals.css";
import { missingMetadata, viewport } from "./metadata";
import { Missing } from "@/components/sections/missing";
import { LANGS } from "@/lib/i18n";

const main = Alexandria({ subsets: ["arabic", "latin"], display: "swap", variable: "--font-main" });

export const metadata: Metadata = missingMetadata;
export { viewport };

/** Every address that does not exist, in both languages at once. It is outside both root layouts, so it brings its own page. */
export default function GlobalNotFound() {
  return (
    <html lang="en" className={main.variable}>
      <body>
        <main id="main"><Missing langs={LANGS} /></main>
      </body>
    </html>
  );
}
