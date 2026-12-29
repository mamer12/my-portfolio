/** The passages over the scenes, in English. Which place each scene shows, and where its links lead, is in lib/story. */

export const scenes = {
  career: {
    title: "Career",
    where: { name: "The Ishtar Gate", detail: "Babylon, about 575 BC" },
    beats: [
      {
        title: "Record keeping began in Iraq. I still do it.",
        when: "Mustafa Al-Mosuli",
        text: "I’m a senior backend and AI engineer at Zain Iraq in Baghdad. I build systems that millions of people rely on.",
        links: { contact: "Get in touch", experience: "Experience", resume: "Résumé" },
      },
      {
        title: "Three years with a US team, from Baghdad.",
        when: "Pure Platform, 2020 to 2023",
        text: "I started as an intern. I stayed to build serverless pipelines and to train the people who came after me.",
      },
      {
        title: "Eight processes that now run themselves.",
        when: "Earthlink, 2022 to 2024",
        text: "Automation inside Iraq’s largest internet provider. Operations teams finish the same work 30% faster.",
      },
      {
        title: "A lender’s whole digital side, from nothing.",
        when: "First Finance, 2023 to 2025",
        text: "Loan management, the mobile banking backend, and every approval in between.",
      },
      {
        title: "Ten million records moved. None lost.",
        when: "Zain Iraq, 2025 to present",
        text: "I led Zain Iraq’s move to a new database while customers kept using the app. The signs beside the tower read 10,000,000 in Babylonian numerals.",
      },
      {
        title: "Prove who you are, from your phone.",
        when: "Zain Iraq, 2025 to present",
        text: "Customers confirm their identity, pay from a wallet, and buy a new line as a guest. I built the backend for all three.",
      },
      {
        title: "An assistant that answers in Iraqi Arabic.",
        when: "Zain Iraq, 2025 to present",
        text: "It understands dialect, shows its sources, and works from live account data. I built the first version alone.",
      },
      {
        title: "What a call centre knows, in one place.",
        when: "Zain Iraq, 2025 to present",
        text: "A knowledge base in Arabic and English that replaced a legacy system. I built most of it in one month.",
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
      { title: "4M+ active users", figure: "4M+", text: "They use Zain Iraq’s app. I work on its backend, and shipped 10 new features to them." },
      { title: "10,000+ messages a second", figure: "10,000+", text: "The event pipeline I designed for Zain Iraq takes them in, filters them, and sends each customer the notice that matters." },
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
        text: "The word algorithm comes from al-\u2060Khwarizmi, who worked in this city. I carry on here with Claude Code, Gemini, and Codex.",
        note: "Anthropic Academy badge: Building effective human-agent teams (beta).",
      },
      {
        title: "Each agent has one job.",
        text: "I built five: a task assigner, a backend principal, a frontend senior, a debugger, and a reviewer. Fourteen narrow helpers work under them.",
      },
      {
        title: "Nothing ships on trust.",
        text: "Each change starts from a written spec and a failing test. A reviewer that cannot edit code reads it before I do.",
      },
      {
        title: "Two models see more than one.",
        text: "Different models miss different things. I send plans and reviews to a second one and compare the answers.",
      },
      {
        title: "Every answer shows its source.",
        text: "The assistants I build cite what they read, pass an evaluation before release, and can run in-house when data must not leave.",
      },
      {
        title: "Agents drafted. I decided.",
        text: "When I moved 10M+ records for Zain Iraq, agents wrote the mappings and the checks. The cutover and the rollback plan stayed with me.",
      },
    ],
  },
  skills: {
    title: "Skills",
    where: { name: "Hammurabi’s stone", detail: "Babylon, about 1750 BC" },
    beats: [
      {
        title: "I answer for what I build.",
        text: "Hammurabi’s law held builders responsible for their houses. These are my materials: Python, TypeScript, Go, and Rust, with FastAPI, Node.js, and NestJS.",
      },
      {
        title: "Data that stays correct.",
        text: "PostgreSQL, Redis, and MongoDB, with partitioning and change data capture. Kafka and RabbitMQ carry the events; Docker, AWS, and CI/CD carry the code.",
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
