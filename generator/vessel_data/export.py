"""Build the month of trips and write the JSON files the dashboard reads."""

import json
import statistics
from dataclasses import dataclass
from datetime import timedelta
from pathlib import Path

from . import alerts as rules
from . import maintenance, weekly
from .alerts import Alert, detect_high_fuel_use, detect_trip_alerts, fuel_already_explained
from .fleet import VESSELS
from .geo import bearing_deg, haversine_nm
from .schedule import PERIOD_DAYS, PERIOD_START, TripPlan, plan_month, trip_rng
from .simulate import DT_S, SEA_STATES, Samples, safe_speed_kn, simulate_trip


@dataclass
class TripResult:
    plan: TripPlan
    samples: Samples
    distance_nm: float
    fuel_l: float
    alerts: list[Alert]

    @property
    def fuel_per_nm(self) -> float:
        return self.fuel_l / self.distance_nm

    @property
    def efficiency(self) -> float:
        """Fuel burned ÷ fuel the reference curve expects at the speeds actually sailed."""
        expected = sum(
            self.plan.vessel.expected_fuel_lph(s) * DT_S / 3600 for s in self.samples.speed_kn[:-1]
        )
        return self.fuel_l / expected


def _iso(moment) -> str:
    return moment.strftime("%Y-%m-%dT%H:%M:%SZ")


def _distance_nm(samples: Samples) -> float:
    points = list(zip(samples.lat, samples.lon))
    return sum(haversine_nm(a, b) for a, b in zip(points, points[1:]))


def _fuel_l(samples: Samples) -> float:
    # Each reading stands for the 30 seconds that follow it.
    return sum(rate * DT_S / 3600 for rate in samples.fuel_lph[:-1])


def build(seed: int) -> list[TripResult]:
    results = []
    for plan in plan_month(seed):
        samples = simulate_trip(
            plan.vessel,
            plan.route,
            plan.sea,
            plan.anomalies,
            trip_rng(seed, plan.id),
            plan.wear,
            plan.pushing,
        )
        results.append(
            TripResult(
                plan=plan,
                samples=samples,
                distance_nm=_distance_nm(samples),
                fuel_l=_fuel_l(samples),
                alerts=detect_trip_alerts(samples, plan.vessel, safe_speed_kn(plan.vessel, plan.sea)),
            )
        )

    # Whole-trip rule: compare each trip with the usual efficiency of its vessel.
    for vessel_id in VESSELS:
        own = [r for r in results if r.plan.vessel.id == vessel_id]
        if not own:
            continue
        median = statistics.median(r.efficiency for r in own)
        for result in own:
            if fuel_already_explained(result.alerts):
                continue
            result.alerts += detect_high_fuel_use(result.efficiency, median, result.samples)
    return results


def trends(results: list[TripResult]) -> dict[str, maintenance.VesselTrend]:
    """The maintenance rule for every vessel, from its trips without a fuel alert."""
    found = {}
    for vessel in VESSELS.values():
        points = [
            maintenance.TripEfficiency(maintenance.day_of(r.plan.departure, PERIOD_START), r.efficiency)
            for r in results
            if r.plan.vessel.id == vessel.id
            and not any(a.type in maintenance.EXCLUDED_ALERTS for a in r.alerts)
        ]
        trend = maintenance.vessel_trend(vessel.name, points, PERIOD_DAYS)
        if trend:
            found[vessel.id] = trend
    return found


def maintenance_json(found: dict[str, maintenance.VesselTrend]) -> list[dict]:
    def date(day: int) -> str:
        return f"{PERIOD_START + timedelta(days=day):%Y-%m-%d}"

    items = []
    for vessel_id, trend in found.items():
        alert = trend.alert
        items.append(
            {
                "vesselId": vessel_id,
                "baselineEfficiency": trend.baseline,
                "daily": [{"date": date(day), "ratio": ratio} for day, ratio in trend.daily],
                "alert": None
                if alert is None
                else {
                    "type": "efficiency_trend",
                    "severity": alert.severity,
                    "since": date(alert.since_day),
                    "worseByPct": round(alert.worse_by * 100, 1),
                    "perWeekPct": round(alert.per_week * 100, 1),
                    "message": alert.message,
                },
            }
        )
    return items


def headings(samples: Samples) -> list[int]:
    """Course over ground at each reading, from the track: towards the next position.

    The last reading (tied up) keeps the course it arrived on, and a reading that did
    not move keeps the course before it (or after it, at the start).
    """
    points = list(zip(samples.lat, samples.lon))
    found: list[int | None] = [
        round(bearing_deg(a, b)) % 360 if haversine_nm(a, b) > 1e-4 else None for a, b in zip(points, points[1:])
    ]
    first = next((h for h in found if h is not None), 0)
    result, last = [], first
    for h in found:
        last = h if h is not None else last
        result.append(last)
    return result + result[-1:]


def summary(result: TripResult) -> dict:
    plan, samples = result.plan, result.samples
    duration_s = samples.t[-1]
    severities = [a.severity for a in result.alerts]
    return {
        "id": plan.id,
        "vesselId": plan.vessel.id,
        "routeId": plan.route.id,
        "routeName": plan.route.name,
        "fromPort": plan.route.from_port,
        "toPort": plan.route.to_port,
        "departure": _iso(plan.departure),
        "arrival": _iso(plan.departure + timedelta(seconds=duration_s)),
        "durationMin": round(duration_s / 60),
        "distanceNm": round(result.distance_nm, 1),
        "avgSpeedKn": round(result.distance_nm / (duration_s / 3600), 1),
        "maxSpeedKn": max(samples.speed_kn),
        "fuelL": round(result.fuel_l),
        "fuelPerNm": round(result.fuel_per_nm, 2),
        "efficiency": round(result.efficiency, 3),
        "seaState": plan.sea.name,
        "safeSpeedKn": safe_speed_kn(plan.vessel, plan.sea),
        "maxImpactG": max(samples.impact_g),
        "impactsOverLimit": sum(1 for g in samples.impact_g if g >= rules.IMPACT_LIMIT_G),
        "alertCount": {
            "warning": severities.count("warning"),
            "critical": severities.count("critical"),
        },
        "alerts": [{"type": a.type, "severity": a.severity} for a in result.alerts],
    }


def detail(result: TripResult) -> dict:
    s = result.samples
    return {
        "trip": summary(result),
        "samples": {
            "t": s.t,
            "lat": s.lat,
            "lon": s.lon,
            "speedKn": s.speed_kn,
            "fuelLph": s.fuel_lph,
            "rpm": s.rpm,
            "pitchDeg": s.pitch_deg,
            "rollDeg": s.roll_deg,
            "impactG": s.impact_g,
            "headingDeg": headings(s),
        },
        "alerts": [a.to_json(result.plan.id, i, result.plan.departure) for i, a in enumerate(result.alerts)],
    }


def all_alerts(results: list[TripResult]) -> list[dict]:
    """Every trip alert of the month in one list, newest first, for the alerts page."""
    rows = []
    for r in results:
        for i, alert in enumerate(r.alerts):
            row = alert.to_json(r.plan.id, i, r.plan.departure)
            row["tripId"] = r.plan.id
            row["vesselId"] = r.plan.vessel.id
            rows.append(row)
    return sorted(rows, key=lambda a: (a["start"], a["id"]), reverse=True)


TRACK_EVERY_STEPS = 10  # one point every 5 minutes is plenty for a whole-month map


def fleet_tracks(results: list[TripResult]) -> dict:
    """Every trip's track, thinned out, and every hard hit, for the fleet map."""
    tracks, impacts = [], []
    for r in results:
        s = r.samples
        keep = list(range(0, len(s), TRACK_EVERY_STEPS))
        if keep[-1] != len(s) - 1:
            keep.append(len(s) - 1)
        tracks.append(
            {
                "tripId": r.plan.id,
                "vesselId": r.plan.vessel.id,
                "coords": [[round(s.lon[i], 4), round(s.lat[i], 4)] for i in keep],
            }
        )
        for i, g in enumerate(s.impact_g):
            if g >= rules.IMPACT_LIMIT_G:
                impacts.append(
                    {
                        "tripId": r.plan.id,
                        "vesselId": r.plan.vessel.id,
                        "lon": round(s.lon[i], 4),
                        "lat": round(s.lat[i], 4),
                        "g": g,
                        "t": s.t[i],
                    }
                )
    return {"tracks": tracks, "impacts": impacts}


def meta(seed: int) -> dict:
    return {
        "seed": seed,
        "periodStart": _iso(PERIOD_START),
        "periodEnd": _iso(PERIOD_START + timedelta(days=PERIOD_DAYS)),
        "sampleIntervalS": DT_S,
        "rules": {
            "overspeedMinS": rules.OVERSPEED_MIN_S,
            "rollLimitDeg": rules.ROLL_LIMIT_DEG,
            "rollMinS": rules.ROLL_MIN_S,
            "fuelRatioLimit": rules.FUEL_RATIO_LIMIT,
            "fuelWindowS": rules.FUEL_WINDOW_STEPS * DT_S,
            "fuelMinS": rules.FUEL_MIN_S,
            "highFuelRatio": rules.HIGH_FUEL_RATIO,
            "impactLimitG": rules.IMPACT_LIMIT_G,
            "impactCriticalG": rules.IMPACT_CRITICAL_G,
            "safeSpeedFactor": {name: sea.safe_speed_factor for name, sea in SEA_STATES.items()},
            "efficiencyLimitPct": round(maintenance.LIMIT * 100),
            "efficiencyCriticalPct": round(maintenance.CRITICAL * 100),
            "efficiencyWindowDays": maintenance.WINDOW_DAYS,
            "efficiencyMinDaysOver": maintenance.MIN_DAYS_OVER,
        },
    }


def _write(path: Path, data, pretty: bool) -> None:
    if pretty:
        text = json.dumps(data, ensure_ascii=False, indent=2)
    else:
        text = json.dumps(data, ensure_ascii=False, separators=(",", ":"))
    # Bytes, not text: the same file (and hash) on every operating system.
    path.write_bytes((text + "\n").encode("utf-8"))


def write_dataset(seed: int, out: Path) -> list[TripResult]:
    results = build(seed)
    trips_dir = out / "trips"
    trips_dir.mkdir(parents=True, exist_ok=True)
    for old in trips_dir.glob("*.json"):
        old.unlink()

    _write(out / "meta.json", meta(seed), pretty=True)
    _write(out / "vessels.json", [v.to_json() for v in VESSELS.values()], pretty=True)
    newest_first = sorted(results, key=lambda r: r.plan.departure, reverse=True)
    _write(out / "trips.json", [summary(r) for r in newest_first], pretty=True)
    _write(out / "maintenance.json", maintenance_json(trends(results)), pretty=True)
    _write(out / "weekly.json", weekly.weekly_json(results), pretty=True)
    _write(out / "fleet-tracks.json", fleet_tracks(results), pretty=False)
    _write(out / "alerts.json", all_alerts(results), pretty=False)
    for result in results:
        _write(trips_dir / f"{result.plan.id}.json", detail(result), pretty=False)
    return results
