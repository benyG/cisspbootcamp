"""Validate the recorded synthetic handoffs against the packaged teaching schemas."""
import json
from pathlib import Path

from jsonschema import Draft202012Validator

directory = Path(__file__).resolve().parent
training = directory.parents[1]
validators = {}
for day in range(2, 7):
    path = training / f"skills/batisseur-ia-j{day}/schemas/livrable.schema.json"
    validators[day] = Draft202012Validator(json.loads(path.read_text(encoding="utf-8")))

count = 0
for path in sorted(directory.glob("*.json")):
    fixture = json.loads(path.read_text(encoding="utf-8"))
    handoffs = fixture if isinstance(fixture, list) else [fixture]
    for handoff in handoffs:
        validators[handoff["day"]].validate(handoff)
        count += 1
    print(f"OK {path.name} ({len(handoffs)} dossier(s))")

if count != 26:
    raise ValueError(f"Attendu : 25 transmissions et 1 brouillon. Trouvé : {count}.")
