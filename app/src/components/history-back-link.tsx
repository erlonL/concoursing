"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";

export function HistoryBackLink({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  function goBack(event: React.MouseEvent<HTMLAnchorElement>) {
    // Came from the history list: go back so its scroll position is restored.
    try {
      if (document.referrer && new URL(document.referrer).pathname === "/history") { event.preventDefault(); router.back(); }
    } catch {}
  }
  return <Link href="/history" onClick={goBack}>{children}</Link>;
}
