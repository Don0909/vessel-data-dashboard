import { useDocumentTitle } from "../hooks/useDocumentTitle";

export function TripsPage() {
  useDocumentTitle("Trips | Vessel Data Dashboard");
  return <h1 className="text-3xl font-bold">Trips</h1>;
}
