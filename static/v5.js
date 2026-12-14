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

        $('dashboardPanel').classList.remove('hidden');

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
    $('dashboardPanel').classList.add('hidden');


$('rematchBtn').onclick = async () => {
    if (!confirm('Start a new game with the same members and wishlist?'))
        return;

    try {
        await api(`/api/rooms/${roomCode}/rematch`, {
            method: 'POST'
        });
    } catch (e) {
        toast(e.message);
    }
};


let extraKey = '',
    extraStatus = '',
    extraGeneration = 0;


function renderExtras() {
    let r = state.room;

    let live = state.items.find(i => i.status === 'live');

    $('upcomingItems').innerHTML =
        state.items
            .filter(i => ['pending', 'retry'].includes(i.status))
            .slice(0, 8)
            .map(
                i => `<p>${esc(i.name)} · ${esc(money(i.min_bid))}${i.status === 'retry' ? ' · Round 2' : ''}</p>`
            )
            .join('') || '<p>No upcoming items</p>';

    $('rematchBtn').classList.toggle(
        'hidden',
        r.host_id !== playerId || r.status !== 'finished'
    );

    if (r.status === 'finished') {
        $('report').innerHTML =
            `<h3>Auction report</h3><p>${state.purchases.length} sold · ${state.items.filter(i => i.status === 'unsold').length} unsold</p>` +
            state.players.map(p => {
                let spent = r.starting_coins - p.balance;

                return `<div class="report-row"><b>${esc(p.name)}</b><progress max="${r.starting_coins}" value="${spent}"></progress><span>${esc(money(spent))}</span></div>`;
            }).join('');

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
});


$('installBtn').onclick = async () => {
    if (installEvent) {
        await installEvent.prompt();

        installEvent = null;

        $('installBtn').classList.add('hidden');
    }
};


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
        p => p.id !== playerId && !p.ready
    );

    $('requestReady').classList.toggle(
        'hidden',
        !host || !lobby || !waiting.length
    );

    $('requestReady').disabled =
        readinessBusy ||
        waiting.every(p => p.readiness_request === 'requested');

    $('readinessNotice').classList.toggle(
        'hidden',
        !lobby || host || me?.readiness_request !== 'requested'
    );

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

    popup.classList.remove('hidden');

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
