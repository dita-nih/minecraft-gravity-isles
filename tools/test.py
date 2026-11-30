#!/usr/bin/env python3
"""Functional smoke test for GRAVITY ISLES.

The test does not start a server: run `node main.ts --port 8081` first.
It checks the title screen, JS errors, gravity flip, crystal pickup, losing and restart.

    python3 tools/test.py
    GAME_URL=http://localhost:8081 python3 tools/test.py
"""
from __future__ import annotations

import glob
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

passed: list[str] = []
failed: list[str] = []


def expect(name: str, ok: bool, detail: str = "") -> None:
    if ok:
        passed.append(name)
        print(f"PASS  {name}")
    else:
        failed.append(f"{name}{(': ' + detail) if detail else ''}")
        print(f"FAIL  {name}{(': ' + detail) if detail else ''}")


def find_chromium() -> str | None:
    """Prefer the explicitly installed browser, then any cached Playwright Chromium."""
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
        page = browser.new_page(viewport={"width": 960, "height": 540})
        errors: list[str] = []

        page.on("pageerror", lambda exc: errors.append("pageerror: " + str(exc)))
        page.on(
            "console",
            lambda msg: errors.append("console: " + msg.text) if msg.type == "error" else None,
        )

        # ---- title screen ------------------------------------------------
        page.goto(BASE + "/", wait_until="domcontentloaded", timeout=30000)
        page.wait_for_function("window.GAME && window.GAME.ready === true", timeout=30000)
        page.wait_for_timeout(1200)

        opening = page.evaluate(
            """() => ({
                titleVisible: !document.getElementById('title').classList.contains('hidden'),
                hudHidden: document.getElementById('hud').classList.contains('hidden'),
                canvasSized: (() => {
                    const c = document.getElementById('c');
                    return c.width > 0 && c.height > 0;
                })(),
                blocks: window.GAME.world.crystalBlocks.length,
                orbs: window.GAME.world.orbs.length,
                score: window.GAME.score,
            })"""
        )
        expect("title screen is visible on load", opening["titleVisible"])
        expect("HUD is hidden on the title screen", opening["hudHidden"])
        expect("WebGL canvas has a size", opening["canvasSized"])
        expect(
            "world has 12 crystal blocks + 8 floating orbs",
            opening["blocks"] == 12 and opening["orbs"] == 8,
            f"got {opening['blocks']} + {opening['orbs']}",
        )
        expect("fresh score is 0", opening["score"] == 0)

        # ---- gameplay ----------------------------------------------------
        page.goto(BASE + "/?auto=1&mode=game&low=1", wait_until="domcontentloaded", timeout=30000)
        page.wait_for_function("window.GAME && window.GAME.ready === true", timeout=30000)
        page.wait_for_timeout(1500)

        playing = page.evaluate(
            """() => ({
                titleHidden: document.getElementById('title').classList.contains('hidden'),
                hudVisible: !document.getElementById('hud').classList.contains('hidden'),
                playing: window.GAME.state.playing,
                y: window.GAME.player.pos.y,
            })"""
        )
        expect(
            "auto mode starts the game",
            playing["titleHidden"] and playing["hudVisible"] and playing["playing"],
        )
        expect("player starts above the island", playing["y"] > 5, f"y={playing['y']:.1f}")

        # ---- gravity flip ------------------------------------------------
        # `step` advances the same fixed-step physics the loop uses, so the result does not
        # depend on headless frame rate.
        flip = page.evaluate(
            """() => {
                const G = window.GAME;
                const y0 = G.player.pos.y;
                G.setGrav(-1);
                const after = G.step(1.2);
                return {
                    y0, y: after.y, gUp: after.gUp,
                    hud: document.getElementById('gravV').textContent,
                };
            }"""
        )
        expect("E gravity flip changes gravity", flip["gUp"] == -1)
        expect(
            "flipping gravity makes the player rise",
            flip["y"] > flip["y0"] + 2.5,
            f"y {flip['y0']:.1f} -> {flip['y']:.1f}",
        )
        expect("HUD shows FLIPPED", "FLIPPED" in flip["hud"], flip["hud"])

        # ---- crystal pickup ----------------------------------------------
        before = page.evaluate("() => ({score: window.GAME.score, collected: window.GAME.collected})")
        orb = page.evaluate(
            "() => { const o = window.GAME.orbs().find(o => !o.taken); return {x: o.x, y: o.y, z: o.z}; }"
        )
        page.evaluate(
            "(o) => { window.GAME.teleport(o.x, o.y, o.z); window.GAME.step(0.35); }",
            orb,
        )
        afterOrb = page.evaluate("() => ({score: window.GAME.score, collected: window.GAME.collected})")
        expect(
            "touching a floating orb collects a crystal",
            afterOrb["collected"] > before["collected"] and afterOrb["score"] >= before["score"] + 10,
            f"{before} -> {afterOrb}",
        )

        page.evaluate("() => window.GAME.collect()")
        direct = page.evaluate("() => ({score: window.GAME.score, collected: window.GAME.collected})")
        expect(
            "awarding a crystal adds +10 score and increments the count",
            direct["collected"] == afterOrb["collected"] + 1
            and direct["score"] == afterOrb["score"] + 10,
            f"{afterOrb} -> {direct}",
        )
        expect(
            "crystal counter is on the HUD",
            page.evaluate("() => document.getElementById('crys').textContent.includes('/')"),
        )

        # ---- lose and restart --------------------------------------------
        lost = page.evaluate(
            """() => {
                const G = window.GAME;
                G.teleport(32, -40, 32);
                G.step(0.2);
                return {
                    visible: !document.getElementById('lose').classList.contains('hidden'),
                    over: G.state.over,
                };
            }"""
        )
        expect("falling out of the world opens the lose screen", lost["visible"] and lost["over"])

        restarted = page.evaluate(
            """() => {
                window.GAME.reset();
                window.GAME.step(0.05);
                return {
                    loseHidden: document.getElementById('lose').classList.contains('hidden'),
                    score: window.GAME.score,
                    collected: window.GAME.collected,
                    gUp: window.GAME.player.gUp,
                    crystals: window.GAME.world.crystalBlocks.length,
                };
            }"""
        )
        expect(
            "restart hides the lose screen and resets the run",
            restarted["loseHidden"] and restarted["score"] == 0 and restarted["collected"] == 0,
        )
        expect(
            "restart restores normal gravity and the full world",
            restarted["gUp"] == 1 and restarted["crystals"] == 12,
        )

        expect("no JS errors", not errors, "; ".join(errors[:4]))
        browser.close()

    print()
    print(f"{len(passed)} passed, {len(failed)} failed")
    if failed:
        print("FAILURES:")
        for item in failed:
            print("  -", item)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
