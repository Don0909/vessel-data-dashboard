"""Command line: python3 -m vessel_data --seed 42 --out ../web/public/data"""

import argparse
from pathlib import Path

from .export import write_dataset


def main() -> None:
    parser = argparse.ArgumentParser(description="Generate simulated vessel trips as JSON.")
    parser.add_argument("--seed", type=int, default=42, help="random seed (default: 42)")
    parser.add_argument(
        "--out",
        type=Path,
        default=Path(__file__).resolve().parents[2] / "web" / "public" / "data",
        help="output folder (default: web/public/data)",
    )
    args = parser.parse_args()

    results = write_dataset(args.seed, args.out)
    alerts = sum(len(r.alerts) for r in results)
    print(f"Wrote {len(results)} trips with {alerts} alerts to {args.out}")


if __name__ == "__main__":
    main()
