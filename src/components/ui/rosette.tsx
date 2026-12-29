const PETALS = 8;

/** The rosette of the Ishtar Gate, used as the mark on the main button. */
export function Rosette() {
  return (
    <svg className="rosette" viewBox="-12 -12 24 24" width="22" height="22" fill="currentColor" aria-hidden>
      {Array.from({ length: PETALS }, (_, i) => <ellipse key={i} cy="-7" rx="2.6" ry="4.6" transform={`rotate(${(i * 360) / PETALS})`} />)}
      <circle r="2.3" />
    </svg>
  );
}
