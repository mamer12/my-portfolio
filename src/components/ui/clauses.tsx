import { Bidi } from "./bidi";

/** In the opening, a word takes the time of a few letters. */
const WORD = 6;

/**
 * An Arabic headline. Lines break at its phrases first, and the opening reveals it word by word: the letters of a
 * word are joined and must never come apart. When it is revealed in pieces, screen readers get the whole text.
 */
export function Clauses({ text, opening = false }: { readonly text: string; readonly opening?: boolean }) {
  const clauses = text.split(/(?<=[.،؟]) /).map((clause) => clause.split(" "));
  const starts = clauses.map((_, i) => clauses.slice(0, i).flat().length);
  return (
    <span aria-hidden={opening || undefined}>
      {clauses.map((words, c) => (
        <span key={starts[c]}>
          <span className="clause">
            {opening
              ? words.map((word, w) => (
                  <span key={w}>
                    <span className="letter" style={{ ["--i" as string]: (starts[c] + w) * WORD }}>{word}</span>{" "}
                  </span>
                ))
              : <Bidi text={words.join(" ")} />}
          </span>{" "}
        </span>
      ))}
    </span>
  );
}
