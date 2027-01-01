/** Mustafa's work in English: who, which jobs, which projects, which skills. The facts behind it are in lib/content. */

export const person = {
  name: "Mustafa Al-Mosuli",
  role: "Senior Backend & AI Engineer",
  location: "Baghdad, Iraq",
  summary:
    "Six years of backend systems across telecom and fintech: microservices, event-driven pipelines, and PostgreSQL at scale. I run teams of coding agents with Claude Code, Gemini, and Codex, and I answer for what ships.",
} as const;

/** `short` is the name people say. `place` is where the company is, for search engines. */
export const roles = {
  zain: {
    where: { name: "The Malwiya", detail: "spiral minaret of Samarra, about 850" },
    company: "Zain Iraq",
    short: "Zain Iraq",
    title: "Senior Software Engineer",
    period: "Feb 2025 to present",
    place: "Baghdad, Iraq",
    terms: "Baghdad, Iraq. On-site.",
    summary: "Backend and AI for a telecom with 10M+ users.",
    highlights: [
      "Led the migration of 200M+ records for 10M+ users from NoSQL to PostgreSQL while the platform stayed live. No data lost, no interruption, ahead of schedule.",
      "Shipped 10 backend features for the app that 10M+ users rely on.",
      "Built a caching layer that cut API response times by 50% and halved infrastructure use.",
      "Designed the architecture of an event pipeline built for 10,000+ messages a second, reviewed and checked its build, and wrote the sync that keeps its customer data up to date.",
      "Built the first version of an Arabic-first AI assistant that shows its sources and answers from live account data.",
      "Built the backend for identity checks in the app, and for buying a new line as a guest.",
      "Built wallet payments and top-ups.",
      "Built most of a bilingual call-centre knowledge base with smart search in one month, replacing a legacy system.",
      "Shipped 10+ production releases with no downtime.",
    ],
  },
  ffc: {
    where: { name: "The arch of Ctesiphon", detail: "south of Baghdad, about 540" },
    company: "First Finance Company",
    short: "First Finance",
    title: "Software Engineer, then Senior",
    period: "Nov 2023 to Sep 2025",
    place: "Baghdad, Iraq",
    terms: "Baghdad, Iraq. Hybrid, full-time. Senior from Jan 2025, part-time.",
    summary: "I built the whole digital side of a lender from nothing: channels, loans, and mobile banking.",
    highlights: [
      "Architected and built the company's entire digital product stack from greenfield, covering public-facing digital channels and SME lending integration.",
      "Built an internal Loan Management System with dynamic BPMN approval workflows, eliminating manual handoffs from loan processing.",
      "Designed a high-volume logging database using Redis queue extraction and table partitioning, sustaining sub-second queries across millions of records.",
      "Shipped the mobile banking backend, integrating directly with the in-house core banking system to enable end-to-end digital loan origination.",
      "Engineered middleware bridging core banking, ERP, and mobile applications.",
      "Built full-stack internal operations portals delivering real-time reporting dashboards to business teams.",
    ],
  },
  earthlink: {
    where: { name: "Hatra", detail: "the city of temples, about 150" },
    company: "Earthlink Telecommunications",
    short: "Earthlink",
    title: "Junior Software Engineer",
    period: "Jul 2022 to Mar 2024",
    place: "Baghdad, Iraq",
    terms: "Baghdad, Iraq. Hybrid. From May 2023 at Creative Advanced Technologies, part of Earthlink.",
    summary: "Internal tools and workflow automation for Iraq’s largest internet provider.",
    highlights: [
      "Delivered 8+ internal workflow automations handling sensitive customer data, all on schedule and with zero post-release defects.",
      "Built backend tools and internal systems that cut task completion time for operations teams by 30%.",
      "Shipped backend features across product sprints in an Agile environment, aligned to stakeholder requirements.",
    ],
  },
  pure: {
    where: { name: "A reed house", detail: "in the southern marshes" },
    company: "Pure Platform",
    short: "Pure Platform",
    title: "Software Engineer",
    period: "May 2020 to Aug 2023",
    place: "United States",
    terms: "United States. From Baghdad. Intern from May to Aug 2020, then JavaScript and full-stack developer.",
    summary: "Three years with a US engineering team, eight time zones away.",
    highlights: [
      "Built serverless web-scraping pipelines on AWS Lambda and Puppeteer, automating large-scale data collection.",
      "Implemented Google OAuth and JWT authentication across microservices, meeting security review requirements.",
      "Managed multi-database integration spanning PostgreSQL, MongoDB, and Firebase, maintaining consistency across heterogeneous data stores.",
      "Mentored incoming trainees and new hires: reviewed their work, delivered structured feedback to management, and supported onboarding.",
      "Collaborated with distributed teams across US and Middle East time zones with consistent on-time delivery over three years.",
    ],
  },
} as const;

export const projects = {
  "dev-factory": {
    summary: "A living 3D town for AI coding agents. Every project is a building, and one look tells you who is busy, who is finished, and who needs you.",
    imageAlt: "Dev Factory: a 3D town where each building is a project",
  },
  shamash: {
    summary: "An open-source home screen for Android TV that shapes itself around you, not around ads, and reads fully right-to-left in Arabic.",
    imageAlt: "Shamash: a television home screen without ads",
  },
} as const;

export const stack = {
  languages: { label: "Languages", items: ["Python", "TypeScript", "JavaScript", "Go", "Rust"] },
  backend: {
    label: "Backend",
    items: ["FastAPI", "Node.js", "NestJS", "REST APIs", "Microservices", "API Gateway Design", "Event-Driven Architecture", "ETL", "CDC", "JWT / OAuth"],
  },
  data: { label: "Data", items: ["PostgreSQL", "MySQL", "MongoDB", "Redis", "Data Modeling", "Query Optimization", "Partitioning"] },
  infrastructure: { label: "Infrastructure", items: ["AWS Lambda", "AWS S3", "CloudWatch", "Docker", "CI/CD", "Kafka", "RabbitMQ", "Git", "RHEL"] },
  ai: {
    label: "AI Engineering",
    items: ["Claude Code", "Claude Agent SDK", "Gemini", "Codex", "MCP", "Agentic Workflows", "pgvector", "Ollama", "RAG / Hybrid Retrieval", "Prompt Engineering"],
  },
  domain: { label: "Domain", items: ["ERP Integration", "BPMN Workflow Automation", "Loan Management Systems"] },
} as const;

export const education = {
  school: "Al Rafidain University College",
  degree: "B.Sc. Software Engineering",
  /** The CV's line. */
  languages: "Arabic (native), English (C1, professional working proficiency)",
} as const;
