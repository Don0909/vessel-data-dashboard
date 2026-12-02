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
from .simulate import SEA_STATES, Anomaly, SeaState, estimated_steps

PERIOD_START = datetime(2026, 11, 1, tzinfo=timezone.utc)
PERIOD_DAYS = 30

FERRY_DAYS = 6  # two trips each: out and back
WHALE_DAYS = 14
FISHING_DAYS = 10

OVERSPEED_TRIPS = 4
FUEL_SPIKE_TRIPS = 5
HEAVY_ROLL_TRIPS = 4
HULL_FOULING_TRIPS = 2


@dataclass
class TripPlan:
    id: str
    vessel: Vessel
    route: Route
    departure: datetime
    sea: SeaState
    anomalies: list[Anomaly] = field(default_factory=list)


def _days(rng: random.Random, count: int) -> list[int]:
    return sorted(rng.sample(range(PERIOD_DAYS), count))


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

    for day in _days(rng, FERRY_DAYS):
        add("kria", "rvk-akr", day, _at(day, 8, 0, 10, rng))
        add("kria", "akr-rvk", day, _at(day, 9, 15, 10, rng))
    for day in _days(rng, WHALE_DAYS):
        hour = rng.choice((10, 13))
        add("hafdis", "rvk-whales", day, _at(day, hour, 0, 10, rng))
    for day in _days(rng, FISHING_DAYS):
        add("solveig", "kef-fishing", day, _at(day, 5, 30, 20, rng))

    trips.sort(key=lambda t: t.departure)
    _plant_anomalies(trips, rng)
    return trips


def _plant_anomalies(trips: list[TripPlan], rng: random.Random) -> None:
    free = list(trips)

    def pick(count: int, allowed) -> list[TripPlan]:
        candidates = [t for t in free if allowed(t)]
        chosen = rng.sample(candidates, count)
        for trip in chosen:
            free.remove(trip)
        return chosen

    for trip in pick(OVERSPEED_TRIPS, lambda t: t.vessel.id in ("kria", "hafdis")):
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
    # A fouled hull burns a bit more fuel for the whole trip: above the 1.3x whole-trip
    # rule, but below the 1.5x of a fuel spike, so the two problems stay distinct.
    for trip in pick(HULL_FOULING_TRIPS, lambda t: True):
        trip.anomalies.append(
            Anomaly(kind="hull_fouling", start_step=0, steps=0, magnitude=round(rng.uniform(1.36, 1.42), 2))
        )


def trip_rng(seed: int, trip_id: str) -> random.Random:
    """Each trip has its own generator, so adding a trip never changes the others."""
    return random.Random(f"{seed}:{trip_id}")
