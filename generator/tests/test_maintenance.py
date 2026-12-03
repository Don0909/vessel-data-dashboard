import unittest

from vessel_data.export import build, trends
from vessel_data.maintenance import TripEfficiency, fit_line, vessel_trend

DAYS = 30


def steady(level=1.0, per_day=2):
    return [TripEfficiency(day + i / per_day, level) for day in range(DAYS) for i in range(per_day)]


def wearing(start_day: int, final: float, per_day=2):
    """Efficiency rises in a straight line from `start_day` to `final` above normal at the end."""
    trips = []
    for day in range(DAYS):
        for i in range(per_day):
            t = day + i / per_day
            extra = 0.0 if t <= start_day else final * (t - start_day) / (DAYS - start_day)
            trips.append(TripEfficiency(t, 1.0 + extra))
    return trips


class FitLineTest(unittest.TestCase):
    def test_exact_line(self):
        intercept, slope = fit_line([(0, 1.0), (1, 1.5), (2, 2.0)])
        self.assertAlmostEqual(intercept, 1.0)
        self.assertAlmostEqual(slope, 0.5)

    def test_flat_when_all_points_share_one_x(self):
        self.assertEqual(fit_line([(3, 1.0), (3, 2.0)])[1], 0.0)


class VesselTrendTest(unittest.TestCase):
    def test_a_steady_vessel_raises_nothing(self):
        trend = vessel_trend("Kría", steady(1.02), DAYS)
        self.assertIsNone(trend.alert)
        self.assertEqual(trend.baseline, 1.02)
        self.assertEqual(trend.daily[0], (0, 1.0))

    def test_slow_wear_raises_a_warning_with_since_and_speed(self):
        trend = vessel_trend("Sólveig", wearing(start_day=12, final=0.08), DAYS)
        alert = trend.alert
        self.assertIsNotNone(alert)
        self.assertEqual(alert.severity, "warning")
        self.assertAlmostEqual(alert.worse_by, 0.08, delta=0.006)
        self.assertAlmostEqual(alert.per_week, 0.08 / 18 * 7, delta=0.003)
        self.assertTrue(20 <= alert.since_day <= 27, alert.since_day)
        self.assertIn("Sólveig burns 8 % more fuel", alert.message)

    def test_ten_percent_or_more_is_critical(self):
        self.assertEqual(vessel_trend("X", wearing(start_day=10, final=0.12), DAYS).alert.severity, "critical")

    def test_too_little_wear_is_not_enough(self):
        self.assertIsNone(vessel_trend("X", wearing(start_day=12, final=0.04), DAYS).alert)

    def test_one_bad_trip_does_not_make_a_trend(self):
        trips = steady()
        trips[-1] = TripEfficiency(trips[-1].day, 1.4)
        self.assertIsNone(vessel_trend("X", trips, DAYS).alert)

    def test_wear_that_was_fixed_raises_nothing(self):
        trips = [
            TripEfficiency(t.day, t.efficiency if t.day < 22 else 1.0) for t in wearing(start_day=8, final=0.15)
        ]
        self.assertIsNone(vessel_trend("X", trips, DAYS).alert)

    def test_no_first_week_no_baseline(self):
        self.assertIsNone(vessel_trend("X", [t for t in steady() if t.day >= 7], DAYS))


class PlantedWearIsFoundTest(unittest.TestCase):
    """The maintenance rule must find the one vessel with planted wear, and no other."""

    def test_seeds(self):
        for seed in (42, 1, 7, 2026):
            results = build(seed)
            planted = {r.plan.vessel.id for r in results if r.plan.wear > 0}
            flagged = {v for v, trend in trends(results).items() if trend.alert}
            with self.subTest(seed=seed):
                self.assertEqual(len(planted), 1)
                self.assertEqual(flagged, planted)


if __name__ == "__main__":
    unittest.main()
