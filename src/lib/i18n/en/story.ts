/** The passages over the scenes, in English. Which place each scene shows, and where its links lead, is in lib/story. */

export const scenes = {
  career: {
    title: "Career",
    where: { name: "The Ishtar Gate", detail: "Babylon, about 575 BC" },
    beats: [
      {
        title: "Record keeping began in Iraq. I still do it.",
        when: "Mustafa Al-Mosuli, Senior Backend & AI Engineer",
        text: "I build systems at Zain Iraq in Baghdad. 10M+ people use the app I work on, and I designed the architecture of an event pipeline built for 10,000+ messages a second.",
        links: { contact: "Get in touch", experience: "Experience", resume: "Résumé" },
      },
      {
        title: "Three companies before Zain Iraq.",
        when: "2020 to 2025",
        text: "Three years with a US team, from Baghdad. Eight automations inside Iraq’s largest internet provider. A lender’s whole digital side, built from nothing.",
      },
      {
        title: "200M+ records moved. None lost.",
        when: "Zain Iraq, 2025 to present",
        text: "I led Zain Iraq’s move to a new database while its 10M+ users kept using the app. The signs beside the tower read 10,000,000 in Babylonian numerals.",
      },
      {
        title: "An assistant that answers in Iraqi Arabic.",
        when: "Zain Iraq, 2025 to present",
        text: "It understands dialect, shows its sources, and works from live account data. I built the first version alone.",
      },
      {
        title: "Six years, pressed in order.",
        text: "People here once signed their work by rolling a carved seal across clay. This one is mine.",
        links: { experience: "Read the full experience" },
      },
    ],
  },
  numbers: {
    title: "Numbers",
    where: { name: "Uruk", detail: "where writing began, about 3300 BC" },
    beats: [
      { title: "10M+ users", figure: "10M+", text: "They use Zain Iraq’s app. I work on its backend, and shipped 10 new features to them." },
      { title: "10,000+ messages a second", figure: "10,000+", text: "I designed the architecture of this event pipeline for Zain Iraq and reviewed its build. It takes messages in, filters them, and sends each customer the notice that matters." },
      { title: "50% faster responses", figure: "50%", text: "My caching layer halved response times at Zain Iraq, and halved the infrastructure needed to give them." },
      { title: "10+ releases, no downtime", figure: "10+", text: "Zain Iraq’s live platform stayed up through every one of them." },
    ],
  },
  ai: {
    title: "How I work with AI",
    where: { name: "House of Wisdom", detail: "Baghdad, 9th century" },
    beats: [
      {
        title: "I lead a team of AI agents.",
        text: "The word algorithm comes from al-\u2060Khwarizmi, who worked in this city. I carry on here with Claude Code, Gemini, and Codex. Five agents, one job each.",
        note: "Anthropic Academy badge: Building effective human-agent teams (beta).",
      },
      {
        title: "Nothing ships on trust.",
        text: "Each change starts from a written spec and a failing test. A reviewer that cannot edit code reads it, and a second model checks the plan. Assistants pass an evaluation before release.",
      },
      {
        title: "Agents drafted. I decided.",
        text: "When I moved 200M+ records for Zain Iraq, agents wrote the mappings and the checks. The cutover and the rollback plan stayed with me.",
      },
    ],
  },
  skills: {
    title: "Skills",
    where: { name: "Hammurabi’s stone", detail: "Babylon, about 1750 BC" },
    beats: [
      {
        title: "I answer for what I build.",
        text: "Hammurabi’s law held builders responsible for their houses. These are my materials: Python, TypeScript, Go, and Rust, with FastAPI and Node.js. PostgreSQL, Redis, and MongoDB keep the data; Kafka and RabbitMQ carry the events; Docker and AWS carry the code.",
      },
      {
        title: "AI, and the business around it.",
        text: "Claude Code, the Agent SDK, MCP, and retrieval with pgvector. I know lending, telecom, payments, ERP, and BPMN workflows from the inside.",
      },
    ],
  },
} as const;

export const poem = {
  title: "Al-Mutanabbi",
  lines: ["Horses, the night, and the desert know me.", "So do the sword, the spear, the paper, and the pen."],
  by: "Al-Mutanabbi, poet, born in Kufa in 915",
} as const;

export const street = {
  label: "Projects",
  title: "What I make in my own time.",
  text: "Friday mornings on this street belong to readers and booksellers. My evenings belong to these two.",
  where: { name: "Al-Mutanabbi Street", detail: "Baghdad, home of the booksellers" },
} as const;

export const voyage = {
  title: "Experience",
  open: "What I did there",
  school: {
    title: "It started in Baghdad.",
    languages: "I speak Arabic (native) and English (professional working proficiency).",
    where: { name: "Baghdad", detail: "where the voyage ends" },
  },
} as const;

export const evening = {
  title: "Building something people will rely on?",
  text: "Tell me about it. I reply within a day.",
  where: { name: "The Tigris at night", detail: "with masgouf on the fire" },
} as const;
