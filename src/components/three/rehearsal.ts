import * as THREE from "three";
import type { Kit, Place } from "./kit";
import { isThing, startLink, type Thing } from "./link";
import { likeTheRest } from "./matter";


/** How much is drawn for the first time in one step: things, materials new to the graphics card, and bytes of shapes. */
const MOST = 14;
const NOVEL = 2;
const HEAVY = 1_500_000;
/** Pixels of pictures sent in one step. */
const PIXELS = 1_100_000;

/**
 * Gets one scene ready out of sight, a small step at a time: a picture sent to the graphics card, a shader built, or a
 * few things drawn into a single pixel. Whatever has not been through this is kept off the stage, also when it joins a
 * scene that is already showing, so nothing is ever built in the middle of a frame that somebody sees.
 */
export class Rehearsal {
  private readonly known = new WeakSet<THREE.Object3D>();
  private readonly built = new WeakSet<Thing>();
  /** Materials that have been drawn. Something new made of them only has to send its shape. */
  private readonly familiar = new WeakSet<THREE.Material>();
  private readonly sent = new WeakSet<THREE.BufferGeometry>();
  private readonly masks = new Map<Thing, number>();
  private readonly frustum = new THREE.Frustum();
  private readonly matrix = new THREE.Matrix4();
  private waiting: readonly Thing[] = [];
  private live = false;
  /** Shaders being built. */
  private building = 0;

  constructor(private readonly kit: Kit, readonly place: Place) {
    this.admit();
  }

  /** Shaders are being built; the next step has to wait for them. */
  get busy(): boolean {
    return this.building > 0;
  }

  get done(): boolean {
    return !this.busy && this.waiting.length === 0;
  }

  /** Everything in view has been rehearsed. */
  get presentable(): boolean {
    return !this.busy && this.inView().length === 0;
  }

  /** Finds what is new in the scene and keeps it off the stage. */
  admit(): void {
    const added: Thing[] = [];
    this.place.scene.traverse((object) => {
      if (this.known.has(object) || !isThing(object)) return;
      this.known.add(object);
      likeTheRest(object);
      if (this.live && materialsOf(object).every((material) => this.familiar.has(material))) return;
      this.masks.set(object, object.layers.mask);
      object.layers.disableAll();
      added.push(object);
    });
    // things that draw a picture of the others come last
    if (added.length > 0) this.waiting = [...this.waiting, ...added].sort((a, b) => Number(isPainter(a)) - Number(isPainter(b)));
  }

  /** From now on the scene is showing: things join it as soon as they are ready. */
  enter(): void {
    this.live = true;
    this.masks.forEach((_, thing) => { if (!this.waiting.includes(thing)) this.release(thing); });
  }

  /** The next small step. With `first`, only for what is in view. `atOnce`: how many shaders may be built side by side. */
  step(first: boolean, atOnce = 1): void {
    if (this.building >= atOnce) return;
    const seen = this.inView();
    const next = seen.length > 0 || first ? seen : this.waiting;
    if (this.send(first ? picturesOf(next) : this.kit.fresh) || this.build(next) || this.busy) return;
    this.draw(next);
  }

  /** Sends a few pictures to the graphics card. False when they are all there. */
  private send(pictures: Iterable<THREE.Texture>): boolean {
    const { renderer, fresh } = this.kit;
    let pixels = 0;
    for (const picture of pictures) {
      if (!fresh.has(picture)) continue;
      const size = sizeOf(picture);
      if (pixels > 0 && pixels + size > PIXELS) break;
      fresh.delete(picture);
      renderer.initTexture(picture);
      pixels += size;
    }
    return pixels > 0;
  }

  /** Starts the next shader. False when there is nothing left to build. */
  private build(things: readonly Thing[]): boolean {
    const { renderer } = this.kit;
    const { scene, camera } = this.place;
    for (const thing of things) {
      if (this.built.has(thing)) continue;
      this.built.add(thing);
      const building = startLink({ renderer, scene, camera }, thing);
      if (!building) continue; // the shader was there already
      this.building += 1;
      void building.finally(() => { this.building -= 1; });
      return true;
    }
    return false;
  }

  /** Draws a few things into a single pixel, hidden ones included, so their first real frame costs nothing extra. */
  private draw(things: readonly Thing[]): void {
    const batch = new Set<Thing>();
    const novel = new Set<THREE.Material>();
    let bytes = 0;
    for (const thing of things) {
      const size = this.sent.has(thing.geometry) ? 0 : weigh(thing.geometry);
      const strange = materialsOf(thing).filter((material) => !this.familiar.has(material) && !novel.has(material));
      if (batch.size > 0 && (batch.size >= MOST || novel.size + strange.length > NOVEL || bytes + size > HEAVY)) break;
      strange.forEach((material) => novel.add(material));
      batch.add(thing);
      this.sent.add(thing.geometry);
      bytes += size;
    }
    if (batch.size === 0) return;
    const { renderer } = this.kit;
    const undo = [...this.alone(batch), ...show(this.place.scene, batch)];
    renderer.setScissorTest(true);
    renderer.setScissor(0, 0, 1, 1);
    renderer.render(this.place.scene, this.place.camera);
    renderer.setScissorTest(false);
    undo.reverse().forEach((restore) => restore());
    this.waiting = this.waiting.filter((thing) => !batch.has(thing));
    batch.forEach((thing) => {
      materialsOf(thing).forEach((material) => this.familiar.add(material));
      if (this.live) this.release(thing);
    });
  }

  /** Takes everything but these off the stage for a moment. */
  private alone(batch: ReadonlySet<Thing>): Array<() => void> {
    const undo: Array<() => void> = [];
    this.place.scene.traverse((object) => {
      if (!isThing(object)) return;
      const { mask } = object.layers;
      undo.push(() => { object.layers.mask = mask; });
      if (batch.has(object)) object.layers.mask = this.masks.get(object) ?? mask;
      else object.layers.disableAll();
    });
    return undo;
  }

  private release(thing: Thing): void {
    thing.layers.mask = this.masks.get(thing) ?? thing.layers.mask;
    this.masks.delete(thing);
  }

  private inView(): readonly Thing[] {
    if (this.waiting.length === 0) return this.waiting;
    const { scene, camera } = this.place;
    scene.updateMatrixWorld();
    camera.updateMatrixWorld();
    this.frustum.setFromProjectionMatrix(this.matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    // measuring a body that bends takes long, so those always count as in view
    return this.waiting.filter((thing) => isShown(thing) && (!thing.frustumCulled || thing instanceof THREE.SkinnedMesh || this.frustum.intersectsObject(thing)));
  }
}

const materialsOf = ({ material }: Thing): readonly THREE.Material[] => [material].flat();

/** The pictures set on the materials of these things. */
const picturesOf = (things: readonly Thing[]): readonly THREE.Texture[] =>
  things.flatMap(materialsOf).flatMap((material) => Object.values(material).filter((value): value is THREE.Texture => value instanceof THREE.Texture));

const sizeOf = ({ image }: THREE.Texture): number => {
  const { width = 1, height = 1 } = (image ?? {}) as { readonly width?: number; readonly height?: number };
  return Math.max(width * height, 1);
};

const isPainter = (thing: Thing): boolean => thing.onBeforeRender !== THREE.Object3D.prototype.onBeforeRender;

const isShown = (object: THREE.Object3D): boolean => object.visible && (object.parent === null || isShown(object.parent));

const weigh = ({ attributes, index }: THREE.BufferGeometry): number =>
  Object.values(attributes).reduce((sum, { array }) => sum + array.byteLength, index?.array.byteLength ?? 0);

/** Makes a few hidden things visible. Hidden lights stay out: another number of lights would need other shaders. */
function show(scene: THREE.Scene, batch: ReadonlySet<Thing>): Array<() => void> {
  const undo: Array<() => void> = [];
  scene.traverse((object) => {
    if (!(object instanceof THREE.Light) || isShown(object)) return;
    const { visible } = object;
    undo.push(() => { object.visible = visible; });
    object.visible = false;
  });
  batch.forEach((thing) => {
    const { frustumCulled } = thing;
    undo.push(() => { thing.frustumCulled = frustumCulled; });
    thing.frustumCulled = false;
    for (let object: THREE.Object3D | null = thing; object; object = object.parent) {
      if (object.visible) continue;
      const hidden = object;
      undo.push(() => { hidden.visible = false; });
      hidden.visible = true;
    }
  });
  return undo;
}
