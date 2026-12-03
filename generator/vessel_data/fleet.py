"""The fictional fleet. Numbers are plausible, not taken from any real vessel."""

from dataclasses import dataclass


@dataclass(frozen=True)
class Vessel:
    id: str
    name: str
    type: str
    home_port: str
    cruise_speed_kn: float
    max_speed_kn: float
    idle_fuel_lph: float
    fuel_k: float  # expected fuel = idle + k * speed^3
    idle_rpm: float
    max_rpm: float

    def expected_fuel_lph(self, speed_kn: float) -> float:
        """Reference fuel curve: the power needed grows roughly with the cube of speed."""
        return self.idle_fuel_lph + self.fuel_k * max(speed_kn, 0.0) ** 3

    def to_json(self) -> dict:
        return {
            "id": self.id,
            "name": self.name,
            "type": self.type,
            "homePort": self.home_port,
            "cruiseSpeedKn": self.cruise_speed_kn,
            "maxSpeedKn": self.max_speed_kn,
        }


VESSELS: dict[str, Vessel] = {
    v.id: v
    for v in (
        Vessel(
            id="kria",
            name="Kría",
            type="Passenger boat",
            home_port="Reykjavík",
            cruise_speed_kn=18.0,
            max_speed_kn=22.0,
            idle_fuel_lph=10.0,
            fuel_k=0.0291,
            idle_rpm=650,
            max_rpm=2300,
        ),
        Vessel(
            id="hafdis",
            name="Hafdís",
            type="Whale watching boat",
            home_port="Reykjavík",
            cruise_speed_kn=10.0,
            max_speed_kn=14.0,
            idle_fuel_lph=6.0,
            fuel_k=0.054,
            idle_rpm=600,
            max_rpm=1900,
        ),
        Vessel(
            id="sula",
            name="Súla",
            type="Whale watching boat",
            home_port="Reykjavík",
            cruise_speed_kn=11.0,
            max_speed_kn=15.0,
            idle_fuel_lph=7.0,
            fuel_k=0.05,
            idle_rpm=600,
            max_rpm=2000,
        ),
        Vessel(
            id="lundi",
            name="Lundi",
            type="Rigid inflatable boat",
            home_port="Reykjavík",
            cruise_speed_kn=24.0,
            max_speed_kn=30.0,
            idle_fuel_lph=6.0,
            fuel_k=0.0054,
            idle_rpm=800,
            max_rpm=5800,
        ),
        Vessel(
            id="teista",
            name="Teista",
            type="Harbour workboat",
            home_port="Reykjavík",
            cruise_speed_kn=8.0,
            max_speed_kn=10.0,
            idle_fuel_lph=4.0,
            fuel_k=0.041,
            idle_rpm=600,
            max_rpm=1900,
        ),
        Vessel(
            id="solveig",
            name="Sólveig",
            type="Fishing vessel",
            home_port="Keflavík",
            cruise_speed_kn=9.0,
            max_speed_kn=11.0,
            idle_fuel_lph=5.0,
            fuel_k=0.0549,
            idle_rpm=550,
            max_rpm=1800,
        ),
        Vessel(
            id="skarfur",
            name="Skarfur",
            type="Fishing vessel",
            home_port="Keflavík",
            cruise_speed_kn=8.5,
            max_speed_kn=10.5,
            idle_fuel_lph=4.5,
            fuel_k=0.06,
            idle_rpm=550,
            max_rpm=1750,
        ),
        Vessel(
            id="mavur",
            name="Mávur",
            type="Fishing vessel",
            home_port="Akranes",
            cruise_speed_kn=9.0,
            max_speed_kn=11.0,
            idle_fuel_lph=5.0,
            fuel_k=0.05,
            idle_rpm=550,
            max_rpm=1800,
        ),
    )
}
