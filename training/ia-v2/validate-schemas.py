#!/usr/bin/env python3
"""Validate packaged examples or an export folder against the J2–J6 schemas."""
import argparse
import json
from pathlib import Path

from jsonschema import Draft202012Validator

ROOT = Path(__file__).resolve().parent
DAYS = range(2, 7)
EXAMPLES = ("kofi-draft.json", "kofi-design.json", "support-design.json")


def read_json(path):
    return json.loads(path.read_text(encoding="utf-8"))


def validate_day(day, export_dir):
    folder = ROOT / "skills" / f"batisseur-ia-j{day}"
    schema = read_json(folder / "schemas/livrable.schema.json")
    Draft202012Validator.check_schema(schema)
    validator = Draft202012Validator(schema)
    if export_dir:
        dossier = export_dir / f"dossier-j{day}.md"
        if not dossier.read_text(encoding="utf-8").strip():
            raise ValueError(f"Dossier Markdown vide : {dossier}")
        paths = [export_dir / f"j{day}.json"]
    else:
        paths = [folder / "examples" / name for name in EXAMPLES]
    for path in paths:
        value = read_json(path)
        errors = list(validator.iter_errors(value))
        if errors:
            for error in errors:
                location = "/".join(str(part) for part in error.absolute_path)
                print(f"{path} /{location} : {error.message}")
            raise SystemExit(1)
        if value["day"] != day:
            raise ValueError(f"Jour incorrect : {path}")
        print(f"OK J{day} {path.name}")

    if not export_dir:
        invalid = dict(value)
        invalid.pop("project_id")
        assert not validator.is_valid(invalid)
        assert not validator.is_valid(dict(value, day=1))
    return len(paths)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("export_dir", nargs="?", type=Path, help="Dossier contenant dossiers Markdown et JSON J2–J6")
    args = parser.parse_args()
    count = sum(validate_day(day, args.export_dir) for day in DAYS)
    print(f"{count} fichiers JSON valides." if args.export_dir else f"{count} exemples valides, 10 cas négatifs réussis.")
