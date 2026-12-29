"use client";

import { useEffect, useState } from "react";

interface Mark {
  readonly id: number;
  readonly x: number;
  readonly y: number;
  readonly era: string;
}

const LONGEST = 6;

/** What each era leaves behind on a click: a rosette, wedges, a star, stone chips, ink. */
function Shape({ era }: { readonly era: string }) {
  switch (era) {
    case "archive":
      return <path d="M8 14h18l-9 26zM30 12h18l-9 26zM22 44v-10l22 5z" fill="currentColor" />;
    case "wisdom":
      return <path d="M28 2l6 16 16-6-6 16 10 6-12 3 2 13-11-8-9 10-2-13-14 1 9-10-11-9 14-1z" fill="none" stroke="currentColor" strokeWidth="3" strokeLinejoin="round" />;
    case "stone":
      return <path d="M28 20V4M36 24l12-11M38 32l15 4M33 38l7 14M22 37l-8 13M18 30L3 33M20 23L9 11" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />;
    case "verse":
      return <path d="M8 34c8-16 16-18 18-8s-8 14-6 6 14-16 28-14c-10 2-12 10-6 16-10-2-20 10-34 0z" fill="currentColor" />;
    default:
      return (
        <g fill="currentColor">
          {Array.from({ length: 12 }, (_, i) => <ellipse key={i} cx="28" cy="10" rx="4" ry="9" transform={`rotate(${i * 30} 28 28)`} />)}
          <circle cx="28" cy="28" r="6" />
        </g>
      );
  }
}

export function EraCursor() {
  const [marks, setMarks] = useState<readonly Mark[]>([]);

  useEffect(() => {
    const press = (event: MouseEvent) => {
      const root = document.documentElement;
      if (event.button !== 0 || !root.classList.contains("motion") || root.classList.contains("opening")) return;
      if (event.target instanceof Element && event.target.closest("a, button, input, textarea, label, video")) return;
      const mark = { id: event.timeStamp, x: event.clientX, y: event.clientY, era: root.dataset.era ?? "gate" };
      setMarks((before) => [...before.slice(1 - LONGEST), mark]);
    };
    // "click" fires after a tap but not after a swipe, so scrolling on a phone leaves nothing behind
    window.addEventListener("click", press);
    return () => window.removeEventListener("click", press);
  }, []);

  return marks.map(({ id, x, y, era }) => (
    <span key={id} className="era-mark" style={{ left: x, top: y }} aria-hidden onAnimationEnd={() => setMarks((before) => before.filter((mark) => mark.id !== id))}>
      <svg viewBox="0 0 56 56"><Shape era={era} /></svg>
    </span>
  ));
}
