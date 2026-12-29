"use client";

import { useEffect, useRef } from "react";

/** The foot of the window, where the tour and sound buttons are, in pixels. */
const FOOT = 84;

/** Put inside a block that has things to press. While that block is behind the tour and sound buttons, <html> says so and they step aside: see .player. */
export function KeepClear() {
  const mark = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const block = mark.current?.parentElement;
    if (!block) return;
    const { dataset } = document.documentElement;
    let watcher: IntersectionObserver | undefined;
    const watch = () => {
      watcher?.disconnect();
      watcher = new IntersectionObserver(
        ([entry]) => {
          if (entry.isIntersecting) dataset.covered = "";
          else delete dataset.covered;
        },
        { rootMargin: `${Math.min(FOOT - window.innerHeight, 0)}px 0px 0px` },
      );
      watcher.observe(block);
    };
    watch();
    window.addEventListener("resize", watch);
    return () => {
      window.removeEventListener("resize", watch);
      watcher?.disconnect();
      delete dataset.covered;
    };
  }, []);
  return <span ref={mark} hidden />;
}
