"""Before publishing: writes into sw.js which files the app is made of, with a fingerprint of each, and version.json.

Run by the workflow on the copy that goes to the site; the result is not committed. A file whose content did not
change keeps its fingerprint, so a phone fetches only what is new.
    python scripts/stamp_site.py [folder]
"""
import datetime, hashlib, json, pathlib, re, sys

root = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else ".").resolve()
files = ["index.html", "manifest.webmanifest"]
for pattern in ("css/**/*.css", "js/**/*.js", "assets/**/*"):
    files += [p.relative_to(root).as_posix() for p in root.glob(pattern) if p.is_file()]

prints = {f: hashlib.sha256((root / f).read_bytes()).hexdigest()[:16] for f in sorted(files)}
whole = hashlib.sha256(json.dumps(prints).encode()).hexdigest()[:12]
prints["version.json"] = whole      # kept with the version it belongs to: it says when this copy was published

sw = (root / "sw.js").read_text(encoding="utf-8")
new, n = re.subn(r"/\*FILES\*/\{.*?\};", lambda _: "/*FILES*/" + json.dumps(prints) + ";", sw, count=1, flags=re.S)
if n != 1:
    sys.exit("sw.js has no FILES line to fill in")
(root / "sw.js").write_text(new, encoding="utf-8")
(root / "version.json").write_text(json.dumps({"id": whole, "at": datetime.datetime.now(datetime.timezone.utc).isoformat(timespec="seconds")}), encoding="utf-8")
size = sum((root / f).stat().st_size for f in files)
print(f"{len(prints)} files, {size // 1024} KB, version {whole}")
