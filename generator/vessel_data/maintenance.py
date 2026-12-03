"""Maintenance rule: spot a vessel whose fuel efficiency gets slowly worse.

A fouled hull or a damaged propeller does not cause one bad trip. It makes every
trip burn a little more fuel than the last, too little to notice day by day.
This rule watches the trend instead of single trips:

1. Efficiency of a trip = fuel burned ÷ fuel the reference curve expects at the
   speeds actually sailed. 1.00 is a healthy boat; 1.08 burns 8 % more.
   Trips with a fuel alert are left out: their extra fuel is already explained.
2. Baseline = the vessel's median efficiency in the first week of the month.
3. Each day, a straight line is fitted to the last 10 days of trips and read at the
   latest trip. When it has been 6 % or more above the baseline and rising for at
   least 3 days in a row, up to the end of the period, the vessel needs a check.
   10 % or more is critical.

A straight-line fit is simple to explain and hard to fool with one noisy trip.
"""

import statistics
from dataclasses import dataclass
from datetime import datetime, timedelta

BASELINE_DAYS = 7
WINDOW_DAYS = 10
MIN_POINTS = 5
MIN_DAYS_OVER = 3
LIMIT = 0.06
CRITICAL = 0.10
EXCLUDED_ALERTS = ("fuel_spike", "high_fuel_use")


@dataclass(frozen=True)
class TripEfficiency:
    day: float  # days since the start of the period
    efficiency: float


@dataclass(frozen=True)
class EfficiencyAlert:
    severity: str
    since_day: int  # first day of the stretch over the limit that lasts to the end
    worse_by: float  # fraction above the baseline on the last day (0.08 = 8 %)
    per_week: float  # how fast it is getting worse, as a fraction per week
    message: str


@dataclass(frozen=True)
class VesselTrend:
    baseline: float
    daily: list[tuple[int, float]]  # (day, median efficiency ÷ baseline) for days with trips
    alert: EfficiencyAlert | None


def fit_line(points: list[tuple[float, float]]) -> tuple[float, float]:
    """Least-squares straight line through (x, y) points: returns (intercept, slope)."""
    n = len(points)
    mean_x = sum(x for x, _ in points) / n
    mean_y = sum(y for _, y in points) / n
    spread = sum((x - mean_x) ** 2 for x, _ in points)
    slope = 0.0 if spread == 0 else sum((x - mean_x) * (y - mean_y) for x, y in points) / spread
    return mean_y - slope * mean_x, slope


def vessel_trend(name: str, trips: list[TripEfficiency], period_days: int) -> VesselTrend | None:
    first_week = [t.efficiency for t in trips if t.day < BASELINE_DAYS]
    if not first_week:
        return None
    baseline = statistics.median(first_week)

    daily = []
    for day in range(period_days):
        today = [t.efficiency for t in trips if int(t.day) == day]
        if today:
            daily.append((day, round(statistics.median(today) / baseline, 4)))

    # Day by day: is the fitted line over the limit and still rising?
    over: list[tuple[int, float, float]] = []  # (day, worse_by, slope per day)
    for day in range(WINDOW_DAYS - 1, period_days):
        window = [(t.day, t.efficiency) for t in trips if day - WINDOW_DAYS < t.day < day + 1]
        if len(window) < MIN_POINTS:
            continue
        intercept, slope = fit_line(window)
        latest = max(x for x, _ in window)  # read the line at the latest trip, never beyond it
        worse_by = (intercept + slope * latest) / baseline - 1
        if worse_by >= LIMIT and slope > 0:
            over.append((day, worse_by, slope))
        else:
            over = []  # only the stretch that reaches the end of the period counts

    alert = None
    if len(over) >= MIN_DAYS_OVER and over[-1][0] == period_days - 1:
        _, worse_by, slope = over[-1]
        per_week = slope * 7 / baseline
        severity = "critical" if worse_by >= CRITICAL else "warning"
        alert = EfficiencyAlert(
            severity=severity,
            since_day=over[0][0],
            worse_by=round(worse_by, 3),
            per_week=round(per_week, 3),
            message=(
                f"{name} burns {worse_by * 100:.0f} % more fuel than at the start of the month for the "
                f"same speeds, and it is getting worse by about {per_week * 100:.1f} % a week. "
                "Check the hull and the propeller."
            ),
        )
    return VesselTrend(baseline=round(baseline, 4), daily=daily, alert=alert)


def day_of(moment: datetime, period_start: datetime) -> float:
    return (moment - period_start) / timedelta(days=1)
