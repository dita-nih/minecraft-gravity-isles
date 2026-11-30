#!/usr/bin/env python3
"""Diagnose a running GRAVITY ISLES page: WebGL, world counts, readiness and JS errors.

    node main.ts --port 8081
    python3 tools/probe.py
"""
from __future__ import annotations

import glob
import json
import os
import sys
from pathlib import Path

from playwright.sync_api import sync_playwright

BASE = os.environ.get("GAME_URL", "http://localhost:8081").rstrip("/")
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


def main() -> int:
    chromium = find_chromium()
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=chromium, args=LAUNCH_ARGS)
        page = browser.new_page(viewport={"width": 1280, "height": 720})
        errors: list[str] = []
        page.on("pageerror", lambda exc: errors.append("pageerror: " + str(exc)))
        page.on(
            "console",
            lambda msg: errors.append("console: " + msg.text) if msg.type == "error" else None,
        )

        page.goto(BASE + "/?auto=1&mode=game&low=1", wait_until="domcontentloaded", timeout=30000)
        page.wait_for_function("window.GAME && window.GAME.ready === true", timeout=30000)
        page.wait_for_timeout(1500)

        info = page.evaluate(
            """() => {
                const c = document.getElementById('c');
                const gl = c.getContext('webgl2') || c.getContext('webgl');
                const ext = gl && gl.getExtension('WEBGL_debug_renderer_info');
                return {
                    webgl: !!gl,
                    renderer: ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : 'unknown',
                    canvas: [c.width, c.height],
                    gameReady: !!window.GAME,
                    playing: window.GAME.state.playing,
                    score: window.GAME.score,
                    collected: window.GAME.collected,
                    crystalBlocks: window.GAME.world.crystalBlocks.length,
                    orbs: window.GAME.world.orbs.length,
                    player: {
                        x: +window.GAME.player.pos.x.toFixed(2),
                        y: +window.GAME.player.pos.y.toFixed(2),
                        z: +window.GAME.player.pos.z.toFixed(2),
                        gUp: window.GAME.player.gUp,
                    },
                    titleHidden: document.getElementById('title').classList.contains('hidden'),
                };
            }"""
        )
        print(json.dumps(info, indent=2))
        print("JS errors:", errors if errors else "none")

        page.screenshot(path="/tmp/gravity-isles-probe.png", timeout=120000)
        print("wrote /tmp/gravity-isles-probe.png")
        browser.close()

    return 1 if errors or not info["gameReady"] else 0


if __name__ == "__main__":
    sys.exit(main())
