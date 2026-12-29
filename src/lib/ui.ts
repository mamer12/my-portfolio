/** The words of the 3D stage, in the language of the page. Everything else is in lib/i18n. */
import { stageWords } from "./i18n/stage";

/** Read in the browser only: the player appears when the scenes are live. */
export const ui = {
  get player() {
    return stageWords().player;
  },
};
