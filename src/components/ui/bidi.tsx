import { runsOf } from "@/lib/i18n/latin";

/** Text that may mix Arabic with Latin names: each name keeps its own direction, and is read aloud as English. */
export function Bidi({ text }: { readonly text: string }) {
  return runsOf(text).map((run, i) => (run.latin ? <bdi key={i} dir="ltr" lang="en">{run.text}</bdi> : run.text));
}
