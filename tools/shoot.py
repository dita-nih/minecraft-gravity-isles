#!/usr/bin/env python3
"""Take the four GRAVITY ISLES screenshots from the running game.

    node main.ts --port 8081
    python3 tools/shoot.py

Every image is a real 1280x720 capture of game/index.html. PNGs are palette-quantized
until they fit the dossier cap of 262144 bytes each.
"""
from __future__ import annotations

import glob
import io
import os
import sys
from pathlib import Path

from PIL import Image
from playwright.sync_api import sync_playwright

BASE = os.environ.get("GAME_URL", "http://localhost:8081").rstrip("/")
ROOT = Path(__file__).resolve().parent.parent
SHOTS_DIR = ROOT / "screenshots"
MAX_BYTES = 262144
WIDTH, HEIGHT = 1280, 720

SHOTS = [
    ("01-title.png", "/?still=1"),
    ("02-gameplay.png", "/?auto=1&mode=game&still=1"),
    ("03-gravity-flip.png", "/?auto=1&mode=flip&still=1"),
    ("04-mining.png", "/?auto=1&mode=mine&still=1"),
]

DEFAULT_CHROME = "/home/hatch/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome"
LAUNCH_ARGS = [
    "--use-gl=angle",
    "--use-angle=swiftshader",
    "--enable-unsafe-swiftshader",
    "--no-sandbox",
    "--disable-dev-shm-usage",
    "--disable-gpu-sandbox",
]


def find_chromium() -> str | None:
    for candidate in (os.environ.get("CHROME_PATH"), DEFAULT_CHROME):
        if candidate and Path(candidate).exists():
            return candidate
    root = Path.home() / ".cache" / "ms-playwright"
    for pattern in (
        "chromium-*/chrome-linux64/chrome",
        "chromium-*/chrome-linux/chrome",
        "chromium_headless_shell-*/chrome-headless-shell-linux64/chrome-headless-shell",
    ):
        hits = sorted(glob.glob(str(root / pattern)))
        if hits:
            return hits[-1]
    return None


def pack_png(image: Image.Image) -> bytes:
    """Quantize to the largest palette that still fits the per-image cap."""
    rgb = image.convert("RGB")
    for colors in (256, 192, 128, 96, 64, 48):
        quantized = rgb.quantize(
            colors=colors,
            method=Image.Quantize.MEDIANCUT,
            dither=Image.Dither.NONE,
        )
        buffer = io.BytesIO()
        quantized.save(buffer, format="PNG", optimize=True)
        if buffer.tell() <= MAX_BYTES:
            return buffer.getvalue()
    raise RuntimeError("could not fit the screenshot under 262144 bytes as a PNG")


def main() -> int:
    SHOTS_DIR.mkdir(parents=True, exist_ok=True)
    chromium = find_chromium()
    failures: list[str] = []

    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=chromium, args=LAUNCH_ARGS)
        page = browser.new_page(viewport={"width": WIDTH, "height": HEIGHT}, device_scale_factor=1)
        errors: list[str] = []
        page.on("pageerror", lambda exc: errors.append("pageerror: " + str(exc)))
        page.on(
            "console",
            lambda msg: errors.append("console: " + msg.text) if msg.type == "error" else None,
        )

        for name, query in SHOTS:
            page.goto(BASE + query, wait_until="domcontentloaded", timeout=30000)
            page.wait_for_function("window.__SHOT_READY === true", timeout=120000)
            page.wait_for_timeout(400)
            raw = page.screenshot(type="png", timeout=180000)
            image = Image.open(io.BytesIO(raw))
            if image.size != (WIDTH, HEIGHT):
                failures.append(f"{name}: rendered {image.size}, expected {(WIDTH, HEIGHT)}")

            data = pack_png(image)
            (SHOTS_DIR / name).write_bytes(data)
            print(f"{name}: {WIDTH}x{HEIGHT}, {len(data):,} bytes ({len(data) / 1024:.1f} KiB)")
            if len(data) > MAX_BYTES:
                failures.append(f"{name}: {len(data)} bytes is over {MAX_BYTES}")

        if errors:
            failures.append("JS errors: " + "; ".join(errors[:4]))
            print("JS errors:", errors[:4])
        else:
            print("JS errors: none")
        browser.close()

    if failures:
        print("\nFAILURES:")
        for failure in failures:
            print("  -", failure)
        return 1
    print("\nAll 4 screenshots are under the 262144-byte dossier cap.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
