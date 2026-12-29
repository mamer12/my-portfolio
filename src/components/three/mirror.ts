import * as THREE from "three";
import type { Kit } from "./kit";
import { linkAll } from "./link";
import { FLOOR } from "./room";

/**
 * What the river reflects. Copies turned upside down are drawn into a small picture of their own,
 * from the same eye; the water then bends that picture with its waves.
 */
export interface Mirror {
  /** Put the upside-down copies in here. y = FLOOR is the water. */
  readonly scene: THREE.Scene;
  readonly picture: THREE.Texture;
  /** Draws the picture. Meant for a mesh's onBeforeRender. */
  draw(camera: THREE.Camera): void;
  /** Builds the shaders ahead of time, so the first look at the water costs nothing extra. */
  prepare(camera: THREE.Camera): Promise<void>;
  /** Copies the lights of the scene above: same colour and strength, upside down. */
  follow(lamp: THREE.PointLight, moon?: THREE.Light): void;
}

export function makeMirror(kit: Kit): Mirror {
  const { renderer, small } = kit;
  const sharpness = small ? 0.35 : 0.5;
  const target = new THREE.WebGLRenderTarget(8, 8, { type: THREE.HalfFloatType, generateMipmaps: false });
  const scene = new THREE.Scene();
  scene.environment = kit.studio;
  scene.environmentIntensity = 0.75;
  // the lights of room.ts, seen in the water: the sun shines up from below
  const sun = new THREE.DirectionalLight("#ffe3bd", 3.4);
  sun.position.set(-6, -5.5, 6);
  const lamp = new THREE.PointLight("#ffb561", 30, 14, 1.7);
  lamp.position.set(0, 2 * FLOOR - 0.8, 3.2);
  scene.add(sun, lamp);
  const size = new THREE.Vector2();
  const clear = new THREE.Color();
  const within = <T>(work: () => T): T => {
    const before = renderer.getRenderTarget();
    const alpha = renderer.getClearAlpha();
    renderer.getClearColor(clear);
    renderer.setRenderTarget(target);
    renderer.setClearColor(0x000000, 0);
    const result = work();
    renderer.setRenderTarget(before);
    renderer.setClearColor(clear, alpha);
    return result;
  };
  return {
    scene,
    picture: target.texture,
    draw(camera) {
      renderer.getDrawingBufferSize(size).multiplyScalar(sharpness).round();
      if (size.x !== target.width || size.y !== target.height) target.setSize(size.x, size.y);
      within(() => {
        const wasClearing = renderer.autoClear;
        renderer.autoClear = true;
        renderer.render(scene, camera);
        renderer.autoClear = wasClearing;
      });
    },
    follow({ color, intensity, distance, decay, position }, moon) {
      lamp.color.copy(color);
      Object.assign(lamp, { intensity, distance, decay });
      lamp.position.set(position.x, 2 * FLOOR - position.y, position.z);
      if (!moon) return;
      sun.color.copy(moon.color);
      sun.intensity = moon.intensity;
    },
    prepare: (camera) => linkAll({ renderer, scene, camera, within }),
  };
}
