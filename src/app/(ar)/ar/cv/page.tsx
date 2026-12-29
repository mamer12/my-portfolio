import type { Metadata } from "next";
import { Cv } from "@/components/sections/cv";
import { cvMetadata } from "@/app/metadata";

export const metadata: Metadata = cvMetadata("ar");

export default function CvPage() {
  return <Cv lang="ar" />;
}
