"use client";

import { Broken } from "@/components/sections/broken";
import { ui } from "@/lib/i18n/ar/ui";

export default function ErrorPage() {
  return <Broken lang="ar" words={ui.broken} resume={ui.resume} />;
}
