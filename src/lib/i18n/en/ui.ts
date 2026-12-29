/** Every word of the interface that is not a passage, in English: controls, form, menu, footer, plain pages, search results. */

/** Between the items of a list, and between two facts on one line. */
export const comma = ", ";

export const nav = {
  career: "Career",
  numbers: "Numbers",
  ai: "AI",
  skills: "Skills",
  projects: "Projects",
  experience: "Experience",
  contact: "Contact",
} as const;

export const ui = {
  skip: "Skip to content",
  newTab: " (opens in a new tab)",
  menu: { label: "Main", open: "Menu", close: "Close" },
  sheet: { close: "Close" },
  resume: "Résumé",
  projects: { open: "Watch it work", code: "Code on GitHub", built: "Built with" },
  footer: { label: "Footer", privacy: "Privacy", top: "Back to top", note: "No cookies, no tracking." },
  missing: {
    title: "This tablet is missing.",
    text: "The page may have moved, or the address has a typing mistake.",
    home: "Go to the first page",
    contact: "Tell me about it",
  },
  /** When a page breaks. */
  broken: {
    title: "This page stopped working.",
    text: "Load it again, or reach me directly.",
    again: "Load it again",
  },
} as const;

export const form = {
  name: "Your name",
  email: "Your email",
  message: "Your message",
  trap: "Leave this field empty",
  send: { idle: "Send message", loading: "Sending", success: "Message sent", error: "Try again" },
  errors: { name: "Add your name", email: "Add your email", address: "Address incomplete", message: "Write a short message" },
  note: "I use this only to reply to you.",
  privacy: "Privacy details",
  success: "Thank you. I reply within a day.",
  error: "Not sent, but your words are still here. Try again, or email me.",
  unsure: "The mail service has not answered, so your message may have reached me already. To be sure, email me.",
  copy: { idle: "Copy", done: "Copied", failed: "Select it to copy" },
  copyLabel: "Copy the email address",
  direct: "Or reach me directly",
  write: "Write an email",
} as const;

/** `{date}` is the day a badge was issued. */
export const cv = {
  title: "CV",
  profile: "Profile",
  experience: "Experience",
  projects: "Personal projects",
  skills: "Skills",
  academy: "Badges and courses, Anthropic Academy",
  badge: "Badge, issued {date}",
  course: "Completed course",
  education: "Education and languages",
} as const;

export const seo = {
  description:
    "Senior backend and AI engineer at Zain Iraq. 10M+ records moved, none lost. 4M+ active users. 10+ releases, no downtime. Python, TypeScript, Go, PostgreSQL, Kafka.",
  person:
    "Senior backend and AI engineer at Zain Iraq, a telecom with 10M+ subscribers. Six years of production systems across telecom and fintech. Works with Claude Code, Gemini, and Codex.",
  website: "Portfolio of a senior backend and AI engineer working on microservices, event-driven systems, LLM pipelines, and data at scale.",
} as const;

/** `{email}` becomes a link to the address. */
export const privacy = {
  title: "Privacy",
  description: "What this site does with personal data.",
  intro:
    "This site sets no cookies, runs no analytics, and loads its font from its own server. If you mute the sound, the tab remembers that until you close it.",
  parts: [
    { title: "Who is responsible", text: ["Mustafa Al-Mosuli, Baghdad, Iraq. Write to {email} about anything on this page."] },
    {
      title: "When you send a message",
      text: [
        "The contact form sends your name, email address, and message to me through EmailJS, an email delivery service. Nothing is sent to EmailJS until you press the button. I use your details only to answer you, because you asked me to.",
        "If you prefer not to use the form, write to me by email.",
      ],
    },
    {
      title: "When you visit",
      text: [
        "The site is hosted by Vercel, which processes technical data such as your IP address to deliver the pages and keep the service secure. EmailJS and Vercel may process data outside the European Economic Area.",
      ],
    },
    {
      title: "Your choices",
      text: [
        "You can ask me what I hold about you, and ask me to correct or delete it. If you live in the EU or EEA, you can also complain to your local data protection authority.",
      ],
    },
  ],
} as const;
