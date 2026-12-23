// Dependency-free navigation regression tests using a simulated browser history.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const source = fs.readFileSync("static/navigation.js","utf8");

function fixture(initialRoom = false) {
    const nodes = new Map();
    const listeners = {};
    const storage = new Map();
    const entries = [null];
    let current = 0, reloads = 0, calls = [];
    const context = vm.createContext({URL, setTimeout: () => 0, matchMedia:()=>({matches:true})});
    const element = id => {
        if (!nodes.has(id)) {
            const classes = new Set(id === "installBtn" ? ["hidden"] : []);
            nodes.set(id,{
                classList:{contains:k=>classes.has(k),toggle:(k,v)=>v?classes.add(k):classes.delete(k)},
                attrs:{}, setAttribute(k,v){this.attrs[k]=v;}, focus(){}, addEventListener(){},
                open:false, showModal(){this.open=true;}, close(){this.open=false;},
                content:"", textContent:"", click(){}
            });
        }
        return nodes.get(id);
    };
    Object.assign(context,{
        $:element, profile:{name:"Guest"}, sound:true, roomCode:initialRoom?"ROOM":null,
        state:{room:{status:"finished"}}, joinBusy:false, pendingInvite:"", invalidInvite:false, leavingRoom:false,
        document:{documentElement:{dataset:{theme:"dark"}},body:element("body"),querySelector:()=>element("meta"), querySelectorAll:()=>[],addEventListener(){}},
        localStorage:{setItem:(k,v)=>storage.set(k,v)},
        window:{addEventListener:(k,fn)=>listeners[k]=fn,scrollTo(){}},
        location:{href:"https://example.test/",reload:()=>reloads++},
        history:{get state(){return entries[current]},replaceState(v){entries[current]=v;},pushState(v){entries.splice(++current);entries[current]=v;},back(){if(current>0){current--;return listeners.popstate({state:entries[current]});}}},
        toast(){},leaveCurrentRoom:async (message,ask)=>{
            calls.push(ask);
            if(context.deny) return false;
            context.roomCode=null;vm.runInContext("navigationReloadHome()",context);return true;
        }
    });
    vm.runInContext(source+"\ninitNavigation();",context);
    return {context,element,storage,entries,calls, get reloads(){return reloads},run:s=>vm.runInContext(s,context)};
}
(async()=>{
    const home=fixture();
    home.run("openNavigationMenu()");
    assert.equal(home.element("sideMenu").open,true);
    assert.equal(home.element("menuToggle").attrs["aria-expanded"],"true");
    assert.equal(home.context.history.state.bidmateNav.drawer,true);
    await home.context.history.back();
    assert.equal(home.element("sideMenu").open,false);
    assert.equal(home.context.history.state.bidmateNav.screen,"home");
    home.run('setBidMateTheme("light")');
    assert.equal(home.storage.get("bidmate_theme"),"light");
    assert.equal(home.element("lightTheme").attrs["aria-pressed"],"true");
    home.context.sound=false;home.run("updateSoundToggle()");
    assert.equal(home.element("soundBtn").attrs["aria-pressed"],"false");
    home.context.profile=null;home.run("syncNavigationMenu()");
    assert.equal(home.element("menuPreferences").classList.contains("hidden"),true);
    assert.equal(home.element("menuToggle").classList.contains("hidden"),true);
    const room=fixture(true);
    room.run("openNavigationMenu()");
    await room.context.history.back();
    assert.equal(room.context.roomCode,"ROOM");
    await room.context.history.back();
    assert.deepEqual(room.calls,[false]); // finished: no departure confirmation
    assert.equal(room.reloads,1);
    const active=fixture(true);
    active.context.state.room.status="live";
    active.context.deny=true;
    await active.context.history.back();
    assert.deepEqual(active.calls,[true]);
    assert.equal(active.context.history.state.bidmateNav.screen,"room");
    assert.equal(active.reloads,0);
    active.context.deny=false;
    await active.run("navigateHome()");
    assert.equal(active.reloads,1);
    console.log("Navigation assertions passed: drawer, preferences, auth, results Back and active departure.");
})().catch(e=>{console.error(e);process.exitCode=1;});
