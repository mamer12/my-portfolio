"use client";

import { useRef, type ReactNode } from "react";
import { Bidi } from "./bidi";
import { Icon } from "./icon";

interface SheetProps {
  readonly label: string;
  /** The word on the button that closes it. */
  readonly shut: string;
  readonly title: string;
  /** One line under the title. */
  readonly meta?: string;
  readonly wide?: boolean;
  readonly children: ReactNode;
}

/** Details that open over a scene. Without 3D or JavaScript they are printed in place: see .sheet in the styles. */
export function Sheet({ label, shut, title, meta, wide, children }: SheetProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const open = () => {
    dialog.current?.showModal();
    dialog.current?.querySelector("video")?.play().catch(() => undefined); // refused: its own controls remain
  };
  const close = () => dialog.current?.close();
  return (
    <div className="sheet">
      <button type="button" className="link" data-open aria-haspopup="dialog" onClick={open}>
        <span className="link-text">{label}</span>
        <Icon name="arrow" />
      </button>
      <dialog
        ref={dialog}
        aria-label={title}
        data-wide={wide ? "" : undefined}
        onClick={(event) => { if (event.target === event.currentTarget) close(); }}
        onClose={() => dialog.current?.querySelector("video")?.pause()}
      >
        <div className="sheet-head">
          <p className="sheet-title">{title}</p>
          <button type="button" className="sheet-close" onClick={close}>
            <span>{shut}</span>
            <Icon name="close" />
          </button>
          {meta ? <p className="sheet-meta"><Bidi text={meta} /></p> : null}
        </div>
        <div className="sheet-body">{children}</div>
      </dialog>
    </div>
  );
}
