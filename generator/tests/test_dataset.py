import json
import tempfile
import unittest
from pathlib import Path

from datetime import timedelta

from vessel_data.export import build, write_dataset
from vessel_data.fleet import VESSELS
from vessel_data.schedule import plan_month
from vessel_data.simulate import DT_S, estimated_steps

# Which alert each planted problem must raise.
EXPECTED_ALERT = {
    "overspeed": "overspeed",
    "heavy_roll": "heavy_roll",
    "fuel_spike": "fuel_spike",
    "hull_fouling": "high_fuel_use",
    "slamming": "impact",
}


class PlanTest(unittest.TestCase):
    def test_a_month_of_trips(self):
        trips = plan_month(42)
        self.assertTrue(350 <= len(trips) <= 550, len(trips))
        self.assertEqual(len({t.id for t in trips}), len(trips))
        self.assertEqual({t.vessel.id for t in trips}, set(VESSELS))

    def test_ferry_alternates_and_never_leaves_before_it_arrives(self):
        trips = plan_month(42)
        ferry = [t for t in trips if t.vessel.id == "kria"]
        for day in {t.departure.date() for t in ferry}:
            today = [t for t in ferry if t.departure.date() == day]
            self.assertEqual([t.route.id for t in today], ["rvk-akr", "akr-rvk"] * 3, day)
            for before, after in zip(today, today[1:]):
                crossing = timedelta(seconds=estimated_steps(before.vessel, before.route) * DT_S)
                self.assertGreater(after.departure, before.departure + crossing, after.id)

    def test_tours_and_fishing_stay_in_port_on_rough_days(self):
        for trip in plan_month(42):
            if trip.sea.name == "rough":
                self.assertIn(trip.vessel.id, ("kria", "teista"), trip.id)

    def test_at_most_one_problem_per_trip(self):
        self.assertTrue(all(len(t.anomalies) <= 1 for t in plan_month(42)))


class AlertsMatchPlantedProblemsTest(unittest.TestCase):
    """The rules must find every planted problem and invent none."""

    def check_seed(self, seed: int) -> None:
        for result in build(seed):
            found = sorted(a.type for a in result.alerts)
            planted = sorted(EXPECTED_ALERT[a.kind] for a in result.plan.anomalies)
            with self.subTest(seed=seed, trip=result.plan.id):
                self.assertEqual(found, planted)  # one alert per problem, no more

    def test_seed_42(self):
        self.check_seed(42)

    def test_other_seeds(self):
        for seed in (1, 7, 2026):
            self.check_seed(seed)


class WriteDatasetTest(unittest.TestCase):
    def test_files_are_complete_and_consistent(self):
        with tempfile.TemporaryDirectory() as tmp:
            out = Path(tmp)
            write_dataset(42, out)
            trips = json.loads((out / "trips.json").read_text(encoding="utf-8"))
            vessels = json.loads((out / "vessels.json").read_text(encoding="utf-8"))
            meta = json.loads((out / "meta.json").read_text(encoding="utf-8"))

            self.assertEqual(meta["sampleIntervalS"], 30)
            vessel_ids = {v["id"] for v in vessels}
            departures = [t["departure"] for t in trips]
            self.assertEqual(departures, sorted(departures, reverse=True))
            self.assertEqual(len(list((out / "trips").glob("*.json"))), len(trips))

            for trip in trips:
                self.assertIn(trip["vesselId"], vessel_ids)
                detail = json.loads((out / "trips" / f"{trip['id']}.json").read_text(encoding="utf-8"))
                self.assertEqual(detail["trip"], trip)
                columns = detail["samples"]
                self.assertEqual({len(c) for c in columns.values()}, {len(columns["t"])})
                counts = trip["alertCount"]
                self.assertEqual(counts["warning"] + counts["critical"], len(detail["alerts"]))
                for alert in detail["alerts"]:
                    self.assertLessEqual(alert["startS"], alert["endS"])
                    self.assertLessEqual(alert["endS"], columns["t"][-1])
                self.assertTrue(all(0 <= h < 360 for h in columns["headingDeg"]))
                self.assertEqual(trip["impactsOverLimit"], sum(1 for g in columns["impactG"] if g >= 3.0))

            fleet = json.loads((out / "fleet-tracks.json").read_text(encoding="utf-8"))
            self.assertEqual(sorted(t["tripId"] for t in fleet["tracks"]), sorted(t["id"] for t in trips))
            self.assertEqual(len(fleet["impacts"]), sum(t["impactsOverLimit"] for t in trips))
            self.assertTrue(all(len(t["coords"]) >= 2 for t in fleet["tracks"]))

            listed = json.loads((out / "alerts.json").read_text(encoding="utf-8"))
            self.assertEqual(len(listed), sum(len(t["alerts"]) for t in trips))
            starts = [a["start"] for a in listed]
            self.assertEqual(starts, sorted(starts, reverse=True))
            first = listed[0]
            detail = json.loads((out / "trips" / f"{first['tripId']}.json").read_text(encoding="utf-8"))
            self.assertIn({k: v for k, v in first.items() if k not in ("tripId", "vesselId")}, detail["alerts"])

    def test_same_seed_writes_identical_files(self):
        with tempfile.TemporaryDirectory() as a, tempfile.TemporaryDirectory() as b:
            write_dataset(42, Path(a))
            write_dataset(42, Path(b))
            files_a = sorted(p.relative_to(a) for p in Path(a).rglob("*.json"))
            files_b = sorted(p.relative_to(b) for p in Path(b).rglob("*.json"))
            self.assertEqual(files_a, files_b)
            for name in files_a:
                self.assertEqual((Path(a) / name).read_bytes(), (Path(b) / name).read_bytes(), name)

    def test_old_trip_files_are_removed(self):
        with tempfile.TemporaryDirectory() as tmp:
            stale = Path(tmp) / "trips" / "old-trip.json"
            stale.parent.mkdir(parents=True)
            stale.write_text("{}", encoding="utf-8")
            write_dataset(42, Path(tmp))
            self.assertFalse(stale.exists())


if __name__ == "__main__":
    unittest.main()
