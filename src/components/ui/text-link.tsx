import type { ReactNode } from "react";
import { copyFor, type Lang } from "@/lib/i18n";
import { Icon } from "./icon";

interface TextLinkProps {
  readonly lang: Lang;
  readonly href: string;
  readonly children: ReactNode;
  readonly icon?: "arrow" | "down";
  readonly download?: boolean;
}

/** A link in the running text of a scene. Other sites open in a new tab, and say so. */
export function TextLink({ lang, href, children, icon, download }: TextLinkProps) {
  const outside = href.startsWith("http");
  return (
    <a className="link" href={href} download={download} {...(outside ? { target: "_blank", rel: "noopener noreferrer" } : {})}>
      <span className="link-text">{children}</span>
      {outside ? <span className="sr-only">{copyFor(lang).ui.newTab}</span> : null}
      {icon ? <Icon name={icon} /> : null}
    </a>
  );
}
