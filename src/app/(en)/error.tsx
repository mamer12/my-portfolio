"use client";

import { Broken } from "@/components/sections/broken";
import { ui } from "@/lib/i18n/en/ui";

export default function ErrorPage() {
  return <Broken lang="en" words={ui.broken} resume={ui.resume} />;
}
