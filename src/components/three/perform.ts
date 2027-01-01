import type * as THREE from "three";
import { ramp } from "@/lib/frame";
import { HOLD, phase, presence } from "@/lib/gait";
import { mixPose, pushing, strolling, type Figure, type Pose } from "./figure";
import { mix, rest, type View } from "./kit";
import { FLOOR, type Room } from "./room";

/** One thing to do for each passage of a scene. */
export type Action = (phase: number, time: number) => Pose;

/** How far the world has moved past him, and whether he is walking (1) or standing at a stop (0). */
export interface Journey {
  readonly travelled: number;
  readonly moving: number;
}
/** He stands still while a passage is read and covers the ground between two of them. */
export function journey(position: number, distance: number): Journey {
  const away = Math.abs(position - Math.round(position));
  return { travelled: rest(position, HOLD, 1 - HOLD) * distance, moving: ramp(away, HOLD - 0.05, HOLD + 0.02) };
}
const HERE: Journey = { travelled: 0, moving: 0 };

/** What is in his hands during a passage. Everything is put away while he walks. */
export interface Hands {
  readonly near?: THREE.Object3D;
  readonly far?: THREE.Object3D;
  /** An open near hand: to wave, point or offer. */
  readonly open?: boolean;
  /** What he stands on, if it is higher than the floor of the scene. */
  readonly ground?: number;
  /** He takes a step back from the viewer for it, so that his knees and clothes are clear of what he works on. */
  readonly back?: number;
}
/** How far in front of the wall he stands. */
const STANDS = 0.35;

export interface Actor {
  update(view: View, position: number, actions: readonly Action[], going?: Journey): void;
}

/** He follows the seal in, turns to his work, and does something different for each passage. */
export function perform(figure: Figure, room: Room, station: number, hands: readonly Hands[] = []): Actor {
  let holding: Hands | undefined;
  const take = (next: Hands | undefined) => {
    if (next === holding) return;
    holding = next;
    figure.give("near", next?.near ?? null);
    figure.give("far", next?.far ?? null);
    figure.open("near", next?.open ?? false);
  };
  return {
    update(view, position, actions, { travelled, moving } = HERE) {
      const x = room.entrance(view, station);
      const arriving = ramp(station - x, 0, 0.5);
      const walking = Math.max(arriving, moving);
      const near = hands.findIndex(({ back = 0 }, i) => back > 0 && presence(position, i) > 0);
      const share = near < 0 ? 0 : presence(position, near);
      const back = share * (hands[near]?.back ?? 0);
      const step = { distance: x + travelled + back * 2, amount: Math.max(walking, share * (1 - share) * 2), time: view.time };
      const idle = strolling(figure, x + travelled, walking);
      // between two passages both weights are small, so his hands pass through rest
      const working = actions.reduce<Pose>((pose, action, i) => {
        const weight = presence(position, i);
        return weight > 0 ? mixPose(pose, action(phase(position, i, actions.length - 1), view.time), weight) : pose;
      }, idle);
      // things change hands while his arms hang, so nothing has to grow or shrink
      const beat = Math.round(position);
      take(presence(position, beat) * (1 - walking) > 0.02 ? hands[beat] : undefined);
      // an empty hand follows the pointer a little; a hand on something stays on it
      const free = 1 - Math.min(1, (working.grip ?? 0) * 2);
      const [forward, up, aside] = working.near;
      const pointed: Pose = { ...working, near: [forward, up - view.y * 0.12 * free, aside], look: working.look + view.y * 0.12 };
      figure.group.position.set(x, FLOOR + (hands[beat]?.ground ?? 0), STANDS - back);
      figure.face(mix(1, -1, walking));
      figure.act(mixPose(mixPose(pointed, idle, moving), pushing(figure), arriving), step);
    },
  };
}
