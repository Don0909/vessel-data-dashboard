import type { ReactNode } from "react";

interface StatTileProps {
  label: string;
  value: string;
  detail?: ReactNode;
}

export function StatTile({ label, value, detail }: StatTileProps) {
  return (
    <div className="rounded-2xl border border-line bg-surface p-4">
      <dt className="text-sm text-muted">{label}</dt>
      <dd className="mt-1 font-display text-3xl font-bold text-ink">{value}</dd>
      {detail && <dd className="mt-1 text-sm text-fg">{detail}</dd>}
    </div>
  );
}
