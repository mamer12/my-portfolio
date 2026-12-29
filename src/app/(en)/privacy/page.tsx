import type { Metadata } from "next";
import { Privacy } from "@/components/sections/privacy";
import { privacyMetadata } from "@/app/metadata";

export const metadata: Metadata = privacyMetadata("en");

export default function PrivacyPage() {
  return <Privacy lang="en" />;
}
