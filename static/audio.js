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
    theme: 'neon',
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


// Original synthesized sound identities: layered lead, bass and filtered overtones.
const soundThemes = {
    neon: {name:'Neon Pulse', description:'Glassy synth plucks and bright octave accents.', wave:'triangle', overtone:'sine', pitch:1, speed:.83, harmonic:.22, interval:2, bass:.24, gain:.88, cutoff:4200, attack:.005},
    cyber: {name:'Cyber Arena', description:'Punchy low-end and filtered competitive synth stabs.', wave:'sawtooth', overtone:'triangle', pitch:.82, speed:.75, harmonic:.18, interval:1.5, bass:.36, gain:.75, cutoff:1700, attack:.004},
    royal: {name:'Royal Auction', description:'Warm bell harmonies and spacious victory chords.', wave:'sine', overtone:'sine', pitch:1.06, speed:1.20, harmonic:.32, interval:2.76, bass:.20, gain:.92, cutoff:6000, attack:.013},
    rush: {name:'Arcade Rush', description:'Quick pixel-inspired leads and bouncy harmonies.', wave:'square', overtone:'triangle', pitch:1.12, speed:.69, harmonic:.17, interval:2, bass:.19, gain:.70, cutoff:2500, attack:.004},
    zen: {name:'Zen Flow', description:'Soft rounded plucks and gentle confirmation notes.', wave:'sine', overtone:'triangle', pitch:.93, speed:1.05, harmonic:.08, interval:1.5, bass:0, gain:.66, cutoff:2200, attack:.018}
};
const priorThemes = {arcade:'neon',classic:'royal',premium:'royal',minimal:'zen'};
audioPrefs.theme = priorThemes[audioPrefs.theme] || audioPrefs.theme;
if (!Object.hasOwn(soundThemes, audioPrefs.theme)) audioPrefs.theme = 'neon';
const categorySamples = {auction:'bid', wishlist:'readyRequest', victory:'win',
    countdown:'tick', chat:'chat', connection:'restored', feedback:'enable', vibration:'vibration'};

// Tuples: frequency, start offset, duration, relative intensity.
// Chords, rhythmic plucks and subtle bass accents make actions distinct.
Object.assign(tunes, {
    bid: [[392,0,.09,.45],[784,0,.10,.9],[1175,.055,.14,.8]],
    win: [[392,0,.32,.55],[784,0,.20,.9],[988,.10,.20,.8],[1175,.20,.30,.9],[1568,.30,.42,.65],[1175,.30,.38,.45]],
    finish: [[262,0,.44,.5],[523,0,.18,.8],[659,.11,.18,.75],[784,.22,.20,.8],[1047,.34,.42,.8],[1319,.34,.36,.45]],
    pass: [[587,0,.085,.45],[392,.065,.18,.55]],
    start: [[330,0,.15,.5],[660,0,.14,.8],[880,.10,.14,.8],[1320,.20,.27,.85]],
    unsold: [[440,0,.14,.55],[294,.095,.23,.45]],
    tick: [[1047,0,.055,.46]],
    pause: [[660,0,.10,.55],[330,.08,.18,.5]],
    resume: [[440,0,.10,.55],[880,.075,.20,.7]],
    chat: [[1047,0,.08,.55],[1568,.055,.11,.4]],
    enable: [[523,0,.11,.55],[784,.065,.19,.65]],
    readyRequest: [[698,0,.12,.7],[1047,.09,.15,.8],[1397,.20,.23,.8]],
    readyWait: [[523,0,.12,.55],[392,.09,.16,.45]],
    readyDone: [[659,0,.12,.6],[988,.075,.17,.7]],
    allReady: [[523,0,.28,.5],[785,0,.15,.72],[1047,.09,.18,.8],[1319,.19,.28,.72]],
    add: [[740,0,.09,.6],[1109,.05,.15,.7]],
    error: [[196,0,.12,.6],[233,.095,.15,.45]],
    welcome: [[392,0,.22,.45],[784,.03,.16,.6],[988,.13,.18,.6],[1175,.22,.25,.7]],
    room: [[440,0,.13,.6],[660,.085,.14,.65],[880,.17,.23,.7]],
    join: [[587,0,.10,.6],[880,.07,.17,.67]],
    leave: [[494,0,.10,.45],[330,.075,.16,.5]],
    host: [[392,0,.20,.5],[784,0,.13,.65],[1047,.09,.22,.7]],
    item: [[523,0,.09,.65],[1047,.06,.12,.65]],
    outbid: [[277,0,.12,.6],[831,0,.10,.85],[554,.095,.10,.8],[831,.19,.18,.7]],
    sold: [[262,0,.13,.65],[523,.055,.20,.6]],
    round: [[392,0,.16,.55],[784,.09,.14,.65],[1047,.18,.25,.7]],
    lost: [[392,0,.12,.5],[247,.10,.2,.5]],
    restored: [[523,0,.10,.55],[784,.09,.17,.65]],
    rematch: [[440,0,.14,.55],[660,.08,.14,.65],[990,.16,.25,.75]]
});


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


function playSound(kind, preview = false) {
    if (!audio || audio.state !== 'running' || !tunes[kind]) return false;
    if (!preview && (!sound || !audioPrefs[groups[kind] || 'auction'])) return false;
    const volume = Math.max(0, Math.min(100, Number(audioPrefs.volume) || 0)) / 100;
    if (!volume) return false;

    const priority = preview ? 11 : (priorities[kind] ?? 3);
    if (!preview && audio.currentTime < audioUntil && priority < audioPriority) return false;
    stopAudio();
    audioPriority = priority;

    const theme = soundThemes[audioPrefs.theme] || soundThemes.neon;
    const notes = audioPrefs.theme === 'zen' && !['win','finish'].includes(kind)
        ? tunes[kind].slice(0, 2) : tunes[kind];
    const now = audio.currentTime + .012;

    // Every voice is short-lived. Smooth envelopes, filtered harmonics and
    // a quiet sub layer keep game cues expressive without continuous audio.
    function voice(freq, t, duration, intensity, wave, pan = 0, glide = false) {
        const o = audio.createOscillator(), g = audio.createGain();
        const peak = Math.max(.0002, .082 * volume * intensity * theme.gain);
        o.type = wave;
        o.frequency.setValueAtTime(freq, t);
        if (glide) o.frequency.exponentialRampToValueAtTime(freq * .72, t + duration);
        g.gain.setValueAtTime(.0001, t);
        g.gain.linearRampToValueAtTime(peak, t + Math.min(theme.attack, duration / 3));
        g.gain.exponentialRampToValueAtTime(.0001, t + duration);
        const filter = audio.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = theme.cutoff;
        filter.Q.value = .55;
        o.connect(filter); filter.connect(g);
        const stereo = typeof audio.createStereoPanner === 'function' ? audio.createStereoPanner() : null;
        if (stereo) { stereo.pan.value = pan; g.connect(stereo); stereo.connect(audio.destination); }
        else g.connect(audio.destination);
        activeNodes.push(o);
        o.onended = () => {
            o.disconnect(); filter.disconnect(); g.disconnect(); if (stereo) stereo.disconnect();
            activeNodes = activeNodes.filter(n => n !== o);
        };
        o.start(t); o.stop(t + duration + .012);
        audioUntil = Math.max(audioUntil, t + duration);
    }

    for (const [index, [freq, delay, duration, intensity = .65]] of notes.entries()) {
        const t = now + delay * theme.speed;
        const length = duration * theme.speed;
        const f = freq * theme.pitch;
        const pan = index % 2 ? .16 : -.16;
        voice(f, t, length, intensity, theme.wave, pan);
        if (theme.harmonic && freq >= 330)
            voice(f * theme.interval, t + .006, Math.max(.025,length * .68),
                intensity * theme.harmonic, theme.overtone, -pan);
        if (theme.bass && index === 0 && length >= .07)
            voice(Math.max(65,f / 4), t, Math.min(.22,length * 1.3),
                intensity * theme.bass, 'sine', 0, audioPrefs.theme === 'cyber');
    }
    return true;
}

// Deliberate previews bypass mute/category preferences, not volume.
// Only direct user gestures call this helper.
let previewRequest = 0;
async function previewCategory(category) {
    const request = ++previewRequest;
    if (category === 'vibration') {
        if (typeof navigator.vibrate !== 'function') return 'Vibration is not supported on this device.';
        return navigator.vibrate([35,45,60]) ? 'Vibration sample requested.' : 'Vibration is unavailable.';
    }
    if (!Number(audioPrefs.volume)) return 'Increase the volume to hear a preview.';
    unlockAudio(true);
    if (!audio) return 'Audio is unavailable in this browser.';
    try { if (audio.state !== 'running') await audio.resume(); }
    catch { return 'Tap Test again to allow audio playback.'; }
    if (request !== previewRequest) return '';
    return playSound(categorySamples[category] || 'win', true)
        ? 'Playing ' + (audioGroups[category] || soundThemes[audioPrefs.theme].name) + '.'
        : 'Audio could not play. Tap Test again.';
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
    ) {
        if (!state.start_remaining_ms) events.push('start');
    } else if (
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
    if (document.querySelector('.audio-dialog[open]')) return;
    const d = document.createElement('dialog');
    d.className = 'audio-dialog';
    d.setAttribute('aria-labelledby', 'audioTitle');
    d.innerHTML = `<h2 id="audioTitle">Audio settings</h2>
        <label class="audio-check"><input id="audioEnabled" type="checkbox"> Enable game sounds</label>
        <label for="audioVolume">Master volume <output id="audioPercent"></output></label>
        <input id="audioVolume" type="range" min="0" max="100" step="5">
        <label for="audioTheme">Sound theme</label>
        <select id="audioTheme">${Object.entries(soundThemes).map(([key,t]) => `<option value="${key}">${t.name}</option>`).join('')}</select>
        <p id="audioThemeDescription"></p>
        <div class="audio-options">${Object.entries(audioGroups).map(([key,label]) =>
            `<div class="audio-option"><label class="audio-check"><input type="checkbox" data-audio="${key}">${label}</label>
            <button type="button" class="btn ghost audio-test" data-preview="${key}" aria-label="Test ${label}">Test</button></div>`).join('')}</div>
        <p id="audioStatus" role="status">Test sounds play at the selected volume, even when game sounds are off.</p>
        <div class="audio-actions"><button class="btn ghost" id="audioPreview">Preview theme</button><button class="btn primary" id="audioClose">Done</button></div>`;

    document.body.append(d);
    const q = id => d.querySelector('#' + id);
    const status = msg => { if (msg && d.open) q('audioStatus').textContent = msg; };
    const showTheme = () => q('audioThemeDescription').textContent = soundThemes[audioPrefs.theme].description;
    const preview = async key => status(await previewCategory(key));

    q('audioEnabled').checked = sound;
    q('audioVolume').value = audioPrefs.volume;
    q('audioPercent').textContent = audioPrefs.volume + '%';
    q('audioTheme').value = audioPrefs.theme;
    showTheme();
    d.querySelectorAll('[data-audio]').forEach(el => {
        el.checked = !!audioPrefs[el.dataset.audio];
        el.onchange = () => {
            const key = el.dataset.audio;
            audioPrefs[key] = el.checked;
            saveAudio();
            if (el.checked) preview(key);
            else {
                ++previewRequest; stopAudio();
                if (key === 'vibration' && typeof navigator.vibrate === 'function') navigator.vibrate(0);
                status(audioGroups[key] + ' disabled.');
            }
        };
    });
    d.querySelectorAll('[data-preview]').forEach(el => el.onclick = () => preview(el.dataset.preview));
    q('audioEnabled').onchange = () => {
        sound = q('audioEnabled').checked;
        localStorage.setItem('bidmate_sound', sound ? 'on' : 'off');
        if (typeof updateSoundToggle === 'function') updateSoundToggle();
        else $('soundBtn').textContent = sound ? '🔊 Sound on' : '🔇 Sound off';
        if (sound) preview('feedback');
        else { ++previewRequest; stopAudio(); status('Game sounds muted. Test is still available.'); }
    };
    q('audioVolume').oninput = () => {
        audioPrefs.volume = +q('audioVolume').value;
        q('audioPercent').textContent = audioPrefs.volume + '%';
        saveAudio(); ++previewRequest; stopAudio();
    };
    q('audioVolume').onchange = () => preview('feedback');
    q('audioTheme').onchange = () => {
        audioPrefs.theme = q('audioTheme').value;
        saveAudio(); showTheme(); preview('theme');
    };
    q('audioPreview').onclick = () => preview('theme');
    q('audioClose').onclick = () => d.close();
    d.onclose = () => { ++previewRequest; stopAudio(); d.remove(); };
    d.showModal();
};
