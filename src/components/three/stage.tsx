"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Music } from "@/lib/music";
import { shutFor } from "@/lib/pace";
import { keep, recall } from "@/lib/session";
import { ui } from "@/lib/ui";
import type { Theatre } from "./theatre";
import { Tour } from "./tour";

/** Without the doors, the headline finishes before any 3D code is requested. */
const AFTER_TEXT = 900;
/** Long enough to read the name on the doors. */
const SHUT = 1300;
/** However late the 3D arrives, the real doors are seen shut for this long. */
const SEEN = 500;
/** The doors open, then the first screen has a moment to itself. */
const SETTLE = 3200;
/** A page that has moved this far, in pixels, is in somebody's hands. */
const MOVED = 4;
const MUTED = "sound-off";

const hasWebGL = (): boolean => {
  try {
    const context = document.createElement("canvas").getContext("webgl2");
    context?.getExtension("WEBGL_lose_context")?.loseContext();
    return context !== null;
  } catch {
    return false; // some browsers throw instead of returning null
  }
};

/** The scene on screen, so its passage can stay in view when the page changes shape. */
const current = (): Element | null =>
  [...document.querySelectorAll("main section[id]")].findLast((section) => section.getBoundingClientRect().top <= window.innerHeight / 2) ?? null;

/** Sound is on from the start, as far as the browser allows: it waits for the first click, tap or key. */
function useMusic(live: boolean) {
  const music = useRef<Music | null>(null);
  const [sounding, setSounding] = useState(false);
  /** The page is whole without its music, so a browser that cannot make it only stays silent. */
  const withMusic = useCallback((act: (sound: Music) => void) => {
    try {
      music.current ??= new Music(setSounding);
      act(music.current);
    } catch (error) {
      console.error("There is no sound", error);
    }
  }, []);
  useEffect(() => {
    if (!live || !("AudioContext" in window) || recall(MUTED)) return;
    const wake = (event: Event) => {
      if (event.target instanceof Element && event.target.closest(".player")) return;
      withMusic((sound) => sound.play());
      if (event.type !== "autoplay") names.forEach((name) => window.removeEventListener(name, wake));
    };
    const names = ["click", "keydown", "touchend"] as const;
    names.forEach((name) => window.addEventListener(name, wake));
    // making the instruments takes a moment, which the swing of the doors would show
    const first = () => wake(new Event("autoplay"));
    const shut = document.documentElement.classList.contains("opening");
    if (shut) window.addEventListener("gatethrough", first, { once: true });
    else first();
    return () => {
      window.removeEventListener("gatethrough", first);
      names.forEach((name) => window.removeEventListener(name, wake));
    };
  }, [live, withMusic]);
  useEffect(() => () => { music.current?.close(); music.current = null; }, []);
  const toggle = useCallback(() => withMusic((sound) => {
    const silent = sound.sounding;
    if (silent) sound.mute();
    else sound.play();
    keep(MUTED, silent ? "1" : null);
  }), [withMusic]);
  return { sounding, toggle };
}

export function Stage() {
  const host = useRef<HTMLDivElement>(null);
  const shade = useRef<HTMLDivElement>(null);
  const theatre = useRef<Theatre | null>(null);
  const tour = useRef<Tour | null>(null);
  const [live, setLive] = useState(false);
  const [playing, setPlaying] = useState(false);
  const music = useMusic(live);

  useEffect(() => {
    const root = document.documentElement;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    const onReduce = () => window.location.reload();
    reduced.addEventListener("change", onReduce);
    let cancelled = false;
    let losses = 0;
    const doors = root.classList.contains("opening");
    const timers = new Set<number>();
    const later = (run: () => void, wait: number) => { timers.add(window.setTimeout(run, wait)); };
    /** The doors swing in front of someone: in a hidden tab they wait. */
    const openGate = () => {
      if (!doors || cancelled) return;
      if (document.hidden) document.addEventListener("visibilitychange", openGate, { once: true });
      else (window as Window & { openGate?: () => void }).openGate?.();
    };

    const drop = () => {
      tour.current?.halt();
      theatre.current?.dispose();
      theatre.current = null;
      host.current?.replaceChildren();
    };
    /** Without 3D the page is an illustrated article: see `.motion` in the styles. */
    const giveUp = () => {
      if (cancelled) return;
      drop();
      const seen = current();
      root.classList.remove("motion");
      delete root.dataset.stage;
      if (window.scrollY > 0) seen?.scrollIntoView({ behavior: "instant" });
      setLive(false);
      openGate();
    };
    /** Graphics cards drop pages now and then. Once, start again; the layout stays as it is. */
    const failed = () => {
      if (cancelled) return;
      losses += 1;
      if (losses > 1) return giveUp();
      drop();
      later(start, 400);
    };
    const ready = () => {
      if (cancelled) return;
      if (!root.classList.contains("motion")) {
        // the page gave up waiting; do not move it under someone who is reading
        if (window.scrollY > 0) return giveUp();
        root.classList.add("motion");
      }
      root.dataset.stage = "ready";
      setLive(true);
      const now = performance.now();
      later(openGate, shutFor(now, theatre.current?.doorsSeen ?? now, SEEN, SHUT));
    };
    const begin = () => {
      theatre.current?.open();
      if (root.dataset.hand) return;
      const from = window.scrollY;
      const play = () => {
        // someone who has scrolled or followed a link by now goes their own way
        if (cancelled || root.dataset.hand || Math.abs(window.scrollY - from) > MOVED) return;
        if (root.dataset.stage === "ready") tour.current?.start();
        else later(play, 500);
      };
      later(play, SETTLE);
    };
    const start = async () => {
      if (cancelled) return;
      if (reduced.matches || !hasWebGL()) return giveUp();
      try {
        // the first scene's code comes along with the theatre, not after it
        const [{ Theatre: Build }] = await Promise.all([import("./theatre"), import("./places/gate").catch(() => undefined)]); // if that fails, the theatre asks again
        if (cancelled || !host.current || !shade.current) return;
        // a fresh canvas each time: a lost one cannot be used again
        const canvas = document.createElement("canvas");
        canvas.className = "stage";
        host.current.replaceChildren(canvas);
        theatre.current = new Build(canvas, shade.current, failed, ready, doors && !root.classList.contains("opened") && losses === 0);
        tour.current ??= new Tour(() => theatre.current?.layout() ?? [], setPlaying);
      } catch (error) {
        console.error("The 3D scenes could not start", error);
        giveUp();
      }
    };
    if (doors) window.addEventListener("gateopen", begin);
    if (doors && root.classList.contains("opened")) begin();
    later(start, doors ? 0 : AFTER_TEXT);

    return () => {
      cancelled = true;
      timers.forEach((timer) => window.clearTimeout(timer));
      window.removeEventListener("gateopen", begin);
      document.removeEventListener("visibilitychange", openGate);
      reduced.removeEventListener("change", onReduce);
      drop();
      tour.current = null;
    };
  }, []);

  const toggle = () => {
    if (playing) tour.current?.halt();
    else tour.current?.start();
    theatre.current?.pause(playing);
  };

  return (
    <>
      <div ref={host} aria-hidden />
      <div ref={shade} className="stage-shade" aria-hidden />
      {live ? (
        <div className="player">
          <button type="button" onClick={toggle}>
            {playing ? ui.player.pause : ui.player.play}<span className="sr-only"> {ui.player.subject}</span>
          </button>
          <button type="button" onClick={music.toggle}>
            {music.sounding ? ui.player.mute : ui.player.sound}
          </button>
        </div>
      ) : null}
    </>
  );
}
