import type { ReactNode } from "react";
import { DIR, copyFor, type Lang } from "@/lib/i18n";
import { StructuredData } from "@/components/structured-data";
import { GridOverlay } from "@/components/ui/grid-overlay";
import { Footer } from "./footer";
import { Nav } from "./nav";

/**
 * Before the first paint: pin the scenes, unless the visitor prefers less motion, and shut the front doors.
 * A browser that cannot draw 3D is found out here and gets the readable form at once, so nothing moves later.
 * They stay shut until the 3D scene behind them is ready (see Stage), the visitor acts, or time runs out.
 * If the 3D never reports back, the page turns into its plain, readable form.
 */
const START = `(function(){var w=window,d=document.documentElement,c=d.classList,h=/^\\/(ar\\/?)?$/.test(location.pathname);if(matchMedia("(prefers-reduced-motion: reduce)").matches)return;if(h){var g=null;try{g=document.createElement("canvas").getContext("webgl2")}catch(e){}if(!g){d.dataset.flat="";return}g=g.getExtension("WEBGL_lose_context");if(g)g.loseContext()}c.add("motion");setTimeout(function(){if(!d.dataset.stage)c.remove("motion");if(w.openGate)w.openGate()},12000);if(!h)return;var n=(performance.getEntriesByType("navigation")[0]||{}).type;if(n!=="reload"&&(n==="back_forward"||location.hash||document.referrer.indexOf(location.origin+"/")===0))return;c.add("opening");var acts=["pointerdown","keydown","wheel","touchmove"];function open(e){if(!c.contains("opening")||c.contains("opened"))return;if(e&&(e.type==="wheel"||e.type==="touchmove"))d.dataset.hand="1";acts.forEach(function(n){removeEventListener(n,open)});c.add("opened");dispatchEvent(new Event("gateopen"));function done(){c.remove("opening","opened")}addEventListener("gatethrough",done,{once:true});setTimeout(done,d.dataset.doors?6000:600)}acts.forEach(function(n){addEventListener(n,open,{passive:true})});w.openGate=open})()`;

interface DocumentProps {
  readonly lang: Lang;
  /** The class that carries the font of this language. */
  readonly font: string;
  readonly children: ReactNode;
}

/** The page around every page. Each language has its own root layout that calls this, so both stay static. */
export function Document({ lang, font, children }: DocumentProps) {
  const { nav, person, ui } = copyFor(lang);
  return (
    <html lang={lang} dir={DIR[lang]} className={font} suppressHydrationWarning>
      {/* a root layout may hold a head; the rule was written for the pages folder */}
      {/* eslint-disable-next-line @next/next/no-head-element */}
      <head>
        <script dangerouslySetInnerHTML={{ __html: START }} />
      </head>
      <body>
        <StructuredData lang={lang} />
        <a href="#main" className="skip">{ui.skip}</a>
        <Nav lang={lang} name={person.name} words={ui.menu} sections={nav} />
        <main id="main">{children}</main>
        <Footer lang={lang} />
        {process.env.NODE_ENV === "development" ? <GridOverlay /> : null}
      </body>
    </html>
  );
}
