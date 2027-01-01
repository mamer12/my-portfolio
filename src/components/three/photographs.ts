import * as THREE from "three";

/** How long a photograph takes to give way to the scene itself, in milliseconds. */
const FADE = 420;
/** A photograph seen longer ago than this has nothing to give way to, in milliseconds. */
const FRESH = 250;

interface Photograph {
  readonly texture: THREE.Texture;
  readonly ratio: number;
}

/**
 * Photographs of scenes that are not ready, drawn on the same canvas. Someone who scrolls faster than the next scene can
 * be prepared still sees the seal roll it in, and the scene takes the place of its photograph softly.
 */
export class Photographs {
  private readonly asked = new Set<string>();
  private readonly there = new Map<string, Photograph>();
  /** Until when a photograph is still to be seen over its scene. */
  private readonly leaving = new Map<string, number>();
  /** When each photograph was last drawn in place of its scene. */
  private readonly seen = new Map<string, number>();
  private disposed = false;
  private readonly camera = new THREE.Camera();
  private readonly scene = new THREE.Scene();
  private readonly uniforms = {
    uPicture: { value: null as THREE.Texture | null },
    uKeep: { value: new THREE.Vector2(1, 1) },
    uShow: { value: 1 },
  };

  constructor(private readonly renderer: THREE.WebGLRenderer, private readonly small: boolean) {
    const sheet = new THREE.Mesh(
      new THREE.PlaneGeometry(2, 2),
      new THREE.ShaderMaterial({
        uniforms: this.uniforms,
        transparent: true,
        depthTest: false,
        depthWrite: false,
        vertexShader: "varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}",
        // the picture was taken from the screen, so its colours go back as they are
        fragmentShader:
          "uniform sampler2D uPicture;uniform vec2 uKeep;uniform float uShow;varying vec2 vUv;void main(){gl_FragColor=vec4(texture2D(uPicture,.5+(vUv-.5)*uKeep).rgb,uShow);}",
      }),
    );
    sheet.frustumCulled = false;
    this.scene.add(sheet);
  }

  /** Fetches a photograph, once, also when that fails. Without it, the change between the scenes is a plain one. */
  ask(id: string): void {
    if (this.asked.has(id)) return;
    this.asked.add(id);
    const picture = new Image();
    picture.src = `/art/scene-${id}${this.small ? "-tall" : ""}.webp`;
    picture.decode().then(() => {
      if (this.disposed) return;
      const texture = new THREE.Texture(picture);
      texture.generateMipmaps = false;
      texture.minFilter = THREE.LinearFilter;
      texture.needsUpdate = true;
      this.renderer.initTexture(texture);
      this.there.set(id, { texture, ratio: picture.naturalWidth / picture.naturalHeight });
    }).catch(() => undefined);
  }

  has(id: string): boolean {
    return this.there.has(id);
  }

  /** In place of a scene. */
  draw(id: string, now: number): void {
    this.seen.set(id, now);
    this.render(id, 1);
  }

  /** Over its scene, for the moment after that scene has become ready. */
  drawLeaving(id: string, now: number): void {
    const seen = this.seen.get(id);
    this.seen.delete(id);
    if (seen !== undefined && now - seen < FRESH) this.leaving.set(id, now + FADE);
    const until = this.leaving.get(id);
    if (until === undefined) return;
    if (now < until) return this.render(id, (until - now) / FADE);
    this.leaving.delete(id);
  }

  dispose(): void {
    this.disposed = true;
    this.there.forEach(({ texture }) => texture.dispose());
    this.there.clear();
  }

  private render(id: string, show: number): void {
    const photograph = this.there.get(id);
    if (!photograph) return;
    const { uniforms, renderer } = this;
    const { clientWidth, clientHeight } = renderer.domElement;
    const shape = clientWidth / Math.max(clientHeight, 1) / photograph.ratio;
    uniforms.uPicture.value = photograph.texture;
    uniforms.uKeep.value.set(Math.min(shape, 1), Math.min(1 / shape, 1));
    uniforms.uShow.value = show;
    const { autoClear } = renderer;
    renderer.autoClear = false;
    renderer.render(this.scene, this.camera);
    renderer.autoClear = autoClear;
  }
}
