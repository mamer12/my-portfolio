import { copyFor, type Lang } from "@/lib/i18n";

/** The front doors, there from the first paint: a photograph of the 3D doors that replace it. */
export function GateLoader({ lang }: { readonly lang: Lang }) {
  return (
    <div className="gate-loader" aria-hidden>
      <picture>
        <source media="(max-aspect-ratio: 1/1)" srcSet="/art/doors-tall.webp" />
        {/* lazy: not fetched at all when the doors are not used */}
        <img className="gate-still" src="/art/doors.webp" alt="" width={2520} height={1050} loading="lazy" fetchPriority="high" />
      </picture>
      <p className="gate-name">{copyFor(lang).person.name}</p>
    </div>
  );
}
