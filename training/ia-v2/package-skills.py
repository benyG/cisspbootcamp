"""Verify generated pilot ZIPs with Python's independent ZIP reader."""
import hashlib
import json
from pathlib import Path
from zipfile import ZipFile

root = Path(__file__).resolve().parent
output = root / "dist"
manifest = json.loads((output / "manifest.json").read_text())
assert manifest == json.loads((root / "skills-manifest.json").read_text())
assert [item["day"] for item in manifest] == list(range(2, 7))

for item in manifest:
    filename = output / item["file"]
    assert filename.stat().st_size == item["bytes"]
    assert hashlib.sha256(filename.read_bytes()).hexdigest() == item["sha256"]
    folder = root / "skills" / f'batisseur-ia-j{item["day"]}'
    expected = {
        path.relative_to(folder.parent).as_posix(): path
        for path in folder.rglob("*")
        if path.is_file() and not path.is_symlink() and "__pycache__" not in path.parts
    }
    with ZipFile(filename) as archive:
        assert archive.testzip() is None
        assert sorted(archive.namelist()) == sorted(expected)
        for name, source in expected.items():
            assert archive.read(name) == source.read_bytes()
    print(f'OK {item["file"]}')
