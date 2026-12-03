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

_WHALE_LOOP_NORTH = Route(
    id="rvk-whales-north",
    name="Whale watching, outer Faxaflói",
    from_port="Reykjavík",
    to_port="Reykjavík",
    waypoints=(
        REYKJAVIK_HARBOUR,
        REYKJAVIK_EXIT,
        (64.2100, -22.1000),
        (64.2800, -22.2500),
        (64.3300, -22.3000),
        (64.2700, -22.3500),
        (64.2100, -22.1500),
        REYKJAVIK_EXIT,
        REYKJAVIK_HARBOUR,
    ),
    leg_speed=(1.0, 1.0, 1.0, 0.35, 0.35, 1.0, 1.0, 1.0),
)

# A fast coastal tour round the islands off Reykjavík (Engey, Viðey, Lundey).
_ISLAND_TOUR = Route(
    id="rvk-islands",
    name="Island coast tour",
    from_port="Reykjavík",
    to_port="Reykjavík",
    waypoints=(
        REYKJAVIK_HARBOUR,
        REYKJAVIK_EXIT,
        (64.1750, -21.9500),
        (64.1850, -21.8800),
        (64.1780, -21.8450),
        (64.1700, -21.8650),
        (64.1700, -21.9200),
        REYKJAVIK_EXIT,
        REYKJAVIK_HARBOUR,
    ),
    leg_speed=(1.0, 1.0, 1.0, 0.3, 0.3, 1.0, 1.0, 1.0),
)

# Buoy and mooring work just outside the harbour.
_HARBOUR_WORK = Route(
    id="rvk-harbour-work",
    name="Buoy work, Reykjavík approaches",
    from_port="Reykjavík",
    to_port="Reykjavík",
    waypoints=(
        REYKJAVIK_HARBOUR,
        REYKJAVIK_EXIT,
        (64.1700, -21.9800),
        (64.1900, -22.0200),
        (64.1850, -21.9600),
        REYKJAVIK_EXIT,
        REYKJAVIK_HARBOUR,
    ),
    leg_speed=(1.0, 1.0, 0.55, 0.55, 1.0, 1.0),
)

_FISHING_WEST = Route(
    id="kef-fishing-west",
    name="Fishing grounds west of Garðskagi",
    from_port="Keflavík",
    to_port="Keflavík",
    waypoints=(
        KEFLAVIK_HARBOUR,
        (64.0300, -22.5000),
        (64.1000, -22.6200),
        (64.1400, -22.7800),
        (64.1200, -22.9000),
        (64.1600, -22.8800),
        (64.1400, -22.7800),
        (64.1000, -22.6200),
        (64.0300, -22.5000),
        KEFLAVIK_HARBOUR,
    ),
    leg_speed=(1.0, 1.0, 1.0, 0.4, 0.4, 1.0, 1.0, 1.0, 1.0),
)

_FISHING_AKRANES = Route(
    id="akr-fishing",
    name="Fishing grounds off Akranes",
    from_port="Akranes",
    to_port="Akranes",
    waypoints=(
        AKRANES_HARBOUR,
        (64.3000, -22.1200),
        (64.3000, -22.3000),
        (64.3600, -22.4500),
        (64.3800, -22.4000),
        (64.3200, -22.2000),
        AKRANES_HARBOUR,
    ),
    leg_speed=(1.0, 1.0, 0.4, 0.4, 1.0, 1.0),
)

ROUTES: dict[str, Route] = {
    r.id: r
    for r in (
        _REYKJAVIK_AKRANES,
        _REYKJAVIK_AKRANES.reversed("akr-rvk", "Akranes to Reykjavík"),
        _WHALE_LOOP,
        _WHALE_LOOP_NORTH,
        _ISLAND_TOUR,
        _HARBOUR_WORK,
        _FISHING,
        _FISHING_WEST,
        _FISHING_AKRANES,
    )
}
