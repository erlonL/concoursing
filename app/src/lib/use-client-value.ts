"use client";

import { useEffect, useState } from "react";

/** Reads browser-only data after mount; `undefined` means "not loaded yet". */
export function useClientValue<T>(read: () => T, deps: unknown[] = []): T | undefined {
  const [value, setValue] = useState<T>();
  useEffect(() => { setValue(read()); }, deps) // deps are supplied by the caller
  return value;
}
