/* Loaded after existing account, room and audio modules. */
(function () {
    $("helpBtn").onclick = $("arenaHelp").onclick = () => $("helpDialog").showModal();
    $("closeHelp").onclick = () => $("helpDialog").close();
    for (const id of ["readinessNotice","rematchNotice"]) {
        $(id).addEventListener("cancel", event => event.preventDefault());
    }
    // Existing dialog actions remain available after network errors.
    document.addEventListener("close", queuePendingDialog, true);
    $("popupAccept").onclick = () => rematchAction("/respond", "&accept=true");
    $("popupDecline").onclick = () => rematchAction("/respond", "&accept=false");
    $("reactionBar").addEventListener("click", event => {
        const button = event.target.closest("[data-reaction]");
        if (button) sendReaction(button.dataset.reaction);
    });
    $("home").querySelector(".home-jump").addEventListener("click", event => {
        const link = event.target.closest("a");
        if (!link || !matchMedia("(max-width: 720px)").matches) return;
        event.preventDefault();
        setHomePanel(link.hash === "#join-room" ? "join" : "create");
    });
    setHomePanel(pendingInvite ? "join" : "create");
    setInterval(paintStartCountdown, 100);
    $("lobbyPlayersBtn").onclick = () => {
        const sidebar = $("roomSidebar");
        sidebar.focus({preventScroll:true});
        sidebar.scrollIntoView({
            behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
            block: "start"
        });
    };

    // Replay after 15 minutes away, without replaying on ordinary refresh.
    const splash = $("introSplash");
    const idleLimit = 15 * 60 * 1000;
    const activityKey = "last_raise_last_active_v2";
    let hiddenSince = null;
    let introAudio = null;
    let introTimer = null;

    function readActivity() {
        try { return Number(localStorage.getItem(activityKey)) || 0; }
        catch { return 0; }
    }

    function rememberActivity(time = Date.now()) {
        try { localStorage.setItem(activityKey, String(time)); }
        catch {}
    }

    function finishIntro() {
        clearTimeout(introTimer);
        introTimer = null;
        splash.classList.add("hidden");
        splash.classList.remove("intro-playing");
        if (introAudio) introAudio.pause();
        introAudio = null;
    }

    function playIntro() {
        // Never obscure a room when rejoining or during live gameplay.
        if (document.hidden || roomCode || introTimer !== null ||
            matchMedia("(prefers-reduced-motion: reduce)").matches) return;
        splash.classList.remove("hidden");
        splash.classList.add("intro-playing");
        try {
            if (sound && audioPrefs.feedback && Number(audioPrefs.volume) > 0) {
                introAudio = new Audio("/static/last-raise-intro.mp3");
                introAudio.volume = Math.max(0, Math.min(1, Number(audioPrefs.volume) / 100)) * .8;
                introAudio.play().catch(() => {});
            }
        } catch {}
        introTimer = setTimeout(finishIntro, 3200);
    }

    function resumeIntro() {
        const now = Date.now();
        const previous = hiddenSince ?? readActivity();
        hiddenSince = null;
        rememberActivity(now);
        if (!previous || now - previous >= idleLimit) playIntro();
    }

    splash.addEventListener("pointerdown", () => {
        if (introAudio?.paused && introAudio.currentTime < 0.1)
            introAudio.play().catch(() => {});
    });

    document.addEventListener("visibilitychange", () => {
        if (document.hidden) {
            hiddenSince = Date.now();
            rememberActivity(hiddenSince);
            if (introTimer !== null) finishIntro();
        } else {
            resumeIntro();
        }
    });

    window.addEventListener("pagehide", () => {
        hiddenSince ??= Date.now();
        rememberActivity(hiddenSince);
        if (introTimer !== null) finishIntro();
    });

    window.addEventListener("pageshow", event => {
        if (event.persisted && !document.hidden) resumeIntro();
    });

    // Lightweight fallback for mobile OS termination without a pagehide event.
    setInterval(() => {
        if (!document.hidden) rememberActivity();
    }, 30000);

    if (!document.hidden) resumeIntro();
})();
