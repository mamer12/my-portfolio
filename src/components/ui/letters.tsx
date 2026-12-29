/** Splits a headline for the opening reveal. Screen readers get the whole text. */
export function Letters({ text }: { readonly text: string }) {
  const words = text.split(" ");
  const starts = words.map((_, i) => words.slice(0, i).join("").length);
  return (
    <span aria-hidden>
      {words.map((word, w) => (
        <span key={`${word}-${w}`}>
          <span className="word">
            {[...word].map((letter, i) => (
              <span key={i} className="letter" style={{ ["--i" as string]: starts[w] + i }}>
                {letter}
              </span>
            ))}
          </span>{" "}
        </span>
      ))}
    </span>
  );
}
