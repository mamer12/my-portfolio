/** Words that only the CV uses, in Arabic. The points read as they do on the site, without the vowel marks. */
import type { CvCopy } from "./shape";

export const ar: CvCopy = {
  labels: {
    profile: "نبذة",
    experience: "الخبرة العملية",
    skills: "المهارات",
    projects: "المشاريع",
    academy: "الشهادات والدورات",
    education: "الدراسة",
    languages: "اللغات",
    badge: "شارة من Anthropic Academy",
    course: "دورة مكتملة من Anthropic Academy",
    portfolio: "موقعي",
    download: "حمّل السيرة PDF",
  },
  dates: (period) => period.replace(/^من /, "").replace(" إلى ", " – ").replace(" حتى ", " – "),
  terms: {
    zain: "دوام في مقر الشركة",
    ffc: "دوام هجين، جزئي حتى آذار 2024 ثم كامل",
    earthlink: "دوام هجين",
    pure: "العمل من بغداد. تدريب من أيار إلى آب 2020، ثم دوام جزئي",
  },
  points: {},
  skills: {
    backend: {
      label: "أنظمة Backend",
      items: ["FastAPI", "Node.js", "NestJS", "REST APIs", "Microservices", "تصميم API Gateway", "أنظمة Event-Driven", "ETL", "CDC", "OAuth", "JWT"],
    },
    ai: {
      label: "الذكاء الاصطناعي",
      items: ["RAG", "البحث الهجين", "تنظيم عمل الوكلاء", "MCP", "Claude Agent SDK", "Claude Code", "Gemini", "Codex", "pgvector", "Ollama", "Prompt Engineering"],
    },
    frontend: { label: "الواجهات والتطبيقات", items: ["React", "Three.js", "Kotlin", "Compose for TV"] },
  },
  strong: [
    "أكثر من 10 ملايين سجل مستخدم", "أكثر من 10,000 رسالة في الثانية", "50%", "مساعد ذكي", "أكثر من 10 إصدارات", "أكثر من 4 ملايين مستخدم نشط",
    "قاعدة المعلومات", "كل المنتجات الرقمية", "لإدارة القروض", "للتطبيق المصرفي", "بوابات داخلية",
    "30%", "أكثر من 8 إجراءات داخلية", "وجهت المتدربين والموظفين الجدد",
  ],
  graduated: "آب 2021",
};
