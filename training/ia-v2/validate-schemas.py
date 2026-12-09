#!/usr/bin/env python3
"""Validate every packaged example against its own Draft 2020-12 schema."""
from pathlib import Path
import json
from jsonschema import Draft202012Validator
ROOT = Path(__file__).resolve().parent
count = 0
for day in range(2, 7):
    folder = ROOT / "skills" / f"batisseur-ia-j{day}"
    schema = json.loads((folder / "schemas/livrable.schema.json").read_text(encoding="utf-8"))
    Draft202012Validator.check_schema(schema)
    validator = Draft202012Validator(schema)
    for name in ("kofi-draft.json", "kofi-design.json", "support-design.json"):
        example = folder / "examples" / name
        value = json.loads(example.read_text(encoding="utf-8"))
        validator.validate(value)
        assert value["day"] == day, str(example)
        print(f"OK J{day} {name}")
        count += 1
    # Negative checks: missing mandatory field and wrong day.
    invalid = dict(value)
    invalid.pop("project_id")
    assert not validator.is_valid(invalid)
    invalid = dict(value, day=1)
    assert not validator.is_valid(invalid)
print(f"{count} examples validated; 10 negative checks passed.")
