"""Week by week: is each vessel sailing more safely, and is the fleet?

Alerts say what went wrong on one trip. A fleet manager also wants to know whether
things get better after a talk with a skipper. This module counts, for each vessel
and each week:

- time above the safe speed: share of the readings under way where the boat was
  more than 1 kn over the speed guidance for the day's seas;
- hard hits: readings of 3 g or more.

The month is cut into four blocks of days 1-7, 8-14, 15-21 and 22-30, so the last one
is nine days long; the view shows rates as well as counts for that reason.

A finding is written when a vessel's first and second half of the month differ
clearly in both numbers. It reports what changed, never why.
"""

from dataclasses import dataclass
from datetime import timedelta

from .alerts import IMPACT_LIMIT_G
from .fleet import VESSELS
from .schedule import PERIOD_DAYS, PERIOD_START
from .simulate import over_safe_speed, safe_speed_kn

WEEK_STARTS = (0, 7, 14, 21)  # days since the start of the period
HALF = 2  # weeks 1-2 against weeks 3-4

# A finding needs a big change in both numbers, so noise never writes one: time above
# the safe speed at least 5 % before and cut to a third or less, hard hits at least
# 4 before and halved or better.
MIN_OVER_PCT_BEFORE = 5.0
MIN_HITS_BEFORE = 4


@dataclass
class Week:
    trips: int = 0
    readings: int = 0
    over: int = 0
    hits: int = 0

    def add(self, other: "Week") -> None:
        self.trips += other.trips
        self.readings += other.readings
        self.over += other.over
        self.hits += other.hits

    @property
    def over_pct(self) -> float | None:
        return None if self.readings == 0 else round(100 * self.over / self.readings, 1)

    def to_json(self) -> dict:
        return {"trips": self.trips, "overSafePct": self.over_pct, "hardHits": self.hits}


def week_of(day: int) -> int:
    return max(i for i, start in enumerate(WEEK_STARTS) if day >= start)


def _date(day: int) -> str:
    return f"{PERIOD_START + timedelta(days=day):%Y-%m-%d}"


def weeks_json() -> list[dict]:
    ends = [start - 1 for start in WEEK_STARTS[1:]] + [PERIOD_DAYS - 1]
    return [
        {"number": i + 1, "start": _date(start), "end": _date(end), "days": end - start + 1}
        for i, (start, end) in enumerate(zip(WEEK_STARTS, ends))
    ]


def tally(results) -> dict[str, list[Week]]:
    """Weekly numbers for every vessel, from the trips' readings."""
    found = {vessel_id: [Week() for _ in WEEK_STARTS] for vessel_id in VESSELS}
    for r in results:
        plan, samples = r.plan, r.samples
        readings, over = over_safe_speed(samples.speed_kn, safe_speed_kn(plan.vessel, plan.sea))
        week = found[plan.vessel.id][week_of((plan.departure - PERIOD_START).days)]
        week.add(
            Week(
                trips=1,
                readings=readings,
                over=over,
                hits=sum(1 for g in samples.impact_g if g >= IMPACT_LIMIT_G),
            )
        )
    return found


def _half(weeks: list[Week], first: bool) -> Week:
    total = Week()
    for week in weeks[:HALF] if first else weeks[HALF:]:
        total.add(week)
    return total


def finding(vessel_id: str, weeks: list[Week]) -> dict | None:
    before, after = _half(weeks, True), _half(weeks, False)
    if before.over_pct is None or after.over_pct is None:
        return None
    if before.over_pct < MIN_OVER_PCT_BEFORE or after.over_pct > before.over_pct / 3:
        return None
    if before.hits < MIN_HITS_BEFORE:
        return None
    if after.hits >= before.hits / 2:
        return None
    name = VESSELS[vessel_id].name
    return {
        "vesselId": vessel_id,
        "overSafePctBefore": before.over_pct,
        "overSafePctAfter": after.over_pct,
        "hardHitsBefore": before.hits,
        "hardHitsAfter": after.hits,
        "message": (
            f"{name} spent {before.over_pct:g}% of its time under way above the safe speed in "
            f"weeks 1–2 and {after.over_pct:g}% in weeks 3–4. Hard hits fell from "
            f"{before.hits} to {after.hits}."
        ),
    }


def weekly_json(results) -> dict:
    found = tally(results)
    fleet = [Week() for _ in WEEK_STARTS]
    for weeks in found.values():
        for total, week in zip(fleet, weeks):
            total.add(week)
    findings = [f for vessel_id, weeks in found.items() if (f := finding(vessel_id, weeks))]
    return {
        "weeks": weeks_json(),
        "fleet": [w.to_json() for w in fleet],
        "vessels": [
            {"vesselId": vessel_id, "weeks": [w.to_json() for w in weeks]} for vessel_id, weeks in found.items()
        ],
        "findings": findings,
    }
