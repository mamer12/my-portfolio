/** Long enough to be calm, short enough not to be waited for. */
const FADE = 320;
/** A scene that is nearly ready does not need a picture first. */
const PATIENCE = 160;

/**
 * Shows the photograph of a scene while the scene itself is still being prepared. It hangs where the scene will be, behind
 * the same shade, so the words on it are as easy to read. It only ever comes and goes softly.
 */
export class StandIn {
  private place: string | null = null;
  private since = 0;
  private picture: HTMLImageElement | null = null;

  constructor(private readonly host: HTMLElement | null) {}

  /** Called every frame with the place on screen that has no scene yet, or null. */
  show(place: string | null, now: number): void {
    if (place !== this.place) {
      this.hide();
      this.place = place;
      this.since = now;
    }
    if (place === null || this.picture || now - this.since < PATIENCE) return;
    const picture = new Image();
    picture.className = "stand-in";
    picture.alt = "";
    picture.src = `/art/still-${place}.webp`;
    this.picture = picture;
    // a picture that cannot be had leaves the dark behind the words, which is calm too
    picture.decode().then(() => {
      if (this.picture !== picture) return;
      this.host?.append(picture);
      picture.animate([{ opacity: 0 }, {}], { duration: FADE, easing: "ease-out" });
    }).catch(() => undefined);
  }

  private hide(): void {
    const { picture } = this;
    this.picture = null;
    if (!picture?.isConnected) return;
    const gone = () => picture.remove();
    picture.animate([{}, { opacity: 0 }], { duration: FADE, easing: "ease-out", fill: "forwards" }).finished.then(gone, gone);
  }
}
