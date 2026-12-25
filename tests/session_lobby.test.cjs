// Dependency-free regression tests for screen ownership and join validation.
const assert = require("node:assert/strict");
const vm = require("node:vm");
const fs = require("node:fs");
const app = fs.readFileSync("static/app.js","utf8");
const html = fs.readFileSync("static/index.html","utf8");
const css = fs.readFileSync("static/last-raise.css","utf8");
const sessionCode = app.slice(app.indexOf("const SCREEN_KEY"), app.indexOf("// Invitation URLs"));
const shared = new Map(), held = new Set();
let next = 1;
const storage = map => ({getItem:key=>map.get(key)??null,setItem:(key,val)=>map.set(key,val)});
const lockAPI = {request: (key,opts,callback) => {
    assert.equal(opts.ifAvailable,true);
    if (held.has(key)) return Promise.resolve(callback(null));
    held.add(key);
    return callback({name:key});
}};
function screen({tab=new Map(),reload=false,locks=true}={}) {
    const calls = [];
    const ctx=vm.createContext({
        localStorage:storage(shared),sessionStorage:storage(tab),
        performance:{getEntriesByType:()=>[{type:reload?"reload":"navigate"}]},
        navigator:locks?{locks:lockAPI}:{},
        crypto:{getRandomValues:array=>array.fill(next++)},
        api:async (url)=>{calls.push(url);if (!url.includes("takeover=true")) throw Object.assign(new Error("This session is active on another screen."),{status:409});return {ok:true};},
        confirmApp:async()=>ctx.approve,
        Error,
    });
    vm.runInContext(sessionCode,ctx);
    return {ctx, calls, tab, id:async()=>{await vm.runInContext("sessionReady",ctx);return vm.runInContext("sessionClient",ctx);}};
}
async function testScreens() {
    const a=screen(), first=await a.id();
    vm.runInContext("rememberScreen()",a.ctx);
    assert.equal(first.length,64);
    const b=screen({tab:new Map(a.tab)}), second=await b.id();
    assert.notEqual(first,second,"duplicate screen must obtain a fresh credential");
    assert.equal(shared.get("last_raise_active_screen"),first,"unapproved screen must not overwrite the active screen");
    b.ctx.approve=false;
    await assert.rejects(vm.runInContext('withTakeover("/api/session/claim",{method:"POST"})',b.ctx),/cancelled/);
    assert.equal(b.calls.length,1);
    b.ctx.approve=true;
    await vm.runInContext('withTakeover("/api/session/claim",{method:"POST"})',b.ctx);
    assert.match(b.calls.at(-1),/takeover=true/);
    vm.runInContext("rememberScreen()",b.ctx);
    assert.equal(shared.get("last_raise_active_screen"),second);
    held.delete("last-raise-screen:"+second);
    const refreshed=screen({tab:b.tab,reload:true});
    assert.equal(await refreshed.id(),second,"ordinary reload retains the authorized screen");
    const fallback=screen({tab:new Map(b.tab),reload:true,locks:false});
    assert.notEqual(await fallback.id(),second,"no Web Locks: require explicit claim rather than reuse a copied secret");
}
async function testJoin() {
    const join = app.slice(app.indexOf("let joinCheckTimer"), app.indexOf('$("joinForm").onsubmit'));
    const els=new Map(), timers=new Map(), requests=[];
    let tick=0;
    function element(id) {
        if (!els.has(id)) els.set(id,{
            value:"",textContent:"",required:false,disabled:false,
            classList:{classes:new Set(),toggle(k,v){v?this.classes.add(k):this.classes.delete(k);}},
            addEventListener(){},removeAttribute(){},setAttribute(){}
        });
        return els.get(id);
    }
    const ctx=vm.createContext({
        $:element,joinBusy:false,profile:{token:"test"},roomCode:null,
        normalizeInviteCode:v=>/^[A-Z0-9]{6}$/.test(v)?v:"",
        profileHeaders:()=>({}),
        clearTimeout:id=>timers.delete(id),
        setTimeout:fn=>{timers.set(++tick,fn);return tick;},
        api:url=>new Promise(resolve=>requests.push({url,resolve}))
    });
    vm.runInContext(join,ctx);
    async function pending(code) {
        element("joinCode").value=code;
        vm.runInContext("checkJoinCode()",ctx);
        assert.equal(element("joinSubmit").disabled,true);
        const fire=timers.get(tick);timers.delete(tick);
        return {promise:fire()};
    }
    const first=await pending("ABC123");
    const second=await pending("XYZ890");
    requests[0].resolve({available:true,password_required:false});await first.promise;
    assert.equal(element("joinSubmit").disabled,true,"old code response cannot enable changed input");
    requests[1].resolve({available:true,password_required:true});await second.promise;
    assert.equal(element("joinSubmit").disabled,true,"password room requires password input");
    element("joinPassword").value="secret";vm.runInContext("updateJoinButton()",ctx);
    assert.equal(element("joinSubmit").disabled,false);
    assert.equal(element("joinSubmit").classList.classes.has("join-verified"),true);
    const invalid=await pending("BAD123");
    requests[2].resolve({available:false,password_required:false});await invalid.promise;
    assert.equal(element("joinSubmit").disabled,true);
}
(async()=>{
    await testScreens();
    await testJoin();
    assert.doesNotMatch(html.match(/<input\s+id="itemName"[\s\S]*?>/)[0],/placeholder=/i);
    assert.match(html,/id="editRoomSettings"/);
    assert.match(html,/id="mobileItemName"[\s\S]*id="mobileItemThumb"/);
    assert.match(html,/id="rematchDeparture"/);
    assert.match(css,/\[data-arena="players"\],\[data-arena="activity"\].*#mobileCurrentItem/);
    console.log("PASS: duplicate screen, explicit transfer/cancel, reload, join verification, stale response, mobile item context, lobby edit and blank item field.");
})().catch(error=>{console.error(error);process.exitCode=1;});
