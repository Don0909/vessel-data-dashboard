"""Alert rules. They only look at the readings, never at the planted anomalies.

Most rules need the problem to last a minimum time, so a single noisy reading
does not raise an alert (impacts are the exception: one hard hit matters). Each alert keeps its window, its peak value and the
threshold it broke, so the dashboard can show exactly why it fired.
"""

from dataclasses import dataclass
from datetime import datetime, timedelta

from .fleet import Vessel
from .simulate import DT_S, Samples

OVERSPEED_MIN_S = 120
OVERSPEED_CRITICAL_MARGIN_KN = 2.0

ROLL_LIMIT_DEG = 20.0
ROLL_CRITICAL_DEG = 25.0
ROLL_MIN_S = 60

FUEL_WINDOW_STEPS = 10  # 5 minutes
FUEL_RATIO_LIMIT = 1.5
FUEL_RATIO_CRITICAL = 1.8
FUEL_MIN_SPEED_KN = 3.0
FUEL_MIN_S = 120

HIGH_FUEL_RATIO = 1.3
HIGH_FUEL_CRITICAL_RATIO = 1.6

IMPACT_LIMIT_G = 3.0
IMPACT_CRITICAL_G = 4.0
IMPACT_MERGE_GAP_STEPS = 4  # hits up to 2 minutes apart belong to the same stretch of slamming


@dataclass(frozen=True)
class Alert:
    type: str
    severity: str  # "warning" | "critical"
    start_s: int
    end_s: int
    peak: float
    threshold: float
    unit: str
    message: str

    def to_json(self, trip_id: str, index: int, departure: datetime) -> dict:
        return {
            "id": f"{trip_id}-{index + 1}",
            "type": self.type,
            "severity": self.severity,
            "startS": self.start_s,
            "endS": self.end_s,
            "start": _iso(departure + timedelta(seconds=self.start_s)),
            "end": _iso(departure + timedelta(seconds=self.end_s)),
            "peak": self.peak,
            "threshold": self.threshold,
            "unit": self.unit,
            "message": self.message,
        }


def _iso(moment: datetime) -> str:
    return moment.strftime("%Y-%m-%dT%H:%M:%SZ")


MERGE_GAP_STEPS = 2  # a dip of up to 1 minute does not split one problem into two alerts


def runs(flags: list[bool], max_gap: int = 0) -> list[tuple[int, int]]:
    """Index ranges (first, last), inclusive, where `flags` is True.

    Ranges separated by at most `max_gap` False values are joined into one.
    """
    found: list[tuple[int, int]] = []
    start = None
    for i, flag in enumerate(flags):
        if flag and start is None:
            start = i
        elif not flag and start is not None:
            found.append((start, i - 1))
            start = None
    if start is not None:
        found.append((start, len(flags) - 1))

    merged: list[tuple[int, int]] = []
    for first, last in found:
        if merged and first - merged[-1][1] - 1 <= max_gap:
            merged[-1] = (merged[-1][0], last)
        else:
            merged.append((first, last))
    return merged


def _duration_s(first: int, last: int) -> int:
    return (last - first + 1) * DT_S


def _minutes(seconds: int) -> str:
    minutes = round(seconds / 60, 1)
    text = f"{minutes:g}"
    return f"{text} min"


def detect_overspeed(samples: Samples, vessel: Vessel) -> list[Alert]:
    limit = vessel.max_speed_kn
    alerts = []
    for first, last in runs([s > limit for s in samples.speed_kn], MERGE_GAP_STEPS):
        duration = _duration_s(first, last)
        if duration < OVERSPEED_MIN_S:
            continue
        peak = max(samples.speed_kn[first : last + 1])
        severity = "critical" if peak > limit + OVERSPEED_CRITICAL_MARGIN_KN else "warning"
        alerts.append(
            Alert(
                type="overspeed",
                severity=severity,
                start_s=samples.t[first],
                end_s=samples.t[last],
                peak=peak,
                threshold=limit,
                unit="kn",
                message=f"Speed reached {peak:.1f} kn, over the {limit:g} kn limit for {_minutes(duration)}.",
            )
        )
    return alerts


def detect_heavy_roll(samples: Samples) -> list[Alert]:
    alerts = []
    for first, last in runs([abs(r) > ROLL_LIMIT_DEG for r in samples.roll_deg], MERGE_GAP_STEPS):
        duration = _duration_s(first, last)
        if duration < ROLL_MIN_S:
            continue
        peak = max(abs(r) for r in samples.roll_deg[first : last + 1])
        severity = "critical" if peak > ROLL_CRITICAL_DEG else "warning"
        alerts.append(
            Alert(
                type="heavy_roll",
                severity=severity,
                start_s=samples.t[first],
                end_s=samples.t[last],
                peak=peak,
                threshold=ROLL_LIMIT_DEG,
                unit="°",
                message=f"Roll reached {peak:.1f}°, over {ROLL_LIMIT_DEG:g}° for {_minutes(duration)}.",
            )
        )
    return alerts


def detect_impacts(samples: Samples, safe_speed_kn: float | None = None) -> list[Alert]:
    """Hard hits on the hull. One hit is already worth knowing about, so there is no
    minimum duration; hits close together are one alert, with the hardest as its peak.

    With the safe speed for the day's seas, the message also says what to do about it.
    """
    alerts = []
    flags = [g >= IMPACT_LIMIT_G for g in samples.impact_g]
    for first, last in runs(flags, IMPACT_MERGE_GAP_STEPS):
        window = samples.impact_g[first : last + 1]
        peak = max(window)
        speed = samples.speed_kn[first + window.index(peak)]
        hits = sum(1 for g in window if g >= IMPACT_LIMIT_G)
        severity = "critical" if peak >= IMPACT_CRITICAL_G else "warning"
        spread = _duration_s(first, last)
        if hits == 1:
            detail = "one hit"
        else:
            detail = f"{hits} hits in {_minutes(spread)}"
        message = f"Impact of {peak:.1f} g, over the {IMPACT_LIMIT_G:g} g limit ({detail})."
        if safe_speed_kn is not None and speed > safe_speed_kn:
            message += f" Speed was {speed:.1f} kn; the safe speed for these seas is {safe_speed_kn:g} kn."
        alerts.append(
            Alert(
                type="impact",
                severity=severity,
                start_s=samples.t[first],
                end_s=samples.t[last],
                peak=peak,
                threshold=IMPACT_LIMIT_G,
                unit="g",
                message=message,
            )
        )
    return alerts


def rolling_mean(values: list[float], window: int) -> list[float]:
    """Centred moving average; the window shrinks at both ends."""
    half = window // 2
    result = []
    for i in range(len(values)):
        chunk = values[max(0, i - half) : i + half]
        result.append(sum(chunk) / len(chunk))
    return result


def fuel_ratios(samples: Samples, vessel: Vessel) -> list[float]:
    """Smoothed fuel burn divided by what the reference curve expects at that speed."""
    actual = rolling_mean(samples.fuel_lph, FUEL_WINDOW_STEPS)
    expected = rolling_mean(
        [vessel.expected_fuel_lph(s) for s in samples.speed_kn], FUEL_WINDOW_STEPS
    )
    return [a / e if e > 0 else 0.0 for a, e in zip(actual, expected)]


def detect_fuel_spike(samples: Samples, vessel: Vessel) -> list[Alert]:
    ratios = fuel_ratios(samples, vessel)
    flags = [
        ratio > FUEL_RATIO_LIMIT and speed >= FUEL_MIN_SPEED_KN
        for ratio, speed in zip(ratios, samples.speed_kn)
    ]
    alerts = []
    for first, last in runs(flags, MERGE_GAP_STEPS):
        duration = _duration_s(first, last)
        if duration < FUEL_MIN_S:
            continue
        peak = round(max(ratios[first : last + 1]), 2)
        severity = "critical" if peak > FUEL_RATIO_CRITICAL else "warning"
        alerts.append(
            Alert(
                type="fuel_spike",
                severity=severity,
                start_s=samples.t[first],
                end_s=samples.t[last],
                peak=peak,
                threshold=FUEL_RATIO_LIMIT,
                unit="× expected",
                message=(
                    f"Fuel burn was {peak:.2f}× the expected rate for this speed "
                    f"for {_minutes(duration)}."
                ),
            )
        )
    return alerts


def detect_high_fuel_use(efficiency: float, vessel_median: float, samples: Samples) -> list[Alert]:
    """Whole-trip rule: this trip burned much more fuel than the vessel usually needs.

    Both numbers are efficiencies (fuel burned ÷ fuel expected at the speeds sailed), so a
    trip sailed faster is not flagged for using more fuel per mile: speed is a choice the
    skipper makes, and the weekly view shows it. What is left is the boat itself, such as
    a fouled hull.
    """
    if vessel_median <= 0:
        return []
    ratio = round(efficiency / vessel_median, 2)
    if ratio <= HIGH_FUEL_RATIO:
        return []
    severity = "critical" if ratio > HIGH_FUEL_CRITICAL_RATIO else "warning"
    return [
        Alert(
            type="high_fuel_use",
            severity=severity,
            start_s=samples.t[0],
            end_s=samples.t[-1],
            peak=ratio,
            threshold=HIGH_FUEL_RATIO,
            unit="× median",
            message=(
                f"Burned {ratio:.2f}× the fuel this vessel usually needs for the speeds sailed, "
                "for the whole trip."
            ),
        )
    ]


# Alerts that already explain why a trip burned more fuel than usual.
FUEL_EXPLAINED_BY = ("overspeed", "fuel_spike")


def fuel_already_explained(alerts: list[Alert]) -> bool:
    """One problem, one alert: a trip that ran too fast or had a fuel spike obviously used
    more fuel per mile, so the whole-trip rule would only repeat the same news."""
    return any(a.type in FUEL_EXPLAINED_BY for a in alerts)


def detect_trip_alerts(samples: Samples, vessel: Vessel, safe_speed_kn: float | None = None) -> list[Alert]:
    """All rules that only need this trip's readings, in time order."""
    alerts = (
        detect_overspeed(samples, vessel)
        + detect_heavy_roll(samples)
        + detect_fuel_spike(samples, vessel)
        + detect_impacts(samples, safe_speed_kn)
    )
    return sorted(alerts, key=lambda a: (a.start_s, a.type))
