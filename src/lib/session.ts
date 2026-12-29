/** Small notes for this visit. Browsers that block site data throw as soon as they are asked, or have nothing there: then nothing is kept. */
export function recall(key: string): string | null {
  try {
    return window.sessionStorage?.getItem(key) ?? null;
  } catch {
    return null;
  }
}

/** Null forgets it. */
export function keep(key: string, value: string | null): void {
  try {
    if (value === null) window.sessionStorage?.removeItem(key);
    else window.sessionStorage?.setItem(key, value);
  } catch {
    // the choice holds until the page is left
  }
}
