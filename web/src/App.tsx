import { lazy, Suspense } from "react";
import { Route, Routes } from "react-router";
import { Layout } from "./components/Layout";
import { LoadingMessage } from "./components/StatusMessage";
import { AlertsPage } from "./pages/AlertsPage";
import { FleetPage } from "./pages/FleetPage";
import { NotFoundPage } from "./pages/NotFoundPage";
import { TripsPage } from "./pages/TripsPage";

// The trip page brings in the map library, so it loads only when a trip is opened.
const TripDetailPage = lazy(() =>
  import("./pages/TripDetailPage").then((m) => ({ default: m.TripDetailPage })),
);

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<FleetPage />} />
        <Route path="trips" element={<TripsPage />} />
        <Route path="alerts" element={<AlertsPage />} />
        <Route
          path="trips/:id"
          element={
            <Suspense fallback={<LoadingMessage text="Loading the trip…" />}>
              <TripDetailPage />
            </Suspense>
          }
        />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}
