import tempfile
import unittest
from pathlib import Path

from vessel_data import manifest
from vessel_data.export import write_dataset

COMMITTED = Path(__file__).resolve().parents[1] / "data-manifest.json"


class ManifestTest(unittest.TestCase):
    def test_lists_every_file_with_its_hash(self):
        with tempfile.TemporaryDirectory() as tmp:
            out = Path(tmp)
            (out / "trips").mkdir()
            (out / "a.json").write_bytes(b"{}\n")
            (out / "trips" / "b.json").write_bytes(b"[]\n")
            hashes = manifest.compute(out)
            self.assertEqual(sorted(hashes), ["a.json", "trips/b.json"])
            self.assertTrue(all(len(h) == 64 for h in hashes.values()))

    def test_reports_missing_new_and_changed_files(self):
        expected = {"a.json": "1", "b.json": "2", "c.json": "3"}
        actual = {"b.json": "2", "c.json": "x", "d.json": "4"}
        self.assertEqual(
            manifest.differences(expected, actual),
            ["missing: a.json", "new: d.json", "changed: c.json"],
        )

    def test_committed_manifest_matches_the_generator(self):
        """The same check CI runs: seed 42 must produce exactly the committed hashes."""
        with tempfile.TemporaryDirectory() as tmp:
            write_dataset(42, Path(tmp))
            self.assertEqual(manifest.differences(manifest.read(COMMITTED), manifest.compute(Path(tmp))), [])


if __name__ == "__main__":
    unittest.main()
