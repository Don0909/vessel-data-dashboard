import unittest

from vessel_data.alerts import (
    detect_fuel_spike,
    detect_heavy_roll,
    detect_high_fuel_use,
    detect_impacts,
    detect_overspeed,
    fuel_already_explained,
    rolling_mean,
    runs,
)
from vessel_data.fleet import VESSELS
from vessel_data.simulate import DT_S, Samples

KRIA = VESSELS["kria"]  # max 22 kn


def make_samples(speed, roll=None, fuel=None, impact=None) -> Samples:
    n = len(speed)
    return Samples(
        t=[i * DT_S for i in range(n)],
        lat=[64.0] * n,
        lon=[-22.0] * n,
        speed_kn=list(speed),
        fuel_lph=list(fuel) if fuel else [round(KRIA.expected_fuel_lph(s), 1) for s in speed],
        rpm=[1000] * n,
        pitch_deg=[0.0] * n,
        roll_deg=list(roll) if roll else [0.0] * n,
        impact_g=list(impact) if impact else [0.5] * n,
    )


class RunsTest(unittest.TestCase):
    def test_finds_each_unbroken_stretch(self):
        self.assertEqual(runs([False, True, True, False, True]), [(1, 2), (4, 4)])

    def test_joins_stretches_split_by_a_short_dip(self):
        flags = [True, True, False, False, True, False, False, False, True]
        self.assertEqual(runs(flags, max_gap=2), [(0, 4), (8, 8)])

    def test_empty_and_all_true(self):
        self.assertEqual(runs([]), [])
        self.assertEqual(runs([True, True]), [(0, 1)])


class RollingMeanTest(unittest.TestCase):
    def test_flat_series_stays_flat(self):
        self.assertEqual(rolling_mean([2.0] * 12, 10), [2.0] * 12)

    def test_smooths_a_single_peak(self):
        smoothed = rolling_mean([0.0] * 10 + [10.0] + [0.0] * 10, 10)
        self.assertAlmostEqual(max(smoothed), 1.0)


class OverspeedTest(unittest.TestCase):
    def test_three_readings_over_the_limit_are_too_short(self):
        self.assertEqual(detect_overspeed(make_samples([18] * 5 + [23] * 3 + [18] * 5), KRIA), [])

    def test_two_minutes_over_the_limit_raise_a_warning(self):
        alerts = detect_overspeed(make_samples([18] * 5 + [23] * 4 + [18] * 5), KRIA)
        self.assertEqual(len(alerts), 1)
        alert = alerts[0]
        self.assertEqual((alert.type, alert.severity), ("overspeed", "warning"))
        self.assertEqual((alert.start_s, alert.end_s), (150, 240))
        self.assertEqual((alert.peak, alert.threshold), (23, 22))
        self.assertIn("2 min", alert.message)

    def test_far_over_the_limit_is_critical(self):
        alerts = detect_overspeed(make_samples([18] * 5 + [25] * 4), KRIA)
        self.assertEqual(alerts[0].severity, "critical")

    def test_exactly_at_the_limit_is_fine(self):
        self.assertEqual(detect_overspeed(make_samples([22] * 20), KRIA), [])


class HeavyRollTest(unittest.TestCase):
    def test_one_reading_is_not_enough(self):
        self.assertEqual(detect_heavy_roll(make_samples([10] * 5, roll=[0, 0, 24, 0, 0])), [])

    def test_one_minute_either_side_counts(self):
        alerts = detect_heavy_roll(make_samples([10] * 5, roll=[0, 21, -23, 0, 0]))
        self.assertEqual(len(alerts), 1)
        self.assertEqual((alerts[0].peak, alerts[0].severity), (23, "warning"))

    def test_over_twenty_five_degrees_is_critical(self):
        alerts = detect_heavy_roll(make_samples([10] * 4, roll=[0, 26, 24, 0]))
        self.assertEqual(alerts[0].severity, "critical")


class ImpactTest(unittest.TestCase):
    def test_under_the_limit_raises_nothing(self):
        self.assertEqual(detect_impacts(make_samples([20] * 6, impact=[0.5, 2.9, 2.99, 1.0, 0.4, 0.3])), [])

    def test_one_hit_at_the_limit_is_a_warning(self):
        alerts = detect_impacts(make_samples([20] * 5, impact=[0.5, 0.6, 3.0, 0.5, 0.4]))
        self.assertEqual(len(alerts), 1)
        alert = alerts[0]
        self.assertEqual((alert.type, alert.severity, alert.peak), ("impact", "warning", 3.0))
        self.assertEqual((alert.start_s, alert.end_s), (60, 60))
        self.assertIn("one hit", alert.message)

    def test_hits_close_together_are_one_alert_with_the_hardest_as_peak(self):
        impact = [0.5, 3.4, 0.6, 3.1, 0.5, 0.5, 0.5, 4.2, 0.5]  # gaps of 1 and 3 readings
        alerts = detect_impacts(make_samples([20] * 9, impact=impact))
        self.assertEqual(len(alerts), 1)
        self.assertEqual((alerts[0].peak, alerts[0].severity), (4.2, "critical"))
        self.assertEqual((alerts[0].start_s, alerts[0].end_s), (30, 210))
        self.assertIn("3 hits", alerts[0].message)

    def test_says_when_the_boat_was_faster_than_the_safe_speed(self):
        samples = make_samples([16, 21, 21, 16], impact=[0.5, 3.6, 0.5, 0.5])
        message = detect_impacts(samples, safe_speed_kn=18.0)[0].message
        self.assertIn("Speed was 21.0 kn; the safe speed for these seas is 18 kn.", message)
        slow = detect_impacts(make_samples([16] * 4, impact=[0.5, 3.6, 0.5, 0.5]), safe_speed_kn=18.0)
        self.assertNotIn("safe speed", slow[0].message)

    def test_hits_far_apart_are_two_alerts(self):
        impact = [3.2] + [0.5] * 5 + [3.3]  # a gap of 5 readings is more than 2 minutes
        self.assertEqual(len(detect_impacts(make_samples([20] * 7, impact=impact))), 2)


class FuelSpikeTest(unittest.TestCase):
    def test_normal_burn_raises_nothing(self):
        self.assertEqual(detect_fuel_spike(make_samples([18] * 60), KRIA), [])

    def test_long_spike_is_found_where_it_happened(self):
        speed = [18.0] * 60
        fuel = [KRIA.expected_fuel_lph(18) * (1.9 if 20 <= i < 40 else 1.0) for i in range(60)]
        alerts = detect_fuel_spike(make_samples(speed, fuel=fuel), KRIA)
        self.assertEqual(len(alerts), 1)
        alert = alerts[0]
        self.assertEqual(alert.severity, "critical")
        self.assertAlmostEqual(alert.peak, 1.9, delta=0.01)
        self.assertTrue(15 * DT_S <= alert.start_s <= 25 * DT_S)
        self.assertTrue(35 * DT_S <= alert.end_s <= 45 * DT_S)

    def test_ignored_when_almost_stopped(self):
        speed = [2.0] * 30
        fuel = [KRIA.expected_fuel_lph(2) * 3 for _ in speed]
        self.assertEqual(detect_fuel_spike(make_samples(speed, fuel=fuel), KRIA), [])


class HighFuelUseTest(unittest.TestCase):
    def test_compares_with_the_vessel_median_efficiency(self):
        samples = make_samples([18] * 10)
        self.assertEqual(detect_high_fuel_use(1.2, 1.0, samples), [])
        alerts = detect_high_fuel_use(1.4, 1.0, samples)
        self.assertEqual((alerts[0].type, alerts[0].severity, alerts[0].peak), ("high_fuel_use", "warning", 1.4))
        self.assertEqual((alerts[0].start_s, alerts[0].end_s), (0, 9 * DT_S))
        self.assertEqual(detect_high_fuel_use(1.7, 1.0, samples)[0].severity, "critical")

    def test_not_repeated_when_another_alert_already_explains_the_fuel(self):
        samples = make_samples([18] * 5 + [25] * 4)
        self.assertTrue(fuel_already_explained(detect_overspeed(samples, KRIA)))
        self.assertFalse(fuel_already_explained(detect_heavy_roll(make_samples([10] * 4, roll=[0, 26, 24, 0]))))
        self.assertFalse(fuel_already_explained([]))


if __name__ == "__main__":
    unittest.main()
