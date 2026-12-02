import { Link } from "react-router";
import { useDocumentTitle } from "../hooks/useDocumentTitle";

interface NotFoundPageProps {
  message?: string;
}

export function NotFoundPage({
  message = "The page you are looking for does not exist.",
}: NotFoundPageProps) {
  useDocumentTitle("Not found | Vessel Data Dashboard");

  return (
    <section className="py-16 text-center">
      <h1 className="text-3xl font-bold">404</h1>
      <p className="mt-2 text-fg">{message}</p>
      <Link
        to="/trips"
        className="mt-6 inline-block rounded-lg border border-field-line px-4 py-2 text-sm text-ink hover:bg-surface-2"
      >
        Back to all trips
      </Link>
    </section>
  );
}
