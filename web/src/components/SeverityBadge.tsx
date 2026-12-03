import { severityLabel } from "../lib/alerts";
import type { Severity } from "../types/data";

const styles: Record<Severity, string> = {
  critical: "border-danger-line bg-danger-bg text-danger-fg",
  warning: "border-warn-line bg-warn-bg text-warn-fg",
};

/** Severity always shows an icon and a word, never colour alone. */
export function SeverityBadge({ severity, children }: { severity: Severity; children?: string }) {
  return (
    <span
      className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full border px-2 py-0.5 text-xs font-semibold ${styles[severity]}`}
    >
      <SeverityIcon severity={severity} />
      {children ?? severityLabel[severity]}
    </span>
  );
}

export function SeverityIcon({ severity }: { severity: Severity }) {
  return severity === "critical" ? (
    <svg aria-hidden="true" viewBox="0 0 12 12" className="size-3 fill-current">
      <path d="M6 0.8 11.4 10.6H0.6Z" />
      <rect x="5.3" y="4" width="1.4" height="3.6" className="fill-canvas" />
      <rect x="5.3" y="8.3" width="1.4" height="1.3" className="fill-canvas" />
    </svg>
  ) : (
    <svg aria-hidden="true" viewBox="0 0 12 12" className="size-3 fill-current">
      <circle cx="6" cy="6" r="5.4" />
      <rect x="5.3" y="2.8" width="1.4" height="4.2" className="fill-canvas" />
      <rect x="5.3" y="7.9" width="1.4" height="1.3" className="fill-canvas" />
    </svg>
  );
}
