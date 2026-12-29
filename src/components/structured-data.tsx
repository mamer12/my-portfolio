import { academy, roles, site } from "@/lib/content";
import { copyFor, pathFor, type Lang } from "@/lib/i18n";

/**
 * JSON-LD for the page.
 *
 * Everything here is derived from `content.ts` and `i18n`, so the schema cannot drift from
 * what the page actually says. `alternateName` keeps the CV transliteration
 * discoverable without changing the display name. Both languages describe the same person.
 */
export function StructuredData({ lang }: { readonly lang: Lang }) {
  const { education, person: words, roles: jobs, seo, stack } = copyFor(lang);
  const home = `${site.url}${pathFor(lang, "/")}`.replace(/\/$/, "");
  const knowsAbout = Object.values(stack).flatMap(({ items }) => items);

  const person = {
    "@context": "https://schema.org",
    "@type": "Person",
    "@id": `${site.url}/#person`,
    name: words.name,
    alternateName: [site.name, site.arabicName, site.altName].filter((name) => name !== words.name),
    jobTitle: words.role,
    url: home,
    email: `mailto:${site.email}`,
    description: seo.person,
    address: {
      "@type": "PostalAddress",
      addressLocality: "Baghdad",
      addressRegion: "Baghdad",
      addressCountry: "IQ",
    },
    sameAs: [site.socials.github, site.socials.linkedin],
    knowsAbout,
    knowsLanguage: [
      { "@type": "Language", name: "Arabic", alternateName: "ar" },
      { "@type": "Language", name: "English", alternateName: "en" },
    ],
    alumniOf: {
      "@type": "CollegeOrUniversity",
      name: education.school,
      address: {
        "@type": "PostalAddress",
        addressLocality: "Baghdad",
        addressCountry: "IQ",
      },
    },
    hasCredential: academy.badges.map(({ name, issued, url }) => ({
      "@type": "EducationalOccupationalCredential",
      credentialCategory: "badge",
      name,
      dateCreated: issued,
      provider: { "@type": "Organization", name: academy.name },
      ...(url ? { url } : {}),
    })),
    worksFor: {
      "@type": "Organization",
      name: jobs[roles[0].id].company,
    },
    hasOccupation: roles.map(({ id }) => ({
      "@type": "Occupation",
      name: jobs[id].title,
      occupationLocation: {
        "@type": "Place",
        name: jobs[id].place,
      },
      description: jobs[id].summary,
    })),
  };

  const website = {
    "@context": "https://schema.org",
    "@type": "WebSite",
    "@id": `${home}/#website`,
    name: words.name,
    url: home,
    description: seo.website,
    inLanguage: lang,
    author: { "@id": `${site.url}/#person` },
  };

  return (
    <>
      {[person, website].map((schema, index) => (
        <script
          key={index}
          type="application/ld+json"
          // "<" is escaped, so no text can ever close this element early
          dangerouslySetInnerHTML={{ __html: JSON.stringify(schema).replaceAll("<", "\\u003c") }}
        />
      ))}
    </>
  );
}
