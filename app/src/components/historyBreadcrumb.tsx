import { HistoryBackLink } from "./history-back-link";
import styles from "./historyBreadcrumb.module.css";

// Server component, camelCase file name on purpose: Feega derives CSS-module
// class names from the file name, and hyphens produce invalid `styles.a-b`.
export function HistoryBreadcrumb({ current }: { current: string }) {
  return <nav aria-label="Navegação" className="history-crumb"><HistoryBackLink>Histórico</HistoryBackLink><span aria-hidden="true" className={styles.historyBreadcrumbSpan}> &gt; </span><span aria-current="page" className={styles.historyBreadcrumbSpan2}>{current}</span></nav>;
}
