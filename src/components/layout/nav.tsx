"use client";

import { useEffect, useRef, useState } from "react";
import { navSections } from "@/lib/content";
import type { Copy } from "@/lib/i18n";
import { pathFor, type Lang } from "@/lib/i18n/langs";
import { Icon } from "@/components/ui/icon";
import { LanguageLink } from "./language-link";

/**
 * The section on screen. With 3D, the scenes say which place is showing, so the menu changes as the seal passes the
 * middle; without it, the section in the middle of the window counts. The poem belongs to no menu item.
 */
function useSection(): string {
  const [active, setActive] = useState("");
  useEffect(() => {
    const root = document.documentElement;
    const sections = [...document.querySelectorAll<HTMLElement>("main section[id]")];
    let middle = "";
    const update = () => {
      const { era } = root.dataset;
      const shown = root.classList.contains("motion") && era ? sections.find(({ dataset }) => dataset.place === era)?.id : undefined;
      setActive(shown ?? middle);
    };
    const inView = new IntersectionObserver(
      (entries) => {
        middle = entries.findLast((entry) => entry.isIntersecting)?.target.id ?? middle;
        update();
      },
      { rootMargin: "-45% 0px -50% 0px" },
    );
    const showing = new MutationObserver(update);
    sections.forEach((section) => inView.observe(section));
    showing.observe(root, { attributes: true, attributeFilter: ["data-era", "class"] });
    return () => {
      inView.disconnect();
      showing.disconnect();
    };
  }, []);
  return active;
}

interface NavProps {
  readonly lang: Lang;
  readonly name: string;
  readonly words: Copy["ui"]["menu"];
  readonly sections: Copy["nav"];
}

export function Nav({ lang, name, words, sections }: NavProps) {
  const active = useSection();
  const [open, setOpen] = useState(false);
  const toggle = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const root = document.documentElement;
    const behind = document.querySelectorAll("main, .footer");
    const wide = window.matchMedia("(min-width: 1100px)");
    const onWide = () => setOpen(false);
    root.style.overflow = "hidden";
    behind.forEach((element) => element.setAttribute("inert", ""));
    wide.addEventListener("change", onWide);
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setOpen(false);
      toggle.current?.focus();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      wide.removeEventListener("change", onWide);
      root.style.overflow = "";
      behind.forEach((element) => element.removeAttribute("inert"));
    };
  }, [open]);

  return (
    <header className="nav" data-open={open}>
      <div className="grid">
        <nav aria-label={words.label} className="nav-row">
          <a href={pathFor(lang, "/#career")} className="brand" onClick={() => setOpen(false)}>
            {name}
          </a>
          <button
            ref={toggle}
            type="button"
            className="menu-toggle"
            aria-expanded={open}
            aria-controls="menu"
            onClick={() => setOpen((on) => !on)}
          >
            {open ? words.close : words.open}
            {open ? <Icon name="close" /> : null}
          </button>
          <div id="menu" className="nav-links" data-open={open}>
            {navSections.map((id) => (
              <a key={id} href={pathFor(lang, `/#${id}`)} aria-current={active === id ? "true" : undefined} onClick={() => setOpen(false)}>
                <span>{sections[id]}</span>
              </a>
            ))}
            <LanguageLink lang={lang} section={active} className="nav-lang" />
          </div>
        </nav>
      </div>
    </header>
  );
}
