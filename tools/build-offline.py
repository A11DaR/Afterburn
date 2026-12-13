"""Build one self-contained game file. Usage: python tools/build-offline.py AFTERBURN.html"""
import argparse
import base64
import json
import re
from pathlib import Path

DIST = Path(__file__).resolve().parents[1] / "dist"
MIME = {".png": "image/png", ".ttf": "font/ttf", ".woff": "font/woff", ".wav": "audio/wav", ".json": "application/json"}
IMAGES = ["terrain.png", "horizon.png", "bandits.png", "coast.png", "icon.png"]
FONTS = ["afterburn-grid.ttf", "afterburn-text.woff", "afterburn-text-bold.woff"]
OFFLINE_POLICY = (
    "default-src 'none'; script-src 'unsafe-inline' data:; style-src 'unsafe-inline'; "
    "img-src data: blob:; font-src data:; connect-src data:; base-uri 'none'; form-action 'none'"
)


def data_url(media_type, raw):
    return "data:" + media_type + ";base64," + base64.b64encode(raw).decode("ascii")


def replace_once(source, old, new):
    if source.count(old) != 1:
        raise ValueError("Expected exactly one occurrence of " + old)
    return source.replace(old, new)


def build():
    art = DIST / "art"
    active = [art / name for name in IMAGES + ["palette.json"]]
    active.extend(sorted((art / "voice").rglob("*.wav")))
    assets = {
        path.relative_to(DIST).as_posix(): data_url(MIME[path.suffix], path.read_bytes())
        for path in active
    }
    modules = {}
    for path in sorted(DIST.glob("*.js")):
        source = path.read_text(encoding="utf-8")
        # Bare import-map entries work from an embedded module even on file://.
        source = re.sub(r"""(\bfrom\s+['"])\./""", r"\1afterburn/", source)
        source = re.sub(r"(afterburn/[a-z0-9-]+\.js)\?v=[a-zA-Z0-9_.-]+", r"\1", source)
        modules["afterburn/" + path.name] = data_url("text/javascript", source.encode("utf-8"))

    css = (DIST / "style.css").read_text(encoding="utf-8")
    for name in FONTS:
        font = art / name
        css = replace_once(css, f"art/{name}", data_url(MIME[font.suffix], font.read_bytes()))
    page = (DIST / "index.html").read_text(encoding="utf-8")
    page = replace_once(page, '<head>', f'<head>\n<meta http-equiv="Content-Security-Policy" content="{OFFLINE_POLICY}">')
    page = re.sub(r'(style\.css|main\.js)\?v=[a-zA-Z0-9_.-]+', r"\1", page)
    page = re.sub(r'<link rel="preload"[^>]+>\s*', "", page)
    page = replace_once(page, 'href="art/icon.png"', 'href="' + assets["art/icon.png"] + '"')
    page = replace_once(page, '<link rel="stylesheet" href="style.css">', "<style>" + css + "</style>")
    page = re.sub(r'<link rel="stylesheet" href="deck\.css\?v=[a-zA-Z0-9_.-]+">', lambda _: "<style>"+(DIST/"deck.css").read_text()+"</style>", page)
    license_text = (art / "cozette-LICENSE.txt").read_text(encoding="utf-8")
    page = replace_once(page, '</head>', f'<script type="text/plain" id="pixel-font-license">\n{license_text}</script>\n</head>')
    compact = (",", ":")
    boot = "<script>globalThis.afterburnGameAssets=" + json.dumps(assets, separators=compact) + ";</script>\n"
    boot += '<script type="importmap">' + json.dumps({"imports": modules}, separators=compact) + "</script>\n"
    boot += '<script type="module">import "afterburn/main.js";</script>'
    return replace_once(page, '<script type="module" src="main.js"></script>', boot)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("output", type=Path)
    destination = parser.parse_args().output
    destination.write_text(build(), encoding="utf-8")
