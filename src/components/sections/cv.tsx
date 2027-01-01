import "@/styles/cv.css";
import { academy, projects, roles, site, type Learning } from "@/lib/content";
import { GENERAL_PLAN, NAMES, cvCopyFor, emphasise, pointsOf, unmarked, type Plan, type RoleId, type SkillGroup } from "@/lib/cv";
import { copyFor, type Lang } from "@/lib/i18n";
import { Bidi } from "@/components/ui/bidi";
import { Icon } from "@/components/ui/icon";

/** Months written as in the dates of the jobs. */
const MONTHS: Readonly<Record<Lang, string>> = { en: "en-US", ar: "ar-IQ-u-nu-latn" };

const Words = ({ text }: { readonly text: string }) => <Bidi text={unmarked(text)} />;

function Contact({ lang }: { readonly lang: Lang }) {
  // written out in full: hiring systems often drop the link behind a word
  const links = [site.socials.linkedin, site.socials.github, site.url];
  return (
    <ul className="cv-contact">
      <li>{copyFor(lang).person.location}</li>
      <li><a href={`mailto:${site.email}`} dir="ltr">{site.email}</a></li>
      <li><a href={`tel:${site.phoneHref}`} dir="ltr">{site.phone}</a></li>
      {links.map((href) => <li key={href}><a href={href} dir="ltr">{href}</a></li>)}
    </ul>
  );
}

function Point({ text, strong }: { readonly text: string; readonly strong: readonly string[] }) {
  return (
    <li>
      {emphasise(unmarked(text), strong).map((piece) =>
        piece.strong ? <strong key={piece.text}><Bidi text={piece.text} /></strong> : <Bidi key={piece.text} text={piece.text} />)}
    </li>
  );
}

/** Always title, company, place, dates, then the points: hiring systems look for one pattern. */
function Job({ id, lang, plan }: { readonly id: RoleId; readonly lang: Lang; readonly plan: Plan }) {
  const { comma, roles: words } = copyFor(lang);
  const { dates, points, strong, terms } = cvCopyFor(lang);
  const { title, company, period, place, highlights } = words[id];
  const names: readonly string[] = NAMES[id];
  return (
    <article>
      <div className="cv-row">
        <h3><Words text={`${title}${comma}${company}${comma.trimEnd()}`} /></h3>{" "}
        <p className="cv-place">{place}</p>
        <p className="cv-when">{dates(period)}</p>
      </div>
      <p className="cv-soft">{terms[id]}</p>
      <ul className="cv-points">
        {pointsOf(id, plan).map((point) => <Point key={point} text={plan.points?.[point] ?? points[point] ?? highlights[names.indexOf(point)]} strong={strong} />)}
      </ul>
    </article>
  );
}

function Skill({ group, lang, plan }: { readonly group: SkillGroup; readonly lang: Lang; readonly plan: Plan }) {
  const { comma, stack } = copyFor(lang);
  const skill = group === "own" ? plan.own : cvCopyFor(lang).skills[group] ?? (group === "frontend" ? undefined : stack[group]);
  if (!skill) return null;
  return <p><strong>{skill.label}:</strong> <Words text={skill.items.join(comma)} /></p>;
}

function Course({ name, issued, url, lang }: Learning & { readonly lang: Lang }) {
  const { labels } = cvCopyFor(lang);
  const month = new Intl.DateTimeFormat(MONTHS[lang], { month: "short", year: "numeric", timeZone: "UTC" });
  const label = <bdi dir="ltr">{name}</bdi>;
  return (
    <li className="cv-row">
      <p>{url ? <a href={url}>{label}</a> : label}{copyFor(lang).comma}<Words text={issued ? labels.badge : labels.course} /></p>
      {issued ? <time className="cv-when" dateTime={issued}>{month.format(new Date(issued))}</time> : null}
    </li>
  );
}

/** The paper itself. scripts/build-cv.mjs prints it. */
export function Paper({ lang, plan = GENERAL_PLAN }: { readonly lang: Lang; readonly plan?: Plan }) {
  const { comma, education, person, projects: made } = copyFor(lang);
  const { graduated, labels } = cvCopyFor(lang);
  return (
    <div className="cv">
      <header>
        <h1>{person.name}</h1>
        <p className="cv-headline"><Words text={plan.headline ?? person.role} /></p>
        <Contact lang={lang} />
        {plan.note ? <p className="cv-soft"><Words text={plan.note} /></p> : null}
      </header>

      <section>
        <h2>{labels.profile}</h2>
        <p><Words text={plan.profile ?? person.summary} /></p>
      </section>

      <section>
        <h2>{labels.experience}</h2>
        {roles.map(({ id }) => <Job key={id} id={id} lang={lang} plan={plan} />)}
      </section>

      <section className="cv-skills">
        <h2>{labels.skills}</h2>
        {plan.skills.map((group) => <Skill key={group} group={group} lang={lang} plan={plan} />)}
      </section>

      <section>
        <h2>{labels.projects}</h2>
        {plan.projects.map((id) => projects.find((project) => project.id === id)).map((project) => project && (
          <article key={project.id}>
            <h3><a href={project.repo}>{project.title}</a></h3>
            <p className="cv-soft"><Words text={project.stack.join(comma)} /></p>
            <p><Words text={made[project.id].summary} /></p>
          </article>
        ))}
      </section>

      <section>
        <h2>{labels.languages}</h2>
        <p><Words text={education.languages} /></p>
      </section>

      <section>
        <h2>{labels.education}</h2>
        <div className="cv-row">
          <h3>{education.degree}{comma}{education.school}</h3>
          <p className="cv-when">{graduated}</p>
        </div>
      </section>

      {plan.courses === false ? null : (
        <section>
          <h2>{labels.academy}</h2>
          <ul>{[...academy.badges, ...academy.courses].map((learning) => <Course key={learning.name} lang={lang} {...learning} />)}</ul>
        </section>
      )}
    </div>
  );
}

export function Cv({ lang }: { readonly lang: Lang }) {
  return (
    <div className="cv-page">
      <a className="button" href={site.resumeUrl[lang]} download>{cvCopyFor(lang).labels.download}<Icon name="down" /></a>
      <Paper lang={lang} />
    </div>
  );
}
