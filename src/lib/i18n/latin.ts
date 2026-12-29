/** Latin names inside Arabic text. Pure, so it can be tested without a browser. */
export interface Run {
  readonly text: string;
  readonly latin: boolean;
}

const ARABIC = /[\u0600-\u06ff]/;
const WORD = String.raw`[A-Za-z0-9](?:[\w.+#/&'’@-]*[\w+#])?`;
/** Begins with a letter; takes along the words, slashes, colons and brackets that belong to the same name. */
const LATIN = new RegExp(String.raw`([A-Za-z](?:[\w.+#/&'’@-]*[\w+#])?(?:(?::| /)? (?:${WORD}|\([A-Za-z0-9 ]+\)))*)`);

/** Cuts Arabic text at its Latin names, so each can be set left to right on its own. Text without Arabic stays whole. */
export function runsOf(text: string): readonly Run[] {
  if (!ARABIC.test(text)) return [{ text, latin: false }];
  return text.split(LATIN).flatMap((part, i) => (part === "" ? [] : [{ text: part, latin: i % 2 === 1 }]));
}
