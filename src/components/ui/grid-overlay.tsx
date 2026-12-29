"use client";

import { useEffect, useState } from "react";

const COLUMNS = 12;

/** Development only: press G to see the page grid. */
export function GridOverlay() {
  const [shown, setShown] = useState(false);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const typing = event.target instanceof HTMLElement && event.target.closest("input, textarea");
      if (event.key.toLowerCase() === "g" && !typing && !event.ctrlKey && !event.metaKey) setShown((on) => !on);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  if (!shown) return null;
  return (
    <div className="grid grid-overlay" aria-hidden>
      {Array.from({ length: COLUMNS }, (_, i) => (
        <span key={i} />
      ))}
    </div>
  );
}
