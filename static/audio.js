// Audio preferences are local to each browser. State snapshots are compared, never replayed.

const audioGroups = {
    auction: 'Auction sounds',
    wishlist: 'Wishlist notifications',
    victory: 'Victory celebrations',
    countdown: 'Countdown',
    chat: 'Chat notifications',
    connection: 'Connection alerts',
    feedback: 'Button feedback',
    vibration: 'Mobile vibration'
};


let audioPrefs = {
    volume: 75,
    theme: 'arcade',
    ...Object.fromEntries(
        Object.keys(audioGroups).map(k => [k, true])
    )
};


try {
    Object.assign(
        audioPrefs,
        JSON.parse(localStorage.getItem('bidmate_audio') || '{}')
    );
} catch {}


const soundThemes = {
    arcade: {
        wave: 'triangle',
        pitch: 1
    },

    classic: {
        wave: 'sine',
        pitch: .8
    },

    premium: {
        wave: 'sine',
        pitch: 1.25
    },

    minimal: {
        wave: 'sine',
        pitch: 1
    }
};


const patterns = {
    readyRequest: [660, 880, 1047],
    readyWait: [520, 440],
    readyDone: [523, 659, 784],
    allReady: [523, 659, 784, 1047],
    add: [740, 990],
    error: [220, 165],
    welcome: [392, 523, 659, 784],
    room: [440, 660, 880],
    join: [587, 784],
    leave: [392, 294],
    host: [523, 784, 1047],
    item: [440, 440],
    outbid: [880, 440, 880],
    sold: [196, 147],
    round: [392, 523, 784, 1047],
    lost: [330, 220],
    restored: [440, 660],
    rematch: [330, 440, 660]
};


for (const [k, notes] of Object.entries(patterns))
    tunes[k] = notes.map((f, i) => [f, i * .14, .13]);


const groups = {
    readyRequest: 'wishlist',
    readyWait: 'wishlist',
    readyDone: 'wishlist',
    allReady: 'wishlist',
    add: 'wishlist',
    win: 'victory',
    finish: 'victory',
    tick: 'countdown',
    chat: 'chat',
    lost: 'connection',
    restored: 'connection',
    error: 'feedback',
    welcome: 'feedback',
    enable: 'feedback',
    room: 'feedback'
};


const priorities = {
    win: 10,
    finish: 9,
    readyRequest: 8,
    outbid: 7,
    allReady: 6,
    error: 6,
    readyDone: 5,
    readyWait: 5,
    tick: 0,
    chat: 1
};


let activeNodes = [],
    audioUntil = 0,
    audioPriority = -1;


function stopAudio() {
    for (const n of activeNodes) {
        try {
            n.stop();
        } catch {}
    }

    activeNodes = [];
    audioUntil = 0;
    audioPriority = -1;
}


function playSound(kind) {
    if (
        !sound ||
        !audio ||
        audio.state !== 'running' ||
        !audioPrefs[groups[kind] || 'auction'] ||
        !tunes[kind]
    )
        return;

    const volume = Math.max(
        0,
        Math.min(100, Number(audioPrefs.volume) || 0)
    ) / 100;

    if (!volume)
        return;

    const priority = priorities[kind] ?? 3;

    if (
        audio.currentTime < audioUntil &&
        priority < audioPriority
    )
        return;

    stopAudio();

    audioPriority = priority;

    const theme =
        soundThemes[audioPrefs.theme] || soundThemes.arcade;

    const notes = audioPrefs.theme === 'minimal'
        ? tunes[kind].slice(0, 2)
        : tunes[kind];

    for (const [freq, delay, duration] of notes) {
        const o = audio.createOscillator(),
            g = audio.createGain(),
            t = audio.currentTime + delay;

        o.type = theme.wave;
        o.frequency.value = freq * theme.pitch;

        g.gain.setValueAtTime(.0001, t);

        g.gain.linearRampToValueAtTime(
            .12 * volume,
            t + .01
        );

        g.gain.exponentialRampToValueAtTime(
            .0001,
            t + duration
        );

        o.connect(g);
        g.connect(audio.destination);

        activeNodes.push(o);

        o.onended = () => {
            o.disconnect();
            g.disconnect();

            activeNodes = activeNodes.filter(n => n !== o);
        };

        o.start(t);
        o.stop(t + duration + .01);

        audioUntil = Math.max(audioUntil, t + duration);
    }
}


function haptic(kind) {
    if (audioPrefs.vibration && navigator.vibrate)
        navigator.vibrate(
            kind === 'win'
                ? [40, 50, 70]
                : kind === 'outbid'
                    ? [60, 40, 60]
                    : 35
        );
}


function playStateSound() {
    if (!state || !roomCode)
        return;

    const r = state.room,
        item = state.items.find(i => i.status === 'live'),
        me = state.players.find(p => p.id === playerId);

    if (!me)
        return;

    const next = {
        scope: roomCode + ':' + playerId,
        gen: r.generation,
        status: r.status,
        round: r.round,
        id: item?.id,
        bid: item?.bids?.[0]?.id,
        leader: item?.current_bidder_id,
        remaining: state.auction_remaining,

        players: state.players.map(p => ({
            id: p.id,
            ready: p.ready,
            request: p.readiness_request
        })),

        request: me.readiness_request,
        host: r.host_id,

        wins: state.purchases.map(p => ({
            id: p.item_id,
            winner: p.winner_id
        })),

        unsold: state.items.filter(
            i => ['unsold', 'retry'].includes(i.status)
        ).length,

        chat: state.chat?.at(-1)
    };

    const old = lastSound;

    lastSound = next;

    if (!old || old.scope !== next.scope) {
        if (next.request === 'requested')
            playSound('readyRequest');

        return;
    }

    if (old.gen !== next.gen) {
        playSound('rematch');

        return;
    }

    const events = [];

    const fresh = next.wins.filter(
        p => !old.wins.some(q => q.id === p.id)
    );

    if (fresh.some(p => p.winner === playerId))
        events.push('win');
    else if (fresh.length)
        events.push('sold');

    if (
        next.status === 'finished' &&
        old.status !== 'finished'
    )
        events.push('finish');

    if (
        next.request === 'requested' &&
        old.request !== 'requested'
    )
        events.push('readyRequest');

    if (next.host === playerId) {
        const others = next.players.filter(
            p => p.id !== playerId
        );

        const before = old.players.filter(
            p => p.id !== playerId
        );

        if (
            next.players.length >= 2 &&
            next.players.every(p => p.ready) &&
            !(old.players.length >= 2 && old.players.every(p => p.ready))
        )
            events.push('allReady');

        else if (
            others.some(
                p => p.ready &&
                    !before.find(q => q.id === p.id)?.ready
            )
        )
            events.push('readyDone');

        else if (
            others.some(
                p => p.request === 'waiting' &&
                    before.find(q => q.id === p.id)?.request !== 'waiting'
            )
        )
            events.push('readyWait');
    }

    if (
        next.host === playerId &&
        old.host !== playerId
    )
        events.push('host');

    if (next.players.length > old.players.length)
        events.push('join');

    if (next.players.length < old.players.length)
        events.push('leave');

    if (
        next.status === 'paused' &&
        old.status !== 'paused'
    )
        events.push('pause');

    if (
        old.status === 'paused' &&
        next.status === 'live'
    )
        events.push('resume');

    if (
        next.round !== old.round &&
        next.round === 2
    )
        events.push('round');

    else if (
        next.status === 'live' &&
        old.status === 'lobby'
    )
        events.push('start');

    else if (
        next.id &&
        next.id !== old.id
    )
        events.push('item');

    if (next.unsold > old.unsold)
        events.push('unsold');

    if (
        next.id === old.id &&
        next.bid &&
        next.bid !== old.bid
    ) {
        if (
            old.leader === playerId &&
            next.leader !== playerId
        ) {
            events.push('outbid');
            haptic('outbid');
        }

        else if (next.leader === playerId)
            events.push('bid');
    }

    if (
        next.chat?.id !== old.chat?.id &&
        next.chat &&
        next.chat.name !== me.name
    )
        events.push('chat');

    if (
        next.status === 'live' &&
        next.remaining !== old.remaining &&
        next.remaining > 0 &&
        next.remaining <= 3
    )
        events.push('tick');

    events.sort(
        (a, b) => (priorities[b] ?? 3) - (priorities[a] ?? 3)
    );

    const event = events.find(
        k => audioPrefs[groups[k] || 'auction']
    );

    if (event)
        playSound(event);
}


let wasConnected = null;


const connectionObserver = new MutationObserver(() => {
    if (!roomCode)
        return;

    if (
        wasConnected !== null &&
        wasConnected !== connected
    )
        playSound(connected ? 'restored' : 'lost');

    wasConnected = connected;
});


connectionObserver.observe(
    $('connectionStatus'),
    {
        childList: true,
        subtree: true,
        characterData: true
    }
);


function saveAudio() {
    localStorage.setItem(
        'bidmate_audio',
        JSON.stringify(audioPrefs)
    );
}


$('audioSettings').onclick = () => {
    const d = document.createElement('dialog');

    d.className = 'audio-dialog';

    d.innerHTML =
        `<h2>Sound &amp; Haptics</h2><label class="audio-check"><input id="audioEnabled" type="checkbox"> Enable game sounds</label><label for="audioVolume">Master volume <output id="audioPercent"></output></label><input id="audioVolume" type="range" min="0" max="100" step="5"><label for="audioTheme">Sound theme</label><select id="audioTheme"><option value="arcade">Arcade Gaming</option><option value="classic">Classic Auction</option><option value="premium">Premium Chimes</option><option value="minimal">Minimal Notifications</option></select><div class="audio-options">${Object.entries(audioGroups).map(
            ([k, v]) => `<label class="audio-check"><input type="checkbox" data-audio="${k}">${v}</label>`
        ).join('')}</div><div class="audio-actions"><button class="btn ghost" id="audioPreview">Preview sound</button><button class="btn primary" id="audioClose">Done</button></div>`;

    document.body.append(d);

    const q = id => d.querySelector('#' + id);

    q('audioEnabled').checked = sound;
    q('audioVolume').value = audioPrefs.volume;
    q('audioPercent').textContent = audioPrefs.volume + '%';
    q('audioTheme').value = audioPrefs.theme;

    d.querySelectorAll('[data-audio]').forEach(el => {
        el.checked = audioPrefs[el.dataset.audio];

        el.onchange = () => {
            audioPrefs[el.dataset.audio] = el.checked;

            saveAudio();
        };
    });

    q('audioEnabled').onchange = () => {
        sound = q('audioEnabled').checked;

        localStorage.setItem(
            'bidmate_sound',
            sound ? 'on' : 'off'
        );

        $('soundBtn').textContent = sound
            ? '🔊 Sound on'
            : '🔇 Sound off';

        if (sound)
            unlockAudio();
        else
            stopAudio();
    };

    q('audioVolume').oninput = () => {
        audioPrefs.volume = +q('audioVolume').value;

        q('audioPercent').textContent =
            audioPrefs.volume + '%';

        saveAudio();
        stopAudio();
    };

    q('audioTheme').onchange = () => {
        audioPrefs.theme = q('audioTheme').value;

        saveAudio();
    };

    q('audioPreview').onclick = async () => {
        unlockAudio();

        if (audio)
            await audio.resume().catch(() => {});

        playSound('readyRequest');
    };

    q('audioClose').onclick = () => d.close();

    d.onclose = () => d.remove();

    d.showModal();
};
