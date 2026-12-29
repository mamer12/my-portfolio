import type { Metadata } from "next";
import { Alexandria } from "next/font/google";
import type { ReactNode } from "react";
import "../globals.css";
import { metadataFor, viewport } from "../metadata";
import { Document } from "@/components/layout/document";

/** The same family with its Arabic letters, and the Latin ones for names and figures. */
const main = Alexandria({ subsets: ["arabic", "latin"], display: "swap", variable: "--font-main" });

export const metadata: Metadata = metadataFor("ar");
export { viewport };

export default function RootLayout({ children }: { readonly children: ReactNode }) {
  return <Document lang="ar" font={main.variable}>{children}</Document>;
}
