import * as THREE from "three";
import { BAND, COUNT, GAP, PANEL, type Fold } from "@/lib/fold";
import { clamp01 } from "@/lib/frame";

const TEXT = 0.44;
const PIXELS = 72;
const FARTHER = 0.09;

export interface Names {
  readonly group: THREE.Group;
  update(fold: Fold): void;
}

/** The name of each piece of work, under its panel. */
export function makeNames(labels: readonly string[]): Names {
  const group = new THREE.Group();
  const family = getComputedStyle(document.body).fontFamily;
  const plates = labels.map((label) => {
    const canvas = document.createElement("canvas");
    canvas.width = PANEL * PIXELS * 1.5;
    canvas.height = GAP * PIXELS * 1.5;
    const pen = canvas.getContext("2d");
    if (pen) {
      pen.font = `600 ${TEXT * PIXELS * 1.5}px ${family}`;
      pen.textAlign = "center";
      pen.textBaseline = "middle";
      pen.fillStyle = "#fff6e2";
      pen.fillText(label, canvas.width / 2, canvas.height / 2);
    }
    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 4;
    const material = new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, toneMapped: false });
    const plate = new THREE.Mesh(new THREE.PlaneGeometry(PANEL, GAP), material);
    plate.renderOrder = 3;
    group.add(plate);
    return { plate, material };
  });
  return {
    group,
    update(fold) {
      group.visible = fold.amount > 0;
      plates.forEach(({ plate, material }, i) => {
        const [x, y] = fold.shift(i);
        // along the wall, names further away are written larger
        const size = fold.columns === COUNT ? 1 + (COUNT - 1 - i) * FARTHER : 1;
        plate.scale.setScalar(size);
        plate.position.set((i + 0.5) * PANEL + x, y - BAND / 2 - (GAP * size) / 2, 0.06);
        material.opacity = clamp01(fold.amount * COUNT * 1.25 - i);
      });
    },
  };
}
