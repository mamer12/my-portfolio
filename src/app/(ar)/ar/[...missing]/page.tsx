import { notFound } from "next/navigation";

/**
 * No address belongs here. In a built site none is allowed, so global-not-found answers with a ready-made page.
 * The development server may still come here, and gets the page for this language.
 */
export const dynamicParams = false;
export const generateStaticParams = (): { missing: string[] }[] => [];

export default function MissingPage(): never {
  notFound();
}
