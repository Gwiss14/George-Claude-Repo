#!/usr/bin/env python3
"""Builds jane-and-finch.html from live.html.

live.html is the bundled page as it was published (its source is on no branch),
so new features are patched into the bundle. Every anchor must match exactly once.

    python3 patch.py
"""
import pathlib

here = pathlib.Path(__file__).parent
s = (here / "live.html").read_text()


def rep(old, new, count=1):
    global s
    n = s.count(old)
    assert n == count, f"{n} matches (wanted {count}) for: {old[:70]}"
    s = s.replace(old, new)


# ---------------------------------------------------------------- data
DATA = r'''
const RR_EVO={
dragon:{name:"Dragon Rounds",a:"haymaker",b:"crit",text:"bullets hit 50% harder"},
storm:{name:"Bullet Storm",a:"quick",b:"multi",text:"fire 25% faster"},
ghost:{name:"Ghost Step",a:"sneakers",b:"dodge",text:"run 20% faster"},
payday:{name:"Payday",a:"magnet",b:"secondwind",text:"double coin pull, 50% more coins"}},
RR_EVOHINT=(run,key)=>{for(const[k,v]of Object.entries(RR_EVO)){if(run.evos?.[k]||v.a!==key&&v.b!==key)continue;const o=v.a===key?v.b:v.a;return`<em class="evo">Evolves into ${v.name} with ${Ra[o].name} (both level 3)</em>`}return""},
RR_PASS={season:"SEASON 1 · BLOCK PARTY",per:150,mission:100,tiers:[
{coins:40},{coins:50},{look:"hat.beanie"},{coins:60},{look:"tracer.confetti"},
{coins:80},{look:"outfit.blockparty"},{perk:1},{coins:100},{look:"gun.chrome"},
{coins:120},{look:"hat.headset"},{coins:140},{look:"outfit.neon"},{coins:160},
{perk:1},{look:"tracer.goldenhour"},{coins:200},{look:"hat.partyhat"},{look:"outfit.legend",coins:500}]},
RR_MISSIONS={
ko:{name:"KO 150 zombies",goal:150,get:t=>t.kills},
time:{name:"Stay alive 5 minutes in total",goal:300,get:t=>t.time},
coins:{name:"Bank 120 coins",goal:120,get:t=>Math.floor(t.bank)},
boss:{name:"Drop Grudge twice",goal:2,get:t=>t.stats?.bossKills||0},
chest:{name:"Open 2 chests",goal:2,get:t=>t.stats?.chests||0},
evo:{name:"Evolve a skill",goal:1,get:t=>t.stats?.evos||0},
level:{name:"Reach level 8 in one round",goal:8,max:1,get:t=>t.juno.level}},
RR_PASSFN={
get(n){const d=new Date,day=`${d.getFullYear()}-${d.getMonth()+1}-${d.getDate()}`,p=n.pass||(n.pass={xp:0,claimed:{},day:"",m:[]});p.claimed||(p.claimed={});if(p.day!==day||!p.m||p.m.length!==3){p.day=day;const ids=Object.keys(RR_MISSIONS);let h=7;for(const c of day)h=(h*31+c.charCodeAt(0))%100003;p.m=[];for(;p.m.length<3;){const id=ids.splice(h%ids.length,1)[0];h=Math.floor(h/7)+13;p.m.push({id,v:0,done:0})}}return p},
tier(p){return Math.min(RR_PASS.tiers.length,Math.floor(p.xp/RR_PASS.per))},
perk(n){const p=this.get(n);let k=0;RR_PASS.tiers.forEach((t,i)=>{t.perk&&p.claimed[i+1]&&k++});return k},
ready(n){const p=this.get(n),T=this.tier(p);let k=0;for(let i=1;i<=T;i++)p.claimed[i]||k++;return k},
finish(n,run,xg){const p=this.get(n),t0=this.tier(p),done=[];let add=xg;for(const m of p.m){if(m.done)continue;const M=RR_MISSIONS[m.id],v=M.get(run);m.v=M.max?Math.max(m.v,v):m.v+v;m.v>=M.goal&&(m.v=M.goal,m.done=1,add+=RR_PASS.mission,done.push(M.name))}p.xp+=add;return{xp:add,tier:this.tier(p),up:this.tier(p)>t0,done}},
claim(n,i){const p=this.get(n),t=RR_PASS.tiers[i-1];if(!t||p.claimed[i]||this.tier(p)<i)return!1;p.claimed[i]=1;t.coins&&(n.bank+=t.coins);return!0},
label(t){const a=[];if(t.look){const[c,id]=t.look.split(".");a.push(`${RR_LOOKS[c][id].name} ${RR_LOOK_NAMES[c].toLowerCase()}`)}t.perk&&a.push("+1 reroll every round");t.coins&&a.push(`${t.coins} coins`);return a.join(" + ")}};
Object.assign(RR_LOOKS.hat,{
beanie:{name:"Block Beanie",text:"Battle pass tier 3.",pass:3,parts:[["c",.1,.15,.13,.2,0,15026253],["c",.04,.04,.04,.29,0,16774880]]},
headset:{name:"Headset",text:"Battle pass tier 12.",pass:12,parts:[["b",.36,.1,.1,.1,0,3126952],["b",.3,.03,.05,.25,0,1710626]]},
partyhat:{name:"Party Hat",text:"Battle pass tier 19.",pass:19,parts:[["c",.01,.12,.3,.3,0,16734929],["c",.03,.03,.03,.46,0,16763196]]}});
Object.assign(RR_LOOKS.outfit,{
blockparty:{name:"Block Party",text:"Battle pass tier 7.",pass:7,top:3126952,bottom:16734929},
neon:{name:"Neon Night",text:"Battle pass tier 14.",pass:14,top:10354431,bottom:1382172},
legend:{name:"Corner Legend",text:"Battle pass tier 20. The whole block knows.",pass:20,top:16763196,bottom:12597547}});
Object.assign(RR_LOOKS.gun,{chrome:{name:"Chrome",text:"Battle pass tier 10.",pass:10,c:14212312}});
Object.assign(RR_LOOKS.tracer,{
confetti:{name:"Confetti",text:"Battle pass tier 5. Pink bullets.",pass:5,c:16734929},
goldenhour:{name:"Golden Hour",text:"Battle pass tier 17. Orange bullets.",pass:17,c:16747038}});
'''
rep("];class gl{constructor(t={}){", "];" + DATA + "class gl{constructor(t={}){")

# ---------------------------------------------------------------- sim
rep("this.revives=t.revive?1:0,",
    "this.revives=t.revive?1:0,this.rerolls=2+(this.passPerk||0),this.evos={},this.vac=0,this.chestPick=!1,"
    "this.stats={chests:0,evos:0,bossKills:0},")
rep('get dmgMul(){return(1+.25*this.lv("haymaker"))*(1+.08*(this.meta.might||0))}',
    'get dmgMul(){return(1+.25*this.lv("haymaker"))*(1+.08*(this.meta.might||0))*(this.evos.dragon?1.5:1)}')
rep("/(1+.06*(this.meta.ammo||0))", "/(1+.06*(this.meta.ammo||0))*(this.evos.storm?.75:1)")
rep("*(1+.05*(this.meta.swift||0))", "*(1+.05*(this.meta.swift||0))*(this.evos.ghost?1.2:1)")
rep('get magnet(){return bt.xp.magnet*(1+.45*this.lv("magnet"))}',
    'get magnet(){return bt.xp.magnet*(1+.45*this.lv("magnet"))*(this.evos.payday?2:1)*(this.vac>0?40:1)}')
rep("get coinMul(){return(", "get coinMul(){return(this.evos.payday?1.5:1)*(")

# drops on a kill: chest from Grudge and some brutes, rare magnet or bomb from anyone
rep('const a=this.juno,o=this.lv("secondwind");',
    '(t.kind==="boss"||t.kind==="brute"&&Math.random()<.06)&&this.drop(t,"chest");'
    't.kind==="boss"&&this.stats.bossKills++;'
    'e!=="boom"&&Math.random()<.012&&this.drop(t,Math.random()<.5?"vac":"bomb");'
    'const a=this.juno,o=this.lv("secondwind");')
rep("pickups(t){const e=this.juno,n=bt.xp,s=this.magnet;",
    "pickups(t){this.vac=Math.max(0,this.vac-t);const e=this.juno,n=bt.xp,s=this.magnet;")
rep("if(r.dead=!0,r.heal){", "if(r.dead=!0,r.drop){this.take(r);continue}if(r.heal){")
rep('choose(t){if(this.phase!=="levelup")return;', 'choose(t){if(this.phase!=="levelup")return;this.chestPick=!1;')
rep('this.pendingLevels--,this.choices=null,this.phase="play",this.emit({type:"chose"',
    'this.checkEvo(),this.pendingLevels--,this.choices=null,this.phase="play",this.emit({type:"chose"')
rep("cleanup(){this.enemies.some",
    'drop(t,k){this.coins.push({x:t.x,z:t.z,px:t.x,pz:t.z,y:.6,py:.6,vx:Un(-1,1),vz:Un(-1,1),vy:5,value:0,drop:k,age:0})}'
    'take(r){const k=r.drop,j=this.juno;if(k==="chest")this.stats.chests++,this.pendingLevels++,this.chestPick=!0,this.bank+=15*this.coinMul;'
    'else if(k==="vac")this.vac=1.5;'
    'else{for(const q of this.enemies){if(q.dead)continue;const c=q.x-j.x,l=q.z-j.z,h=Math.hypot(c,l);h>9||this.damage(q,q.kind==="boss"?80:400,3,c/(h||1),l/(h||1),"boom")}'
    'this.emit({type:"boom",x:j.x,z:j.z,r:9})}this.emit({type:"drop",kind:k,x:r.x,z:r.z})}'
    'checkEvo(){for(const[k,v]of Object.entries(RR_EVO))!this.evos[k]&&this.lv(v.a)>=3&&this.lv(v.b)>=3&&'
    '(this.evos[k]=1,this.stats.evos++,this.emit({type:"evolve",key:k,name:v.name}))}'
    'reroll(){this.phase!=="levelup"||this.rerolls<=0||this.choices[0]==="heal"||(this.rerolls--,this.offerLevelUp())}'
    "cleanup(){this.enemies.some")

# ---------------------------------------------------------------- view
rep("n.add(this.coins),this.cans=new Yn(",
    "n.add(this.coins),this.drops=new Yn(new Ce(.5,.38,.36),Yi(16777215),12),this.drops.frustumCulled=!1,"
    "this.dropCol={chest:new Rt(14256671),vac:new Rt(3842303),bomb:new Rt(15026253)},"
    "this.drops.setColorAt(0,this.dropCol.chest),this.drops.count=0,n.add(this.drops),this.cans=new Yn(")
rep("let f=0,p=0;for(const x of s.coins){if(x.heal){",
    "let f=0,p=0,dn=0;for(const x of s.coins){if(x.drop){if(dn<12){"
    "this.tmp.position.set(Ie(x.px,x.x,t),Ie(x.py,x.y,t)+.3+Math.sin(n*3+dn)*.08,Ie(x.pz,x.z,t)),"
    "this.tmp.rotation.set(0,n*1.6,0),this.tmp.scale.setScalar(x.drop===\"chest\"?1.25:.9),this.tmp.updateMatrix(),"
    "this.drops.setMatrixAt(dn,this.tmp.matrix),this.drops.setColorAt(dn,this.dropCol[x.drop]),dn++}continue}if(x.heal){")
rep("this.coins.count=f,",
    "this.drops.count=dn,this.drops.instanceMatrix.needsUpdate=!0,this.drops.instanceColor.needsUpdate=!0,this.coins.count=f,")
rep('g.fillStyle=o.heal?"#3ee08f":"#ffc93c"', 'g.fillStyle=o.drop?"#ff5ad1":o.heal?"#3ee08f":"#ffc93c"')

# ---------------------------------------------------------------- UI
rep('kt("locker-close").addEventListener("click",()=>this.showTitle()),',
    'kt("locker-close").addEventListener("click",()=>this.showTitle()),'
    'kt("pass-btn").addEventListener("click",()=>this.openPass()),'
    'kt("pass-close").addEventListener("click",()=>this.showTitle()),'
    'kt("reroll-btn").addEventListener("click",()=>this.onReroll?.()),')
rep('["title","hud","levelup","results","shop","modes","maps","locker","paused"]',
    '["title","hud","levelup","results","shop","modes","maps","locker","paused","pass"]')
rep('window.__idle?.(),this.screen("title")', 'this.passBadge(),window.__idle?.(),this.screen("title")')
rep("<span>${o.text(a)}</span></span>", "<span>${o.text(a)}${RR_EVOHINT(t,s)}</span></span>")
rep('kt("levelup-title").textContent=`LEVEL ${t.juno.level}!`,',
    'kt("levelup-title").textContent=t.chestPick?"CHEST! FREE UPGRADE":`LEVEL ${t.juno.level}!`,'
    'kt("reroll-btn").textContent=`REROLL (${t.rerolls} LEFT)`,kt("reroll-btn").hidden=!(t.rerolls>0)||e[0]==="heal",')
rep("n.xp=(n.xp||0)+xg;",
    'n.xp=(n.xp||0)+xg;const PX=RR_PASSFN.finish(n,t,xg);'
    'kt("res-pass").textContent=`PASS +${PX.xp} XP · TIER ${PX.tier}${PX.up?" · NEW REWARD!":""}'
    '${PX.done.length?` · Mission done: ${PX.done.join(", ")}`:""}`;')
rep("has(it,id){return it.rank?", "has(it,id){return it.pass?!!(this.save.pass&&this.save.pass.claimed[it.pass]):it.rank?")
rep("o.locked?(l.textContent=`RANK ${o.locked}`", "o.locked?(l.textContent=o.lockText||`RANK ${o.locked}`")
rep("locked:own||!it.rank?0:it.rank,cost:", 'locked:own?0:it.pass||it.rank||0,lockText:it.pass?`PASS ${it.pass}`:"",cost:')
rep("openMaps(){const t=this.save",
    'passBadge(){const n=this.save,k=RR_PASSFN.ready(n),T=RR_PASSFN.tier(RR_PASSFN.get(n));'
    'kt("pass-btn").innerHTML=`PASS · TIER ${T}${k?` <span class="pip">${k}</span>`:""}`}'
    'openPass(){const n=this.save,p=RR_PASSFN.get(n),T=RR_PASSFN.tier(p),N=RR_PASS.tiers.length,P=RR_PASS.per,e=kt("pass-list");'
    'kt("pass-season").textContent=RR_PASS.season,kt("pass-tier").textContent=`TIER ${T} / ${N}`,'
    'kt("pass-fill").style.width=`${T>=N?100:p.xp%P/P*100}%`,kt("pass-xp").textContent=T>=N?"PASS COMPLETE":`${p.xp%P} / ${P} XP`,'
    'kt("pass-missions").innerHTML=p.m.map(m=>{const M=RR_MISSIONS[m.id];return`<div class="mission${m.done?" done":""}">'
    '<span>${M.name}</span><b>${m.done?"DONE":`${Math.floor(m.v)} / ${M.goal}`} · +${RR_PASS.mission} XP</b>'
    '<i style="width:${Math.min(100,m.v/M.goal*100)}%"></i></div>`}).join("");e.innerHTML="";'
    'RR_PASS.tiers.forEach((t,j)=>{const i=j+1;e.appendChild(this.row({id:`pass-${i}`,name:`TIER ${i}`,text:RR_PASSFN.label(t),'
    'on:!!p.claimed[i],onText:"CLAIMED",locked:T<i?i:0,lockText:"LOCKED",verb:"CLAIM",'
    'go:()=>{RR_PASSFN.claim(n,i)&&(Or.store(n),this.openPass())}}))});this.screen("pass");'
    'e.querySelector("button:not(:disabled)")?.closest(".shop-row").scrollIntoView({block:"center"})}'
    "openMaps(){const t=this.save")

# ---------------------------------------------------------------- main
rep("we=new gl(me.save.shop);", "we=new gl(me.save.shop);me.onReroll=()=>we.reroll();")
rep("we.meta=me.save.shop,", "we.meta=me.save.shop,we.passPerk=RR_PASSFN.perk(me.save),", 2)
rep('case"levelup":Qe("success")',
    'case"evolve":me.banner(`EVOLVED: ${i.name.toUpperCase()}!`,2200),Qe("success");break;'
    'case"drop":{const n=e(i.x,i.z);me.pop(n.x,n.y,i.kind==="chest"?"CHEST!":i.kind==="vac"?"MAGNET!":"BOOM!","big")}Qe("medium");break;'
    'case"levelup":Qe("success")')
rep("#shop-list,#mode-list,#map-list,#locker-list,#debug", "#shop-list,#mode-list,#map-list,#locker-list,#pass-list,#debug")
rep("Object.assign(window,{__run:we,", "Object.assign(window,{__PASS:RR_PASS,__PASSFN:RR_PASSFN,__EVO:RR_EVO,__run:we,")

# ---------------------------------------------------------------- HTML + CSS
rep('<button id="modes-btn" class="small">MODES</button>',
    '<button id="pass-btn" class="small">PASS</button>\n      <button id="modes-btn" class="small">MODES</button>')
rep("Tap ROLL to dodge.</p>", "Tap ROLL to dodge. Grudge and the big ones drop chests: grab them for a free upgrade.</p>")
rep('<div id="cards"></div>', '<div id="cards"></div>\n    <button id="reroll-btn" class="small">REROLL</button>')
rep('<p class="sub" id="res-xp"></p>', '<p class="sub" id="res-xp"></p>\n    <p class="sub" id="res-pass"></p>')
rep('  <section id="locker" class="screen" hidden>',
    '''  <section id="pass" class="screen dim" hidden>
    <h2>BATTLE PASS</h2>
    <p class="sub" id="pass-season"></p>
    <div id="pass-head"><b id="pass-tier">TIER 0</b><div class="bar"><div id="pass-fill"></div></div><span id="pass-xp"></span></div>
    <p class="sub">Free for everyone. Every round and today's missions earn pass XP.</p>
    <div id="pass-missions"></div>
    <div id="pass-list"></div>
    <button id="pass-close" class="small">BACK</button>
  </section>

  <section id="locker" class="screen" hidden>''')
CSS = (
    "#pass-list{display:grid;gap:10px;width:min(420px,92vw);max-height:34vh;overflow-y:auto;touch-action:pan-y;"
    "-webkit-overflow-scrolling:touch;overscroll-behavior:contain;padding:2px 6px 8px 2px}"
    "#pass h2{font-size:44px}#pass{gap:8px}"
    "#pass-head{display:flex;align-items:center;gap:8px;font-size:20px;text-shadow:2px 2px 0 var(--ink)}"
    "#pass-head .bar{width:140px;height:14px;background:#2a1d2e;border:3px solid var(--ink)}"
    "#pass-fill{height:100%;width:0;background:var(--teal)}#pass-xp{font-family:var(--body);font-size:13px}"
    "#pass-missions{display:grid;gap:5px;width:min(420px,92vw)}"
    ".mission{position:relative;display:flex;justify-content:space-between;gap:8px;padding:6px 10px 8px;font-family:var(--body);"
    "font-size:13px;font-weight:700;letter-spacing:0;color:var(--paper);background:#0b0b10cc;border:2px solid var(--ink);overflow:hidden}"
    ".mission b{font-weight:700;white-space:nowrap}.mission i{position:absolute;left:0;bottom:0;height:3px;background:var(--teal)}"
    ".mission.done{color:var(--green)}"
    "#pass-btn{background:var(--teal)}#pass-btn .pip{display:inline-block;min-width:22px;padding:0 6px;border-radius:11px;"
    "background:var(--red);color:#fff;font-size:16px;line-height:22px;text-align:center}"
    ".card .evo{display:block;font-style:normal;font-weight:700;color:#7a2ff0}"
    "#reroll-btn[hidden]{display:none}"
    "@media (max-height:560px){#pass-missions,#pass .sub{display:none}#pass-list{max-height:46vh}#pass h2{font-size:32px}}"
)
rep("</style>\n<div id=\"app\"></div>", CSS + "</style>\n<div id=\"app\"></div>")

# ---------------------------------------------------------------- account save
# Progress goes to the viewer's own private db subtree (data/users/<id>/save) when the
# page can reach it, and always to this device as before. The newer of the two wins.
rep('store(i){try{localStorage.setItem("rr-save",JSON.stringify(i))}catch{}}',
    'store(i){i.at=Date.now();try{localStorage.setItem("rr-save",JSON.stringify(i))}catch{}Or.push?.()}')
rep("we=new gl(me.save.shop);me.onReroll=()=>we.reroll();",
    "we=new gl(me.save.shop);me.onReroll=()=>we.reroll();"
    '(async()=>{const tag=kt("cloud"),local=()=>{tag.textContent="Progress is saved on this device only."};try{'
    'const db=await window.claude?.use?.("db"),user=await window.claude?.use?.("user"),id=db&&user?await user.id():null;'
    "if(!id)return local();"
    'const ref=db.collection("data/users/"+id).doc("save"),snap=await ref.get(),cloud=snap.exists?snap.data():null;'
    "let busy=!1,dirty=!1,off=!1;"
    "Or.push=()=>{if(off)return;dirty=!0;if(busy)return;busy=!0;setTimeout(async()=>{for(;dirty&&!off;){dirty=!1;"
    "try{await ref.set({at:me.save.at||0,save:JSON.parse(JSON.stringify(me.save))})}"
    'catch(e){e&&e.code==="unavailable"||(off=!0,local())}}busy=!1},600)};'
    "if(cloud&&cloud.save&&(cloud.at||0)>(me.save.at||0)){Object.assign(me.save,cloud.save);"
    'try{localStorage.setItem("rr-save",JSON.stringify(me.save))}catch{}'
    'Qs.applyLook(me.save.look),kt("title").hidden||me.showTitle()}'
    "else Or.push();"
    'tag.textContent="Progress is saved to your Claude account."'
    "}catch{local()}})();")
rep('<p id="install" class="howto" hidden>', '<p id="cloud" class="howto"></p>\n    <p id="install" class="howto" hidden>')
rep("@media (max-height:560px){#title .howto{display:none}", "@media (max-height:560px){#title .howto:not(#cloud){display:none}")

# the fetched copy ends with the artifact wrapper's own closing tags
tail = "</html>\n\n</body></html>"
assert s.rstrip().endswith(tail)
s = s.rstrip()[: -len(tail)] + "</html>\n"

(here / "jane-and-finch.html").write_text(s)
print("wrote jane-and-finch.html", len(s.encode()), "bytes")
