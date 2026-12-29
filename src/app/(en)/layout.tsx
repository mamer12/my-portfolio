import type { Metadata } from "next";
import { Alexandria } from "next/font/google";
import type { ReactNode } from "react";
import "../globals.css";
import { metadataFor, viewport } from "../metadata";
import { Document } from "@/components/layout/document";

/** One family for everything, served from this domain: no request to Google. */
const main = Alexandria({ subsets: ["latin", "latin-ext"], display: "swap", variable: "--font-main" });

export const metadata: Metadata = metadataFor("en");
export { viewport };

export default function RootLayout({ children }: { readonly children: ReactNode }) {
  return <Document lang="en" font={main.variable}>{children}</Document>;
}
