import { lazy, Suspense } from "react";
import { Route, Routes } from "react-router";
import { Layout } from "./components/Layout";
import { LoadingMessage } from "./components/StatusMessage";
import { AlertsPage } from "./pages/AlertsPage";
import { FleetPage } from "./pages/FleetPage";
import { LivePage } from "./pages/LivePage";
import { NotFoundPage } from "./pages/NotFoundPage";
import { TripsPage } from "./pages/TripsPage";

// The trip page brings in the map library, so it loads only when a trip is opened.
const HelmPage = lazy(() => import("./pages/HelmPage").then((m) => ({ default: m.HelmPage })));
const HelmIndex = lazy(() => import("./pages/HelmPage").then((m) => ({ default: m.HelmIndex })));
const TripDetailPage = lazy(() =>
  import("./pages/TripDetailPage").then((m) => ({ default: m.TripDetailPage })),
);

export default function App() {
  return (
    <Routes>
      {/* The helm view fills the screen: no console sidebar. */}
      <Route
        path="helm"
        element={
          <Suspense fallback={<LoadingMessage text="Loading the helm view…" />}>
            <HelmIndex />
          </Suspense>
        }
      />
      <Route
        path="helm/:id"
        element={
          <Suspense fallback={<LoadingMessage text="Loading the helm view…" />}>
            <HelmPage />
          </Suspense>
        }
      />
      <Route element={<Layout />}>
        <Route index element={<FleetPage />} />
        <Route path="trips" element={<TripsPage />} />
        <Route path="alerts" element={<AlertsPage />} />
        <Route path="live" element={<LivePage />} />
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
