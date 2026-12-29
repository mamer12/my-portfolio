import type { Lang } from "@/lib/i18n";
import { EraCursor } from "@/components/layout/era-cursor";
import { GateLoader } from "@/components/layout/gate-loader";
import { Stage } from "@/components/three/stage";
import { Contact } from "./contact";
import { Experience } from "./experience";
import { Poem } from "./poem";
import { Projects } from "./projects";
import { Scene } from "./scene";

/** The journey. The 3D counts its sections and passages, so every language shows the same ones in the same order. */
export function Home({ lang }: { readonly lang: Lang }) {
  return (
    <>
      <GateLoader lang={lang} />
      <Stage />
      <EraCursor />
      <Scene id="career" lang={lang} first />
      <Scene id="numbers" lang={lang} />
      <Scene id="ai" lang={lang} />
      <Scene id="skills" lang={lang} />
      <Poem lang={lang} />
      <Projects lang={lang} />
      <Experience lang={lang} />
      <Contact lang={lang} />
    </>
  );
}
