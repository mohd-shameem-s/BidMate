let profile = null;

let token = null,
    busy = false,
    endingAuction = false,
    connected = false,
    roomCode = null,
    playerId = null,
    state = null,
    socket = null,
    toastTimer = null,
    previousPasses = new Set(),
    passModalTimer = null;

const $ = id => document.getElementById(id);

// Each active screen holds its own credential. The Web Lock prevents a
// second tab (including duplicated tabs) from reusing the saved credential.
const SCREEN_KEY = "last_raise_active_screen";
let sessionClient = "", sessionBlocked = false, restoringRoom = false;
function readStored(key, storage = localStorage) {
    try { return storage.getItem(key); } catch { return null; }
}
function newScreenCredential() {
    return Array.from(crypto.getRandomValues(new Uint8Array(32)), n => n.toString(16).padStart(2,"0")).join("");
}
function lockScreen(id) {
    return new Promise(resolve => {
        navigator.locks.request("last-raise-screen:" + id, {ifAvailable:true}, lock => {
            resolve(!!lock);
            // Held for this document's lifetime; released on close/navigation.
            if (lock) return new Promise(() => {});
        }).catch(() => resolve(false));
    });
}
async function initializeScreen() {
    const tabSaved = readStored(SCREEN_KEY, sessionStorage);
    const reload = ["reload","back_forward"].includes(performance.getEntriesByType("navigation")[0]?.type);
    const saved = (reload && tabSaved) || readStored(SCREEN_KEY);
    const valid = /^[a-f0-9]{64}$/.test(saved || "");
    if (navigator.locks) {
        let candidate = valid ? saved : newScreenCredential();
        if (!(await lockScreen(candidate))) {
            candidate = newScreenCredential();
            await lockScreen(candidate);
        }
        sessionClient = candidate;
    } else {
        // No Web Locks: never reuse a potentially cloned tab credential.
        // A reload/reopen can explicitly claim the account again.
        sessionClient = newScreenCredential();
    }
    try { sessionStorage.setItem(SCREEN_KEY, sessionClient); } catch {}
}
const sessionReady = initializeScreen();
function rememberScreen() {
    try { localStorage.setItem(SCREEN_KEY, sessionClient); } catch {}
}
function isSessionConflict(error) {
    return error.status === 409 && error.message === "This session is active on another screen.";
}
async function withTakeover(url, options) {
    try { return await api(url, options); }
    catch (error) {
        if (!isSessionConflict(error)) throw error;
        if (!await confirmApp("This account is open on another screen. Continue here? The other screen will lose access, but your auction and balance will be preserved.", "Already playing on another screen", "Continue here")) throw Error("Session transfer cancelled.");
        return api(url + (url.includes("?") ? "&" : "?") + "takeover=true", options);
    }
}
function showSessionEnded(message = "This session was moved to another screen. Your auction progress is safe.") {
    if (sessionBlocked) return;
    sessionBlocked = true;
    stopRoomSync();
    roomCode = null; token = null; playerId = null; state = null; profile = null;
    leavingRoom = false; busy = false; endingAuction = false; joinBusy = false; directAttempted = false;
    document.body.classList.remove("auction-active");
    // Never remove shared browser storage here; the new owner may be using it.
    try { sessionStorage.setItem("bidmate_profile","null"); sessionStorage.setItem("bidmate_session","null"); } catch {}
    $("game").classList.add("hidden");
    $("home").classList.add("hidden");
    $("profileBar").classList.add("hidden");
    $("directInvitePanel").classList.add("hidden");
    $("authPanel").classList.remove("hidden");
    popupPending = null;
    updateStartCountdown(0);
    $("passModal").classList.add("hidden");
    $("winPopup").classList.add("hidden");
    $("reactionLayer").replaceChildren();
    for (const dialog of document.querySelectorAll("dialog[open]")) dialog.close();
    menuEntry = false; menuClosing = false; navigationAction = null;
    drawerExpanded(false);
    resetHomeEntry();
    syncNavigationMenu();
    $("sessionEndedMessage").textContent = message;
    $("sessionEnded").showModal();
}
// Invitation URLs carry only a room code, never a session token or password.
function normalizeInviteCode(value) {
    const code = String(value ?? "").trim().toUpperCase();
    return /^[A-Z0-9]{6}$/.test(code) ? code : "";
}

const initialInvite = new URLSearchParams(location.search).get("room");
let pendingInvite = normalizeInviteCode(initialInvite);
let invalidInvite = initialInvite !== null && !pendingInvite;
let welcomeOnResume = false;

function makeInviteUrl(code, origin = location.origin) {
    const valid = normalizeInviteCode(code);
    if (!valid) return "";
    const url = new URL("/", origin);
    url.searchParams.set("room", valid);
    return url.href;
}

function syncInviteUI() {
    $("inviteAuthNotice").classList.toggle("hidden", !pendingInvite && !invalidInvite);
    $("inviteAuthNotice").textContent = invalidInvite
        ? "The invitation link contains an invalid room code. Ask your host for a new link."
        : pendingInvite ? `You're invited to room ${pendingInvite}. Choose how to sign in below.` : "";
    $("inviteJoinNotice").classList.toggle("hidden", (!pendingInvite && !invalidInvite) || !!roomCode);
    $("inviteJoinText").textContent = invalidInvite ? "Invalid invitation link"
        : pendingInvite ? `Invitation to room ${pendingInvite}` : "";
    $("inviteJoinHint").textContent = invalidInvite
        ? "Request a new invitation or enter a valid six-character room code below."
        : "Enter the room password if your host set one, then join.";
    $("otherInviteNotice").classList.toggle("hidden", !pendingInvite || !roomCode || pendingInvite === roomCode);
    $("otherInviteText").textContent = pendingInvite && roomCode
        ? `You have an invitation to room ${pendingInvite} while playing in room ${roomCode}.` : "";
}

function clearInvite() {
    pendingInvite = "";
    invalidInvite = false;
    const url = new URL(location.href);
    url.searchParams.delete("room");
    history.replaceState(history.state, "", url);
    syncInviteUI();
}

const esc = s => String(s ?? "").replace(
    /[&<>"']/g,
    c => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    }[c])
);

// Existing stored avatar values map to local illustrated portraits.
const avatarPortraits = new Map([
    ["🙂", 1], ["😎", 2], ["🦊", 3], ["🐯", 4],
    ["🚀", 5], ["🎮", 6], ["👑", 7], ["🐼", 8]
]);

function avatarMarkup(value) {
    const image = avatarPortraits.get(value);
    return image
        ? `<img class="player-portrait" src="/static/avatars/avatar-${image}.png" alt="" width="96" height="96">`
        : esc(value || "🙂");
}

const org = o => o
    ? `<small class="organization-label">${esc(o)}</small>`
    : "";

const coins = n => Number(n || 0).toLocaleString("en-IN");

const money = n => `${coins(n)} ${state?.room.currency || "Coins"}`;


function toast(msg) {
    const t = $("toast");

    t.textContent = msg;
    t.classList.add("show");

    clearTimeout(toastTimer);

    toastTimer = setTimeout(
        () => t.classList.remove("show"),
        2800
    );
}


// Bound requests through the complete response body. Never retry a mutation:
// the server may already have committed it before a timeout.
async function requestJSON(url, opts = {}, timeout = 12000, controller = new AbortController()) {
    const deadline = setTimeout(() => controller.abort(), timeout);
    try {
        await sessionReady;
        const response = await fetch(url, {...opts, headers:{...opts.headers, "X-Last-Raise-Client":sessionClient}, cache:"no-store", signal:controller.signal});
        const data = await response.json();
        return {response, data};
    } finally { clearTimeout(deadline); }
}
async function api(url, opts = {}) {
    const code = roomCode, session = token;
    let r, d;
    try {
        ({response:r, data:d} = await requestJSON(url, {
            headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${session || ""}`
            },
            ...opts
        }));
    } catch (error) {
        if (code && code === roomCode && session === token) requestRoomSync();
        throw Error(error.name === "AbortError"
            ? "Request timed out. Checking room status; verify before trying again."
            : "Connection interrupted. Please try again once synchronized.");
    }

    if (!r.ok) {
        if (code && code === roomCode && session === token && [400,409].includes(r.status)) requestRoomSync();
        if (typeof playSound === "function")
            playSound("error");

        const error = Error(d.detail || "Request failed");
        error.status = r.status;
        if (isSessionConflict(error) && !url.startsWith("/api/session/claim") && !url.includes("/claim") &&
            !url.startsWith("/api/profile/login") && !url.startsWith("/api/auth/google")) showSessionEnded();
        throw error;
    }

    // HTTP responses already contain the committed room snapshot. Use it
    // immediately instead of waiting for the next cloud WebSocket poll.
    if (code === roomCode && session === token && d.state?.room?.code === roomCode)
        acceptRoomState(d.state);
    return d;
}


let clockAnchor = null;

function setCloudClock(remaining) {
    clockAnchor = {
        revision: state.room.revision,
        remaining: Math.max(0, Number(remaining) || 0),
        receivedAt: performance.now()
    };
}

function paintCloudTimer(remaining) {
    if (!state || startingAuction() || state.room.status !== "live") return;
    const item = state.items.find(i => i.status === "live");
    const me = state.players.find(p => p.id === playerId);
    if (!item || !me || state.auction_remaining === remaining) return;
    const r = state.room;
    state.auction_remaining = remaining;
    const passed = (item.passes || []).some(p => p.player_id === playerId);
    const next = item.current_bid === null ? item.min_bid : item.current_bid + r.bid_increment;
    renderLiveVisual(r, item, me, passed, remaining, next);
    $( "bidBtn" ).disabled = busy || !connected || passed || item.current_bidder_id === playerId || next > me.balance || remaining <= 0;
    $( "passBtn" ).disabled = busy || !connected || passed || item.current_bidder_id === playerId || remaining <= 0;
    $( "customBid" ).disabled = $( "bidBtn" ).disabled;
    if (typeof playStateSound === "function") playStateSound();
}

function applyPresence(statuses) {
    if (!state || !statuses) return;
    let changed = false;
    for (const p of state.players) {
        if (statuses[p.id] && p.presence !== statuses[p.id]) {
            p.presence = statuses[p.id];
            changed = true;
        }
    }
    if (changed) render();
}

function acceptRoomState(incoming) {
    if (!incoming?.room || incoming.room.code !== roomCode) return;
    const revision = incoming.room.revision;
    const current = state?.room?.code === roomCode ? state.room.revision : undefined;
    if (revision != null && current != null) {
        if (revision < current) return;
        if (revision === current) {
            applyPresence(Object.fromEntries(incoming.players.map(p => [p.id, p.presence])));
            const wasStarting = startingAuction();
            updateStartCountdown(Math.min(state.start_remaining_ms ?? incoming.start_remaining_ms, incoming.start_remaining_ms ?? 0));
            // A snapshot can carry reactions without a new room revision.
            state.reactions = incoming.reactions || [];
            if (wasStarting && !startingAuction()) render();
            else syncReactions();
            if (incoming.room.status === "live") {
                const remaining = Math.min(state.auction_remaining ?? incoming.auction_remaining, incoming.auction_remaining ?? 0);
                setCloudClock(remaining);
                paintCloudTimer(remaining);
            }
            return;
        }
    }
    state = incoming;
    updateStartCountdown(incoming.start_remaining_ms);
    clockAnchor = null;
    if (revision != null && incoming.room.status === "live")
        setCloudClock(incoming.auction_remaining);
    detectPasses();
    render();
}

setInterval(() => {
    if (!connected || startingAuction() || !clockAnchor || state?.room?.status !== "live" ||
        clockAnchor.revision !== state.room.revision) return;
    const elapsed = Math.floor((performance.now() - clockAnchor.receivedAt) / 1000);
    paintCloudTimer(Math.max(0, clockAnchor.remaining - elapsed));
}, 250);


function enterGame(code, pid, secret) {
    $("editOrganization").classList.add("hidden");

    if (roomCode !== code) { state = null; clockAnchor = null; }
    token = secret;
    roomCode = code;
    playerId = pid;
    if (pendingInvite === roomCode && !welcomeOnResume) clearInvite();
    syncInviteUI();

    localStorage.setItem(
        "bidmate_session",
        JSON.stringify({ roomCode, playerId, token })
    );
    try { sessionStorage.setItem("bidmate_session", JSON.stringify({roomCode,playerId,token})); } catch {}

    $("home").classList.add("hidden");
    $("directInvitePanel").classList.add("hidden");
    $("game").classList.remove("hidden");

    navigationEnterRoom();
    startRoomSync();
}


let heartbeatBusy = false, leavingRoom = false;
let syncTimer = null, syncController = null, syncEpoch = 0, socketRetry = 0;
let lastRoomMessage = 0, lastFullSync = 0, syncFailures = 0, roomTransport = null;
let lastHeartbeat = 0;

function setConnection(online) {
    const changed = connected !== online;
    connected = online;
    const label = online ? "Connected" : "Synchronizing — reconnecting";
    if ($("connectionStatus").textContent !== label) $("connectionStatus").textContent = label;
    if (changed && state) {
        render();
        if (!online && startingAuction()) $("startStatus").textContent = "Synchronizing — reconnecting";
    }
}
function noteRoomMessage() {
    lastRoomMessage = performance.now();
    setConnection(true);
}
async function sendHeartbeat() {
    if (!roomCode || !token || heartbeatBusy || leavingRoom || document.hidden) return;
    const code = roomCode, session = token, epoch = syncEpoch;
    heartbeatBusy = true;
    try {
        const {response, data} = await requestJSON(`/api/rooms/${code}/presence`, {
            method:"POST", headers:{Authorization:`Bearer ${session}`}
        }, 5000);
        if (epoch !== syncEpoch || leavingRoom) return;
        if (response.status === 409 && data.detail === "This session is active on another screen.") { showSessionEnded(); return; }
        if (response.status === 401) exitRoom();
        if (response.ok) lastHeartbeat = performance.now();
    } catch {} finally {
        if (epoch === syncEpoch) heartbeatBusy = false;
    }
}
function applyRoomMessage(message) {
    if (message.type === "state" && message.data?.room?.code === roomCode) {
        if (state?.room?.revision != null && message.data.room.revision < state.room.revision) return;
        const first = !state;
        if (first) previousPasses = new Set((message.data.items || []).flatMap(i =>
            (i.passes || []).map(p => `${message.data.room.generation}:${message.data.room.round}:${i.id}:${p.player_id}`)));
        noteRoomMessage();
        acceptRoomState(message.data);
    } else if (message.type === "timer" && state) {
        if (message.revision !== state.room.revision) {
            if (message.revision > state.room.revision) requestRoomSync();
            return;
        }
        noteRoomMessage();
        applyPresence(message.presence);
        const wasStarting = startingAuction();
        updateStartCountdown(Math.min(state.start_remaining_ms ?? message.start_remaining_ms, message.start_remaining_ms ?? 0));
        if (wasStarting && !startingAuction()) render();
        if (state.room.status === "live" && message.remaining != null) {
            const remaining = Math.min(state.auction_remaining ?? message.remaining, message.remaining);
            setCloudClock(remaining);
            paintCloudTimer(remaining);
        }
    } else if (message.type === "presence" && state) {
        // A presence packet is not proof that the auction state is current.
        applyPresence(message.presence);
    }
}
function stopRoomSync() {
    syncEpoch++;
    clearTimeout(syncTimer);
    syncTimer = null;
    syncController?.abort();
    syncController = null;
    if (socket) { const old = socket; socket = null; old.close(); }
    connected = false;
    heartbeatBusy = false;
    roomTransport = null;
    lastRoomMessage = lastFullSync = lastHeartbeat = 0;
    syncFailures = 0;
    socketRetry = 0;
}
function startRoomSync() {
    stopRoomSync();
    setConnection(false);
    requestRoomSync();
}
function requestRoomSync() {
    if (!roomCode || leavingRoom || syncController || document.hidden) return;
    clearTimeout(syncTimer);
    syncTimer = setTimeout(syncRoom, 0);
}
function connect() {
    // Local Uvicorn supports the fast socket path; cloud uses short HTTP
    // requests so a long-lived Function/socket cannot become a stale feed.
    if (roomTransport !== "websocket" || socket || !roomCode || leavingRoom ||
        performance.now() < socketRetry) return;
    const proto = location.protocol === "https:" ? "wss" : "ws";
    const activeSocket = new WebSocket(`${proto}://${location.host}/ws/${roomCode}?token=${encodeURIComponent(token)}&client=${encodeURIComponent(sessionClient)}`);
    socket = activeSocket;
    activeSocket.onopen = () => {
        if (socket === activeSocket) requestRoomSync();
    };
    activeSocket.onmessage = event => {
        if (socket !== activeSocket || leavingRoom) return;
        try { applyRoomMessage(JSON.parse(event.data)); }
        catch { requestRoomSync(); }
    };
    activeSocket.onclose = () => {
        if (socket !== activeSocket) return;
        socket = null;
        socketRetry = performance.now() + 3000;
        // The authenticated HTTP path decides whether a session ended.
        requestRoomSync();
    };
    activeSocket.onerror = () => { if (socket === activeSocket) activeSocket.close(); };
}
async function syncRoom() {
    if (!roomCode || !token || leavingRoom || syncController || document.hidden) return;
    const code = roomCode, session = token, epoch = syncEpoch;
    const controller = new AbortController();
    syncController = controller;
    const current = () => syncEpoch === epoch && roomCode === code && token === session;
    const force = !state || !connected || performance.now() - lastFullSync > 15000;
    const revision = force ? "" : `?revision=${encodeURIComponent(state.room.revision)}`;
    try {
        const {response, data} = await requestJSON(`/api/rooms/${code}/sync${revision}`, {
            headers:{Authorization:`Bearer ${session}`}
        }, 5000, controller);
        if (!current() || leavingRoom) return;
        if (response.status === 409 && data.detail === "This session is active on another screen.") { showSessionEnded(); return; }
        if (response.status === 401 || response.status === 404) { exitRoom(); return; }
        if (!response.ok) throw Error("Room synchronization failed");
        if (data.type !== "state" && data.type !== "timer") throw Error("Invalid room update");
        roomTransport = data.transport;
        syncFailures = 0;
        if (data.type === "state") lastFullSync = performance.now();
        applyRoomMessage(data);
        if (current()) connect();
    } catch {
        if (!current()) return;
        syncFailures++;
        if (!lastRoomMessage || performance.now() - lastRoomMessage >= 5000) setConnection(false);
    } finally {
        if (current()) {
            syncController = null;
            if (!leavingRoom && !document.hidden) {
                const live = state?.room.status === "live";
                // Short requests are serialized: never let overlapping polls
                // accumulate. Back off on outages, then recover automatically.
                const base = live ? (roomTransport === "websocket" ? 1800 : 800) : 2000;
                const delay = syncFailures ? Math.min(6000, 1000 * 2 ** Math.min(syncFailures - 1, 3)) : base;
                clearTimeout(syncTimer);
                syncTimer = setTimeout(syncRoom, delay);
                if (performance.now() - lastHeartbeat >= 8000 || !lastHeartbeat) sendHeartbeat();
            }
        }
    }
}
setInterval(() => {
    if (!roomCode || leavingRoom || document.hidden) return;
    if (connected && performance.now() - lastRoomMessage >= 5000) {
        setConnection(false);
        // A silent local socket is retired even if the browser still says OPEN.
        if (socket) { const old = socket; socket = null; old.close(); }
        requestRoomSync();
    }
}, 500);
function resumeRoomSync() {
    if (!roomCode || leavingRoom || document.hidden) return;
    lastFullSync = -Infinity;
    if (performance.now() - lastRoomMessage >= 5000) setConnection(false);
    requestRoomSync();
    sendHeartbeat();
}
document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
        clearTimeout(syncTimer);
        syncController?.abort();
    } else resumeRoomSync();
});
window.addEventListener("online", resumeRoomSync);
window.addEventListener("pageshow", resumeRoomSync);
window.addEventListener("offline", () => { if (roomCode) setConnection(false); });


function detectPasses() {
    if (!state)
        return;

    for (const item of state.items) {
        for (const p of item.passes || []) {
            const key =
                `${state.room.generation}:${state.room.round}:${item.id}:${p.player_id}`;

            if (!previousPasses.has(key)) {
                if (p.player_id === playerId) {
                    showPassPopup(p, item);
                    playSound("pass");
                }

                previousPasses.add(key);
            }
        }
    }
}


function showPassPopup(player, item) {
    const modal = $("passModal");

    if (!modal)
        return;

    $("passAvatar").innerHTML = avatarMarkup(player.avatar || "👋");

    $("passTitle").textContent = player.player_id === playerId
        ? "You passed on this item"
        : "A player has passed";

    $("passMessage").textContent = player.player_id === playerId
        ? `You're out of the bidding for ${item.name}. You can join the next item!`
        : `${player.name} is no longer bidding on ${item.name}. The remaining players can keep going!`;

    $("passModal").classList.remove("hidden");

    clearTimeout(passModalTimer);

    passModalTimer = setTimeout(closePassPopup, 1500);
}


function closePassPopup() {
    $("passModal").classList.add("hidden");

    clearTimeout(passModalTimer);
}


$("createForm").onsubmit = async e => {
    e.preventDefault();

    try {
        let d = await api("/api/rooms", {
            method: "POST",
            headers: profileHeaders(),
            body: JSON.stringify({
                mode: $("auctionMode").value,
                shuffle: $("shuffle").checked,
                password: $("roomPassword").value,
                name: $("createName").value,
                organization: profile?.organization || "",
                avatar: profile?.avatar || "😎",
                starting_coins: +$("coins").value,
                bid_increment: +$("increment").value,
                duration: +$("duration").value,
                currency: $("currency").value
            })
        });

        clearInvite();
        enterGame(d.code, d.player_id, d.token);
        playSound("room");

    } catch (e) {
        toast(e.message);
    }
};


let joinBusy = false;
let directAttempted = false;
let welcomeTimer;

function showInviteWelcome(code, name) {
    $("inviteWelcomeTitle").textContent = `Welcome, ${name}!`;
    $("inviteWelcomeRoom").textContent = `You've joined room ${code}.`;
    $("inviteWelcome").classList.remove("hidden");
    clearTimeout(welcomeTimer);
    welcomeTimer = setTimeout(() => $("inviteWelcome").classList.add("hidden"), 4500);
}

$("dismissInviteWelcome").onclick = () => {
    clearTimeout(welcomeTimer);
    $("inviteWelcome").classList.add("hidden");
};

async function joinDirectInvite() {
    if (!pendingInvite || !profile || roomCode || joinBusy) return;
    joinBusy = true;
    const code = pendingInvite;
    $("directInviteTitle").textContent = `Joining room ${code}`;
    $("directInviteMessage").textContent = "Connecting to your friend's auction…";
    $("directInviteError").textContent = "";
    $("directInviteRetry").classList.add("hidden");
    $("cancelDirectInvite").disabled = true;
    $("directInvitePassword").disabled = true;
    try {
        const d = await api(`/api/rooms/${encodeURIComponent(code)}/join`, {
            method: "POST",
            headers: {"Content-Type": "application/json", Authorization: `Bearer ${profile.token}`},
            body: JSON.stringify({
                password: $("directInvitePassword").value,
                name: profile.name, organization: profile.organization || "", avatar: profile.avatar || "🙂"
            })
        });
        clearInvite();
        $("directInvitePassword").value = "";
        enterGame(d.code, d.player_id, d.token);
        showInviteWelcome(d.code, profile.name);
    } catch (e) {
        const needsPassword = /password/i.test(e.message);
        $("directInviteTitle").textContent = needsPassword ? "Room password required" : "Could not join room";
        $("directInviteMessage").textContent = needsPassword ? "Enter the password shared by your host." : "Check the invitation with your host, or try again.";
        $("directInviteError").textContent = e.message;
        $("directPasswordField").classList.toggle("hidden", !needsPassword);
        $("directInviteRetry").classList.remove("hidden");
    } finally {
        joinBusy = false;
        $("cancelDirectInvite").disabled = false;
        $("directInvitePassword").disabled = false;
    }
}

$("directInviteForm").onsubmit = e => {
    e.preventDefault();
    joinDirectInvite();
};

$("cancelDirectInvite").onclick = () => {
    if (joinBusy) return;
    clearInvite();
    $("directInvitePassword").value = "";
    $("directInvitePanel").classList.add("hidden");
    $("home").classList.remove("hidden");
};
let joinCheckTimer, joinCheckVersion = 0, verifiedJoinCode = "";
function updateJoinButton() {
    const verified = verifiedJoinCode && verifiedJoinCode === normalizeInviteCode($("joinCode").value);
    const valid = !!verified && (!$("joinPassword").required || !!$("joinPassword").value);
    $("joinSubmit").disabled = joinBusy || !valid;
    $("joinSubmit").classList.toggle("join-verified", valid);
}
function checkJoinCode() {
    clearTimeout(joinCheckTimer);
    const version = ++joinCheckVersion;
    verifiedJoinCode = "";
    $("joinPassword").required = false;
    $("joinError").textContent = "";
    $("joinCode").removeAttribute("aria-invalid");
    updateJoinButton();
    const code = normalizeInviteCode($("joinCode").value);
    if (!code || !profile || roomCode) return;
    $("joinError").textContent = "Checking room…";
    joinCheckTimer = setTimeout(async () => {
        try {
            const result = await api(`/api/rooms/${code}/availability`, {headers:profileHeaders()});
            if (version !== joinCheckVersion || code !== normalizeInviteCode($("joinCode").value)) return;
            if (result.available) {
                verifiedJoinCode = code;
                $("joinPassword").required = result.password_required;
                $("joinError").textContent = result.password_required ? "Room found. Enter its password." : "Room found — ready to join.";
            } else {
                $("joinError").textContent = "Room is unavailable, full, or already started.";
                $("joinCode").setAttribute("aria-invalid", "true");
            }
        } catch (error) {
            if (version === joinCheckVersion) $("joinError").textContent = "Could not verify room. Edit the code to retry.";
        } finally { if (version === joinCheckVersion) updateJoinButton(); }
    }, 300);
}
$("joinCode").addEventListener("input", checkJoinCode);
$("joinPassword").addEventListener("input", updateJoinButton);
$("joinCode").addEventListener("focus", () => {
    if (normalizeInviteCode($("joinCode").value) && !verifiedJoinCode) checkJoinCode();
});
$("joinForm").onsubmit = async e => {
    e.preventDefault();
    if (joinBusy) return;

    $("joinError").textContent = "";
    $("joinCode").removeAttribute("aria-invalid");

    const code = normalizeInviteCode($("joinCode").value);
    if (!code) {
        $("joinError").textContent = "Enter a valid six-character room code.";
        $("joinCode").setAttribute("aria-invalid", "true");
        return;
    }

    if (verifiedJoinCode !== code || ($("joinPassword").required && !$("joinPassword").value)) return;
    joinBusy = true;
    updateJoinButton();
    try {
        let d = await api(
            `/api/rooms/${encodeURIComponent(code)}/join`,
            {
                method: "POST",
                headers: profileHeaders(),
                body: JSON.stringify({
                    password: $("joinPassword").value,
                    name: $("joinName").value,
                    organization: profile?.organization || "",
                    avatar: profile?.avatar || "🙂"
                })
            }
        );

        clearInvite();
        enterGame(d.code, d.player_id, d.token);

    } catch (e) {
        $("joinError").textContent = e.message;
        if (!/password/i.test(e.message)) { verifiedJoinCode = ""; $("joinCode").setAttribute("aria-invalid", "true"); }
    } finally {
        joinBusy = false;
        updateJoinButton();
    }
};


$("copyCode").onclick = async () => {
    try {
        await navigator.clipboard.writeText(roomCode);

        toast("Room code copied — send it to your friends!");

    } catch {
        toast(`Room code: ${roomCode}`);
    }
};


// LAN HTTP browsers may not offer the Clipboard API or native share.
$("shareInvite").onclick = () => {
    const url = makeInviteUrl(roomCode);
    if (!url) return;
    $("inviteUrl").value = url;
    $("inviteCopyStatus").textContent = "";
    $("inviteNetworkHint").textContent = ["localhost", "127.0.0.1", "[::1]"].includes(location.hostname)
        ? "This is a localhost link. Open Last Raise using your computer's LAN IP or public HTTPS address before sharing with other devices."
        : "Friends must be able to reach this server. A local-network address works only on the same accessible network.";
    $("nativeShareInvite").classList.toggle("hidden", typeof navigator.share !== "function");
    if (!$("inviteDialog").open) $("inviteDialog").showModal();
};

$("closeInviteDialog").onclick = () => $("inviteDialog").close();
$("copyInviteLink").onclick = async () => {
    const input = $("inviteUrl");
    let copied = false;
    try {
        await navigator.clipboard.writeText(input.value);
        copied = true;
    } catch {
        input.focus();
        input.select();
        try { copied = document.execCommand("copy"); } catch {}
    }
    if (copied) { $("inviteDialog").close(); toast("Invitation link copied."); }
    else $("inviteCopyStatus").textContent = "Select and copy the link above manually.";
};

$("nativeShareInvite").onclick = async () => {
    try {
        await navigator.share({title: "Join my Last Raise auction", url: $("inviteUrl").value});
    } catch (error) {
        if (error.name !== "AbortError") {
            $("inviteCopyStatus").textContent = "Sharing unavailable. Copy the link instead.";
        }
    }
};

$("dismissInvite").onclick = () => {
    if ($("joinCode").value === pendingInvite) $("joinCode").value = "";
    $("joinError").textContent = "";
    $("joinCode").removeAttribute("aria-invalid");
    clearInvite();
    $("joinCode").focus();
};

$("keepCurrentRoom").onclick = clearInvite;
$("switchInvite").onclick = () => {
    if (pendingInvite) leaveCurrentRoom("Leave your current auction and open this invitation?");
};

syncInviteUI();

$("itemForm").onsubmit = async e => {
    e.preventDefault();

    try {
        await api(`/api/rooms/${roomCode}/items`, {
            method: "POST",
            body: JSON.stringify({
                name: $("itemName").value,
                description: $("itemDesc").value,
                category: $("itemCategory").value,
                image_url: $("itemImage").value,
                min_bid: +$("itemPrice").value
            })
        });

        $("itemForm").reset();
        $("itemPrice").value = 200;

        playSound("add");
        toast("Added to the room wishlist!");

    } catch (e) {
        toast(e.message);
    }
};


$("startBtn").onclick = async () => {
    if ($("startBtn").disabled) return;
    $("startBtn").disabled = true;
    try {
        const result = await api(`/api/rooms/${roomCode}/start`, {
            method: "POST"
        });

        if (result.state) acceptRoomState(result.state);

    } catch (e) {
        toast(e.message);
        render();
    }
};


$("bidBtn").onclick = async () => {
    let item = state?.items.find(i => i.status === "live");

    if (!item)
        return;

    let next = Number($("customBid").value) || (
        item.current_bid === null
            ? item.min_bid
            : item.current_bid + state.room.bid_increment
    );

    if (busy || !connected || startingAuction())
        return;

    busy = true;

    render();

    try {
        await api(
            `/api/rooms/${roomCode}/bid?item_id=${encodeURIComponent(item.id)}&round_no=${state.room.round}&amount=${next}`,
            {
                method: "POST"
            }
        );

        $("customBid").value = "";

        toast(`Bid placed: ${money(next)}!`);

    } catch (e) {
        toast(e.message);

    } finally {
        busy = false;

        render();
    }
};


$("passBtn").onclick = async () => {
    let item = state?.items.find(i => i.status === "live");

    if (!item)
        return;

    if (busy || !connected || startingAuction() || item.current_bidder_id === playerId)
        return;

    busy = true;

    render();

    try {
        const result = await api(
            `/api/rooms/${roomCode}/pass?item_id=${encodeURIComponent(item.id)}&round_no=${state.room.round}`,
            {
                method: "POST"
            }
        );

        if (result.result === "sold")
            toast("The remaining highest bidder wins!");
        else if (result.result === "unsold")
            toast("Everyone passed. Item is unsold.");
        else
            toast("You've passed on this item.");

    } catch (e) {
        toast(e.message);

    } finally {
        busy = false;

        render();
    }
};


$("passClose").onclick = closePassPopup;


async function removeItem(id) {
    try {
        await api(`/api/rooms/${roomCode}/items/${id}`, {
            method: "DELETE"
        });

        toast("Item removed");

    } catch (e) {
        toast(e.message);
    }
}


// All members, including the host, must mark themselves ready.
function isAvailable(p) {
    return !p.presence || ["online", "reconnecting"].includes(p.presence);
}
function presenceBadge(p) {
    const labels = {online:"Online", reconnecting:"Reconnecting", offline:"Offline", left:"Left"};
    const status = labels[p.presence] ? p.presence : "online";
    return `<span class="presence-badge presence-${status}"><i aria-hidden="true"></i>${labels[status]}</span>`;
}
function lobbyReadiness(room, players) {
    players = players.filter(isAvailable);
    const ready = players.filter(p => p.ready).length;
    return {
        total: players.length,
        ready,
        percent: players.length ? Math.round(ready / players.length * 100) : 0
    };
}

function lobbyPlayerCard(p, room) {
    const host = p.id === room.host_id;
    const status = p.ready ? ["ready", "Ready"]
        : p.readiness_request === "waiting" ? ["waiting", "Needs more time"]
        : p.readiness_request === "requested" ? ["requested", "Reminder sent"]
        : ["adding", "Adding items"];
    const color = /^#[0-9a-f]{6}$/i.test(p.team_color) ? p.team_color : "#694be4";

    return `<div class="player lobby-player">
        <div class="avatar">${p.team_logo
            ? `<img class="team-logo" src="${esc(p.team_logo)}" alt="Team logo">`
            : avatarMarkup(p.avatar)}</div>
        <div class="player-info" style="border-inline-start:3px solid ${color};padding-inline-start:8px">
            <b>${esc(p.name)}${p.id === playerId ? ' <em class="you-tag">YOU</em>' : ''}</b>
            ${org(p.organization)}
            <small class="lobby-wallet">${esc(money(p.balance))}</small>
            ${presenceBadge(p)} ${host ? '<span class="lobby-player-status status-host">Host</span> ' : ""}<span class="lobby-player-status status-${status[0]}">${status[1]}</span>
        </div>
    </div>`;
}

function lobbyWishCard(item, canRemove) {
    return `<article class="wish-card lobby-wish-card">
        <div class="wish-img">${item.image_url
            ? `<img src="${esc(item.image_url)}" alt="" loading="lazy" decoding="async" onerror="this.parentNode.textContent='🎁'">`
            : "🎁"}</div>
        <div class="wish-info">
            <small class="wish-category">${esc(item.category)}</small>
            <b>${esc(item.name)}</b>
            <small>By ${esc(item.owner_name)}${item.owner_organization ? " · " + esc(item.owner_organization) : ""}</small>
            ${item.description ? `<p class="wish-description">${esc(item.description)}</p>` : ""}
        </div>
        <div class="wish-price"><small>Minimum bid</small><strong>${esc(money(item.min_bid))}</strong></div>
        ${canRemove ? `<button type="button" class="remove" data-remove-item="${esc(item.id)}" aria-label="Remove ${esc(item.name)}">×</button>` : ""}
    </article>`;
}

// A single delegated listener works even when the server refreshes the wishlist.
$("wishlist").addEventListener("click", event => {
    const button = event.target.closest("button[data-remove-item]");
    if (button) removeItem(button.dataset.removeItem);
});

// Presentation state only: the server remains authoritative for timers and bids.
let liveVisual = null;

function renderLiveVisual(room, item, me, passed, remaining, next) {
    const scope = JSON.stringify([roomCode, room.generation, room.round, item.id]);
    const sameItem = liveVisual?.scope === scope;
    const artKey = JSON.stringify([scope, item.image_url]);
    const changedBid = sameItem && liveVisual.highest !== item.current_bid;
    const leading = item.current_bidder_id === playerId;
    const outbid = !leading && !passed && sameItem &&
        (liveVisual.leader === playerId || liveVisual.outbid);

    if (liveVisual?.artKey !== artKey) {
        $("liveArt").innerHTML = item.image_url
            ? `<img src="${esc(item.image_url)}" alt="" onerror="this.parentNode.textContent='🎁'">`
            : "🎁";
    }
    if (liveVisual?.artKey !== artKey) {
        $("mobileItemThumb").innerHTML = item.image_url
            ? `<img src="${esc(item.image_url)}" alt="" onerror="this.parentNode.textContent='🎁'">`
            : "🎁";
        $("mobileItemName").textContent = item.name;
    }
    $("mobileCurrentItem").classList.remove("hidden");
    $("liveCategory").textContent = `${item.category} · FROM ${item.owner_name}`;
    $("liveName").textContent = item.name;
    $("liveDescription").textContent = item.description || "Who's taking this one home?";
    $("livePriceLabel").textContent = item.current_bid === null ? "STARTING BID" : "CURRENT BID";
    const price = $("livePrice");
    price.textContent = money(item.current_bid === null ? item.min_bid : item.current_bid);
    if (changedBid) {
        price.classList.remove("price-bump");
        void price.offsetWidth;
        price.classList.add("price-bump");
    } else if (!sameItem) price.classList.remove("price-bump");

    $("liveLeader").innerHTML = leading ? "You are leading"
        : item.current_bidder_name
            ? `Leading: ${esc(item.current_bidder_name)}${org(item.current_bidder_organization)}`
            : "No bids yet";
    $("liveLeader").classList.toggle("is-leading", leading);
    $("timerValue").textContent = `${remaining}s`;
    $("arenaNav").querySelector('[data-arena="live"]').textContent = `Live · ${remaining}s`;
    $("liveTimerProgress").max = room.duration;
    $("liveTimerProgress").value = Math.max(0, Math.min(room.duration, remaining));
    const paused = room.status === "paused";
    $("timerLabel").textContent = paused ? "PAUSED" : !connected ? "RECONNECTING" : remaining <= 0 ? "TIME UP" : "TIME LEFT";
    $("liveTimer").classList.toggle("timer-urgent", connected && !paused && remaining <= 3);
    $("liveTimer").classList.toggle("timer-warning", connected && !paused && remaining > 3 && remaining <= 5);
    $("liveTimer").classList.toggle("timer-paused", paused || !connected);
    $("auctionLivePill").textContent = !connected ? "RECONNECTING" : paused ? "Ⅱ PAUSED" : "● LIVE";
    $("auctionLivePill").classList.toggle("is-paused", paused || !connected);

    const percent = Math.max(0, Math.min(100, Math.round(me.balance / Math.max(1, room.starting_coins) * 100)));
    $("walletProgress").value = percent;
    $("walletPercent").textContent = `${percent}% remaining`;

    const status = !connected ? ["waiting", "Reconnecting — bidding disabled"]
        : paused ? ["waiting", "Auction paused by host"]
        : remaining <= 0 ? ["waiting", "Time is up — waiting for the result"]
        : passed ? ["waiting", "You passed. You can bid on the next item."]
        : leading ? ["leading", "You are the highest bidder. Wait for another bid or the timer."]
        : busy ? ["waiting", "Submitting your action…"]
        : next > me.balance ? ["waiting", "Not enough balance for the next bid"]
        : outbid ? ["outbid", "You have been outbid! Place another bid or pass."]
        : ["normal", "Ready to bid"];
    const notice = $("bidStatus");
    if (notice.textContent !== status[1]) notice.textContent = status[1];
    notice.dataset.status = status[0];

    liveVisual = {scope, artKey, highest: item.current_bid, leader: item.current_bidder_id, outbid};
}

function render() {
    if (!state)
        return;

    let r = state.room,
        me = state.players.find(p => p.id === playerId);

    if (!me || me.presence === "left") {
        if (!leavingRoom) exitRoom();
        return;
    }

    if (welcomeOnResume) {
        welcomeOnResume = false;
        clearInvite();
        showInviteWelcome(roomCode, me.name);
    }
    const isLobby = r.status === "lobby";
    $("shareInvite").disabled = !isLobby;
    $("shareInvite").title = isLobby ? "Share a link to this room" : "New players can join only before the auction starts";
    const readiness = lobbyReadiness(r, state.players);
    $("game").classList.toggle("lobby-active", isLobby);
    $("game").classList.toggle("results-active", r.status === "finished");
    $("lobbyPlayersBtn").classList.toggle("hidden", !isLobby);
    $("lobbyReadiness").classList.toggle("hidden", !isLobby);
    $("lobbyModeRow").classList.toggle("hidden", !isLobby);
    $("myReadyPanel").classList.toggle("hidden", !isLobby);

    // Keep keyboard and visual navigation in the same order. Restore
    // the original sidebar order when the auction leaves the lobby.
    const roomActions = $("roomActions");
    const readinessPanel = $("lobbyReadiness");
    if (isLobby && roomActions.previousElementSibling !== readinessPanel) {
        readinessPanel.after(roomActions);
    } else if (!isLobby && $("roomSidebar").lastElementChild !== roomActions) {
        $("roomSidebar").append(roomActions);
    }

    if (isLobby) {
        $("settingMode").textContent = ({classic: "Classic", rapid: "Rapid", ipl: "IPL-style", custom: "Custom"})[r.mode] || "Classic";
        $("readinessCount").textContent = readiness.total
            ? `${readiness.ready} of ${readiness.total} players ready`
            : "Waiting for players";
        $("readinessPercent").textContent = `${readiness.percent}%`;
        $("readinessProgress").max = Math.max(1, readiness.total);
        $("readinessProgress").value = readiness.ready;
        $("readinessHint").textContent = readiness.total < 2
            ? "Invite at least one more player."
            : readiness.ready === readiness.total
                ? "All available players are ready."
                : "Waiting for available players, including the host.";
        $("myReadyTitle").textContent = me.ready ? "You are ready" : "Ready when you are";
        $("myReadyHint").textContent = me.ready
            ? "Wait for the host, or edit your wishlist."
            : "Finish adding items before the host starts.";
        $("myReadyPanel").classList.toggle("is-ready", !!me.ready);
        const myItems = state.items.filter(item => item.owner_id === playerId).length;
        $("myItemCount").textContent = `Your items: ${myItems}`;
    }

    $("roomCode").textContent = roomCode;
    $("playerCount").textContent = `${state.players.filter(p => p.presence !== "left").length}/8`;
    $("settingCoins").textContent = coins(r.starting_coins);
    $("settingIncrement").textContent = coins(r.bid_increment);
    $("settingDuration").textContent = r.duration + "s";
    $("editRoomSettings").classList.toggle("hidden", !isLobby || r.host_id !== playerId);
    $("editRoomSettings").disabled = !connected;
    if (!isLobby && $("roomSettingsDialog").open) $("roomSettingsDialog").close();

    $("players").innerHTML = isLobby
        ? state.players.map(p => lobbyPlayerCard(p, r)).join("")
        : state.players.map(
        p => `<div class="player"><div class="avatar">${p.team_logo
            ? `<img class="team-logo" src="${esc(p.team_logo)}" alt="Team logo">`
            : avatarMarkup(p.avatar)
        }</div><div class="player-info" style="border-inline-start:3px solid ${/^#[0-9a-f]{6}$/i.test(p.team_color)
            ? p.team_color
            : "#694be4"
        };padding-inline-start:6px"><b>${esc(p.name)} ${p.id === playerId
            ? '<em class="you-tag">YOU</em>'
            : ''
        }</b>${org(p.organization)}<small>🪙 ${money(p.balance)}</small>${presenceBadge(p)}</div>${p.id === r.host_id
            ? '<span class="host-label">HOST</span>'
            : ''
        }</div>`
    ).join("");

    $("readyBtn").classList.toggle(
        "hidden",
        !isLobby
    );

    $("readyBtn").textContent = me.ready
        ? "Edit wishlist"
        : "I am ready";

    $("itemForm").classList.toggle(
        "hidden",
        !!me.ready
    );

    let lobby = r.status === "lobby",
        live = ["live", "paused"].includes(r.status),
        finished = r.status === "finished";

    $("lobbyPanel").classList.toggle("hidden", !lobby);
    $("auctionPanel").classList.toggle("hidden", !live);
    $("resultsPanel").classList.toggle("hidden", !finished);

    $("startBtn").classList.toggle(
        "hidden",
        !lobby
    );

    $("startBtn").disabled =
        !lobby || r.host_id !== playerId ||
        readiness.total < 2 ||
        state.items.length === 0 ||
        readiness.ready !== readiness.total || !isAvailable(me);

    $("startBtn").textContent = r.host_id === playerId ? "Start auction ⚡" : "Start auction · Host only";
    $("hostHint").textContent = r.host_id === playerId
        ? (
            readiness.total < 2
                ? "Waiting for at least one more player."
                : state.items.length === 0
                    ? "Add at least one item to start."
                    : !me.ready
                        ? "Mark yourself ready before starting."
                        : isLobby && readiness.ready !== readiness.total
                        ? "Waiting for the remaining players to finish."
                        : "You're the host. Start when everyone is ready."
        )
        : "Waiting for the host to start the auction.";

    $("itemCount").textContent = `${state.items.length} items`;

    $("wishlist").innerHTML = isLobby
        ? (state.items.length
            ? state.items.map(item => lobbyWishCard(item, item.owner_id === playerId && !me.ready)).join("")
            : '<div class="wishlist-empty"><span aria-hidden="true">🎁</span><strong>No items yet</strong><p>Add the first item to get the auction started.</p></div>')
        : state.items.length
        ? state.items.map(
            i => `<div class="wish-card"><div class="wish-img">${i.image_url
                ? `<img src="${esc(i.image_url)}" onerror="this.parentNode.textContent='🎁'">`
                : "🎁"
            }</div><div class="wish-info"><b>${esc(i.name)}</b><small>${esc(i.owner_name)}${i.owner_organization
                ? " · " + esc(i.owner_organization)
                : ""
            } · ${esc(i.category)}</small></div><div class="wish-price">${money(i.min_bid)}</div>${lobby && i.owner_id === playerId && !me.ready
                ? `<button class="remove" title="Remove item" onclick="removeItem('${esc(i.id)}')">×</button>`
                : ""
            }</div>`
        ).join("")
        : '<p class="muted">No items yet. Add the first wish to get things rolling!</p>';

    const host = r.host_id === playerId;

    $("endAuctionBtn").classList.toggle("hidden", !host || !live);
    $("endAuctionBtn").disabled = endingAuction || !connected;

    $("hostControls").classList.toggle(
        "hidden",
        !host || finished
    );

    const target = $("memberTarget");
    const old = target.value;

    const options = state.players
        .filter(p => p.id !== playerId && p.presence !== "left")
        .map(
            p => `<option value="${esc(p.id)}">${esc(p.name)}</option>`
        ).join('');

    if (target.innerHTML !== options) {
        target.innerHTML = options;

        if ([...target.options].some(o => o.value === old))
            target.value = old;
    }

    $("removeBtn").disabled = !lobby || !target.value;
    $("transferBtn").disabled = !target.value;

    $("pauseBtn").classList.toggle(
        "hidden",
        !host || !live
    );

    $("pauseBtn").textContent = r.status === "paused"
        ? "Resume auction"
        : "Pause auction";

    renderChat();

    if (typeof renderExtras === "function")
        renderExtras();

    const wasLive = document.body.classList.contains("auction-active");
    document.body.classList.toggle("auction-active", live);
    $("arenaNav").classList.toggle("hidden", !live);
    $("arenaSettings").classList.toggle("hidden", !live);
    $("auctionActivity").classList.toggle("hidden", !live);
    $("copyCode").classList.toggle("hidden", live);
    $("shareInvite").classList.toggle("hidden", live);
    const layout = $("roomSidebar").parentElement;
    if (live) {
        if ($("auctionActivity").parentElement !== layout) layout.append($("auctionActivity"));
        if ($("chatPanel").parentElement !== $("auctionActivity")) $("auctionActivity").append($("chatPanel"));
        if (!wasLive) selectArena("live");
    } else {
        if ($("chatPanel").parentElement !== $("game")) $("game").append($("chatPanel"));

    }

    syncReactions();
    if (!live) liveVisual = null;

    if (live) {
        let item = state.items.find(i => i.status === "live");

        if (!item) {
            $("mobileCurrentItem").classList.add("hidden");
            liveVisual = null;
            $("bidBtn").disabled = true;
            $("passBtn").disabled = true;
            $("customBid").disabled = true;
            $("bidStatus").textContent = "Waiting for the next item";
            return;
        }

        let passed = (item.passes || []).some(
                p => p.player_id === playerId
            ),
            highest = item.current_bid,
            next = highest === null
                ? item.min_bid
                : highest + r.bid_increment;

        let remaining = state.auction_remaining ?? 0;

        $("auctionHeading").textContent =
            `${r.status === "paused"
                ? "PAUSED · "
                : ""
            }Round ${r.round} · ${item.current_bidder_name
                ? item.current_bidder_name + " is leading"
                : "Waiting for first bid"
            }`;

        renderLiveVisual(r, item, me, passed, remaining, next);

        $("myPurse").textContent = money(me.balance);
        $("myPurseHint").textContent = `${me.name}'s remaining purse`;

        $("nextBid").textContent = money(next);
        $("bidBtn").textContent = `Bid ${coins(next)} ↗`;

        $("bidBtn").disabled =
            busy ||
            !connected ||
            r.status === "paused" || startingAuction() ||
            passed ||
            item.current_bidder_id === playerId ||
            next > me.balance ||
            remaining <= 0;

        $("bidBtn").classList.toggle("hidden", passed);

        $("passBtn").disabled =
            busy ||
            !connected ||
            r.status === "paused" || startingAuction() ||
            passed ||
            item.current_bidder_id === playerId ||
            remaining <= 0;

        $("passBtn").classList.toggle("hidden", passed);
        $("passedNotice").classList.toggle("hidden", !passed);

        $("passBtn").textContent = item.current_bidder_id === playerId
            ? "Leading — cannot pass"
            : "Pass on this item ↗";

        $("customBid").disabled = $("bidBtn").disabled;
        $("pauseBtn").disabled = startingAuction();

        $("bidHistory").innerHTML = item.bids.length
            ? item.bids.map(
                (b, index) => `<div class="bid-row${index === 0 ? " latest-bid" : ""}"><span>${esc(b.name)}${org(b.organization)}${b.player_id === playerId
                    ? ' <em class="you-tag">YOU</em>'
                    : ''
                }</span><b>${money(b.amount)}</b></div>`
            ).join("")
            : '<p class="muted">No bids yet. Be the first to make a move!</p>';

        $("passList").innerHTML = (item.passes || []).length
            ? `Passed: ${(item.passes || []).map(
                p => `<span class="passed-chip">${avatarMarkup(p.avatar)} ${esc(p.name)}${org(p.organization)}</span>`
            ).join(" ")}`
            : "No one has passed yet.";

        $("purchaseCount").textContent =
            `${state.purchases.length} wins`;

        $("purchaseHead").innerHTML =
            '<tr><th>Details</th>' +
            state.players.map(
                p => `<th>${esc(p.name)}${org(p.organization)}</th>`
            ).join('') +
            '</tr>';

        $("purchaseRows").innerHTML = comparisonRows();
        $("mobileComparison").innerHTML = mobileComparison();
    }

    if (finished) {
        $("results").innerHTML =
            '<div class="purchase-table-wrap"><table class="purchase-table"><thead><tr><th>Details</th>' +
            state.players.map(
                p => `<th>${esc(p.name)}${org(p.organization)}</th>`
            ).join('') +
            '</tr></thead><tbody>' +
            comparisonRows() +
            '</tbody></table></div><div class="mobile-comparison">' +
            mobileComparison() +
            '</div><h3>Final unsold items</h3>' +
            (
                state.items
                    .filter(i => i.status === 'unsold')
                    .map(i => `<p>${esc(i.name)}</p>`)
                    .join('') ||
                '<p>None</p>'
            );
    }
}


window.addEventListener("beforeunload", () => {
    if (socket)
        socket.close();
});


function mobileComparison() {
    let html = "";

    for (let i = 0; i < state.players.length; i += 2) {
        const members = state.players.slice(i, i + 2);

        const groups = members.map(
            p => state.purchases.filter(x => x.winner_id === p.id)
        );

        const row = (label, values) =>
            `<tr><th scope="row">${label}</th>${values.map(
                v => `<td>${v}</td>`
            ).join("")}</tr>`;

        html +=
            `<table class="mobile-compare-table"><thead><tr><th>Member</th>${members.map(
                p => `<th scope="col">${avatarMarkup(p.avatar)} ${esc(p.name)}${org(p.organization)}</th>`
            ).join("")}</tr></thead><tbody>`;

        for (let j = 0; j < Math.max(0, ...groups.map(g => g.length)); j++)
            html += row(
                "Item " + (j + 1),
                groups.map(
                    g => g[j]
                        ? `${esc(g[j].item_name)}<small>${esc(money(g[j].final_price))}</small>`
                        : "—"
                )
            );

        html +=
            row("Won", groups.map(g => g.length)) +
            row(
                "Spent",
                groups.map(
                    g => esc(money(g.reduce((a, x) => a + x.final_price, 0)))
                )
            ) +
            row(
                "Balance",
                members.map(p => esc(money(p.balance)))
            ) +
            "</tbody></table>";
    }

    return html;
}


function comparisonRows() {
    const groups = state.players.map(
        p => state.purchases.filter(x => x.winner_id === p.id)
    );

    const row = (label, values) =>
        `<tr><th>${label}</th>${values.map(
            v => `<td>${v}</td>`
        ).join('')}</tr>`;

    let html = '';

    for (let i = 0; i < Math.max(0, ...groups.map(g => g.length)); i++)
        html += row(
            'Item ' + (i + 1),
            groups.map(
                g => g[i]
                    ? esc(g[i].item_name) + ' · ' + money(g[i].final_price)
                    : '—'
            )
        );

    return html +
        row('Won', groups.map(g => g.length)) +
        row(
            'Spent',
            groups.map(
                g => money(g.reduce((a, x) => a + x.final_price, 0))
            )
        ) +
        row(
            'Balance',
            state.players.map(p => money(p.balance))
        );
}


$("readyBtn").onclick = async () => {
    try {
        const me = state.players.find(p => p.id === playerId);

        await api(
            `/api/rooms/${roomCode}/ready?value=${!me.ready}`,
            {
                method: 'POST'
            }
        );

    } catch (e) {
        toast(e.message);
    }
};


async function leaveCurrentRoom(message = "Leave this auction? Your existing bids and wins will be preserved.", ask = true) {
    if (!roomCode || leavingRoom) return false;
    const code = roomCode, session = token;
    if (ask && !(await confirmApp(message, "Leave room?", "Leave room", true))) return false;
    if (code !== roomCode || session !== token || leavingRoom) return false;
    leavingRoom = true;
    try {
        await api(`/api/rooms/${roomCode}/leave`, {method:"POST"});
        exitRoom();
        return true;
    } catch (e) {
        if (e.status === 401 || e.status === 404) { exitRoom(); return true; }
        leavingRoom = false;
        requestRoomSync();
        toast(e.message);
        return false;
    }
}
$("leaveRoomBtn").onclick = () => leaveCurrentRoom();
$("homeBtn").onclick = () => navigateHome();
function selectArena(view) {
    $("game").dataset.arena = view;
    $("arenaNav").querySelectorAll("button").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.arena === view)));
}
$("arenaNav").addEventListener("click", e => {
    const button = e.target.closest("[data-arena]");
    if (button) selectArena(button.dataset.arena);
});
$("exportBtn").onclick = () => {
    const cell = x =>
        '"' +
        String(x ?? '')
            .replace(/^[=+@-]/, "'$&")
            .replaceAll('"', '""') +
        '"';

    const rows = [
        ['Item', 'Winner', 'Organization', 'Price', 'Status'],
        ...state.items.map(
            i => [
                i.name,
                i.winner_name,
                i.winner_organization,
                i.final_price,
                i.status
            ]
        )
    ];

    const url = URL.createObjectURL(
        new Blob(
            [rows.map(r => r.map(cell).join(',')).join('\n')],
            {
                type: 'text/csv'
            }
        )
    );

    const a = document.createElement('a');

    a.href = url;
    a.download = 'last-raise-results.csv';

    a.click();

    URL.revokeObjectURL(url);
};


let mode = "guest",
    sound = localStorage.getItem("bidmate_sound") !== "off",
    audio = null,
    lastChat = "",
    lastSound = null;


function exitRoom() {
    if (readStored(SCREEN_KEY) === sessionClient) localStorage.removeItem("bidmate_session");
    try { sessionStorage.setItem("bidmate_session","null"); } catch {}

    roomCode = null;
    stopRoomSync();
    navigationReloadHome();
}


function showProfile(p) {
    if (p.room_session && !roomCode) {
        const saved = p.room_session;
        welcomeOnResume = pendingInvite === saved.roomCode;
        enterGame(saved.roomCode, saved.playerId, saved.token);
    }
    const {room_session, ...account} = p;
    profile = p = account;
    sessionBlocked = false;
    rememberScreen();

    localStorage.setItem(
        "bidmate_profile",
        JSON.stringify(p)
    );
    try { sessionStorage.setItem("bidmate_profile",JSON.stringify(p)); } catch {}
    if (!roomCode) {
        localStorage.removeItem("bidmate_session");
        try { sessionStorage.setItem("bidmate_session","null"); } catch {}
    }

    $("authPanel").classList.add("hidden");
    $("profileBar").classList.remove("hidden");

    const profileText = `${p.name}${p.organization
        ? " · " + p.organization
        : ""
    }${p.guest
        ? " · Guest " + p.id.slice(0, 6).toUpperCase()
        : ""
    }`;
    $("profileLabel").innerHTML =
        avatarMarkup(p.avatar) + " " + esc(profileText);
    $("menuProfile").innerHTML = $("profileLabel").innerHTML;
    syncNavigationMenu();
    if (!roomCode) checkJoinCode();

    for (const id of ["createName", "joinName"]) {
        $(id).value = p.name;
        $(id).readOnly = true;
    }

    $("editOrganization").classList.toggle(
        "hidden",
        !!roomCode
    );

    if (!roomCode) {
        if (pendingInvite || invalidInvite) {
            $("home").classList.add("hidden");
            $("directInvitePanel").classList.remove("hidden");
            if (pendingInvite) {
                if (!directAttempted) {
                    directAttempted = true;
                    joinDirectInvite();
                }
            } else {
                $("directInviteTitle").textContent = "Invalid invitation";
                $("directInviteMessage").textContent = "Ask your host for a new link or return to the homepage.";
            }
        } else {
            $("directInvitePanel").classList.add("hidden");
            $("home").classList.remove("hidden");
        }
    }
}


$("sessionEndedClose").onclick = () => {
    $("sessionEnded").close();
    $("authError").textContent = "Sign in again if you want to use this screen.";
};
$("sessionEnded").addEventListener("cancel", event => event.preventDefault());
$("editRoomSettings").onclick = () => {
    if (!connected || state?.room.status !== "lobby" || state.room.host_id !== playerId) return;
    $("settingsWallet").value = state.room.starting_coins;
    $("settingsTimer").value = state.room.duration;
    $("roomSettingsError").textContent = "";
    $("roomSettingsDialog").showModal();
};
$("cancelRoomSettings").onclick = () => $("roomSettingsDialog").close();
$("roomSettingsForm").onsubmit = async event => {
    event.preventDefault();
    const code = roomCode, generation = state?.room.generation;
    if (!connected || state?.room.status !== "lobby" || state.room.host_id !== playerId) return;
    $("saveRoomSettings").disabled = true;
    try {
        await api(`/api/rooms/${code}/settings`, {method:"PATCH", body:JSON.stringify({
            starting_coins:Number($("settingsWallet").value),duration:Number($("settingsTimer").value),generation
        })});
        if (roomCode === code) {
            $("roomSettingsDialog").close();
            toast("Room settings updated. Everyone must confirm readiness again.");
        }
    } catch (error) { $("roomSettingsError").textContent = error.message; }
    finally { $("saveRoomSettings").disabled = false; }
};

async function editOrganization() {
    if (roomCode || !profile)
        return;

    const value = await promptApp(
        "Team / Organization Name (optional)",
        profile.organization || ""
    );

    if (value === null)
        return;

    if (value.length > 50) {
        toast("Use at most 50 characters.");
        return;
    }

    try {
        showProfile(
            await api("/api/profile/organization", {
                method: "PATCH",
                headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${profile.token}`
                },
                body: JSON.stringify({
                    organization: value
                })
            })
        );

    } catch (e) {
        toast(e.message);
    }
}


$("editOrganization").onclick = editOrganization;


function authMode(m) {
    mode = m;

    document.querySelectorAll("[data-mode]").forEach(b => {
        b.classList.toggle(
            "selected",
            b.dataset.mode === m
        );

        b.setAttribute(
            "aria-pressed",
            String(b.dataset.mode === m)
        );
    });

    $("googleArea").classList.toggle(
        "hidden",
        m === "guest"
    );

    if (m !== "guest")
        initGoogle();

    $("organizationField").classList.toggle(
        "hidden",
        m === "login"
    );

    $("nameField").classList.toggle(
        "hidden",
        m === "login"
    );

    $("avatarField").classList.toggle(
        "hidden",
        m === "login"
    );

    $("emailFields").classList.toggle(
        "hidden",
        m === "guest"
    );

    $("profileName").required = m !== "login";
    $("profileEmail").required = m !== "guest";
    $("profilePassword").required = m !== "guest";
    $("profilePassword").autocomplete =
        m === "signup" ? "new-password" : "current-password";
    $("profilePassword").placeholder =
        m === "signup" ? "Create a password (min. 8 characters)" : "Enter your password";

    $("authSubmit").textContent = {
        guest: "Continue as guest",
        login: "Login",
        signup: "Create account"
    }[m];

    $("authError").textContent = "";
}


document.querySelectorAll("[data-mode]").forEach(
    b => b.onclick = () => authMode(b.dataset.mode)
);

authMode("guest");

// Native radio buttons support touch and keyboard navigation.
document.querySelectorAll('input[name="avatarChoice"]').forEach(choice => {
    choice.addEventListener("change", () => {
        if (choice.checked) $("profileAvatar").value = choice.value;
    });
});


let authBusy = false;
$("authForm").onsubmit = async e => {
    e.preventDefault();
    if (authBusy) return;
    authBusy = true;
    $("authSubmit").disabled = true;
    try {
        const p = await withTakeover(`/api/profile/${mode}`, {
            method: "POST",
            body: JSON.stringify({
                name: $("profileName").value,
                organization: $("profileOrganization").value,
                email: $("profileEmail").value,
                password: $("profilePassword").value,
                avatar: $("profileAvatar").value
            })
        });

        showProfile(p);
        playSound("welcome");

        $("profilePassword").value = "";

    } catch (e) {
        $("authError").textContent = e.message;
    } finally { authBusy = false; $("authSubmit").disabled = false; }
};


$("logoutBtn").onclick = async () => {
    if (!profile || leavingRoom) return;
    const code = roomCode, account = profile;
    if (!(await confirmApp(roomCode ? "Leave this auction and sign out?" : "Sign out of Last Raise?", "Sign out?", "Sign out", true))) return;
    if (leavingRoom || roomCode !== code || profile !== account) return;
    if (roomCode) {
        leavingRoom = true;
        try {
            await api(`/api/rooms/${roomCode}/leave`, {method:"POST"});
        } catch (e) {
            if (e.status !== 401) { leavingRoom = false; requestRoomSync(); toast(e.message); return; }
        }
    }

    try {
        const result = await requestJSON('/api/profile/logout', {
            method: 'POST',
            headers: {
                Authorization: `Bearer ${account.token}`
            }
        });
        if (!result.response.ok) { showSessionEnded(); return; }
    } catch (error) { toast("Could not sign out. Please try again."); leavingRoom = false; return; }

    if (readStored(SCREEN_KEY) === sessionClient) localStorage.removeItem("bidmate_profile");
    try { sessionStorage.setItem("bidmate_profile","null"); } catch {}
    exitRoom();
};


// Claim first, only then restore the UI. A duplicate must never appear as
// a second interactive copy of the same auction player.
(async () => {
    const savedProfile = JSON.parse(readStored("bidmate_profile",sessionStorage) ?? readStored("bidmate_profile") ?? "null");
    const savedRoom = JSON.parse(readStored("bidmate_session",sessionStorage) ?? (readStored("bidmate_profile",sessionStorage) === null ? readStored("bidmate_session") : null) ?? "null");
    if (!savedProfile?.token && !savedRoom?.token) return;
    restoringRoom = !!savedRoom?.token;
    $("authPanel").classList.add("hidden");
    try {
        await sessionReady;
        if (savedProfile?.token) {
            const p = await withTakeover("/api/session/claim", {method:"POST",headers:{Authorization:`Bearer ${savedProfile.token}`}});
            if (!p.room_session && savedRoom?.token) {
                // Legacy room without an account association may still resume.
                try {
                    const restored = await withTakeover(`/api/rooms/${savedRoom.roomCode}/claim`, {method:"POST",headers:{Authorization:`Bearer ${savedRoom.token}`}});
                    p.room_session = restored;
                } catch (error) {
                    if (error.status !== 401 && error.status !== 404) throw error;
                    if (readStored(SCREEN_KEY) === sessionClient) localStorage.removeItem("bidmate_session");
                    try { sessionStorage.setItem("bidmate_session","null"); } catch {}
                }
            }
            showProfile(p);
        } else {
            const saved = await withTakeover(`/api/rooms/${savedRoom.roomCode}/claim`, {method:"POST",headers:{Authorization:`Bearer ${savedRoom.token}`}});
            rememberScreen();
            enterGame(saved.roomCode,saved.playerId,saved.token);
        }
    } catch (error) {
        $("authPanel").classList.remove("hidden");
        $("authError").textContent = error.status === 401 ? "Sign in again to resume your account." : error.message;
        // Do not erase credentials which another tab may still own.
    } finally { restoringRoom = false; }
})().catch(() => { $("authPanel").classList.remove("hidden"); });

// Home/account pages have no room poll, so also detect a transferred login.
async function checkProfileOwnership() {
    if (!profile || roomCode || sessionBlocked || document.hidden) return;
    const account = profile;
    try {
        const {response,data} = await requestJSON("/api/profile", {headers:{Authorization:`Bearer ${account.token}`}}, 5000);
        if (profile !== account || roomCode) return;
        if (response.status === 401 || (response.status === 409 && data.detail === "This session is active on another screen."))
            showSessionEnded("Your session has ended or moved to another screen. Sign in to continue.");
    } catch {}
}
setInterval(checkProfileOwnership, 10000);
document.addEventListener("visibilitychange", checkProfileOwnership);


async function control(action, target = $("memberTarget").value) {
    try {
        await api(
            `/api/rooms/${roomCode}/control/${action}?target=${encodeURIComponent(target)}`,
            {
                method: "POST"
            }
        );

    } catch (e) {
        toast(e.message);
    }
}


$("transferBtn").onclick = async () => {
    const code = roomCode, generation = state?.room?.generation, target = $("memberTarget").value;
    if (await confirmApp("Transfer host privileges?", "Transfer host?", "Transfer") &&
        code === roomCode && generation === state?.room?.generation && target) control("transfer", target);
};


$("removeBtn").onclick = async () => {
    const code = roomCode, generation = state?.room?.generation, target = $("memberTarget").value;
    if (await confirmApp("Remove this player and their wishlist?", "Remove player?", "Remove", true) &&
        code === roomCode && generation === state?.room?.generation && target) control("remove", target);
};


$("pauseBtn").onclick = () => control(
    state.room.status === "paused" ? "resume" : "pause"
);

$("endAuctionBtn").onclick = async () => {
    if (endingAuction || !connected || !state || state.room.host_id !== playerId ||
        !["live", "paused"].includes(state.room.status)) return;
    const code = roomCode;
    const generation = state.room.generation;
    if (!(await confirmApp("The current eligible highest bidder wins, all remaining items become unsold, and everyone sees the results.", "End auction for everyone?", "End auction", true))) return;
    if (endingAuction || !connected || roomCode !== code || state?.room?.generation !== generation ||
        state.room.host_id !== playerId || !["live","paused"].includes(state.room.status)) return;
    endingAuction = true;
    $("endAuctionBtn").disabled = true;
    try {
        await api(`/api/rooms/${code}/control/end?generation=${generation}`, {method: "POST"});
    } catch (e) {
        toast(e.message);
    } finally {
        endingAuction = false;
        if (roomCode === code) $("endAuctionBtn").disabled = !connected;
    }
};


function renderChat() {
    const messages = state.chat || [];
    const key = JSON.stringify(messages);

    if (key !== lastChat) {
        lastChat = key;

        $("chatMessages").innerHTML = messages.map(
            m => `<p><b>${esc(m.name)}</b>${org(m.organization)} ${esc(m.message)}</p>`
        ).join('');

        $("chatMessages").scrollTop =
            $("chatMessages").scrollHeight;
    }

    playStateSound();
}


$("chatForm").onsubmit = async e => {
    e.preventDefault();

    try {
        await api(`/api/rooms/${roomCode}/chat`, {
            method: "POST",
            body: JSON.stringify({
                message: $("chatInput").value
            })
        });

        $("chatInput").value = "";

    } catch (e) {
        toast(e.message);
    }
};


const tunes = {
    bid: [
        [660, 0, .09],
        [880, .09, .13]
    ],

    win: [
        [523, 0, .12],
        [659, .12, .12],
        [784, .24, .12],
        [1047, .36, .35]
    ],

    finish: [
        [523, 0, .15],
        [659, .15, .15],
        [784, .30, .15],
        [1047, .45, .24],
        [784, .72, .12],
        [1047, .86, .4]
    ],

    pass: [
        [440, 0, .12],
        [294, .13, .2]
    ],

    start: [
        [392, 0, .12],
        [523, .13, .12],
        [659, .26, .22]
    ],

    unsold: [
        [330, 0, .14],
        [247, .15, .22]
    ],

    tick: [
        [880, 0, .055]
    ],

    pause: [
        [440, 0, .1],
        [330, .12, .12]
    ],

    resume: [
        [330, 0, .1],
        [440, .12, .12]
    ],

    chat: [
        [740, 0, .08],
        [550, .09, .08]
    ],

    enable: [
        [523, 0, .1],
        [784, .12, .15]
    ]
};


function unlockAudio(force = false) {
    if (!sound && force !== true)
        return;

    try {
        audio ||= new (
            window.AudioContext || window.webkitAudioContext
        )();

        if (audio.state !== "running")
            audio.resume().catch(() => {});

    } catch {}
}


document.addEventListener("pointerdown", unlockAudio);
document.addEventListener("keydown", unlockAudio);


updateSoundToggle();


$("soundBtn").onclick = async () => {
    sound = !sound;

    if (!sound && typeof stopAudio === "function")
        stopAudio();

    localStorage.setItem(
        "bidmate_sound",
        sound ? "on" : "off"
    );

    updateSoundToggle();

    if (sound) {
        unlockAudio();

        if (audio) {
            await audio.resume().catch(() => {});

            playSound("enable");
        }
    }
};


let googleLoading = false;


async function initGoogle() {
    if (googleLoading)
        return;

    googleLoading = true;

    try {
        const cfg = await api("/api/auth/google/config");

        if (!cfg.client_id) {
            $("googleHint").textContent =
                "Google sign-in is not configured on this server.";

            return;
        }

        if (!window.google?.accounts?.id)
            await new Promise((resolve, reject) => {
                const script = document.createElement("script");

                script.src = "https://accounts.google.com/gsi/client";
                script.onload = resolve;
                script.onerror = reject;

                document.head.appendChild(script);
            });

        google.accounts.id.initialize({
            client_id: cfg.client_id,
            nonce: cfg.nonce,

            callback: async response => {
                try {
                    showProfile(
                        await withTakeover("/api/auth/google", {
                            method: "POST",
                            body: JSON.stringify({
                                credential: response.credential
                            })
                        })
                    );

                    if (!profile.organization && !pendingInvite && !joinBusy && !roomCode)
                        await editOrganization();

                } catch (e) {
                    $("googleHint").textContent = e.message;

                    googleLoading = false;

                    initGoogle();
                }
            }
        });

        google.accounts.id.renderButton(
            $("googleButton"),
            {
                theme: "outline",
                size: "large",
                text: "continue_with",
                shape: "pill",
                width: Math.min(
                    320,
                    $("googleArea").clientWidth || 280
                )
            }
        );

    } catch {
        $("googleHint").textContent =
            "Google sign-in unavailable. Try again later.";

        googleLoading = false;
    }
}


updateSoundToggle();
initNavigation();
