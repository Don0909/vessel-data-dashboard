import type { ReactNode } from "react";
import { describeError } from "../api/data";

export function LoadingMessage({ text }: { text: string }) {
  return (
    <p role="status" className="rounded-2xl border border-line p-8 text-center text-muted">
      {text}
    </p>
  );
}

export function EmptyMessage({ children }: { children: ReactNode }) {
  return (
    <div className="rounded-2xl border border-dashed border-line p-8 text-center text-muted">
      {children}
    </div>
  );
}

interface ErrorMessageProps {
  error: unknown;
  onRetry: () => void;
}

export function ErrorMessage({ error, onRetry }: ErrorMessageProps) {
  return (
    <div
      role="alert"
      className="rounded-2xl border border-danger-line bg-danger-bg p-8 text-center"
    >
      <p className="text-danger-fg">{describeError(error)}</p>
      <button
        type="button"
        onClick={onRetry}
        className="mt-4 rounded-lg border border-field-line px-4 py-2 text-sm text-ink hover:bg-surface-2"
      >
        Try again
      </button>
    </div>
  );
}
