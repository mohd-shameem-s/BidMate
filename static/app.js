let profile = null;

let token = null,
    busy = false,
    connected = false,
    roomCode = null,
    playerId = null,
    state = null,
    socket = null,
    toastTimer = null,
    previousPasses = new Set(),
    passModalTimer = null;

const $ = id => document.getElementById(id);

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


async function api(url, opts = {}) {
    let r = await fetch(url, {
        headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token || ""}`
        },
        ...opts
    });

    let d = await r.json().catch(
        () => ({ detail: "Unexpected server response" })
    );

    if (!r.ok) {
        if (typeof playSound === "function")
            playSound("error");

        throw Error(d.detail || "Request failed");
    }

    return d;
}


function enterGame(code, pid, secret) {
    $("editOrganization").classList.add("hidden");

    token = secret;
    roomCode = code;
    playerId = pid;

    localStorage.setItem(
        "bidmate_session",
        JSON.stringify({ roomCode, playerId, token })
    );

    $("home").classList.add("hidden");
    $("game").classList.remove("hidden");

    connect();
    loadState();
}


function connect() {
    if (socket)
        socket.close();

    let proto = location.protocol === "https:" ? "wss" : "ws";

    socket = new WebSocket(
        `${proto}://${location.host}/ws/${roomCode}?token=${encodeURIComponent(token)}`
    );

    socket.onopen = () => {
        connected = true;

        $("connectionStatus").textContent = "Connected";

        render();
    };

    socket.onmessage = e => {
        let m = JSON.parse(e.data);

        if (m.type === "state") {
            state = m.data;

            detectPasses();
            render();
        }
    };

    socket.onclose = e => {
        connected = false;

        $("connectionStatus").textContent =
            "Disconnected — reconnecting";

        render();

        if (e.code === 1008) {
            exitRoom();
            return;
        }

        if (roomCode)
            setTimeout(() => {
                if (!socket || socket.readyState === WebSocket.CLOSED)
                    connect();
            }, 1800);
    };
}


async function loadState() {
    try {
        state = await api(`/api/rooms/${roomCode}`);

        previousPasses = new Set(
            (state.items || []).flatMap(
                i => (i.passes || []).map(
                    p => `${state.room.generation}:${state.room.round}:${i.id}:${p.player_id}`
                )
            )
        );

        render();

    } catch (e) {
        exitRoom();
        toast(e.message);
    }
}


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

        enterGame(d.code, d.player_id, d.token);
        playSound("room");

    } catch (e) {
        toast(e.message);
    }
};


$("joinForm").onsubmit = async e => {
    e.preventDefault();

    $("joinError").textContent = "";
    $("joinCode").removeAttribute("aria-invalid");

    try {
        let d = await api(
            `/api/rooms/${$("joinCode").value.trim().toUpperCase()}/join`,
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

        enterGame(d.code, d.player_id, d.token);

    } catch (e) {
        $("joinError").textContent = e.message;
        $("joinCode").setAttribute("aria-invalid", "true");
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
    try {
        await api(`/api/rooms/${roomCode}/start`, {
            method: "POST"
        });

        toast("Auction started! Good luck.");

    } catch (e) {
        toast(e.message);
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

    if (busy || !connected)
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

    if (busy || !connected || item.current_bidder_id === playerId)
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


// Readiness is based only on non-host members, matching the server's start rule.
function lobbyReadiness(room, players) {
    const guests = players.filter(p => p.id !== room.host_id);
    const ready = guests.filter(p => p.ready).length;
    return {
        total: guests.length,
        ready,
        percent: guests.length ? Math.round(ready / guests.length * 100) : 0
    };
}

function lobbyPlayerCard(p, room) {
    const host = p.id === room.host_id;
    const status = host ? ["host", "Host"]
        : p.ready ? ["ready", "Ready"]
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
            <span class="lobby-player-status status-${status[0]}">${status[1]}</span>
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

function render() {
    if (!state)
        return;

    let r = state.room,
        me = state.players.find(p => p.id === playerId);

    if (!me) {
        exitRoom();
        return;
    }

    const isLobby = r.status === "lobby";
    const readiness = lobbyReadiness(r, state.players);
    $("game").classList.toggle("lobby-active", isLobby);
    $("lobbyReadiness").classList.toggle("hidden", !isLobby);
    $("lobbyModeRow").classList.toggle("hidden", !isLobby);
    $("myReadyPanel").classList.toggle("hidden", !isLobby || r.host_id === playerId);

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
        $("readinessHint").textContent = !readiness.total
            ? "Invite at least one more player."
            : readiness.ready === readiness.total
                ? "All non-host players are ready."
                : "Waiting for non-host players to finish.";
        $("myReadyTitle").textContent = me.ready ? "You are ready" : "Ready when you are";
        $("myReadyHint").textContent = me.ready
            ? "Wait for the host, or edit your wishlist."
            : "Finish adding items before the host starts.";
        $("myReadyPanel").classList.toggle("is-ready", !!me.ready);
        const myItems = state.items.filter(item => item.owner_id === playerId).length;
        $("myItemCount").textContent = `Your items: ${myItems}`;
    }

    $("roomCode").textContent = roomCode;
    $("playerCount").textContent = `${state.players.length}/8`;
    $("settingCoins").textContent = coins(r.starting_coins);
    $("settingIncrement").textContent = coins(r.bid_increment);
    $("settingDuration").textContent = r.duration + "s";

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
        }</b>${org(p.organization)}<small>🪙 ${money(p.balance)} · ${p.id === r.host_id
            ? "Host"
            : p.ready
                ? "Ready"
                : p.readiness_request === "waiting"
                    ? "Needs more time"
                    : p.readiness_request === "requested"
                        ? "Reminder sent"
                        : "Adding items"
        }</small></div>${p.id === r.host_id
            ? '<span class="host-label">HOST</span>'
            : ''
        }</div>`
    ).join("");

    $("readyBtn").classList.toggle(
        "hidden",
        r.host_id === playerId
    );

    $("readyBtn").textContent = me.ready
        ? "Edit wishlist"
        : "Done adding items";

    $("itemForm").classList.toggle(
        "hidden",
        !!me.ready && r.host_id !== playerId
    );

    let lobby = r.status === "lobby",
        live = ["live", "paused"].includes(r.status),
        finished = r.status === "finished";

    $("lobbyPanel").classList.toggle("hidden", !lobby);
    $("auctionPanel").classList.toggle("hidden", !live);
    $("resultsPanel").classList.toggle("hidden", !finished);

    $("startBtn").classList.toggle(
        "hidden",
        !lobby || r.host_id !== playerId
    );

    $("startBtn").disabled =
        state.players.length < 2 ||
        state.items.length === 0 ||
        state.players.some(p => p.id !== r.host_id && !p.ready);

    $("hostHint").textContent = r.host_id === playerId
        ? (
            state.players.length < 2
                ? "Waiting for at least one more player."
                : state.items.length === 0
                    ? "Add at least one item to start."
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

    $("hostControls").classList.toggle(
        "hidden",
        !host || finished
    );

    const target = $("memberTarget");
    const old = target.value;

    const options = state.players
        .filter(p => p.id !== playerId)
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

    document.body.classList.toggle("auction-active", live);

    if (live) {
        let item = state.items.find(i => i.status === "live");

        if (!item)
            return;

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

        $("liveItem").innerHTML =
            `<div class="live-art">${item.image_url
                ? `<img src="${esc(item.image_url)}" onerror="this.parentNode.textContent='🎁'">`
                : "🎁"
            }</div><div class="live-copy"><div class="category">${esc(item.category)} · FROM ${esc(item.owner_name).toUpperCase()}</div><h2>${esc(item.name)}</h2><p>${esc(item.description || "Who's taking this one home?")}</p><small class="muted">CURRENT BID</small><div class="live-price">${highest === null
                ? `${money(item.min_bid)} <small class="starting-label">STARTING</small>`
                : `${money(highest)}`
            }</div><div class="leader-label">${item.current_bidder_name
                ? `Leading: ${esc(item.current_bidder_name)}${org(item.current_bidder_organization)}`
                : "No bids yet"
            }</div></div><div class="timer"><small>TIME LEFT</small><span id="timerValue">${remaining}s</span><progress max="${r.duration}" value="${remaining}"></progress></div>`;

        $("myPurse").textContent = money(me.balance);
        $("myPurseHint").textContent = `${me.name}'s remaining purse`;

        $("nextBid").textContent = money(next);
        $("bidBtn").textContent = `Bid ${coins(next)} ↗`;

        $("bidBtn").disabled =
            busy ||
            !connected ||
            r.status === "paused" ||
            passed ||
            item.current_bidder_id === playerId ||
            next > me.balance ||
            remaining <= 0;

        $("bidBtn").classList.toggle("hidden", passed);

        $("passBtn").disabled =
            busy ||
            !connected ||
            r.status === "paused" ||
            passed ||
            item.current_bidder_id === playerId ||
            remaining <= 0;

        $("passBtn").classList.toggle("hidden", passed);
        $("passedNotice").classList.toggle("hidden", !passed);

        $("passBtn").textContent = item.current_bidder_id === playerId
            ? "Leading — cannot pass"
            : "Pass on this item ↗";

        $("customBid").disabled = $("bidBtn").disabled;

        $("bidHistory").innerHTML = item.bids.length
            ? item.bids.map(
                b => `<div class="bid-row"><span>${esc(b.name)}${org(b.organization)}${b.player_id === playerId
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


$("homeBtn").onclick = () => {
    localStorage.removeItem('bidmate_session');

    roomCode = null;

    location.reload();
};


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
    a.download = 'bidmate-results.csv';

    a.click();

    URL.revokeObjectURL(url);
};


try {
    const saved = JSON.parse(
        localStorage.getItem('bidmate_session')
    );

    if (saved?.token)
        enterGame(saved.roomCode, saved.playerId, saved.token);

} catch {}


let mode = "guest",
    sound = localStorage.getItem("bidmate_sound") === "on",
    audio = null,
    lastChat = "",
    lastSound = null;


function exitRoom() {
    localStorage.removeItem("bidmate_session");

    roomCode = null;

    location.reload();
}


function showProfile(p) {
    profile = p;

    localStorage.setItem(
        "bidmate_profile",
        JSON.stringify(p)
    );

    $("authPanel").classList.add("hidden");
    $("profileBar").classList.remove("hidden");

    const profileText = `${p.name}${p.organization
        ? " · " + p.organization
        : ""
    }${p.guest
        ? " · Guest " + p.id.slice(0, 6)
        : ""
    }`;
    $("profileLabel").innerHTML =
        avatarMarkup(p.avatar) + " " + esc(profileText);

    for (const id of ["createName", "joinName"]) {
        $(id).value = p.name;
        $(id).readOnly = true;
    }

    $("editOrganization").classList.toggle(
        "hidden",
        !!roomCode
    );

    if (!roomCode)
        $("home").classList.remove("hidden");
}


async function editOrganization() {
    if (roomCode || !profile)
        return;

    const value = prompt(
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


$("authForm").onsubmit = async e => {
    e.preventDefault();

    try {
        const p = await api(`/api/profile/${mode}`, {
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
    }
};


$("logoutBtn").onclick = async () => {
    if (roomCode && !confirm("Leave this browser session?"))
        return;

    try {
        await fetch('/api/profile/logout', {
            method: 'POST',
            headers: {
                Authorization: `Bearer ${profile.token}`
            }
        });

    } catch {}

    localStorage.removeItem("bidmate_profile");

    exitRoom();
};


(async () => {
    try {
        const p = JSON.parse(
            localStorage.getItem("bidmate_profile")
        );

        if (p) {
            const r = await fetch('/api/profile', {
                headers: {
                    Authorization: `Bearer ${p.token}`
                }
            });

            if (r.ok)
                showProfile(await r.json());
            else
                localStorage.removeItem("bidmate_profile");
        }

    } catch {}

    if (roomCode)
        $("authPanel").classList.add("hidden");
})();


async function control(action) {
    try {
        await api(
            `/api/rooms/${roomCode}/control/${action}?target=${encodeURIComponent($("memberTarget").value)}`,
            {
                method: "POST"
            }
        );

    } catch (e) {
        toast(e.message);
    }
}


$("transferBtn").onclick = () => {
    if (confirm("Transfer host privileges?"))
        control("transfer");
};


$("removeBtn").onclick = () => {
    if (confirm("Remove this player and their wishlist?"))
        control("remove");
};


$("pauseBtn").onclick = () => control(
    state.room.status === "paused" ? "resume" : "pause"
);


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


function unlockAudio() {
    if (!sound)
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


$("soundBtn").textContent = sound
    ? "🔊 Sound on"
    : "🔇 Sound off";


$("soundBtn").onclick = async () => {
    sound = !sound;

    if (!sound && typeof stopAudio === "function")
        stopAudio();

    localStorage.setItem(
        "bidmate_sound",
        sound ? "on" : "off"
    );

    $("soundBtn").textContent = sound
        ? "🔊 Sound on"
        : "🔇 Sound off";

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
                        await api("/api/auth/google", {
                            method: "POST",
                            body: JSON.stringify({
                                credential: response.credential
                            })
                        })
                    );

                    if (!profile.organization)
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


document.documentElement.dataset.theme =
    localStorage.getItem("bidmate_theme") === "light" ? "light" : "dark";


$("themeBtn").onclick = () => {
    const t = document.documentElement.dataset.theme === "dark"
        ? "light"
        : "dark";

    document.documentElement.dataset.theme = t;

    localStorage.setItem("bidmate_theme", t);
};
