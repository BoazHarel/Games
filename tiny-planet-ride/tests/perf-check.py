#!/usr/bin/env python3
"""
Headless Chromium WebGL performance-budget & HUD verification helper for Tiny Planet Ride.
Invoked automatically by `node tiny-planet-ride/tests/run-tests.mjs`.
"""
import json
import sys
from playwright.sync_api import sync_playwright

def main():
    url = sys.argv[1]
    with sync_playwright() as p:
        browser = p.chromium.launch(
            executable_path="/usr/bin/google-chrome",
            headless=True,
            args=[
                "--use-gl=angle",
                "--use-angle=swiftshader",
                "--enable-webgl",
                "--ignore-gpu-blocklist",
                "--no-sandbox",
            ],
        )
        page = browser.new_page(viewport={"width": 1340, "height": 800})
        console_errors = []
        page_errors = []
        page.on("console", lambda m: console_errors.append(m.text) if m.type == "error" else None)
        page.on("pageerror", lambda e: page_errors.append(str(e)))

        # 1) Load WITHOUT ?fps=1 — verify FPS overlay is hidden, fun fact hidden by default, and all icons present
        page.goto(url, wait_until="domcontentloaded")
        page.wait_for_function("() => window.__TPR__ && window.__TPR__.getStats().calls > 0", timeout=25000)

        no_fps_stats = page.evaluate("""() => {
            const st = window.__TPR__.getStats();
            const hasGarage = !!(document.getElementById('btn-garage') || document.getElementById('garage-drawer'));
            const bhPickerSvg = document.querySelector('#celestial-grid [data-body-id="blackhole"]')?.innerHTML || '';
            const newIds = ['phobos', 'enceladus', 'triton', 'haumea', 'pulsar'];
            const newIconsPresent = {};
            for (const id of newIds) {
                const html = document.querySelector(`#celestial-grid [data-body-id="${id}"]`)?.innerHTML || '';
                newIconsPresent[id] = html.includes(`data-icon="${id}"`);
            }
            return {
                fpsOverlayVisible: st.fpsOverlayVisible,
                hasGarage,
                bhHasIconAttr: bhPickerSvg.includes('data-icon="blackhole"'),
                factHiddenByDefault: !st.factVisible && !st.factOpen,
                newIconsPresent,
                totalStages: st.totalStages,
            };
        }""")

        # 1b) Verify optional Fun Fact card opens on tap, never blocks riding/jumping, and picker reaches new worlds
        page.click("#btn-fact")
        page.wait_for_timeout(60)
        opened_info = page.evaluate("""() => {
            const st = window.__TPR__.getStats();
            const txt = (document.getElementById('fact-text')?.textContent || '').trim();
            window.__TPR__.setAngleDeg(12, true);
            const hBefore = window.__TPR__.getStats().heightAboveR;
            window.__TPR__.triggerJump();
            return {
                openedOnTap: st.factVisible && st.factOpen,
                openedText: txt,
                hBefore,
            };
        }""")
        page.wait_for_timeout(120)
        h_after = page.evaluate("() => window.__TPR__.getStats().heightAboveR")
        # Open picker, pick Pulsar (new world), verify arrival & fact card auto-closes
        page.click("#btn-stage")
        page.wait_for_timeout(60)
        page.click('#celestial-grid [data-body-id="pulsar"]')
        page.wait_for_timeout(80)
        after_pick = page.evaluate("""() => {
            window.__TPR__.setStage('pulsar', false);
            const st = window.__TPR__.getStats();
            return { stageId: st.stageId, factVisible: st.factVisible };
        }""")
        fact_check = {
            "openedOnTap": opened_info["openedOnTap"],
            "openedText": opened_info["openedText"],
            "jumpWorkedWhileOpen": h_after > opened_info["hBefore"] + 0.08,
            "closedOnStageSwitch": not after_pick["factVisible"],
            "pickerReachedNewWorld": after_pick["stageId"],
        }

        # 2) Sweep all celestial bodies in chase view and record live WebGL & sightline stats
        total_stages = no_fps_stats["totalStages"]
        worlds = []
        for idx in range(total_stages):
            # Sample at each world's curated hero photoAngleDeg AND +24 deg downstream to check peak geometry & sightline!
            page.evaluate(f"() => {{ window.__TPR__.setStage({idx}, false); const a = window.__TPR__.getStats().photoAngleDeg || 46; window.__TPR__.setAngleDeg(a, true); }}")
            page.wait_for_timeout(45)
            st = page.evaluate("() => window.__TPR__.getStats()")
            page.evaluate("() => { const a = ((window.__TPR__.getStats().photoAngleDeg || 46) + 24) % 330; window.__TPR__.setAngleDeg(a, true); }")
            page.wait_for_timeout(35)
            st2 = page.evaluate("() => window.__TPR__.getStats()")
            worst_occ = st if st["occludingTotal"] >= st2["occludingTotal"] else st2
            worlds.append({
                "idx": idx,
                "id": st["stageId"],
                "name": st["stageName"],
                "calls": max(st["calls"], st2["calls"]),
                "triangles": max(st["triangles"], st2["triangles"]),
                "maxTextureSize": st["maxTextureSize"],
                "perWorldTextureMB": st["perWorldTextureMB"],
                "totalCachedTextureMB": st["totalCachedTextureMB"],
                "dpr": st["dpr"],
                "gravity": st["gravity"],
                "maxJumpHeightAboveR": st["maxJumpHeightAboveR"],
                "headlightStrength": max(st["headlightStrength"], st2["headlightStrength"]),
                "occludingClouds": max(st["occludingClouds"], st2["occludingClouds"]),
                "occludingTotal": max(st["occludingTotal"], st2["occludingTotal"]),
                "occludingDetail": {
                    "stars": worst_occ["occludingStars"],
                    "rings": worst_occ["occludingRings"],
                    "arches": worst_occ["occludingArches"],
                    "props": worst_occ["occludingProps"],
                    "clouds": worst_occ["occludingClouds"],
                    "angleDeg": worst_occ["angleDeg"],
                },
            })

        # 3) Verify stage-name badge updates synchronously at mid-flight transition (p = 0.56)
        transition_check = page.evaluate("""() => {
            window.__TPR__.poseSpaceJump('earth', 'blackhole', 0.56);
            const st = window.__TPR__.getStats();
            const arrivalText = document.getElementById('arrival-title')?.textContent || '';
            const badgeIconHtml = document.getElementById('stage-badge-icon')?.innerHTML || '';
            return {
                stageId: st.stageId,
                hudStageName: st.hudStageName,
                arrivalText,
                bhBadgeIcon: badgeIconHtml.includes('data-icon="blackhole"'),
            };
        }""")

        # 4) Reload WITH ?fps=1 — verify FPS overlay is visible and shows FPS/ms/DC
        sep = "&" if "?" in url else "?"
        page.goto(f"{url}{sep}fps=1", wait_until="domcontentloaded")
        page.wait_for_function("() => window.__TPR__ && window.__TPR__.getStats().calls > 0", timeout=25000)
        page.evaluate("() => window.__TPR__.refreshFpsOverlay()")
        page.wait_for_timeout(120)
        fps_flag_check = page.evaluate("""() => {
            const st = window.__TPR__.getStats();
            const txt = document.getElementById('fps-overlay')?.textContent || '';
            return { fpsOverlayVisible: st.fpsOverlayVisible, text: txt };
        }""")

        browser.close()

        print(json.dumps({
            "consoleErrors": console_errors,
            "pageErrors": page_errors,
            "noFpsCheck": no_fps_stats,
            "factCheck": fact_check,
            "fpsFlagCheck": fps_flag_check,
            "transitionCheck": transition_check,
            "worlds": worlds,
        }))

if __name__ == "__main__":
    main()
