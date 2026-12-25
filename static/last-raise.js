/* Last Raise enhancements. State is still authoritative on the server. */
let startAnchor = null, lastStartDigit = null, startHideTimer = null;
let seenReactionRoom = "", seenReactions = new Set(), reactionBusy = false;
let popupPending = null;
const reactionChoices = new Set(["❤️","🔥","😂","😎","😭","😮"]);

function startingAuction() {
    return !!state && state.room.status === "live" && Number(state.start_remaining_ms || 0) > 0;
}

function updateStartCountdown(ms) {
    const overlay = $("startOverlay");
    const active = state?.room?.status === "live" && Number(ms) > 0;
    if (active) {
        state.start_remaining_ms = Number(ms);
        const end = performance.now() + Number(ms);
        if (!startAnchor || startAnchor.scope !== roomCode + ":" + state.room.generation) {
            startAnchor = {scope: roomCode + ":" + state.room.generation, end};
            lastStartDigit = null;
            clearTimeout(startHideTimer);
        } else startAnchor.end = Math.min(startAnchor.end, end);
        overlay.classList.remove("hidden", "start-go");
        $("startStatus").textContent = "Get your bids ready";
        paintStartCountdown();
    } else {
        if (state) state.start_remaining_ms = 0;
        if (startAnchor && state?.room?.status === "live" &&
            startAnchor.scope === roomCode + ":" + state.room.generation) {
            overlay.classList.add("start-go");
            $("startNumber").textContent = "BID!";
            $("startStatus").textContent = "Make your move";
            if (typeof playSound === "function") playSound("start");
            clearTimeout(startHideTimer);
            startHideTimer = setTimeout(() => overlay.classList.add("hidden"), 650);
        } else if (state?.room?.status !== "live") {
            clearTimeout(startHideTimer);
            overlay.classList.add("hidden");
        }
        startAnchor = null;
        lastStartDigit = null;
    }
}
function paintStartCountdown() {
    if (!startAnchor) return;
    const digit = Math.max(1, Math.min(5, Math.ceil((startAnchor.end - performance.now()) / 1000)));
    if (digit === lastStartDigit) return;
    lastStartDigit = digit;
    $("startNumber").textContent = String(digit);
    if (typeof playSound === "function") playSound("tick");
}

function showRequestDialog(id, show) {
    const d = $(id);
    if (!show) {
        if (d.open) d.close();
        if (popupPending === id) popupPending = null;
        return;
    }
    // Wait behind an existing settings / invite dialog; never conceal its actions.
    if (d.open) return;
    if (document.querySelector("dialog[open]")) { popupPending = id; return; }
    d.showModal();
    popupPending = null;
}
function queuePendingDialog() {
    if (popupPending && !document.querySelector("dialog[open]")) showRequestDialog(popupPending, true);
}
function showReaction(event) {
    if (!event || !reactionChoices.has(event.emoji) || !event.id || seenReactions.has(event.id)) return;
    seenReactions.add(event.id);
    if (seenReactions.size > 160) seenReactions.delete(seenReactions.values().next().value);
    const layer = $("reactionLayer");
    if (layer.childElementCount >= 8) layer.firstElementChild.remove();
    const burst = document.createElement("div");
    burst.className = "emoji-burst";
    burst.style.setProperty("--drift", ((seenReactions.size % 5) - 2) * 16 + "px");
    const emoji = document.createElement("strong"), name = document.createElement("span");
    emoji.textContent = event.emoji;
    name.textContent = event.name;
    burst.append(emoji, name);
    layer.append(burst);
    setTimeout(() => burst.remove(), 2600);
}
function syncReactions() {
    if (!state || !roomCode) return;
    const scope = roomCode + ":" + state.room.generation;
    if (seenReactionRoom !== scope) {
        seenReactionRoom = scope; seenReactions.clear(); $("reactionLayer").replaceChildren();
    }
    const enabled = ["live","paused"].includes(state.room.status) && !startingAuction();
    const bar = $("reactionBar");
    bar.classList.toggle("hidden", !enabled);
    if (enabled && bar.nextElementSibling !== $("chatPanel")) $("chatPanel").before(bar);
    for (const button of bar.querySelectorAll("button")) button.disabled = !connected || reactionBusy;
    if (enabled) for (const event of state.reactions || []) showReaction(event);
    else $("reactionLayer").replaceChildren();
}
async function sendReaction(emoji) {
    if (!roomCode || !connected || reactionBusy || startingAuction() || !reactionChoices.has(emoji)) return;
    reactionBusy = true;
    syncReactions();
    try {
        const response = await api(`/api/rooms/${roomCode}/reaction`, {method:"POST", body:JSON.stringify({emoji})});
        showReaction(response.reaction);
    } catch (error) { toast(error.message); }
    finally { setTimeout(() => { reactionBusy = false; syncReactions(); }, 1250); }
}
function setHomePanel(panel) {
    $("home").dataset.homePanel = panel === "join" ? "join" : "create";
    for (const link of $("home").querySelectorAll(".home-jump a")) {
        const selected = link.getAttribute("href") === "#" + $("home").dataset.homePanel + "-room";
        link.setAttribute("aria-current", selected ? "true" : "false");
    }
    if (matchMedia("(max-width: 720px)").matches)
        $(panel === "join" ? "join-room" : "create-room").scrollTop = 0;
}

// Application-owned, asynchronous confirmations (no blocking browser dialogs).
function askAppDialog({title = "Confirm action", message, action = "Confirm", danger = false, input = null}) {
    const dialog = $("appDialog");
    if (dialog.open) return Promise.resolve(input === null ? false : null);
    $("appDialogTitle").textContent = title;
    $("appDialogMessage").textContent = message;
    const field = $("appDialogInput");
    $("appDialogInputLabel").classList.toggle("hidden", input === null);
    field.value = input ?? "";
    const confirmButton = $("appDialogConfirm");
    confirmButton.textContent = action;
    confirmButton.classList.toggle("danger", danger);
    return new Promise(resolve => {
        let result = input === null ? false : null;
        const finish = () => {
            confirmButton.onclick = null;
            $("appDialogCancel").onclick = null;
            field.onkeydown = null;
            resolve(result);
        };
        dialog.addEventListener("close", finish, {once:true});
        confirmButton.onclick = () => { result = input === null ? true : field.value; dialog.close(); };
        $("appDialogCancel").onclick = () => dialog.close();
        field.onkeydown = event => {
            if (event.key === "Enter" && input !== null) { event.preventDefault(); confirmButton.click(); }
        };
        dialog.showModal();
        if (input === null) $("appDialogCancel").focus();
        else { field.focus(); field.select(); }
    });
}
function confirmApp(message, title, action = "Confirm", danger = false) {
    return askAppDialog({title, message, action, danger});
}
function promptApp(message, initial) {
    return askAppDialog({title:"Edit team name", message, action:"Save", input:initial});
}
