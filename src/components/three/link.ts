import * as THREE from "three";
import { likeTheRest } from "./matter";

/** The graphics card builds a shader by itself; asking whether it is done makes the page wait, so not before this, in milliseconds. */
export const ASK_AFTER = 150;

export type Thing = THREE.Mesh | THREE.Points;
export const isThing = (object: THREE.Object3D): object is Thing => object instanceof THREE.Mesh || object instanceof THREE.Points;

export interface Stage {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene: THREE.Scene;
  readonly camera: THREE.Camera;
  /** Runs each question to the renderer in its own setting, for example with another target. */
  readonly within?: <T>(work: () => T) => T;
}

/** Starts building the shader of one thing. Null when it is there already. Not for lights: they would count twice. */
export function startLink({ renderer, scene, camera, within = (work) => work() }: Stage, thing: THREE.Object3D): Promise<unknown> | null {
  thing.traverse(likeTheRest);
  const holder = new THREE.Object3D();
  holder.children = [thing]; // not add(): the thing stays where it is
  const before = renderer.info.programs?.length;
  within(() => renderer.compile(holder, camera, scene));
  if (renderer.info.programs?.length === before) return null;
  return new Promise((done) => setTimeout(done, ASK_AFTER)).then(() => within(() => renderer.compileAsync(holder, camera, scene)));
}

/** Builds every shader under `root`, one after another, so the picture on screen is never held up by several at once. */
export async function linkAll(stage: Stage, root: THREE.Object3D = stage.scene): Promise<void> {
  const things: Thing[] = [];
  root.traverse((object) => { if (isThing(object)) things.push(object); });
  for (const thing of things) await startLink(stage, thing);
}
