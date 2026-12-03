import unittest

from vessel_data.export import build
from vessel_data.schedule import HABIT_UNTIL_DAY, HABIT_VESSEL, PERIOD_START, plan_month
from vessel_data.weekly import Week, finding, week_of, weekly_json


def weeks(*pairs):
    """Weeks from (percent over the safe speed, hard hits), 100 readings each."""
    return [Week(trips=10, readings=100, over=round(pct), hits=hits) for pct, hits in pairs]


class WeekTest(unittest.TestCase):
    def test_blocks_of_seven_days_and_a_longer_last_one(self):
        self.assertEqual([week_of(d) for d in (0, 6, 7, 13, 14, 20, 21, 29)], [0, 0, 1, 1, 2, 2, 3, 3])

    def test_no_readings_no_percentage(self):
        self.assertIsNone(Week().over_pct)


class FindingTest(unittest.TestCase):
    def test_both_numbers_falling_clearly_is_a_finding(self):
        found = finding("lundi", weeks((12, 8), (8, 6), (1, 0), (2, 1)))
        self.assertEqual((found["overSafePctBefore"], found["overSafePctAfter"]), (10.0, 1.5))
        self.assertEqual((found["hardHitsBefore"], found["hardHitsAfter"]), (14, 1))
        self.assertIn("Lundi", found["message"])

    def test_speed_down_but_hits_not_halved_is_not(self):
        self.assertIsNone(finding("lundi", weeks((12, 4), (8, 4), (1, 3), (2, 2))))

    def test_hits_down_but_speed_barely_changed_is_not(self):
        self.assertIsNone(finding("lundi", weeks((12, 8), (8, 6), (6, 0), (6, 0))))

    def test_too_little_to_start_with_is_not(self):
        self.assertIsNone(finding("lundi", weeks((3, 8), (3, 6), (0, 0), (0, 0))))


class HabitTest(unittest.TestCase):
    def test_only_the_habit_vessel_and_only_before_the_change(self):
        for trip in plan_month(42):
            if trip.pushing:
                self.assertEqual(trip.vessel.id, HABIT_VESSEL, trip.id)
                self.assertLess((trip.departure - PERIOD_START).days, HABIT_UNTIL_DAY, trip.id)
                self.assertEqual(trip.sea.name, "moderate", trip.id)

    def test_seed_42_finds_the_habit_and_nothing_else(self):
        data = weekly_json(build(42))
        self.assertEqual([f["vesselId"] for f in data["findings"]], [HABIT_VESSEL])
        self.assertEqual([w["days"] for w in data["weeks"]], [7, 7, 7, 9])
        for vessel in data["vessels"]:
            self.assertEqual(sum(w["trips"] for w in vessel["weeks"]) > 0, True, vessel["vesselId"])


if __name__ == "__main__":
    unittest.main()
