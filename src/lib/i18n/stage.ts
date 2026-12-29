/** The few words that live in the 3D scenes, apart from the rest so that the scenes do not load the whole text. */
import type { Lang } from "./langs";

interface StageWords {
  /** `subject` follows play and pause for screen readers. */
  readonly player: { readonly play: string; readonly pause: string; readonly subject: string; readonly mute: string; readonly sound: string };
  /**
   * The name under each panel of the frieze, when the whole career is seen at once. Drawn on a canvas that knows no
   * direction, so Arabic that begins with a figure needs a right-to-left mark in front.
   */
  readonly plates: readonly [string, string, string, string, string, string, string, string];
}

export const STAGE: Readonly<Record<Lang, StageWords>> = {
  en: {
    player: { play: "Play", pause: "Pause", subject: "the tour", mute: "Mute", sound: "Sound" },
    plates: ["The gate", "US team", "8 automations", "A digital lender", "10M records moved", "Identity, payments", "Arabic assistant", "Call centre"],
  },
  ar: {
    player: { play: "تشغيل", pause: "إيقاف", subject: "الجولة", mute: "كتم", sound: "الصوت" },
    plates: ["البوابة", "فريق أمريكي", "\u200f8 عمليات تلقائية", "شركة تمويل رقمية", "نقل 10 ملايين سجل", "الهوية والدفع", "مساعد بالعراقي", "مركز الاتصال"],
  },
};

/** The language of the page this runs in. On the server, where the scenes are never drawn, English. */
export const stageWords = (): StageWords =>
  STAGE[typeof document !== "undefined" && document.documentElement.lang === "ar" ? "ar" : "en"];
