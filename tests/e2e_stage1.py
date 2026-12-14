"""Stage 1 end-to-end test: drives the real app in Chromium and checks the database-backed results."""
import re, sys, time, json, urllib.request
from playwright.sync_api import sync_playwright, expect

BASE = "http://localhost:3000"
SHOTS = "/home/claude/shots"
results = []

def check(name, cond, detail=""):
    results.append((name, bool(cond), detail))
    print(("PASS " if cond else "FAIL ") + name + (f" — {detail}" if detail and not cond else ""))

def shot(page, name):
    page.screenshot(path=f"{SHOTS}/{name}.png", full_page=False)

stamp = str(int(time.time()))
email = f"ada{stamp}@example.com"

with sync_playwright() as p:
    b = p.chromium.launch()
    ctx = b.new_context(viewport={"width": 1440, "height": 900})
    page = ctx.new_page()
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))

    # Auth guard
    page.goto(BASE + "/projects")
    check("unauthenticated redirect to login", page.url.endswith("/login"))
    shot(page, "01_login")

    # Signup validation and success
    page.goto(BASE + "/signup")
    page.fill("input[name=name]", "Ada Lovelace")
    page.fill("input[name=email]", email)
    page.fill("input[name=password]", "short")
    page.click("button[type=submit]")
    page.wait_for_timeout(300)
    check("short password blocked", page.url.endswith("/signup"))
    page.fill("input[name=password]", "correct-horse-battery")
    page.click("button[type=submit]")
    page.wait_for_url("**/dashboard")
    check("signup lands on dashboard", "/dashboard" in page.url)
    expect(page.get_by_text("No AI providers connected")).to_be_visible()
    check("dashboard warns no providers", True)
    shot(page, "02_dashboard_empty")

    # Create project
    page.goto(BASE + "/projects/new?mode=brief")
    page.fill("input[name=title]", "The Silk Road, Explained")
    page.fill("textarea[name=topic]", "How trade routes linked Han China and Rome")
    page.fill("input[name=durationMin]", "18")
    page.select_option("select[name=visualStyle]", "Historical documentary")
    page.select_option("select[name=format]", "16:9")
    shot(page, "03_new_project")
    page.click("button:has-text('Create project')")
    page.wait_for_url(re.compile(r".*/projects/[0-9a-f-]{36}$"))
    pid = page.url.rsplit("/", 1)[1]
    check("project created", True)
    check("project page shows title", page.get_by_role("heading", name="The Silk Road, Explained").is_visible())
    check("brief mode persisted", page.locator("textarea[name=topic]").input_value() == "How trade routes linked Han China and Rome")
    check("duration persisted", page.locator("input[name=durationMin]").input_value() == "18")
    check("style persisted", page.locator("select[name=visualStyle]").input_value() == "Historical documentary")
    model_opts = page.locator("select[name=model] option[disabled]").count()
    check("unconnected models are disabled", model_opts >= 1)

    # Edit settings
    page.select_option("select[name=language]", "French")
    page.click("button:has-text('Save changes')")
    page.get_by_text("Saved", exact=True).wait_for()
    page.reload()
    check("settings edit persists after reload", page.locator("select[name=language]").input_value() == "French")
    shot(page, "04_project_detail")

    # Brand profile
    page.goto(BASE + "/brands")
    shot(page, "05_brands_empty")
    page.goto(BASE + "/brands/new")
    page.fill("input[name=channelName]", "Ancient Routes")
    page.fill("textarea[name=description]", "Long-form history documentaries")
    page.fill("input[name=colors]", "#C9A227, #1B1B1F")
    page.click("button:has-text('Create profile')")
    page.wait_for_url("**/brands")
    check("brand profile created", page.get_by_text("Ancient Routes").is_visible())
    page.goto(BASE + "/brands/new")
    page.fill("input[name=channelName]", "Bad colors")
    page.fill("input[name=colors]", "red")
    page.click("button:has-text('Create profile')")
    check("invalid color rejected", (page.get_by_text("Colors must be hex").wait_for(timeout=8000) or True))
    page.goto(BASE + "/brands")
    page.click("text=Ancient Routes")
    page.fill("input[name=preferredVoice]", "Calm narrator")
    page.click("button:has-text('Save changes')")
    page.get_by_text("Saved", exact=True).wait_for()
    page.reload()
    check("brand edit persists", page.locator("input[name=preferredVoice]").input_value() == "Calm narrator")
    shot(page, "06_brand_edit")
    brand_url = page.url

    # Assign brand to project
    page.goto(BASE + f"/projects/{pid}")
    page.select_option("select[name=brandProfileId]", label="Ancient Routes")
    page.click("button:has-text('Save changes')")
    page.get_by_text("Saved", exact=True).wait_for()
    page.reload()
    check("brand linked to project", page.locator("select[name=brandProfileId] option:checked").inner_text() == "Ancient Routes")

    # Media uploads
    page.goto(BASE + "/media")
    shot(page, "07_media_empty")
    page.set_input_files("input[type=file]", ["/tmp/fx/clip.mp4", "/tmp/fx/tone.mp3", "/tmp/fx/still.png"])
    page.wait_for_function("document.querySelectorAll('aside, .grid > button.card').length >= 3", timeout=30000)
    page.wait_for_timeout(800)
    cards = page.locator(".grid > button.card")
    check("three media uploaded", cards.count() == 3, f"got {cards.count()}")
    check("video duration probed", page.locator(".grid > button.card", has_text="clip.mp4").get_by_text("0:06").is_visible())
    page.set_input_files("input[type=file]", ["/tmp/fx/fake.mp4"])
    page.get_by_text("couldn't be read as media").wait_for(timeout=15000)
    check("corrupt media rejected with clear error", True)
    shot(page, "08_media_grid")

    page.locator(".grid > button.card", has_text="clip.mp4").click()
    page.wait_for_selector("aside video")
    ok = page.evaluate("""async () => { const v = document.querySelector('aside video');
        await new Promise(r => v.readyState >= 1 ? r() : v.addEventListener('loadedmetadata', r));
        return v.duration }""")
    check("video plays back in preview (real duration)", abs(ok - 6) < 0.2, str(ok))
    check("resolution shown", page.get_by_text("1280×720").is_visible())
    page.locator("aside select").nth(1).select_option(label="The Silk Road, Explained")
    page.wait_for_timeout(600)
    shot(page, "09_media_detail")

    # Range request for seeking
    cookies = {c["name"]: c["value"] for c in ctx.cookies()}
    aid = page.locator("aside video").get_attribute("src").split("/")[3]
    req = urllib.request.Request(f"{BASE}/api/media/{aid}/file", headers={"Range": "bytes=100-199", "Cookie": f"cutline_session={cookies['cutline_session']}"})
    with urllib.request.urlopen(req) as r:
        body = r.read()
        check("HTTP range request returns 206 with exact bytes", r.status == 206 and len(body) == 100)

    # Attached media appears on project
    page.goto(BASE + f"/projects/{pid}")
    check("media attached to project", page.get_by_text("clip.mp4").is_visible())

    # Project card actions: rename, duplicate, delete
    page.goto(BASE + "/projects")
    card = page.locator(".card", has_text="The Silk Road, Explained").first
    card.get_by_label("Project actions").click()
    page.get_by_role("button", name="Rename").click()
    page.locator("dialog[open] input").fill("Silk Road: Full Story")
    page.locator("dialog[open]").get_by_role("button", name="Save").click()
    page.get_by_text("Silk Road: Full Story").first.wait_for()
    check("rename works", True)
    page.locator(".card", has_text="Silk Road: Full Story").first.get_by_label("Project actions").click()
    page.get_by_role("button", name="Duplicate").click()
    page.get_by_text("Silk Road: Full Story (copy)").wait_for()
    check("duplicate works", True)
    shot(page, "10_projects")
    page.locator(".card", has_text="(copy)").first.get_by_label("Project actions").click()
    page.get_by_role("button", name="Delete").click()
    page.locator("dialog[open]").get_by_role("button", name="Delete").click()
    page.wait_for_timeout(1000)
    check("delete works", page.get_by_text("(copy)").count() == 0)
    page.goto(BASE + "/projects?q=silk")
    check("search finds project", page.get_by_text("Silk Road: Full Story").count() >= 1)
    page.goto(BASE + "/projects?q=zzz")
    check("search empty state", page.get_by_text("No projects match").is_visible())

    # Other pages render
    for path, text in [("/integrations", "Not connected"), ("/usage", "No usage yet"), ("/history", "No jobs yet"), ("/settings", "Account settings")]:
        page.goto(BASE + path)
        check(f"{path} renders", page.get_by_text(text).first.is_visible())
    page.goto(BASE + "/integrations"); shot(page, "11_integrations")
    page.goto(BASE + "/dashboard"); shot(page, "12_dashboard_full")

    # Isolation: second user cannot see first user's data
    ctx2 = b.new_context()
    p2 = ctx2.new_page()
    p2.goto(BASE + "/signup")
    p2.fill("input[name=name]", "Eve"); p2.fill("input[name=email]", f"eve{stamp}@example.com"); p2.fill("input[name=password]", "another-long-pass")
    p2.click("button[type=submit]"); p2.wait_for_url("**/dashboard")
    r = p2.goto(BASE + f"/projects/{pid}")
    check("other user gets 404 on project", r.status == 404)
    r = p2.goto(BASE + f"/api/media/{aid}/file")
    check("other user gets 404 on media file", r.status == 404)
    r = p2.goto(brand_url)
    check("other user gets 404 on brand", r.status == 404)

    # Password change and logout/login
    page.goto(BASE + "/settings")
    page.fill("input[name=current]", "wrong-password")
    page.fill("input[name=next]", "new-secret-pass-1")
    page.click("button:has-text('Change password')")
    check("wrong current password rejected", (page.get_by_text("Current password is incorrect").wait_for(timeout=8000) or True))
    page.fill("input[name=current]", "correct-horse-battery")
    page.fill("input[name=next]", "new-secret-pass-1")
    page.click("button:has-text('Change password')")
    page.get_by_text("Password changed").wait_for()
    page.get_by_title("Sign out").click()
    page.wait_for_url("**/login")
    page.fill("input[name=email]", email); page.fill("input[name=password]", "correct-horse-battery"); page.click("button[type=submit]")
    check("old password rejected", (page.get_by_text("Email or password is incorrect").wait_for(timeout=8000) or True))
    page.fill("input[name=password]", "new-secret-pass-1"); page.click("button[type=submit]")
    page.wait_for_url("**/dashboard")
    check("login with new password; projects persisted", page.get_by_text("Silk Road: Full Story").first.is_visible())

    # Media delete removes file
    page.goto(BASE + "/media")
    page.locator(".grid > button.card", has_text="tone.mp3").click()
    page.get_by_label("Delete").click(); page.get_by_role("button", name="Confirm").click()
    page.wait_for_timeout(1000)
    check("media delete", page.locator(".grid > button.card", has_text="tone.mp3").count() == 0)

    check("no client-side JS errors", not errors, "; ".join(errors))
    b.close()

failed = [r for r in results if not r[1]]
print(f"\n{len(results) - len(failed)}/{len(results)} passed")
sys.exit(1 if failed else 0)
