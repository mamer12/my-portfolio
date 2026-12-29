import type * as THREE from "three";
import type { River } from "../river";

/**
 * Puts a group of likenesses in the water one by one, and has each one's shaders built before the next goes in.
 * All of them together would hold up the graphics card for several frames.
 */
export async function sink(river: River, camera: THREE.Camera, group: THREE.Group): Promise<void> {
  const things = [...group.children];
  group.clear();
  river.below.add(group);
  for (const thing of things) {
    group.add(thing);
    await river.prepare(camera);
  }
}
