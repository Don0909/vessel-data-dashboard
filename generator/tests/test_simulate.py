import random
import unittest

from vessel_data.fleet import VESSELS
from vessel_data.geo import haversine_nm, leg_lengths_nm
from vessel_data.routes import ROUTES
from vessel_data.simulate import (
    DT_S,
    HARBOUR_SPEED_KN,
    SEA_STATES,
    Anomaly,
    estimated_steps,
    over_safe_speed,
    safe_speed_kn,
    simulate_trip,
)

CASES = (
    ("kria", "rvk-akr"),
    ("kria", "akr-rvk"),
    ("hafdis", "rvk-whales"),
    ("sula", "rvk-whales-north"),
    ("lundi", "rvk-islands"),
    ("teista", "rvk-harbour-work"),
    ("solveig", "kef-fishing"),
    ("skarfur", "kef-fishing-west"),
    ("mavur", "akr-fishing"),
)


def run(vessel_id="kria", route_id="rvk-akr", sea="moderate", anomalies=(), seed=1, pushing=False):
    return simulate_trip(
        VESSELS[vessel_id],
        ROUTES[route_id],
        SEA_STATES[sea],
        list(anomalies),
        random.Random(seed),
        pushing=pushing,
    )


class RoutesTest(unittest.TestCase):
    def test_every_route_has_one_speed_factor_per_leg(self):
        for route in ROUTES.values():
            self.assertEqual(len(route.leg_speed), len(route.waypoints) - 1, route.id)

    def test_return_route_mirrors_the_outbound_one(self):
        outbound, back = ROUTES["rvk-akr"], ROUTES["akr-rvk"]
        self.assertEqual(back.waypoints[0], outbound.waypoints[-1])
        self.assertEqual(back.from_port, outbound.to_port)


class SimulateTest(unittest.TestCase):
    def test_same_seed_same_trip(self):
        self.assertEqual(run(seed=7), run(seed=7))

    def test_different_seed_different_trip(self):
        self.assertNotEqual(run(seed=7).speed_kn, run(seed=8).speed_kn)

    def test_starts_and_ends_at_the_route_ports(self):
        for vessel_id, route_id in CASES:
            route = ROUTES[route_id]
            samples = run(vessel_id, route_id)
            start = (samples.lat[0], samples.lon[0])
            end = (samples.lat[-1], samples.lon[-1])
            self.assertLess(haversine_nm(start, route.waypoints[0]), 0.01, route_id)
            self.assertLess(haversine_nm(end, route.waypoints[-1]), 0.01, route_id)

    def test_readings_every_thirty_seconds(self):
        samples = run()
        self.assertEqual(samples.t[0], 0)
        self.assertTrue(all(b - a == DT_S for a, b in zip(samples.t, samples.t[1:])))

    def test_all_columns_have_the_same_length(self):
        samples = run()
        columns = (samples.lat, samples.lon, samples.speed_kn, samples.fuel_lph)
        columns += (samples.rpm, samples.pitch_deg, samples.roll_deg, samples.impact_g)
        self.assertTrue(all(len(column) == len(samples) for column in columns))

    def test_tied_up_at_both_ends_and_slow_in_the_harbour(self):
        samples = run()
        self.assertEqual(samples.speed_kn[0], 0.0)
        self.assertEqual(samples.speed_kn[-1], 0.0)
        self.assertLessEqual(samples.speed_kn[1], HARBOUR_SPEED_KN + 1.5)

    def test_without_anomalies_speed_stays_under_the_maximum(self):
        for vessel_id, route_id in CASES:
            vessel = VESSELS[vessel_id]
            for seed in range(5):
                samples = run(vessel_id, route_id, sea="rough", seed=seed)
                self.assertLess(max(samples.speed_kn), vessel.max_speed_kn, route_id)
                self.assertLess(max(abs(r) for r in samples.roll_deg), 20, route_id)
                self.assertLess(max(samples.impact_g), 3.0, route_id)

    def test_skippers_keep_to_the_speed_guidance(self):
        for vessel_id, route_id in CASES:
            vessel = VESSELS[vessel_id]
            for sea in ("moderate", "rough"):
                samples = run(vessel_id, route_id, sea=sea)
                under_way, over = over_safe_speed(samples.speed_kn, safe_speed_kn(vessel, SEA_STATES[sea]))
                self.assertGreater(under_way, 0, route_id)
                self.assertEqual(over, 0, (route_id, sea))

    def test_a_pushing_skipper_sails_above_the_guidance_without_hard_hits(self):
        samples = run("lundi", "rvk-islands", pushing=True)
        under_way, over = over_safe_speed(samples.speed_kn, safe_speed_kn(VESSELS["lundi"], SEA_STATES["moderate"]))
        self.assertGreater(over / under_way, 0.15)
        self.assertLess(max(samples.speed_kn), VESSELS["lundi"].max_speed_kn)
        self.assertLess(max(samples.impact_g), 3.0)

    def test_track_length_is_close_to_the_route_length(self):
        for vessel_id, route_id in CASES:
            samples = run(vessel_id, route_id)
            points = list(zip(samples.lat, samples.lon))
            track = sum(haversine_nm(a, b) for a, b in zip(points, points[1:]))
            route_length = sum(leg_lengths_nm(ROUTES[route_id].waypoints))
            self.assertAlmostEqual(track / route_length, 1.0, delta=0.05, msg=route_id)

    def test_duration_is_close_to_the_estimate(self):
        for vessel_id, route_id in CASES:
            samples = run(vessel_id, route_id)
            estimate = estimated_steps(VESSELS[vessel_id], ROUTES[route_id])
            self.assertGreater(len(samples), estimate * 0.9, route_id)
            self.assertLess(len(samples), estimate * 1.6, route_id)


class SafeSpeedTest(unittest.TestCase):
    def test_slower_in_bigger_seas_and_never_over_the_maximum(self):
        for vessel in VESSELS.values():
            calm, moderate, rough = (safe_speed_kn(vessel, SEA_STATES[s]) for s in ("calm", "moderate", "rough"))
            self.assertGreaterEqual(calm, moderate, vessel.id)
            self.assertGreater(moderate, rough, vessel.id)
            self.assertLessEqual(calm, vessel.max_speed_kn, vessel.id)
            self.assertEqual(calm * 2, int(calm * 2), vessel.id)  # half-knot steps

    def test_kria_in_moderate_seas(self):
        self.assertEqual(safe_speed_kn(VESSELS["kria"], SEA_STATES["moderate"]), 18.0)


class AnomalyEffectsTest(unittest.TestCase):
    def test_overspeed_pushes_speed_over_the_maximum(self):
        samples = run(anomalies=[Anomaly("overspeed", start_step=40, steps=8, magnitude=2.0)])
        self.assertGreater(max(samples.speed_kn), VESSELS["kria"].max_speed_kn)

    def test_fuel_spike_raises_fuel_only_in_its_window(self):
        plain = run(seed=3)
        spiked = run(seed=3, anomalies=[Anomaly("fuel_spike", start_step=20, steps=10, magnitude=1.8)])
        self.assertEqual(plain.fuel_lph[:20], spiked.fuel_lph[:20])
        self.assertAlmostEqual(spiked.fuel_lph[25] / plain.fuel_lph[25], 1.8, delta=0.06)
        self.assertEqual(plain.fuel_lph[30:], spiked.fuel_lph[30:])

    def test_heavy_roll_goes_over_twenty_degrees(self):
        samples = run(anomalies=[Anomaly("heavy_roll", start_step=30, steps=6, magnitude=25.0)])
        self.assertTrue(all(abs(r) > 20 for r in samples.roll_deg[30:36]))

    def test_slamming_hits_every_minute_with_the_first_as_the_hardest(self):
        samples = run(anomalies=[Anomaly("slamming", start_step=30, steps=7, magnitude=4.2)])
        window = samples.impact_g[30:37]
        self.assertEqual(window[0], 4.2)
        self.assertTrue(all(g >= 3.05 for g in window[::2]))  # readings 30, 32, 34, 36
        self.assertTrue(all(g < 3.0 for g in window[1::2]))
        self.assertTrue(all(g < 3.0 for g in samples.impact_g[:30] + samples.impact_g[37:]))
        safe = safe_speed_kn(VESSELS["kria"], SEA_STATES["moderate"])
        self.assertGreater(max(samples.speed_kn[30:37]), safe)  # pushing on too fast


if __name__ == "__main__":
    unittest.main()
