/* Lightweight navigation for browser and installed PWA. No external router. */
let navigationReady = false;
let menuEntry = false;
let menuClosing = false;
let navigationAction = null;
let homeReloadPending = false;
let backLeaving = false;
const navState = (screen, drawer = false) => ({...history.state, bidmateNav: {screen, drawer}});
function resetHomeEntry() {
    const url = new URL(location.href);
    url.hash = "";
    history.replaceState(navState("home"), "", url);
}

function syncNavigationMenu() {
    const signedIn = !!profile;
    const canInstall = !$("installBtn").classList.contains("hidden");
    for (const id of ["menuProfile", "menuPreferences", "menuAccount", "logoutBtn"])
        $(id).classList.toggle("hidden", !signedIn);
    $("menuToggle").classList.toggle("hidden", !signedIn && !canInstall);
}

function updateSoundToggle() {
    $("soundBtn").textContent = sound ? "🔊 Sound on" : "🔇 Sound off";
    $("soundBtn").setAttribute("aria-pressed", String(sound));
}

function setBidMateTheme(value, persist = true) {
    const theme = value === "light" ? "light" : "dark";
    document.documentElement.dataset.theme = theme;
    if (persist) {
        try { localStorage.setItem("bidmate_theme", theme); } catch {}
    }
    $("lightTheme").setAttribute("aria-pressed", String(theme === "light"));
    $("darkTheme").setAttribute("aria-pressed", String(theme === "dark"));
    document.querySelector('meta[name="theme-color"]').content = theme === "light" ? "#ede7fc" : "#694be4";
}

function navigationEnterRoom() {
    if (!navigationReady) return;
    if (history.state?.bidmateNav?.screen !== "room")
        history.pushState(navState("room"), "");
    syncNavigationMenu();
}

function drawerExpanded(open) {
    for (const id of ["menuToggle", "arenaSettings"])
        $(id).setAttribute("aria-expanded", String(open));
    document.body.classList.toggle("drawer-open", open);
}

function openNavigationMenu() {
    if (menuClosing || $("sideMenu").open) return;
    if (!profile && $("installBtn").classList.contains("hidden")) return;
    history.pushState(navState(roomCode ? "room" : "home", true), "");
    menuEntry = true;
    $("sideMenu").showModal();
    drawerExpanded(true);
    $("menuClose").focus();
}

function hideDrawer() {
    if ($("sideMenu").open) $("sideMenu").close();
    drawerExpanded(false);
    const trigger = document.body.classList.contains("auction-active") ? $("arenaSettings") : $("menuToggle");
    if (!trigger.classList.contains("hidden")) trigger.focus({preventScroll:true});
}

function closeNavigationMenu(after = null) {
    if (menuClosing) return;
    if (!menuEntry) { hideDrawer(); after?.(); return; }
    menuClosing = true;
    navigationAction = after;
    hideDrawer();
    history.back();
}

function navigationReloadHome() {
    if (!navigationReady) { location.reload(); return; }
    hideDrawer();
    if (history.state?.bidmateNav?.screen === "room" && !history.state?.bidmateNav?.drawer) {
        homeReloadPending = true;
        history.back();
        // Fallback for a browser that cannot traverse this history entry.
        setTimeout(() => {
            if (!homeReloadPending) return;
            resetHomeEntry();
            location.reload();
        }, 500);
        return;
    }
    resetHomeEntry();
    location.reload();
}

async function navigateHome() {
    if (roomCode) {
        return leaveCurrentRoom("Leave this room and return home? Your existing wins and bids will be preserved.",
            state?.room?.status !== "finished");
    }
    if (joinBusy) { toast("Please wait for the invitation to finish joining."); return false; }
    if (pendingInvite || invalidInvite) $("cancelDirectInvite").click();
    window.scrollTo(0, 0);
    return true;
}

function initNavigation() {
    navigationReady = true;
    if ("scrollRestoration" in history) history.scrollRestoration = "manual";
    // A fresh or restored room always has a home entry beneath it.
    const stored = history.state?.bidmateNav;
    if (roomCode && stored?.screen === "room" && !stored.drawer) {
        // Reload retains the existing entry rather than stacking another.
    } else if (roomCode && stored?.screen === "room" && stored.drawer) {
        history.replaceState(navState("room"), "");
    } else {
        history.replaceState(navState("home"), "");
        if (roomCode) history.pushState(navState("room"), "");
    }
    setBidMateTheme(document.documentElement.dataset.theme, false);
    syncNavigationMenu();
    $("menuToggle").onclick = openNavigationMenu;
    $("arenaSettings").onclick = openNavigationMenu;
    $("menuClose").onclick = () => closeNavigationMenu();
    $("lightTheme").onclick = () => setBidMateTheme("light");
    $("darkTheme").onclick = () => setBidMateTheme("dark");
    $("sideMenu").addEventListener("cancel", e => { e.preventDefault(); closeNavigationMenu(); });
    $("sideMenu").addEventListener("click", e => {
        if (e.target !== $("sideMenu")) return;
        const r = $("sideMenu").getBoundingClientRect();
        if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)
            closeNavigationMenu();
    });
    // Close before opening the existing action's own dialog or prompt.
    $("sideMenu").addEventListener("click", e => {
        const button = e.target.closest("button");
        if (!button || !["teamStyleBtn","dashboardBtn","editOrganization","logoutBtn","audioSettings"].includes(button.id)) return;
        if (!menuEntry) return;
        e.preventDefault();
        e.stopPropagation();
        closeNavigationMenu(() => button.click());
    }, true);
    $("brandHome").addEventListener("click", e => {
        if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
        e.preventDefault();
        navigateHome();
    });

    // In-page section links are scrolling controls, not separate app screens.
    document.addEventListener("click", e => {
        const link = e.target.closest('a[href^="#"]');
        if (!link || e.defaultPrevented || e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
        const target = document.getElementById(link.getAttribute("href").slice(1));
        if (!target) return;
        e.preventDefault();
        target.scrollIntoView({block:"start", behavior:matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth"});
    });
    window.addEventListener("popstate", async e => {
        if (homeReloadPending) {
            homeReloadPending = false;
            resetHomeEntry();
            location.reload();
            return;
        }
        if (menuEntry || menuClosing) {
            menuEntry = false;
            menuClosing = false;
            hideDrawer();
            const action = navigationAction;
            navigationAction = null;
            if (e.state?.bidmateNav?.screen !== (roomCode ? "room" : "home"))
                history.replaceState(navState(roomCode ? "room" : "home"), "");
            action?.();
            return;
        }
        // Forward into a previously closed drawer should never resurrect a room.
        if (e.state?.bidmateNav?.drawer) {
            history.replaceState(navState(roomCode ? "room" : "home"), "");
            return;
        }
        if (!roomCode) {
            if (e.state?.bidmateNav?.screen === "room")
                history.replaceState(navState("home"), "");
            return;
        }
        if (e.state?.bidmateNav?.screen === "room" || backLeaving || leavingRoom) return;
        const otherDialog = Array.from(document.querySelectorAll("dialog[open]")).pop();
        if (otherDialog) {
            otherDialog.close();
            history.pushState(navState("room"), "");
            return;
        }
        backLeaving = true;
        try {
            const left = await navigateHome();
            if (!left && roomCode) history.pushState(navState("room"), "");
        } finally { backLeaving = false; }
    });
}
