"""Optional browser checks for Last Raise additions on a disposable local server."""
import os
import sys
from playwright.sync_api import sync_playwright, expect

base = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:8000"
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv("BIDMATE_CHROMIUM"), args=["--no-sandbox"])
    host_context = browser.new_context(viewport={"width":1366,"height":768}, permissions=["clipboard-read","clipboard-write"])
    guest_context = browser.new_context(viewport={"width":390,"height":844}, is_mobile=True, has_touch=True)
    host, guest = host_context.new_page(), guest_context.new_page()
    errors = []
    for page, name in ((host,"Shameem"),(guest,"Naveen")):
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.route("https://**/*", lambda route: route.abort())
        page.goto(base)
        expect(page.locator("#introSplash")).to_be_hidden(timeout=6000)
        expect(page.locator("#authPanel")).to_be_visible()
        page.locator("#profileName").fill(name)
        page.locator("#authSubmit").click()
        expect(page.locator("#home")).to_be_visible()
        assert page.evaluate("document.documentElement.scrollHeight <= innerHeight + 1")
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth + 1")
        page.locator("#helpBtn").click()
        expect(page.locator("#helpDialog")).to_be_visible()
        page.locator("#closeHelp").click()
    host.locator("#createForm .primary").click()
    expect(host.locator("#game")).to_be_visible()
    host.wait_for_function("state && state.room")
    code = host.locator("#roomCode").inner_text()
    host.locator("#shareInvite").click()
    expect(host.locator("#inviteDialog")).to_be_visible()
    host.locator("#copyInviteLink").click()
    expect(host.locator("#inviteDialog")).to_be_hidden()
    guest.locator(".home-join-link").click()
    expect(guest.locator("#join-room")).to_be_visible()
    guest.locator("#joinCode").fill(code)
    guest.locator("#joinSubmit").click()
    expect(guest.locator("#game")).to_be_visible()
    guest.wait_for_function("state && state.room")
    h_session = host.evaluate("JSON.parse(localStorage.getItem('bidmate_session'))")
    h = {"Authorization":"Bearer "+h_session["token"]}
    path = base + "/api/rooms/" + code
    api=host_context.request
    assert api.post(path+"/items",headers=h,data={"name":"Prize","min_bid":100}).ok
    host.locator("#requestReady").click()
    expect(guest.locator("#readinessNotice")).to_be_visible(timeout=12000)
    guest.locator("#needTime").click()
    expect(guest.locator("#readinessNotice")).to_be_hidden()
    expect(host.locator("#players")).to_contain_text("Needs more time")
    host.locator("#requestReady").click()
    expect(guest.locator("#readinessNotice")).to_be_visible(timeout=12000)
    guest.locator("#finishNow").click()
    expect(guest.locator("#readinessNotice")).to_be_hidden()
    host.locator("#readyBtn").click()
    expect(host.locator("#startBtn")).to_be_enabled()
    host.locator("#startBtn").click()
    for page in (host, guest):
        expect(page.locator("#startOverlay")).to_be_visible(timeout=12000)
        expect(page.locator("#bidBtn")).to_be_disabled()
    for page in (host, guest):
        expect(page.locator("#startOverlay")).to_be_hidden(timeout=12000)
    expect(host.locator("#bidBtn")).to_be_enabled()
    expect(host.locator("#reactionBar")).to_be_visible()
    host.locator('[data-reaction="🔥"]').click()
    expect(guest.locator("#reactionLayer")).to_contain_text("🔥")
    expect(guest.locator("#reactionLayer")).to_be_empty(timeout=5000)
    host.once("dialog", lambda dialog: dialog.accept())
    host.locator("#endAuctionBtn").click()
    expect(guest.locator("#resultsPanel")).to_be_visible(timeout=12000)
    guest.locator("#rematchRequest").click()
    expect(host.locator("#rematchNotice")).to_be_visible(timeout=12000)
    host.locator("#popupAccept").click()
    expect(host.locator("#rematchNotice")).to_be_hidden()
    expect(host.locator("#rematchBtn")).to_be_enabled()
    host.once("dialog", lambda dialog: dialog.accept())
    host.locator("#rematchBtn").click()
    expect(guest.locator("#lobbyPanel")).to_be_visible(timeout=12000)
    assert not errors, errors
    browser.close()
    print("PASS: desktop/mobile home, guide, invite copy, readiness overlay, countdown, live reactions, guest-requested rematch")
