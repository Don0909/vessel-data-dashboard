"""Simulate one trip: a reading every 30 seconds from leaving the dock to arriving.

The boat moves along its route at a speed that follows the leg's target, slowed
inside the harbours and limited by how fast it can accelerate. Fuel, engine RPM
and motion (pitch, roll and vertical impacts) are derived from speed and sea
state, with noise. Planned anomalies change these readings on purpose so the
alert rules have something real to find.

Impacts: a motion sensor measures vertical acceleration many times a second.
Like real onboard units, each 30-second reading keeps only the peak of that
window, in g. In normal running the peak stays well under 3 g; slamming into
waves at speed produces repeated hits above it.
"""

import math
import random
from dataclasses import dataclass, field

from .fleet import Vessel
from .geo import Point, interpolate, leg_lengths_nm, offset_sideways
from .routes import Route

DT_S = 30
HARBOUR_ZONE_NM = 0.4
HARBOUR_SPEED_KN = 5.0
DOCKING_ZONE_NM = 0.15
DOCKING_SPEED_KN = 3.0
MIN_MOVING_SPEED_KN = 1.0
MAX_ACCEL_KN_PER_STEP = 2.0
MAX_SIDEWAYS_NM = 0.06
MAX_STEPS = 2000  # ~16 hours; a safety net, never reached by the real routes


@dataclass(frozen=True)
class SeaState:
    name: str
    roll_amp_deg: float
    pitch_amp_deg: float
    impact_g: float  # typical peak at cruising speed
    safe_speed_factor: float  # safe speed = factor × cruising speed, never above the maximum


SEA_STATES: dict[str, SeaState] = {
    "calm": SeaState("calm", roll_amp_deg=3.0, pitch_amp_deg=1.5, impact_g=0.4, safe_speed_factor=1.2),
    "moderate": SeaState("moderate", roll_amp_deg=7.0, pitch_amp_deg=3.0, impact_g=0.9, safe_speed_factor=1.0),
    "rough": SeaState("rough", roll_amp_deg=12.0, pitch_amp_deg=5.0, impact_g=1.4, safe_speed_factor=0.75),
}


def safe_speed_kn(vessel: Vessel, sea: SeaState) -> float:
    """The speed guidance shown to the skipper: slower in bigger seas, rounded to half a knot."""
    return round(min(vessel.max_speed_kn, vessel.cruise_speed_kn * sea.safe_speed_factor) * 2) / 2


# A skipper who slams into waves is going faster than the seas allow.
SLAMMING_SPEED_FACTOR = 1.15

# A skipper in the habit of keeping the throttle up: a little over the guidance, enough
# to show in the weekly numbers but not to burn so much fuel that it looks like a fault.
PUSHING_SPEED_FACTOR = 1.08

# Speed guidance has some slack: noise around the safe speed is not "over" it.
SAFE_SPEED_SLACK_KN = 1.0
UNDER_WAY_KN = 3.0


def over_safe_speed(speed_kn: list[float], safe_kn: float) -> tuple[int, int]:
    """Readings under way, and how many of them were above the safe speed (with slack)."""
    under_way = [s for s in speed_kn if s >= UNDER_WAY_KN]
    return len(under_way), sum(1 for s in under_way if s > safe_kn + SAFE_SPEED_SLACK_KN)

# Normal running never reaches the alert limit: the peak is capped well below 3 g.
NORMAL_IMPACT_MAX_G = 2.7
SLAM_MIN_G = 3.05


@dataclass(frozen=True)
class Anomaly:
    """A problem planted in a trip. `kind` is one of ANOMALY_KINDS."""

    kind: str
    start_step: int
    steps: int
    magnitude: float

    def active(self, step: int) -> bool:
        if self.kind == "hull_fouling":
            return True  # affects the whole trip
        return self.start_step <= step < self.start_step + self.steps


ANOMALY_KINDS = ("overspeed", "fuel_spike", "heavy_roll", "hull_fouling", "slamming")


@dataclass
class Samples:
    t: list[int] = field(default_factory=list)  # seconds since departure
    lat: list[float] = field(default_factory=list)
    lon: list[float] = field(default_factory=list)
    speed_kn: list[float] = field(default_factory=list)
    fuel_lph: list[float] = field(default_factory=list)
    rpm: list[float] = field(default_factory=list)
    pitch_deg: list[float] = field(default_factory=list)
    roll_deg: list[float] = field(default_factory=list)
    impact_g: list[float] = field(default_factory=list)  # peak vertical acceleration in the window

    def __len__(self) -> int:
        return len(self.t)


def estimated_steps(vessel: Vessel, route: Route) -> int:
    """Rough trip length in steps, used to place anomalies before simulating."""
    hours = sum(
        length / (vessel.cruise_speed_kn * factor)
        for length, factor in zip(leg_lengths_nm(route.waypoints), route.leg_speed)
    )
    return int(hours * 3600 / DT_S)


def _active(anomalies: list[Anomaly], kind: str, step: int) -> Anomaly | None:
    for anomaly in anomalies:
        if anomaly.kind == kind and anomaly.active(step):
            return anomaly
    return None


def _locate(cumulative: list[float], travelled: float) -> tuple[int, float]:
    """Leg index and fraction along it for a distance travelled from the start."""
    for i in range(len(cumulative) - 1):
        if travelled <= cumulative[i + 1]:
            length = cumulative[i + 1] - cumulative[i]
            fraction = 0.0 if length == 0 else (travelled - cumulative[i]) / length
            return i, fraction
    return len(cumulative) - 2, 1.0


def simulate_trip(
    vessel: Vessel,
    route: Route,
    sea: SeaState,
    anomalies: list[Anomaly],
    rng: random.Random,
    wear: float = 0.0,
    pushing: bool = False,
) -> Samples:
    legs = leg_lengths_nm(route.waypoints)
    cumulative = [0.0]
    for length in legs:
        cumulative.append(cumulative[-1] + length)
    total = cumulative[-1]

    samples = Samples()
    travelled = 0.0
    speed = 0.0
    sideways = 0.0
    step = 0

    while True:
        leg, fraction = _locate(cumulative, travelled)
        a, b = route.waypoints[leg], route.waypoints[leg + 1]
        remaining = total - travelled
        taper = min(1.0, travelled / 0.5, remaining / 0.5)
        position: Point = offset_sideways(a, b, interpolate(a, b, fraction), sideways * taper)
        _record(samples, step, position, speed, vessel, sea, anomalies, rng, wear)

        if remaining <= 1e-9 or step >= MAX_STEPS:
            break

        # Speed for the next interval.
        # Skippers keep to the speed guidance for the day's seas unless a habit or a
        # planted problem says otherwise.
        target = min(vessel.cruise_speed_kn * route.leg_speed[leg], safe_speed_kn(vessel, sea))
        if travelled < HARBOUR_ZONE_NM or remaining < HARBOUR_ZONE_NM:
            target = min(target, HARBOUR_SPEED_KN)
        if remaining < DOCKING_ZONE_NM:
            target = min(target, DOCKING_SPEED_KN)
        in_harbour = travelled < HARBOUR_ZONE_NM or remaining < HARBOUR_ZONE_NM
        if pushing and not in_harbour and route.leg_speed[leg] >= 1.0:
            target = max(target, safe_speed_kn(vessel, sea) * PUSHING_SPEED_FACTOR)
        slamming = _active(anomalies, "slamming", step + 1)
        if slamming:
            target = max(target, safe_speed_kn(vessel, sea) * SLAMMING_SPEED_FACTOR)
        overspeed = _active(anomalies, "overspeed", step + 1)
        if overspeed:
            target = vessel.max_speed_kn + overspeed.magnitude
        target += rng.gauss(0, 0.3)
        change = max(-MAX_ACCEL_KN_PER_STEP, min(MAX_ACCEL_KN_PER_STEP, target - speed))
        speed = max(MIN_MOVING_SPEED_KN, speed + change)

        travelled = min(total, travelled + speed * DT_S / 3600)
        sideways = max(-MAX_SIDEWAYS_NM, min(MAX_SIDEWAYS_NM, sideways + rng.gauss(0, 0.01)))
        step += 1
        if travelled >= total:
            speed = 0.0  # tied up at the dock for the last reading

    return samples


def _record(
    samples: Samples,
    step: int,
    position: Point,
    speed: float,
    vessel: Vessel,
    sea: SeaState,
    anomalies: list[Anomaly],
    rng: random.Random,
    wear: float = 0.0,
) -> None:
    fuel = vessel.expected_fuel_lph(speed) * (1 + rng.gauss(0, 0.04)) * (1 + wear)
    fouling = _active(anomalies, "hull_fouling", step)
    if fouling:
        fuel *= fouling.magnitude
    spike = _active(anomalies, "fuel_spike", step)
    if spike:
        fuel *= spike.magnitude

    rpm = vessel.idle_rpm + (vessel.max_rpm - vessel.idle_rpm) * min(
        1.0, speed / vessel.max_speed_kn
    ) ** 0.8
    rpm += rng.gauss(0, 15)

    heavy_roll = _active(anomalies, "heavy_roll", step)
    if heavy_roll:
        # Big swells: every reading in the window is close to the peak.
        # 0.92 × the smallest planted magnitude (22°) is still over the 20° limit.
        roll = rng.choice((-1, 1)) * heavy_roll.magnitude * rng.uniform(0.92, 1.0)
        pitch = 1.5 * sea.pitch_amp_deg * math.sin(rng.uniform(0, 2 * math.pi))
    else:
        roll = sea.roll_amp_deg * math.sin(rng.uniform(0, 2 * math.pi)) + rng.gauss(0, 1.0)
        pitch = sea.pitch_amp_deg * math.sin(rng.uniform(0, 2 * math.pi)) + rng.gauss(0, 0.5)

    impact = sea.impact_g * (speed / vessel.cruise_speed_kn) * rng.uniform(0.6, 1.25)
    impact = min(NORMAL_IMPACT_MAX_G, impact)
    slamming = _active(anomalies, "slamming", step)
    if slamming and (step - slamming.start_step) % 2 == 0:
        # A hit every minute through the window; the first one is the hardest.
        if step == slamming.start_step:
            impact = slamming.magnitude
        else:
            impact = max(SLAM_MIN_G, slamming.magnitude * rng.uniform(0.8, 1.0))

    samples.t.append(step * DT_S)
    samples.lat.append(round(position[0], 5))
    samples.lon.append(round(position[1], 5))
    samples.speed_kn.append(round(speed, 1))
    samples.fuel_lph.append(round(max(fuel, 0.0), 1))
    samples.rpm.append(round(max(rpm, 0.0)))
    samples.pitch_deg.append(round(pitch, 1))
    samples.roll_deg.append(round(roll, 1))
    samples.impact_g.append(round(impact, 2))
