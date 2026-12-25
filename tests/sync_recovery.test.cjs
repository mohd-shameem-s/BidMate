// Simulate a silent socket and independent HTTP sync without network dependencies.
const assert = require("node:assert/strict");
const vm = require("node:vm");
const fs = require("node:fs");
const app = fs.readFileSync("static/app.js", "utf8");
const code = app.slice(app.indexOf("let heartbeatBusy ="), app.indexOf("\n\nfunction detectPasses()"));
let now = 100, next = 0, renders = 0, requests = [], responses = [], timers = new Map();
const callbacks = {};
const elements = new Map();
const ctx = vm.createContext({
    roomCode:"ABC123", token:"test-token", playerId:"me", state:null,
    socket:null, sessionClient:"test-screen", connected:false, previousPasses:new Set(),
    $:id => { if (!elements.has(id)) elements.set(id, {}); return elements.get(id); },
    performance:{now:()=>now}, Date, AbortController,
    document:{hidden:false,addEventListener:(key,fn)=>callbacks[key]=fn},
    window:{addEventListener:(key,fn)=>callbacks[key]=fn},
    setTimeout:(fn,delay)=>{timers.set(++next,{fn,delay});return next;},
    clearTimeout:id=>timers.delete(id),
    setInterval:fn=>{callbacks.watchdog=fn;},
    render:()=>renders++, startingAuction:()=>false, updateStartCountdown(){},
    applyPresence(){}, setCloudClock(){},paintCloudTimer(){},
    acceptRoomState:state=>{ctx.state=state;},
    exitRoom:()=>{ctx.roomCode=null;vm.runInContext("stopRoomSync()",ctx);},
    requestJSON:async (url,opts,timeout) => {
        requests.push({url,timeout});
        if (url.endsWith("/presence")) return {response:{ok:true},data:{}};
        const result = responses.shift();
        if (result instanceof Error) throw result;
        return await result;
    },
    location:{protocol:"https:",host:"example.test"}
});
vm.runInContext(code,ctx);
const snapshot=(revision,status)=>({response:{ok:true},data:{type:"state",transport:"http",data:{room:{code:"ABC123",revision,status,generation:1},items:[],players:[],auction_remaining:10,start_remaining_ms:0}}});
const sync=()=>vm.runInContext("syncRoom()",ctx);
(async()=>{
    responses.push(snapshot(4,"live")); await sync();
    assert.equal(ctx.connected,true);
    assert.equal(ctx.state.room.revision,4);
    assert.equal(requests[0].url,"/api/rooms/ABC123/sync");
    assert.equal(requests[0].timeout,5000);
    assert.equal(ctx.socket,null); // cloud has no dependency on a WebSocket
    now+=900; responses.push(snapshot(5,"paused")); await sync();
    assert.equal(ctx.state.room.status,"paused");
    assert.match(requests.at(-1).url,/revision=4$/);
    now+=1000; responses.push(snapshot(6,"live")); await sync();
    assert.equal(ctx.state.room.status,"live");
    now+=1000; responses.push(snapshot(5,"paused")); await sync();
    assert.equal(ctx.state.room.revision,6,"late snapshot must never roll back the game");
    now+=6000; callbacks.watchdog();
    assert.equal(ctx.connected,false);
    responses.push(new Error("timeout")); await sync();
    assert.equal(ctx.connected,false);
    responses.push(snapshot(8,"finished")); await sync();
    assert.equal(ctx.connected,true);
    assert.equal(ctx.state.room.status,"finished");
    assert.equal(requests.at(-1).url,"/api/rooms/ABC123/sync");
    // The next room must never receive a delayed response from a prior session.
    let release;
    responses.push(new Promise(resolve=>{release=resolve;}));
    const pending = sync();
    const count = requests.length;
    await sync();
    assert.equal(requests.length,count,"one synchronization request at a time");
    vm.runInContext("stopRoomSync()",ctx);
    ctx.roomCode="NEW123"; ctx.token="new-token"; ctx.state=null;
    release(snapshot(9,"finished"));
    await pending;
    assert.equal(ctx.state,null,"old-room response rejected after session change");
    // Restore room for terminal auth test.
    ctx.roomCode="ABC123"; ctx.token="test-token";
    responses.push({response:{status:401,ok:false},data:{}}); await sync();
    assert.equal(ctx.roomCode,null);
    assert.equal(ctx.connected,false);
    console.log("PASS: independent timed HTTP sync, pause/resume, stale response rejection, outage recovery and revoked session.");
})().catch(e=>{console.error(e);process.exitCode=1;});
