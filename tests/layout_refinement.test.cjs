/* Dependency-free regression tests for the v1.2.0 layout refinement. */
const vm = require("node:vm");
const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");

const root = path.join(__dirname, "..", "static");
const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
const css = fs.readFileSync(path.join(root, "last-raise.css"), "utf8");
const init = fs.readFileSync(path.join(root, "last-raise-init.js"), "utf8");
const app = fs.readFileSync(path.join(root, "app.js"), "utf8");

const buttons = [...html.matchAll(/<button[^>]*class="[^"]*room-icon-action[^"]*"[^>]*id="([^"]+)"[^>]*aria-label="[^"]+"[^>]*>[\s\S]*?<\/button>/g)];
assert.deepEqual(buttons.map(m => m[1]), ["copyCode", "shareInvite", "lobbyPlayersBtn", "leaveRoomBtn"]);
for (const [button] of buttons) {
    assert.match(button, /<svg class="room-action-icon"/);
    assert.match(button, /<span class="room-action-label"/);
}
assert.doesNotMatch(html, /class="lobby-quick-links"/);
assert.match(css, /#game\.lobby-active \.game-top \.invite-actions\s*\{[^}]*grid-template-columns:\s*repeat\(4,/);
assert.match(css, /#game\.lobby-active \.game-top \.room-action-label\s*\{\s*display:\s*none/);
assert.match(html, /class="room-settings-grid"[\s\S]*?id="coins"[\s\S]*?id="increment"[\s\S]*?id="currency"[\s\S]*?id="duration"/);
console.log("PASS: four accessible lobby icons, mobile layout rules, desktop labels, combined room settings.");

const intro = init.slice(init.indexOf("    // Replay after"), init.lastIndexOf("})();"));
const storage = new Map();
const idleLimit = 15 * 60 * 1000;
let now = 1000;

function launch(roomCode = null, reducedMotion = false) {
    const events = {};
    const classes = new Set(["hidden"]);
    const timers = new Map();
    let next = 1, plays = 0;

    const document = {documentElement:{dataset:{}}, hidden:false, addEventListener: (name, fn) => events[name] = fn};
    const window = {addEventListener: (name, fn) => events[name] = fn};
    const splash = {
        classList: {
            add: x => classes.add(x),
            remove: x => { classes.delete(x); if (x === "hidden") plays++; }
        },
        addEventListener() {}
    };
    vm.runInNewContext(intro, {
        $: () => splash,
        Date: {now: () => now},
        document, window, roomCode, sound:false,
        matchMedia: () => ({matches:reducedMotion}),
        localStorage: {
            getItem: key => storage.get(key),
            setItem: (key, val) => storage.set(key, val)
        },
        setInterval: () => 1,
        setTimeout: (fn, delay) => { assert.equal(delay,4000); const id = next++; timers.set(id, fn); return id; },
        clearTimeout: id => timers.delete(id)
    });
    return {
        get plays() { return plays; },
        hide() { document.hidden = true; events.visibilitychange(); },
        resume() { document.hidden = false; events.visibilitychange(); },
        close() { events.pagehide(); },
        finish() { [...timers.values()].forEach(fn => fn()); }
    };
}

let a = launch();
assert.equal(a.plays, 1);
a.finish(); a.close();
now += idleLimit - 1;
let b = launch();
assert.equal(b.plays, 0);
b.hide(); now += idleLimit; b.resume();
assert.equal(b.plays, 1);
b.finish(); b.close();
now += idleLimit;
let c = launch();
assert.equal(c.plays, 1);
c.finish(); c.close();
now += idleLimit;
assert.equal(launch("ABC123").plays, 0);
now += idleLimit;
assert.equal(launch(null, true).plays, 0);
console.log("PASS: first launch, quick reopen, 15-minute reopen and background resume, room and reduced-motion protection.");

const start = app.indexOf("function acceptRoomState(");
const accept = app.slice(start, app.indexOf("setInterval(() => {", start));
let synced = 0;
const context = {
    roomCode:"ABC123",
    state:{room:{code:"ABC123",revision:3,status:"live"},auction_remaining:40,start_remaining_ms:0},
    applyPresence(){}, startingAuction:()=>false, updateStartCountdown(){},
    render(){}, setCloudClock(){}, paintCloudTimer(){},
    syncReactions(){ synced++; }
};
vm.createContext(context);
vm.runInContext(accept, context);
context.acceptRoomState({
    room:{code:"ABC123",revision:3,status:"live"},
    players:[],auction_remaining:40,reactions:[{id:"abc",emoji:"🔥"}]
});
assert.equal(synced,1);
assert.equal(context.state.reactions[0].emoji,"🔥");
console.log("PASS: same-revision snapshot forwards received reactions.");
assert.match(css, /#game\.results-active \.game-top \.invite-actions\s*\{[^}]*grid-template-columns:\s*repeat\(3,/);
assert.match(html, /dataset\.introPending = "true"/);
assert.match(html, /html\[data-intro-pending\] body > :not\(#introSplash\)/);
assert.match(css, /intro-playing \.intro-brand[^}]*4s/);
assert.match(html, /id="appDialog"/);
assert.doesNotMatch(app, /\b(?:confirm|alert|prompt)\s*\(/);
console.log("PASS: prepaint splash, four-second animation, three results actions, themed dialog.");
