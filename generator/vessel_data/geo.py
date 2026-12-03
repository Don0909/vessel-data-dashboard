"""Small geographic helpers. Distances are in nautical miles (nm)."""

import math

Point = tuple[float, float]  # (latitude, longitude) in degrees

EARTH_RADIUS_NM = 3440.065
NM_PER_DEGREE_LAT = 60.0


def haversine_nm(a: Point, b: Point) -> float:
    """Great-circle distance between two points."""
    lat1, lon1 = map(math.radians, a)
    lat2, lon2 = map(math.radians, b)
    dlat = lat2 - lat1
    dlon = lon2 - lon1
    h = math.sin(dlat / 2) ** 2 + math.cos(lat1) * math.cos(lat2) * math.sin(dlon / 2) ** 2
    return 2 * EARTH_RADIUS_NM * math.asin(math.sqrt(h))


def bearing_deg(a: Point, b: Point) -> float:
    """Initial compass bearing from a to b: 0 is north, 90 east."""
    lat1, lat2 = math.radians(a[0]), math.radians(b[0])
    dlon = math.radians(b[1] - a[1])
    x = math.sin(dlon) * math.cos(lat2)
    y = math.cos(lat1) * math.sin(lat2) - math.sin(lat1) * math.cos(lat2) * math.cos(dlon)
    return math.degrees(math.atan2(x, y)) % 360


def leg_lengths_nm(points: tuple[Point, ...]) -> list[float]:
    return [haversine_nm(points[i], points[i + 1]) for i in range(len(points) - 1)]


def interpolate(a: Point, b: Point, fraction: float) -> Point:
    """Straight line between two close points (fine over a few miles)."""
    return (a[0] + (b[0] - a[0]) * fraction, a[1] + (b[1] - a[1]) * fraction)


def offset_sideways(a: Point, b: Point, at: Point, offset_nm: float) -> Point:
    """Move `at` by `offset_nm` to the left (positive) or right (negative) of the leg a -> b."""
    cos_lat = math.cos(math.radians(at[0]))
    dx = (b[1] - a[1]) * cos_lat  # east, in degrees of latitude
    dy = b[0] - a[0]  # north
    length = math.hypot(dx, dy)
    if length == 0 or offset_nm == 0:
        return at
    # Unit vector to the left of the direction of travel.
    left_x, left_y = -dy / length, dx / length
    shift_deg = offset_nm / NM_PER_DEGREE_LAT
    return (at[0] + left_y * shift_deg, at[1] + left_x * shift_deg / cos_lat)
