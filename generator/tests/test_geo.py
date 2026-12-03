import unittest

from vessel_data.geo import bearing_deg, haversine_nm, interpolate, leg_lengths_nm, offset_sideways


class BearingTest(unittest.TestCase):
    def test_compass_directions(self):
        self.assertAlmostEqual(bearing_deg((64.0, -22.0), (64.1, -22.0)), 0.0, delta=0.01)
        self.assertAlmostEqual(bearing_deg((64.0, -22.0), (64.0, -21.9)), 90.0, delta=0.1)
        self.assertAlmostEqual(bearing_deg((64.1, -22.0), (64.0, -22.0)), 180.0, delta=0.01)
        self.assertAlmostEqual(bearing_deg((64.0, -21.9), (64.0, -22.0)), 270.0, delta=0.1)


class HaversineTest(unittest.TestCase):
    def test_one_degree_of_latitude_is_about_sixty_miles(self):
        self.assertAlmostEqual(haversine_nm((64.0, -22.0), (65.0, -22.0)), 60.0, delta=0.1)

    def test_same_point_is_zero(self):
        self.assertEqual(haversine_nm((64.15, -21.94), (64.15, -21.94)), 0.0)

    def test_longitude_shrinks_towards_the_pole(self):
        at_equator = haversine_nm((0.0, 0.0), (0.0, 1.0))
        in_iceland = haversine_nm((64.0, 0.0), (64.0, 1.0))
        self.assertAlmostEqual(in_iceland / at_equator, 0.438, delta=0.01)

    def test_leg_lengths(self):
        lengths = leg_lengths_nm(((64.0, -22.0), (64.1, -22.0), (64.2, -22.0)))
        self.assertEqual(len(lengths), 2)
        self.assertAlmostEqual(lengths[0], 6.0, delta=0.05)


class InterpolateTest(unittest.TestCase):
    def test_halfway(self):
        self.assertEqual(interpolate((64.0, -22.0), (64.2, -22.4), 0.5), (64.1, -22.2))


class OffsetSidewaysTest(unittest.TestCase):
    def test_heading_north_left_is_west(self):
        a, b = (64.0, -22.0), (64.1, -22.0)
        moved = offset_sideways(a, b, a, 0.1)
        self.assertAlmostEqual(moved[0], 64.0)
        self.assertLess(moved[1], -22.0)
        self.assertAlmostEqual(haversine_nm(a, moved), 0.1, delta=0.001)

    def test_zero_offset_keeps_the_point(self):
        self.assertEqual(offset_sideways((64.0, -22.0), (64.1, -22.0), (64.05, -22.0), 0.0), (64.05, -22.0))


if __name__ == "__main__":
    unittest.main()
