import { useDocumentTitle } from "../hooks/useDocumentTitle";

export function FleetPage() {
  useDocumentTitle("Fleet | Vessel Data Dashboard");
  return <h1 className="text-3xl font-bold">Fleet overview</h1>;
}
