"""Command line: python3 -m vessel_data --seed 42 --out ../web/public/data

--write-manifest FILE  save the hash of every generated file
--check-manifest FILE  fail if the generated files differ from that list
"""

import argparse
import sys
from pathlib import Path

from . import manifest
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
    parser.add_argument("--write-manifest", type=Path, metavar="FILE", help="write the file hashes here")
    parser.add_argument("--check-manifest", type=Path, metavar="FILE", help="compare the file hashes with this")
    args = parser.parse_args()

    results = write_dataset(args.seed, args.out)
    alerts = sum(len(r.alerts) for r in results)
    print(f"Wrote {len(results)} trips with {alerts} alerts to {args.out}")

    hashes = manifest.compute(args.out)
    if args.write_manifest:
        manifest.write(hashes, args.write_manifest)
        print(f"Wrote the hashes of {len(hashes)} files to {args.write_manifest}")
    if args.check_manifest:
        problems = manifest.differences(manifest.read(args.check_manifest), hashes)
        if problems:
            print(f"The generated data does not match {args.check_manifest}:", file=sys.stderr)
            for line in problems[:20]:
                print(f"  {line}", file=sys.stderr)
            if len(problems) > 20:
                print(f"  … and {len(problems) - 20} more", file=sys.stderr)
            print("If the change is intended, regenerate it with --write-manifest.", file=sys.stderr)
            sys.exit(1)
        print(f"All {len(hashes)} files match {args.check_manifest}")


if __name__ == "__main__":
    main()
