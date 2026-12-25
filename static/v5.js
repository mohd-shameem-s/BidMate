function profileHeaders() {
    return {
        "Content-Type": "application/json",
        Authorization: `Bearer ${profile?.token || ""}`
    };
}


$("auctionMode").onchange = () => {
    const m = $("auctionMode").value;

    $("duration").value = m === "rapid"
        ? 8
        : m === "ipl"
            ? 30
            : 15;

    if (m === "ipl")
        $("shuffle").checked = true;
};


$("teamStyleBtn").onclick = () => {
    if (roomCode)
        return toast("Change team style before joining a room");

    const dialog = document.createElement('dialog');

    dialog.innerHTML = '<form method="dialog"><h2>Team customization</h2><label>Team color</label><input type="color" id="teamColor"><label>Team logo (PNG, JPEG, WebP)</label><input type="file" id="teamLogo" accept="image/png,image/jpeg,image/webp"><button value="cancel" class="btn ghost">Cancel</button><button value="save" class="btn primary">Save</button></form>';

    document.body.append(dialog);

    dialog.querySelector('#teamColor').value =
        profile.team_color || '#694be4';

    dialog.onclose = async () => {
        try {
            if (dialog.returnValue === 'save') {
                let logo = profile.team_logo || '',
                    f = dialog.querySelector('#teamLogo').files[0];

                if (f) {
                    if (f.size > 70000)
                        throw Error('Choose an image under 70 KB');

                    logo = await new Promise((resolve, reject) => {
                        let reader = new FileReader();

                        reader.onload = () => resolve(reader.result);
                        reader.onerror = reject;

                        reader.readAsDataURL(f);
                    });
                }

                showProfile(
                    await api('/api/team-style', {
                        method: 'PATCH',
                        headers: profileHeaders(),
                        body: JSON.stringify({
                            color: dialog.querySelector('#teamColor').value,
                            logo
                        })
                    })
                );
            }
        } catch (e) {
            toast(e.message);
        } finally {
            dialog.remove();
        }
    };

    dialog.showModal();
};


$('dashboardBtn').onclick = async () => {
    try {
        let rows = await api('/api/dashboard', {
            headers: profileHeaders()
        });

        if (!$('dashboardPanel').open) $('dashboardPanel').showModal();

        $('dashboardContent').innerHTML =
            `<p>Auctions played: ${rows.length} · Items won: ${rows.reduce((n, r) => n + r.won, 0)}</p>` +
            rows.map(
                r => `<article class="history-entry"><b>${esc(r.code)} · ${esc(r.mode)} · Game ${r.generation}</b><p>${r.won} wins · ${r.spent} ${esc(r.currency)} spent</p>${r.items.map(
                    i => `<small>${esc(i.name)} · ${i.final_price}</small>`
                ).join('<br>')}</article>`
            ).join('');

    } catch (e) {
        toast(e.message);
    }
};


$('closeDashboard').onclick = () =>
    $('dashboardPanel').close();


let rematchBusy = false, rematchNoticeScope = "";
let departureScope = "", knownMembers = new Map();
async function rematchAction(path, params = "") {
    if (rematchBusy || !state) return;
    rematchBusy = true;
    renderRematch();
    try {
        const result = await api(`/api/rooms/${roomCode}/rematch${path}?generation=${state.room.generation}${params}`, {method:"POST"});
        if (result.state) acceptRoomState(result.state);
    } catch (e) { toast(e.message); }
    finally {
        rematchBusy = false;
        if (state) renderRematch();
    }
}
$('rematchRequest').onclick = () => rematchAction("/request");
$('rematchAccept').onclick = () => rematchAction("/respond", "&accept=true");
$('rematchDecline').onclick = () => rematchAction("/respond", "&accept=false");
$('rematchBtn').onclick = async () => {
    const code = roomCode, generation = state?.room?.generation;
    if (await confirmApp("Other members will leave the room and their wishlist entries will not carry over.", "Start with confirmed players?", "Start rematch") &&
        code === roomCode && generation === state?.room?.generation && state.room.status === "finished") rematchAction("");
};

function renderRematch() {
    const r = state.room, me = state.players.find(p => p.id === playerId);
    if (r.status !== "finished" || !me) return;
    const host = r.host_id === playerId;
    const open = !!r.rematch_open;
    const scope = `${roomCode}:${r.generation}`;
    const requestedBy = state.players.find(p => p.id === r.rematch_requester);
    $("rematchNoticeText").textContent = (requestedBy?.name || "A player") + " invited you to another auction.";
    const online = state.players.filter(p => p.presence === "online");
    const eligible = online.length >= 2;
    if (departureScope !== scope) { departureScope = scope; knownMembers = new Map(); }
    const newlyLeft = state.players.filter(p => p.presence === "left" && knownMembers.has(p.id) && knownMembers.get(p.id) !== "left");
    for (const p of state.players) knownMembers.set(p.id, p.presence);
    if (newlyLeft.length) toast(newlyLeft.map(p => p.name).join(", ") + " left the room. " + (eligible ? "Remaining players can rematch." : "At least two online players are needed to rematch."));
    const departed = state.players.filter(p => p.presence === "left");
    $("rematchDeparture").classList.toggle("hidden", !departed.length);
    $("rematchDeparture").textContent = departed.length ? departed.map(p => p.name).join(", ") + " left the room and cannot join this rematch." : "";
    const pending = open && eligible && me.rematch_response === "pending";
    showRequestDialog("rematchNotice", pending);
    $("popupAccept").disabled = $("popupDecline").disabled = rematchBusy || !connected;
    const confirmed = state.players.filter(p => p.presence === "online" && p.rematch_response === "accepted");
    $('rematchHint').textContent = !eligible ? "At least two online players are needed for a rematch. Your results are saved." : !open
        ? "Anyone can invite the room to play again. The host starts with confirmed online players."
        : `${confirmed.length} confirmed online · At least two including the host are required.`;
    $('rematchMembers').innerHTML = state.players.map(p => {
        const label = p.presence === "left" ? "Left" : p.rematch_response === "accepted" ? "Accepted" : p.rematch_response === "declined" ? "Declined" : open ? "Waiting" : "Not invited";
        return `<div class="rematch-member"><span>${esc(p.name)}${p.id === r.host_id ? " · Host" : ""}</span><span>${presenceBadge(p)} <b>${label}</b></span></div>`;
    }).join("");
    const controls = {rematchRequest:!open, rematchAccept:open && me.rematch_response !== "accepted", rematchDecline:open && me.rematch_response !== "declined", rematchBtn:host && open};
    for (const [id, visible] of Object.entries(controls)) {
        $(id).classList.toggle("hidden", !visible);
        $(id).disabled = rematchBusy || !connected || !eligible || (id === "rematchBtn" && (confirmed.length < 2 || !confirmed.some(p => p.id === playerId)));
    }
}

let extraKey = '',
    extraStatus = '',
    extraGeneration = 0;


function buildAuctionSummary(snapshot, meId) {
    const sold = snapshot.purchases || [];
    const unsold = snapshot.items.filter(i => i.status === "unsold");
    const myWins = sold.filter(p => p.winner_id === meId);
    const sum = list => list.reduce((total, p) => total + Number(p.final_price || 0), 0);
    const highest = sold.reduce((best, item) => !best || item.final_price > best.final_price ? item : best, null);
    const me = snapshot.players.find(p => p.id === meId);
    return {sold, unsold, myWins, totalSpent: sum(sold), mySpent: sum(myWins), highest, me};
}

function renderFinalSummary() {
    const summary = buildAuctionSummary(state, playerId);
    const {sold, unsold, myWins, totalSpent, mySpent, highest, me} = summary;
    const budget = Number(state.room.starting_coins) || 0;
    const percent = value => Math.max(0, Math.min(100, Math.round(value / Math.max(1, budget) * 100)));
    $('resultRoomText').textContent = `Room ${roomCode} · ${sold.length + unsold.length} completed items`;
    $('resultStats').innerHTML = [
        ["Sold", sold.length], ["Unsold", unsold.length], ["Total spent", money(totalSpent)]
    ].map(([label,value]) => `<div class="result-stat"><small>${label}</small><strong>${esc(value)}</strong></div>`).join("");
    $('personalResult').innerHTML = `<h3>Your auction summary</h3>
        <div class="personal-result-grid">
            <div><small>Items won</small><strong>${myWins.length}</strong></div>
            <div><small>Spent</small><strong>${esc(money(mySpent))}</strong></div>
            <div><small>Remaining</small><strong>${esc(money(me?.balance || 0))}</strong></div>
        </div>
        <label for="personalResultProgress">Wallet used: ${percent(mySpent)}%</label>
        <progress id="personalResultProgress" max="100" value="${percent(mySpent)}"></progress>
        ${highest ? `<div class="highest-item"><small>Highest-priced item</small><strong>${esc(highest.item_name)} · ${esc(money(highest.final_price))}</strong><span>Won by ${esc(highest.winner_name || "Unknown")}</span></div>` : '<p>No items were sold.</p>'}`;
    $('report').innerHTML = '<h3>Wallet utilization</h3>' + state.players.map(p => {
        const spent = sold.filter(x => x.winner_id === p.id).reduce((n,x) => n + Number(x.final_price || 0), 0);
        return `<div class="result-player-wallet"><div><b>${esc(p.name)}</b>${org(p.organization)}</div><progress max="100" value="${percent(spent)}" aria-label="${esc(p.name)} wallet used"></progress><span>${esc(money(spent))} · ${percent(spent)}%</span></div>`;
    }).join("");
}

function renderExtras() {
    let r = state.room;

    let live = state.items.find(i => i.status === 'live');

    $('upcomingItems').innerHTML =
        state.items
            .filter(i => ['pending', 'retry'].includes(i.status))
            .slice(0, 8)
            .map(
                i => `<div class="upcoming-card"><div><strong>${esc(i.name)}</strong><small>${i.status === 'retry' ? 'Round 2 · Unsold retry' : esc(i.category)}</small></div><span>${esc(money(i.min_bid))}</span></div>`
            )
            .join('') || '<p>No upcoming items</p>';

    if (r.status === 'finished') {
        renderRematch();
        renderFinalSummary();

        if (extraStatus === 'live' || extraStatus === 'paused') {
            document.body.classList.add('celebrate');

            setTimeout(
                () => document.body.classList.remove('celebrate'),
                2200
            );
        }
    }

    let key = live?.bids?.[0]?.id;

    if (
        key &&
        extraKey &&
        key !== extraKey &&
        extraGeneration === r.generation
    ) {
        $('liveItem').classList.remove('bid-flash');

        requestAnimationFrame(
            () => $('liveItem').classList.add('bid-flash')
        );

        haptic("bid");
    }

    extraKey = key;
    extraStatus = r.status;
    extraGeneration = r.generation;
}


let installEvent;


window.addEventListener('beforeinstallprompt', e => {
    e.preventDefault();

    installEvent = e;

    $('installBtn').classList.remove('hidden');
    syncNavigationMenu();
});


$('installBtn').onclick = async () => {
    if (installEvent) {
        await installEvent.prompt();

        installEvent = null;

        $('installBtn').classList.add('hidden');
        syncNavigationMenu();
        if (!profile) closeNavigationMenu();
    }
};


window.addEventListener('appinstalled', () => {
    installEvent = null;
    $('installBtn').classList.add('hidden');
    syncNavigationMenu();
    if (!profile) closeNavigationMenu();
});

if ('serviceWorker' in navigator && window.isSecureContext)
    navigator.serviceWorker.register('/sw.js').catch(() => {});


let wake;


async function keepAwake() {
    try {
        if (
            state?.room.status === 'live' &&
            document.visibilityState === 'visible' &&
            !wake &&
            navigator.wakeLock
        ) {
            wake = await navigator.wakeLock.request('screen');

            wake.addEventListener('release', () => wake = null);
        }

        else if (state?.room.status !== 'live' && wake) {
            await wake.release();

            wake = null;
        }
    } catch {}
}


setInterval(keepAwake, 3000);


document.addEventListener('visibilitychange', () => {
    if (!document.hidden && roomCode) {
        if (!socket || socket.readyState === WebSocket.CLOSED)
            connect();

        keepAwake();
    }
});


const modeDescriptions = {
    classic: "Classic · 15s default. Traditional bidding at a balanced pace.",
    rapid: "Rapid · 8s default. Quick decisions and fast bidding.",
    ipl: "IPL-style · 30s default. Cricket categories, individual wallets and shuffled items by default.",
    custom: "Custom · 5–60s. Set your own countdown and bid increment."
};


function updateModeInfo() {
    $('modeInfo').textContent =
        modeDescriptions[$('auctionMode').value] +
        ` Current timer: ${$('duration').value}s.`;
}


const oldModeChange = $('auctionMode').onchange;


$('auctionMode').onchange = () => {
    oldModeChange();

    updateModeInfo();
};


$('duration').addEventListener('input', updateModeInfo);


updateModeInfo();


let readinessBusy = false;


function renderReadiness() {
    const r = state.room,
        me = state.players.find(p => p.id === playerId),
        host = r.host_id === playerId,
        lobby = r.status === 'lobby';

    const waiting = state.players.filter(
        p => p.id !== playerId && isAvailable(p) && !p.ready
    );

    $('requestReady').classList.toggle(
        'hidden',
        !host || !lobby || !waiting.length
    );

    $('requestReady').disabled =
        readinessBusy ||
        waiting.every(p => p.readiness_request === 'requested');

    showRequestDialog("readinessNotice", lobby && !host && me?.readiness_request === "requested");
    if (r.status !== "finished") showRequestDialog("rematchNotice", false);

    $('needTime').disabled =
        $('finishNow').disabled = readinessBusy;
}


const previousExtras = renderExtras;


renderExtras = function () {
    previousExtras();

    renderReadiness();
};


async function readinessAction(path) {
    if (readinessBusy || !connected)
        return;

    readinessBusy = true;

    renderReadiness();

    try {
        await api(`/api/rooms/${roomCode}/${path}`, {
            method: 'POST'
        });

        await loadState();

    } catch (e) {
        toast(e.message);

    } finally {
        readinessBusy = false;

        if (state)
            renderReadiness();
    }
}


$('requestReady').onclick = () =>
    readinessAction('request-ready');


$('needTime').onclick = () =>
    readinessAction('readiness-response?done=false');


$('finishNow').onclick = () =>
    readinessAction('readiness-response?done=true');


let winScope = '',
    seenWins = new Set(),
    winTimeout;


function celebratePersonalWin() {
    const scope = `${roomCode}:${playerId}:${state.room.generation}`;

    const wins = state.purchases.filter(
        p => p.winner_id === playerId
    );

    if (scope !== winScope) {
        winScope = scope;

        seenWins = new Set(wins.map(p => p.item_id));

        return;
    }

    const fresh = wins.filter(
        p => !seenWins.has(p.item_id)
    );

    wins.forEach(p => seenWins.add(p.item_id));

    if (!fresh.length)
        return;

    const win = fresh.at(-1),
        popup = $('winPopup');

    $('winItem').textContent = win.item_name;

    $('winPrice').textContent = money(win.final_price);

    $('winBalance').textContent =
        `Remaining wallet: ${money(win.winner_balance)}`;

    popup.classList.remove('hidden', 'win-bounce');
    void popup.offsetWidth;
    popup.classList.add('win-bounce');

    clearTimeout(winTimeout);

    winTimeout = setTimeout(
        () => popup.classList.add('hidden'),
        2400
    );

    haptic("win");
}


$('winDismiss').onclick = () => {
    $('winPopup').classList.add('hidden');

    clearTimeout(winTimeout);
};


const renderBeforeWin = render;


render = function () {
    renderBeforeWin();

    if (state && roomCode)
        celebratePersonalWin();
};
