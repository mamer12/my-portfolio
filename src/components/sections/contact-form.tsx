"use client";

import { useEffect, useId, useRef, useState, type FocusEvent, type FormEvent, type InputHTMLAttributes, type ReactNode } from "react";
import { site } from "@/lib/content";
import { sendMail, type Letter } from "@/lib/mail";
import { LETTER } from "@/lib/story";
import type { Copy } from "@/lib/i18n";
import { Icon } from "@/components/ui/icon";
import { Rosette } from "@/components/ui/rosette";

const RESET_AFTER = 8000;
const FIELDS = ["from_name", "reply_to", "message"] as const satisfies readonly (keyof Letter)[];
/** Only a program fills this field. The name means nothing, so no browser or password manager fills it for a person. */
const TRAP = "q7";

type Faulty = Copy["form"]["errors"];
type FieldName = (typeof FIELDS)[number];
type Faults = Partial<Record<FieldName, keyof Faulty>>;
type State = "idle" | "loading" | "success" | "error";
type Problem = "error" | "unsure";
type Control = HTMLInputElement | HTMLTextAreaElement;

const EMPTY = { from_name: "name", reply_to: "email", message: "message" } as const satisfies Record<FieldName, keyof Faulty>;
/** Browsers accept "name@company". A reply needs the rest. */
const ADDRESS = /^\S+@\S+\.[^\s.]{2,}$/;

const isField = (name: string): name is FieldName => FIELDS.some((field) => field === name);

/** Some browsers hand over line ends as two characters. */
const plain = (text: string): string => text.replaceAll("\r\n", "\n");

function faultOf(name: FieldName, value: string): keyof Faulty | undefined {
  if (value.trim() === "") return EMPTY[name];
  return name === "reply_to" && !ADDRESS.test(value.trim()) ? "address" : undefined;
}

interface FieldProps extends InputHTMLAttributes<HTMLInputElement> {
  readonly name: FieldName;
  readonly label: string;
  readonly fault?: string;
  readonly rows?: number;
}

/** The fault sits on the label's line, so nothing on the page moves when it appears. */
function Field({ name, label, fault, rows, ...rest }: FieldProps) {
  const id = useId();
  const shared = { id, name, required: true, "aria-invalid": fault ? true : undefined, "aria-describedby": `${id}-fault` } as const;
  return (
    <div className={rows ? "field wide" : "field"}>
      <div className="field-head">
        <label htmlFor={id}>{label}</label>
        <p id={`${id}-fault`} className="field-fault">{fault ? <><Icon name="alert" />{fault}</> : null}</p>
      </div>
      {rows ? <textarea {...shared} rows={rows} maxLength={rest.maxLength} autoCapitalize="sentences" /> : <input {...shared} {...rest} />}
    </div>
  );
}

const SIGNS: Record<State, ReactNode> = {
  idle: <Icon name="arrow" />,
  loading: <span className="spinner" aria-hidden />,
  success: <Icon name="check" />,
  error: <Icon name="arrow" />,
};

interface ContactFormProps {
  readonly copy: Copy["form"];
  /** The privacy page in the same language. */
  readonly privacyHref: string;
}

export function ContactForm({ copy, privacyHref }: ContactFormProps) {
  const form = useRef<HTMLFormElement>(null);
  const [state, setState] = useState<State>("idle");
  const [problem, setProblem] = useState<Problem>("error");
  const [faults, setFaults] = useState<Faults>({});

  useEffect(() => {
    if (state !== "success") return;
    const timer = window.setTimeout(() => setState("idle"), RESET_AFTER);
    return () => window.clearTimeout(timer);
  }, [state]);

  const told = (name: FieldName): string | undefined => {
    const fault = faults[name];
    return fault && copy.errors[fault];
  };

  const judge = ({ name, value }: Control) => {
    if (isField(name)) setFaults((before) => ({ ...before, [name]: faultOf(name, value) }));
  };

  /** Leaving a field that was filled in checks it. An empty one waits for the button. */
  const onBlur = (event: FocusEvent<HTMLFormElement>) => {
    const field: Element = event.target;
    if ((field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement) && field.value.trim() !== "") judge(field);
  };

  /** A fault goes away as soon as it is put right. */
  const onInput = (event: FormEvent<HTMLFormElement>) => {
    const field = event.target;
    // "it may have arrived" stays on screen until the next answer: it is the reason not to send twice
    if (state === "error" && problem === "error") setState("idle");
    if ((field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement) && isField(field.name) && faults[field.name]) judge(field);
  };

  const send = async (event: FormEvent) => {
    event.preventDefault();
    if (!form.current || state === "loading") return;
    const values = new FormData(form.current);
    const typed = (name: string): string => plain(String(values.get(name) ?? ""));
    const found = Object.fromEntries(FIELDS.map((name) => [name, faultOf(name, typed(name))])) as Faults;
    setFaults(found);
    const first = FIELDS.find((name) => found[name]);
    if (first) {
      form.current.querySelector<HTMLElement>(`[name="${first}"]`)?.focus();
      return;
    }
    const fail = (why: Problem) => {
      setProblem(why);
      setState("error");
    };
    // never "sent": if this is a person after all, they still learn the address to write to
    if (typed(TRAP) !== "") return fail("error");
    setState("loading");
    const letter: Letter = { from_name: typed("from_name"), reply_to: typed("reply_to"), message: typed("message") };
    const outcome = await sendMail(letter);
    if (outcome !== "sent") return fail(outcome === "unsure" ? "unsure" : "error");
    form.current?.querySelectorAll<Control>(".field input, .field textarea").forEach((field) => {
      // what was written while the letter was on its way stays
      if (isField(field.name) && plain(field.value) === letter[field.name]) field.value = "";
    });
    setState("success");
    window.dispatchEvent(new Event(LETTER));
  };

  return (
    // post: if the button is pressed before this code has loaded, nothing typed ends up in an address
    <form ref={form} method="post" noValidate onSubmit={send} onBlur={onBlur} onInput={onInput} className="contact-form" data-state={state}>
      <Field name="from_name" label={copy.name} fault={told("from_name")} type="text" autoComplete="name" autoCapitalize="words" enterKeyHint="next" maxLength={120} />
      <Field name="reply_to" label={copy.email} fault={told("reply_to")} type="email" inputMode="email" autoComplete="email" autoCapitalize="none" spellCheck={false} enterKeyHint="next" maxLength={200} dir="ltr" />
      <Field name="message" label={copy.message} fault={told("message")} rows={4} maxLength={5000} />
      <div className="trap" aria-hidden>
        <label>
          {copy.trap}
          <input name={TRAP} type="text" tabIndex={-1} autoComplete="off" data-1p-ignore data-lpignore="true" data-bwignore="true" />
        </label>
      </div>
      <div className="wide contact-send">
        <button type="submit" className="button" data-state={state} aria-disabled={state === "loading"}>
          {state === "idle" ? <Rosette /> : null}
          {copy.send[state]}
          {SIGNS[state]}
        </button>
        <div className="contact-note">
          <p role="status">
            {state === "success" ? copy.success : null}
            {state === "error" ? <>{copy[problem]} <a href={`mailto:${site.email}`} dir="ltr">{site.email}</a></> : null}
          </p>
          {state === "idle" || state === "loading" ? <p>{copy.note} <a href={privacyHref}>{copy.privacy}</a></p> : null}
        </div>
      </div>
    </form>
  );
}
