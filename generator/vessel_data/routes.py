"""Fixed routes at sea, drawn by hand from waypoints in Faxaflói bay and off Reykjanes.

Each leg has a speed factor: 1.0 is cruising speed, lower values are slow work
(watching whales, fishing). Waypoints keep clear of the coast and the islands.
"""

from dataclasses import dataclass

from .geo import Point


@dataclass(frozen=True)
class Route:
    id: str
    name: str
    from_port: str
    to_port: str
    waypoints: tuple[Point, ...]
    leg_speed: tuple[float, ...]  # one factor per leg

    def reversed(self, route_id: str, name: str) -> "Route":
        return Route(
            id=route_id,
            name=name,
            from_port=self.to_port,
            to_port=self.from_port,
            waypoints=tuple(reversed(self.waypoints)),
            leg_speed=tuple(reversed(self.leg_speed)),
        )


REYKJAVIK_HARBOUR: Point = (64.1530, -21.9420)
REYKJAVIK_EXIT: Point = (64.1610, -21.9600)
AKRANES_HARBOUR: Point = (64.3160, -22.0760)
KEFLAVIK_HARBOUR: Point = (64.0040, -22.5520)

_REYKJAVIK_AKRANES = Route(
    id="rvk-akr",
    name="Reykjavík to Akranes",
    from_port="Reykjavík",
    to_port="Akranes",
    waypoints=(
        REYKJAVIK_HARBOUR,
        REYKJAVIK_EXIT,
        (64.1900, -21.9950),
        (64.2500, -22.0300),
        (64.2950, -22.0550),
        AKRANES_HARBOUR,
    ),
    leg_speed=(1.0, 1.0, 1.0, 1.0, 1.0),
)

_WHALE_LOOP = Route(
    id="rvk-whales",
    name="Whale watching, Faxaflói",
    from_port="Reykjavík",
    to_port="Reykjavík",
    waypoints=(
        REYKJAVIK_HARBOUR,
        REYKJAVIK_EXIT,
        (64.2000, -22.0500),
        (64.2400, -22.2000),
        (64.2100, -22.3000),
        (64.1650, -22.2000),
        (64.1700, -22.0500),
        REYKJAVIK_EXIT,
        REYKJAVIK_HARBOUR,
    ),
    leg_speed=(1.0, 1.0, 1.0, 0.35, 0.35, 1.0, 1.0, 1.0),
)

_FISHING = Route(
    id="kef-fishing",
    name="Fishing grounds off Garðskagi",
    from_port="Keflavík",
    to_port="Keflavík",
    waypoints=(
        KEFLAVIK_HARBOUR,
        (64.0300, -22.5000),
        (64.1000, -22.4500),
        (64.1500, -22.5500),
        (64.1200, -22.6200),
        (64.0700, -22.5200),
        (64.0300, -22.5000),
        KEFLAVIK_HARBOUR,
    ),
    leg_speed=(1.0, 1.0, 0.4, 0.4, 1.0, 1.0, 1.0),
)

ROUTES: dict[str, Route] = {
    r.id: r
    for r in (
        _REYKJAVIK_AKRANES,
        _REYKJAVIK_AKRANES.reversed("akr-rvk", "Akranes to Reykjavík"),
        _WHALE_LOOP,
        _FISHING,
    )
}
