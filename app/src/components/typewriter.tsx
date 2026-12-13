"use client";

import { useEffect, useState } from "react";

const TYPE_MS = 70;
const DELETE_MS = 35;
const HOLD_MS = 1600;
const GAP_MS = 350;

export function Typewriter({ phrases }: { phrases: string[] }) {
  const [index, setIndex] = useState(0);
  const [length, setLength] = useState(phrases[0].length);
  const [deleting, setDeleting] = useState(true);
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    setReduced(window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  }, []);

  useEffect(() => {
    if (reduced) return;
    const phrase = phrases[index];
    let delay: number;
    let next: () => void;
    if (deleting) {
      if (length === 0) { delay = GAP_MS; next = () => { setIndex((index + 1) % phrases.length); setDeleting(false); }; }
      else { delay = DELETE_MS; next = () => setLength(length - 1); }
    } else if (length === phrase.length) {
      delay = HOLD_MS; next = () => setDeleting(true);
    } else { delay = TYPE_MS; next = () => setLength(length + 1); }
    const timer = window.setTimeout(next, delay);
    return () => window.clearTimeout(timer);
  }, [index, length, deleting, reduced, phrases]);

  const longest = phrases.reduce((a, b) => (b.length > a.length ? b : a), "");
  return <>
    <span className="sr-only">{phrases[0]}</span>
    <span aria-hidden="true" className="typewriter">
      <span className="typewriter-ghost">{longest}</span>
      <span className="typewriter-live">{reduced ? phrases[0] : phrases[index].slice(0, length)}{!reduced && <span className="typewriter-caret" />}</span>
    </span>
  </>;
}
