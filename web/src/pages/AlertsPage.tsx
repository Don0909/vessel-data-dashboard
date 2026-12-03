import { Link, useSearchParams } from "react-router";
import { useAlerts, useVessels } from "../api/data";
import { SeverityBadge } from "../components/SeverityBadge";
import { EmptyMessage, ErrorMessage, LoadingMessage } from "../components/StatusMessage";
import { useDocumentTitle } from "../hooks/useDocumentTitle";
import {
  alertFiltersToParams,
  alertSortOptions,
  applyAlertFilters,
  defaultAlertFilters,
  parseAlertFilters,
  replayLink,
  type AlertFilters,
  type AlertSortKey,
} from "../lib/alertFilters";
import { alertLabel, severityLabel } from "../lib/alerts";
import { formatDateTime } from "../lib/format";
import type { AlertType, Severity } from "../types/data";

const fieldClass =
  "rounded-lg border border-field-line bg-canvas px-3 py-2 text-sm text-ink focus-visible:outline-2";

export function AlertsPage() {
  useDocumentTitle("Alerts | Logn");
  const vesselsQuery = useVessels();
  const alertsQuery = useAlerts();
  const [searchParams, setSearchParams] = useSearchParams();

  const failed = vesselsQuery.isError ? vesselsQuery : alertsQuery.isError ? alertsQuery : null;
  if (failed) {
    return (
      <ErrorMessage
        error={failed.error}
        onRetry={() => {
          void vesselsQuery.refetch();
          void alertsQuery.refetch();
        }}
      />
    );
  }
  if (!vesselsQuery.data || !alertsQuery.data) return <LoadingMessage text="Loading alerts…" />;

  const vessels = vesselsQuery.data;
  const all = alertsQuery.data;
  const filters = parseAlertFilters(
    searchParams,
    vessels.map((v) => v.id),
  );
  const shown = applyAlertFilters(all, filters);
  const vesselName = (id: string) => vessels.find((v) => v.id === id)?.name ?? id;
  const update = (change: Partial<AlertFilters>) =>
    setSearchParams(alertFiltersToParams({ ...filters, ...change }), { replace: true });
  const isFiltered = alertFiltersToParams(filters).toString() !== "";
  const critical = all.filter((a) => a.severity === "critical").length;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Alerts</h1>
        <p className="mt-1 text-muted">
          {all.length} alerts this month, {critical} of them critical. Select one to replay the
          moment it happened.
        </p>
      </div>

      <form
        role="search"
        aria-label="Filter alerts"
        onSubmit={(e) => e.preventDefault()}
        className="flex flex-wrap items-end gap-4 rounded-2xl border border-line bg-surface p-4"
      >
        <label className="flex flex-col gap-1 text-sm text-muted">
          Vessel
          <select
            className={fieldClass}
            value={filters.vessel ?? ""}
            onChange={(e) => update({ vessel: e.target.value || null })}
          >
            <option value="">All vessels</option>
            {vessels.map((v) => (
              <option key={v.id} value={v.id}>
                {v.name}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm text-muted">
          Alert
          <select
            className={fieldClass}
            value={filters.type ?? ""}
            onChange={(e) => update({ type: (e.target.value || null) as AlertType | null })}
          >
            <option value="">All alerts</option>
            {(Object.keys(alertLabel) as AlertType[]).map((type) => (
              <option key={type} value={type}>
                {alertLabel[type]}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm text-muted">
          Severity
          <select
            className={fieldClass}
            value={filters.severity ?? ""}
            onChange={(e) => update({ severity: (e.target.value || null) as Severity | null })}
          >
            <option value="">Any</option>
            {(Object.keys(severityLabel) as Severity[]).map((severity) => (
              <option key={severity} value={severity}>
                {severityLabel[severity]}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm text-muted">
          Sort by
          <select
            className={fieldClass}
            value={filters.sort}
            onChange={(e) => update({ sort: e.target.value as AlertSortKey })}
          >
            {(Object.keys(alertSortOptions) as AlertSortKey[]).map((key) => (
              <option key={key} value={key}>
                {alertSortOptions[key]}
              </option>
            ))}
          </select>
        </label>
        {isFiltered && (
          <button
            type="button"
            onClick={() => setSearchParams(alertFiltersToParams(defaultAlertFilters))}
            className="rounded-lg border border-field-line px-3 py-2 text-sm font-medium text-ink hover:bg-surface-2"
          >
            Clear filters
          </button>
        )}
      </form>

      <p aria-live="polite" className="text-sm text-muted">
        Showing {shown.length} of {all.length} alerts
      </p>

      {shown.length === 0 ? (
        <EmptyMessage>No alerts match these filters.</EmptyMessage>
      ) : (
        <ul className="divide-y divide-line rounded-2xl border border-line">
          {shown.map((alert) => (
            <li key={alert.id}>
              <Link
                to={replayLink(alert)}
                className="flex flex-wrap items-start gap-x-4 gap-y-2 px-4 py-3 hover:bg-surface"
              >
                <span className="w-28 shrink-0 text-sm tabular-nums text-muted">
                  {formatDateTime(alert.start)}
                </span>
                <span className="min-w-48 flex-1">
                  <span className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-ink">{alertLabel[alert.type]}</span>
                    <SeverityBadge severity={alert.severity} />
                    <span className="text-sm text-muted">{vesselName(alert.vesselId)}</span>
                  </span>
                  <span className="mt-1 block text-sm text-fg">{alert.message}</span>
                </span>
                <span className="shrink-0 self-center text-sm font-medium text-link">
                  {alert.type === "high_fuel_use" ? "Open trip" : "Replay"}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
