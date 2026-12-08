#!/usr/bin/env python3
"""Build reproducible, self-contained pilot skills. Python 3 standard library."""
from pathlib import Path
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED
import json, hashlib
ROOT = Path(__file__).resolve().parent
VERSION = "1.0.0-rc.1"
out = ROOT / "dist"
out.mkdir(exist_ok=True)
manifest = []
for day in range(2, 7):
    folder = ROOT / "skills" / f"batisseur-ia-j{day}"
    target = out / f"batisseur-ia-j{day}-{VERSION}.zip"
    sources = sorted(p for p in folder.rglob("*") if p.is_file() and not p.is_symlink() and "__pycache__" not in p.parts)
    required = {"SKILL.md", "README.md", "schemas/livrable.schema.json", "examples/kofi-design.json", "examples/support-design.json", "references/contrat.md", "references/methode.md", "templates/dossier.md"}
    names = {p.relative_to(folder).as_posix() for p in sources}
    assert required <= names, f"Missing package files: {required-names}"
    with ZipFile(target, "w", compression=ZIP_DEFLATED) as z:
        for p in sources:
            entry = ZipInfo(folder.name + "/" + p.relative_to(folder).as_posix(), (2026, 12, 8, 0, 0, 0))
            entry.compress_type = ZIP_DEFLATED
            z.writestr(entry, p.read_bytes())
    with ZipFile(target) as z:
        assert z.testzip() is None
        assert set(z.namelist()) == {folder.name + "/" + n for n in names}
        for p in sources:
            assert z.read(folder.name + "/" + p.relative_to(folder).as_posix()) == p.read_bytes()
    manifest.append({"day":day,"version":VERSION,"file":target.name,"sha256":hashlib.sha256(target.read_bytes()).hexdigest(),"bytes":target.stat().st_size})
(out / "manifest.json").write_text(json.dumps(manifest, indent=2)+"\n", encoding="utf-8")
print(json.dumps(manifest, indent=2))
