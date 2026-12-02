import { useParams } from "react-router";

export function TripDetailPage() {
  const { id = "" } = useParams();
  return <h1 className="text-3xl font-bold">Trip {id}</h1>;
}
