"""Optional Chromium UI regression. Install playwright and its Chromium first.
Run against a disposable local server, not the live production database.
Usage: python scripts/smoke_navigation.py http://127.0.0.1:8000
"""
import os
import sys
from playwright.sync_api import sync_playwright, expect

base = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:8000"

with sync_playwright() as pw:
    executable = os.getenv("BIDMATE_CHROMIUM")
    browser = pw.chromium.launch(executable_path=executable, args=["--no-sandbox"])
    for width, height in [(1366, 768), (360, 740)]:
        context = browser.new_context(viewport={"width":width,"height":height}, is_mobile=width<500, has_touch=width<500)
        page = context.new_page()
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        # Keep the test offline except for its own localhost app.
        page.route("https://**/*", lambda route: route.abort())
        page.goto(base)
        expect(page.locator("#authPanel")).to_be_visible()
        expect(page.locator("#soundBtn")).to_be_hidden()
        expect(page.locator("footer")).to_contain_text("© 2027")
        expect(page.locator("#soundBtn")).to_have_attribute("aria-pressed","true")
        expect(page.locator("#introSplash")).to_be_hidden(timeout=6000)
        page.locator("#profileName").fill("Navigation host")
        page.locator("#authSubmit").click()
        expect(page.locator("#home")).to_be_visible()
        def menu(trigger="#menuToggle"):
            page.locator(trigger).click()
            expect(page.locator("#sideMenu")).to_be_visible()
        def back():
            page.evaluate("history.back()")
        def no_horizontal_scroll():
            assert page.evaluate("document.documentElement.scrollWidth <= innerWidth + 1")
        no_horizontal_scroll()
        menu()
        page.locator("#lightTheme").click()
        expect(page.locator("html")).to_have_attribute("data-theme","light")
        page.locator("#soundBtn").click()
        expect(page.locator("#soundBtn")).to_have_attribute("aria-pressed","false")
        back()
        expect(page.locator("#sideMenu")).to_be_hidden()
        page.reload()
        expect(page.locator("#home")).to_be_visible()
        expect(page.locator("html")).to_have_attribute("data-theme","light")
        menu()
        expect(page.locator("#soundBtn")).to_have_attribute("aria-pressed","false")
        page.locator("#darkTheme").click()
        page.locator("#audioSettings").click()
        expect(page.locator(".audio-dialog")).to_be_visible()
        page.locator("#audioClose").click()
        menu()
        page.locator("#dashboardBtn").click()
        expect(page.locator("#dashboardPanel")).to_be_visible()
        page.locator("#closeDashboard").click()
        page.locator("#createForm button[type=submit], #createForm button.primary").click()
        expect(page.locator("#game")).to_be_visible()
        page.wait_for_function("state && state.room")
        session = page.evaluate("JSON.parse(localStorage.getItem('bidmate_session'))")
        code = session["roomCode"]
        path = base + "/api/rooms/" + code
        api = context.request
        friend = api.post(path+"/join", data={"name":"Navigation friend"}).json()
        h = {"Authorization":"Bearer "+session["token"], "X-Last-Raise-Client":page.evaluate("sessionClient")}
        j = {"Authorization":"Bearer "+friend["token"]}
        assert api.post(path+"/items", headers=h, data={"name":"Test prize","min_bid":100}).ok
        for headers in (h,j):
            assert api.post(path+"/ready?value=true", headers=headers).ok
        assert api.post(path+"/start", headers=h).ok
        expect(page.locator("body")).to_have_class("auction-active", timeout=12000)
        expect(page.locator("#startOverlay")).to_be_hidden(timeout=10000)
        no_horizontal_scroll()
        menu("#arenaSettings")
        back()
        expect(page.locator("#sideMenu")).to_be_hidden()
        back()
        expect(page.locator("#appDialog")).to_be_visible()
        page.locator("#appDialogCancel").click()
        expect(page.locator("#game")).to_be_visible()
        page.wait_for_function("history.state.bidmateNav.screen === 'room'")
        page.locator("#endAuctionBtn").click()
        expect(page.locator("#appDialog")).to_be_visible()
        page.locator("#appDialogConfirm").click()
        expect(page.locator("#resultsPanel")).to_be_visible(timeout=12000)
        if width<500:
            back()
        else:
            page.locator("#brandHome").click()
        expect(page.locator("#home")).to_be_visible(timeout=12000)
        assert page.evaluate("localStorage.getItem('bidmate_session') === null")
        assert not errors, errors
        no_horizontal_scroll()
        menu()
        page.locator("#logoutBtn").click()
        expect(page.locator("#appDialog")).to_be_visible()
        page.locator("#appDialogConfirm").click()
        expect(page.locator("#authPanel")).to_be_visible()
        assert not errors, errors
        print(f"PASS: {width}x{height} guest, drawer, preferences, reload, audio/history, play, cancel Back, results to home, sign out")
        context.close()
    browser.close()
