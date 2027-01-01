/** Words that only the CV uses, in English. American spelling, as in most job adverts. */
import type { CvCopy } from "./shape";

export const en: CvCopy = {
  labels: {
    profile: "Profile",
    experience: "Experience",
    skills: "Skills",
    projects: "Projects",
    academy: "Certifications and courses",
    education: "Education",
    languages: "Languages",
    badge: "Anthropic Academy badge",
    course: "Anthropic Academy, completed course",
    portfolio: "Portfolio",
    download: "Download PDF",
  },
  dates: (period) => period.replace(" to ", " – ").replace("present", "Present"),
  terms: {
    zain: "On-site",
    ffc: "Hybrid, full-time. Senior from Jan 2025, part-time.",
    earthlink: "Hybrid. From May 2023 at Creative Advanced Technologies, part of Earthlink.",
    pure: "From Baghdad. Intern from May to Aug 2020, then JavaScript and full-stack developer.",
  },
  points: {
    knowledge: "Built most of a bilingual call-center knowledge base with smart search in one month, replacing a legacy system.",
    products: "Designed and built the company’s entire digital product stack from scratch, including its public channels and SME lending integration.",
    loans: "Built an internal loan management system with dynamic BPMN approval workflows, removing manual handoffs from loan processing.",
    logs: "Designed a high-volume logging database with Redis queues and table partitioning, keeping queries under a second across millions of records.",
    banking: "Shipped the mobile banking backend and integrated it with the in-house core banking system, making loan origination digital end to end.",
    middleware: "Built middleware that connects core banking, ERP, and mobile applications.",
    portals: "Built full-stack internal portals that give business teams real-time reporting dashboards.",
    automations: "Delivered 8+ internal workflow automations that handle sensitive customer data, all on schedule and with no defects after release.",
    sprints: "Shipped backend features in Agile sprints, aligned with stakeholder requirements.",
    scraping: "Built serverless web-scraping pipelines on AWS Lambda and Puppeteer, automating large-scale data collection.",
    "sign-in": "Added Google OAuth and JWT authentication across microservices, meeting security review requirements.",
    databases: "Integrated PostgreSQL, MongoDB, and Firebase, and kept data consistent across all three.",
    mentoring: "Mentored trainees and new hires: reviewed their work, gave management structured feedback, and supported onboarding.",
    delivery: "Worked with distributed teams across US and Middle East time zones, delivering on time for three years.",
  },
  skills: {
    languages: { label: "Programming languages", items: ["Python", "TypeScript", "JavaScript", "Go", "Rust", "Kotlin"] },
    backend: {
      label: "Backend",
      items: ["FastAPI", "Node.js", "NestJS", "REST APIs", "microservices", "event-driven architecture", "API gateway design", "ETL", "CDC", "OAuth", "JWT"],
    },
    data: { label: "Data", items: ["PostgreSQL", "MySQL", "MongoDB", "Redis", "data modeling", "query optimization", "table partitioning"] },
    infrastructure: { label: "Infrastructure", items: ["Docker", "Kafka", "RabbitMQ", "CI/CD", "AWS Lambda", "AWS S3", "AWS CloudWatch", "Git", "Linux", "RHEL"] },
    ai: {
      label: "AI engineering",
      items: ["LLM pipelines", "RAG", "hybrid retrieval", "AI agents", "MCP", "Claude Agent SDK", "Claude Code", "Gemini", "Codex", "pgvector", "Ollama", "prompt engineering"],
    },
    frontend: { label: "Frontend and apps", items: ["React", "Three.js", "Compose for TV"] },
    domain: { label: "Domain", items: ["ERP integration", "BPMN workflow automation", "loan management systems"] },
  },
  strong: [
    "200M+ records", "10,000+ messages a second", "50%", "Arabic-first AI assistant", "10+ production releases", "10M+ users",
    "call-center knowledge base", "entire digital product stack", "loan management system", "mobile banking backend", "full-stack internal portals",
    "30%", "8+ internal workflow automations", "Mentored trainees and new hires",
  ],
  graduated: "Aug 2021",
};
