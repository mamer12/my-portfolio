"use client";

import { useEffect } from "react";
import { site } from "@/lib/content";
import type { Copy, Lang } from "@/lib/i18n";
import { Icon } from "@/components/ui/icon";

interface BrokenProps {
  readonly lang: Lang;
  readonly words: Copy["ui"]["broken"];
  readonly resume: string;
}

/** What is left when a page breaks: who to write to, and a way to try again. It depends on nothing that could be broken too. */
export function Broken({ lang, words, resume }: BrokenProps) {
  useEffect(() => {
    // the doors, the pinned scenes and an open menu belong to the page that broke
    const root = document.documentElement;
    root.classList.remove("motion", "opening", "opened");
    root.style.overflow = "";
    delete root.dataset.stage;
    window.scrollTo({ top: 0, behavior: "instant" });
  }, []);
  return (
    <div className="plain">
      <div className="grid">
        <h1>{words.title}</h1>
        <p>{words.text}</p>
        <div className="beat-links">
          <button type="button" className="button" onClick={() => window.location.reload()}>{words.again}</button>
        </div>
        <p className="broken-links">
          <a className="link" href={`mailto:${site.email}`} dir="ltr"><span className="link-text">{site.email}</span></a>
          <a className="link" href={`tel:${site.phoneHref}`} dir="ltr"><span className="link-text">{site.phone}</span></a>
          <a className="link" href={site.socials.linkedin}><span className="link-text">LinkedIn</span></a>
          <a className="link" href={site.socials.github}><span className="link-text">GitHub</span></a>
          <a className="link" href={site.resumeUrl[lang]} download><span className="link-text">{resume}</span><Icon name="down" /></a>
        </p>
      </div>
    </div>
  );
}
