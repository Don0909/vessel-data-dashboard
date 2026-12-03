"""Which trips happen in the month, in what weather, and which ones get a planted problem.

Everything comes from one seeded random generator, so the same seed always
gives the same month. Each trip gets at most one anomaly, which keeps the test
"every planted problem raises its alert and nothing else does" easy to read.
"""

import random
from dataclasses import dataclass, field
from datetime import datetime, timedelta, timezone

from .fleet import VESSELS, Vessel
from .routes import ROUTES, Route
from .geo import leg_lengths_nm
from .simulate import DT_S, SEA_STATES, Anomaly, SeaState, estimated_steps

PERIOD_START = datetime(2026, 11, 1, tzinfo=timezone.utc)
PERIOD_DAYS = 30


@dataclass(frozen=True)
class Service:
    """A vessel's timetable: which route, at what times, and when it stays in port.

    Tours and fishing stay in port on rough days; the ferry and the workboat go
    out in any weather. Fishing boats also take some days off (`chance` < 1).
    """

    vessel_id: str
    route_id: str
    times: tuple[tuple[int, int], ...]  # (hour, minute) in UTC, which is Iceland's time
    rough_days: bool = False
    weekdays_only: bool = False
    chance: float = 1.0
    jitter_min: int = 10


FERRY_TIMES = ((7, 30), (12, 0), (16, 30))
FERRY_RETURN_AFTER_MIN = 75  # the crossing takes about 40 minutes

SERVICES = (
    Service("hafdis", "rvk-whales", ((9, 0), (13, 0))),
    Service("sula", "rvk-whales-north", ((10, 30),)),
    Service("lundi", "rvk-islands", ((11, 0), (13, 30), (15, 30))),
    Service("teista", "rvk-harbour-work", ((8, 30), (13, 0)), rough_days=True, weekdays_only=True),
    Service("solveig", "kef-fishing", ((5, 30),), chance=0.85, jitter_min=20),
    Service("skarfur", "kef-fishing-west", ((5, 0),), chance=0.85, jitter_min=20),
    Service("mavur", "akr-fishing", ((6, 0),), chance=0.85, jitter_min=20),
)

OVERSPEED_VESSELS = ("kria", "hafdis", "sula", "lundi")
OVERSPEED_TRIPS = 12
FUEL_SPIKE_TRIPS = 14
HEAVY_ROLL_TRIPS = 10
HULL_FOULING_TRIPS = 6
# Slamming: fast boats pushing on into waves. Never on calm days.
SLAMMING_VESSELS = ("kria", "hafdis", "sula", "lundi")
SLAMMING_TRIPS = 10

# Slow wear: one vessel's hull fouls during the month, so it burns a little more fuel
# every day. It is the vessel's condition, not a problem of one trip, so it is not an
# Anomaly: it shows only in the trend across trips, which the maintenance rule watches.
WEAR_MIN_TRIPS = 15
WEAR_START_DAYS = (8, 14)
WEAR_FINAL = (0.09, 0.12)

# A habit that changes: for the first two weeks Lundi's skipper keeps the throttle up in
# moderate seas, above the speed guidance, and some of those trips slam into the waves.
# From the change day on, the skipper sails at the guidance. The weekly view should show
# both numbers fall together. It has its own random generator, so it changes no other trip.
HABIT_VESSEL = "lundi"
HABIT_UNTIL_DAY = 14  # days 0-13: 1 to 14 November
HABIT_SLAM_CHANCE = 0.5


@dataclass
class TripPlan:
    id: str
    vessel: Vessel
    route: Route
    departure: datetime
    sea: SeaState
    anomalies: list[Anomaly] = field(default_factory=list)
    wear: float = 0.0  # extra fuel burn from slow wear, as a fraction (0.05 = 5 % more)
    pushing: bool = False  # sails its cruising legs above the safe speed for the seas


def _at(day: int, hour: int, minute: int, jitter_min: int, rng: random.Random) -> datetime:
    base = PERIOD_START + timedelta(days=day, hours=hour, minutes=minute)
    return base + timedelta(minutes=rng.randint(0, jitter_min))


def plan_month(seed: int) -> list[TripPlan]:
    rng = random.Random(seed)
    weather = [
        SEA_STATES[rng.choices(("calm", "moderate", "rough"), weights=(4, 4, 2))[0]]
        for _ in range(PERIOD_DAYS)
    ]

    trips: list[TripPlan] = []

    def add(vessel_id: str, route_id: str, day: int, departure: datetime) -> None:
        number = sum(1 for t in trips if t.vessel.id == vessel_id and t.departure.date() == departure.date())
        trip_id = f"{departure:%Y%m%d}-{vessel_id}-{number + 1}"
        trips.append(TripPlan(trip_id, VESSELS[vessel_id], ROUTES[route_id], departure, weather[day]))

    for day in range(PERIOD_DAYS):
        # The ferry crosses three times a day and comes back each time, whatever the weather.
        for hour, minute in FERRY_TIMES:
            out = _at(day, hour, minute, 5, rng)
            add("kria", "rvk-akr", day, out)
            add("kria", "akr-rvk", day, out + timedelta(minutes=FERRY_RETURN_AFTER_MIN))

        weekday = (PERIOD_START + timedelta(days=day)).weekday() < 5
        for service in SERVICES:
            if weather[day].name == "rough" and not service.rough_days:
                continue
            if service.weekdays_only and not weekday:
                continue
            if rng.random() >= service.chance:
                continue
            for hour, minute in service.times:
                add(service.vessel_id, service.route_id, day, _at(day, hour, minute, service.jitter_min, rng))

    trips.sort(key=lambda t: (t.departure, t.id))
    _plant_anomalies(trips, rng)
    _plant_wear(trips, rng)
    _plant_habit(trips, random.Random(f"{seed}:habit"))
    return trips


def _plant_habit(trips: list[TripPlan], rng: random.Random) -> None:
    for trip in trips:
        day = (trip.departure - PERIOD_START).days
        if trip.vessel.id != HABIT_VESSEL or day >= HABIT_UNTIL_DAY:
            continue
        if trip.sea.name != "moderate" or trip.anomalies:
            continue
        trip.pushing = True
        if rng.random() < HABIT_SLAM_CHANCE:
            trip.anomalies.append(
                Anomaly(
                    kind="slamming",
                    start_step=cruising_step(trip, rng),
                    steps=rng.choice((3, 5, 7)),
                    magnitude=round(rng.uniform(3.2, 4.4), 1),
                )
            )


def _plant_wear(trips: list[TripPlan], rng: random.Random) -> None:
    counts = {v: sum(1 for t in trips if t.vessel.id == v) for v in VESSELS}
    vessel_id = rng.choice(sorted(v for v, n in counts.items() if n >= WEAR_MIN_TRIPS))
    start = rng.randint(*WEAR_START_DAYS)
    final = rng.uniform(*WEAR_FINAL)
    for trip in trips:
        if trip.vessel.id != vessel_id:
            continue
        day = (trip.departure - PERIOD_START).total_seconds() / 86400
        if day > start:
            trip.wear = round(final * (day - start) / (PERIOD_DAYS - start), 4)


def cruising_step(trip: TripPlan, rng: random.Random) -> int:
    """A step in the middle part of a leg run at full cruising speed, away from the harbours.

    Slamming only happens when a boat is pushing on, not while it watches whales or fishes.
    """
    vessel, route = trip.vessel, trip.route
    legs = leg_lengths_nm(route.waypoints)
    hours = [length / (vessel.cruise_speed_kn * factor) for length, factor in zip(legs, route.leg_speed)]
    starts = [sum(hours[:i]) for i in range(len(hours))]
    cruising = [i for i in range(1, len(legs) - 1) if route.leg_speed[i] >= 1.0 and legs[i] > 1.0]
    leg = rng.choice(cruising)
    at_hours = starts[leg] + hours[leg] * rng.uniform(0.2, 0.5)
    return int(at_hours * 3600 / DT_S)


def _plant_anomalies(trips: list[TripPlan], rng: random.Random) -> None:
    free = list(trips)

    def pick(count: int, allowed) -> list[TripPlan]:
        candidates = [t for t in free if allowed(t)]
        chosen = rng.sample(candidates, count)
        for trip in chosen:
            free.remove(trip)
        return chosen

    for trip in pick(OVERSPEED_TRIPS, lambda t: t.vessel.id in OVERSPEED_VESSELS):
        steps = estimated_steps(trip.vessel, trip.route)
        trip.anomalies.append(
            Anomaly(
                kind="overspeed",
                start_step=int(steps * rng.uniform(0.3, 0.5)),
                steps=rng.randint(8, 12),
                magnitude=round(rng.uniform(1.5, 3.5), 1),
            )
        )
    for trip in pick(HEAVY_ROLL_TRIPS, lambda t: t.sea.name != "calm"):
        steps = estimated_steps(trip.vessel, trip.route)
        trip.anomalies.append(
            Anomaly(
                kind="heavy_roll",
                start_step=int(steps * rng.uniform(0.3, 0.6)),
                steps=rng.randint(4, 10),
                magnitude=round(rng.uniform(22.0, 28.0), 1),
            )
        )
    for trip in pick(FUEL_SPIKE_TRIPS, lambda t: True):
        steps = estimated_steps(trip.vessel, trip.route)
        trip.anomalies.append(
            Anomaly(
                kind="fuel_spike",
                start_step=int(steps * rng.uniform(0.3, 0.5)),
                steps=max(12, min(30, int(steps * 0.2))),
                magnitude=round(rng.uniform(1.65, 1.95), 2),
            )
        )
    for trip in pick(SLAMMING_TRIPS, lambda t: t.vessel.id in SLAMMING_VESSELS and t.sea.name != "calm"):
        trip.anomalies.append(
            Anomaly(
                kind="slamming",
                start_step=cruising_step(trip, rng),
                steps=rng.choice((5, 7, 9, 11)),  # odd, so the last reading is a hit too
                magnitude=round(rng.uniform(3.2, 4.8), 1),
            )
        )
    # A fouled hull burns a bit more fuel for the whole trip: above the 1.3x whole-trip
    # rule, but below the 1.5x of a fuel spike, so the two problems stay distinct.
    for trip in pick(HULL_FOULING_TRIPS, lambda t: True):
        trip.anomalies.append(
            Anomaly(kind="hull_fouling", start_step=0, steps=0, magnitude=round(rng.uniform(1.36, 1.42), 2))
        )


def trip_rng(seed: int, trip_id: str) -> random.Random:
    """Each trip has its own generator, so adding a trip never changes the others."""
    return random.Random(f"{seed}:{trip_id}")
