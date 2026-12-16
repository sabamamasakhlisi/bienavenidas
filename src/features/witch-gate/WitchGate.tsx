"use client";

import { useEffect, useRef, useState } from "react";

import { Logo } from "@/components/layout/Logo";

/** Remembered across visits, so the joke runs once per browser, not per page. */
const STORAGE_KEY = "witch-verified";

/** Matches `.witch-gate.is-closing`'s duration in globals.css. */
const EXIT_MS = 320;

type Phase = "unchecked" | "checking" | "checked";

/**
 * Always in English, on purpose — a reCAPTCHA parody is funnier for reading
 * exactly like the real one does, in every locale, rather than switching
 * wording with the site around it.
 */
const COPY = {
  label: "Are you a witch?",
  verifying: "Verifying…",
  verified: "Welcome, witch.",
};

/**
 * The reCAPTCHA parody that stands at the door.
 *
 * Styled as a dropped-in Google widget — pale grey, boxy, nothing like the
 * site around it — because that mismatch is the entire joke. Ticking it is
 * the only way in: `onCancel` swallows Esc, and there is no close button or
 * backdrop-dismiss, so the native `<dialog>` stays modal until the box is
 * actually checked.
 *
 * Mounted once in the root layout. A verified visitor never sees it again —
 * `localStorage` is checked before `showModal()` is ever called — but a first
 * visit always renders the dialog closed and opens it from an effect, so the
 * server and the first client paint agree and there is nothing to flash.
 */
export function WitchGate() {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [phase, setPhase] = useState<Phase>("unchecked");
  const [closing, setClosing] = useState(false);

  useEffect(() => {
    let verified = false;
    try {
      verified = localStorage.getItem(STORAGE_KEY) === "1";
    } catch {
      // Private browsing, or storage blocked entirely: treat as unverified
      // rather than throw — the joke just runs again next time too.
    }
    if (!verified) dialogRef.current?.showModal();
  }, []);

  // A fake verification delay, same as the real thing: a beat of "checking",
  // then the mark lands, then the door opens.
  useEffect(() => {
    if (phase !== "checking") return;
    const id = setTimeout(() => setPhase("checked"), 700);
    return () => clearTimeout(id);
  }, [phase]);

  // A beat to actually see the mark land, then the pop-out begins.
  useEffect(() => {
    if (phase !== "checked") return;
    const id = setTimeout(() => setClosing(true), 650);
    return () => clearTimeout(id);
  }, [phase]);

  // `close()` is instant — the exit animation is only on screen because this
  // waits out `EXIT_MS` before calling it, matching `.is-closing` in CSS.
  useEffect(() => {
    if (!closing) return;
    const id = setTimeout(() => {
      try {
        localStorage.setItem(STORAGE_KEY, "1");
      } catch {
        // Nothing to persist — asking again next visit is the only cost.
      }
      dialogRef.current?.close();
    }, EXIT_MS);
    return () => clearTimeout(id);
  }, [closing]);

  const unchecked = phase === "unchecked";

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="witch-gate-label"
      onCancel={(e) => e.preventDefault()}
      // `zoom` rather than a `scale-*` transform utility: it shrinks the
      // dialog's own layout box — border, background, padding all included —
      // instead of just its paint, and it never touches `transform`, so it
      // layers cleanly under the pop-in/pop-out keyframes below.
      className={`witch-gate m-auto rounded-[10px] border border-black/30 bg-[#d9d9d9] p-0 text-[#4B3B3B] shadow-xl [zoom:0.5] backdrop:bg-black/70 ${
        closing ? "is-closing" : ""
      }`}
    >
      <div className="flex items-center justify-between gap-5 px-4 py-3 sm:gap-8 sm:px-5 sm:py-4">
        <label
          htmlFor="witch-gate-checkbox"
          className={`flex min-w-[220px] items-center gap-4 select-none sm:gap-5 ${
            unchecked ? "cursor-pointer" : "cursor-default"
          }`}
        >
          <span
            className={`relative inline-flex size-10 shrink-0 items-center justify-center rounded-[6px] border-[3px] border-black transition-shadow duration-150 sm:size-12 ${
              unchecked ? "hover:shadow-[0_0_0_4px_rgba(0,0,0,0.08)]" : ""
            }`}
          >
            {/* Always mounted so the tick-to-pink fill can transition in
                rather than snap, the one thing a real checkbox never does. */}
            <span
              aria-hidden
              className={`absolute inset-0 rounded-[3px] bg-[#f5c8e8] transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] ${
                unchecked ? "scale-0" : "scale-100"
              }`}
            />

            {phase === "checking" && (
              <span
                aria-hidden
                className="relative size-5 animate-spin rounded-full border-2 border-black/30 border-t-black"
              />
            )}

            {phase === "checked" && (
              // The pop and the draw-in are plain CSS keyframes
              // (globals.css), which play automatically the moment this
              // mounts.
              <svg
                viewBox="0 0 55.7973 61.4507"
                fill="none"
                aria-hidden
                className="witch-check-mark pointer-events-none relative size-6 sm:size-7"
              >
                <path
                  d="M5.50004 41.5625C6.30496 42.4462 12.0833 47.0428 17.6573 52.2414C19.4119 53.8778 20.2887 55.3639 20.9324 55.9293C21.125 56.0985 21.3117 55.3691 25.0261 48.2574C28.7404 41.1458 36.0447 27.5053 40.8678 19.1907C45.6909 10.8761 47.8115 8.30084 50.2972 5.50006"
                  stroke="currentColor"
                  strokeWidth="11"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  pathLength={1}
                />
              </svg>
            )}

            <input
              id="witch-gate-checkbox"
              type="checkbox"
              className={`absolute inset-0 m-0 size-full opacity-0 ${
                unchecked ? "cursor-pointer" : "cursor-default"
              }`}
              checked={!unchecked}
              disabled={!unchecked}
              onChange={() => setPhase("checking")}
            />
          </span>

          <span id="witch-gate-label" className="font-sans text-xl sm:text-2xl">
            {COPY.label}
          </span>
        </label>

        <Logo
          decorative
          className="h-9 w-auto shrink-0 text-[#f5c8e8] sm:h-11"
        />
      </div>

      <span role="status" className="sr-only">
        {phase === "checking" && COPY.verifying}
        {phase === "checked" && COPY.verified}
      </span>
    </dialog>
  );
}
