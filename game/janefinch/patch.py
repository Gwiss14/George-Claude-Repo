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
RR_PASS={season:"SEASON 1 · BLOCK PARTY",mission:100,tiers:[
{coins:40},{coins:50},{look:"hat.beanie"},{coins:60},{look:"tracer.confetti"},
{coins:80},{look:"outfit.blockparty"},{perk:"reroll"},{coins:100},{look:"gun.chrome"},
{coins:120},{look:"hat.headset"},{coins:140},{look:"outfit.neon"},{coins:160},
{perk:"reroll"},{look:"tracer.goldenhour"},{coins:200},{look:"hat.partyhat"},{look:"outfit.legend",coins:500}]},
RR_MISSIONS={
ko:{name:"KO 150 zombies",goal:150,get:t=>t.kills},
time:{name:"Stay alive 5 minutes in total",goal:300,get:t=>t.time},
coins:{name:"Bank 120 coins",goal:120,get:t=>Math.floor(t.bank)},
boss:{name:"Drop Grudge twice",goal:2,get:t=>t.stats?.bossKills||0},
chest:{name:"Open 2 chests",goal:2,get:t=>t.stats?.chests||0},
evo:{name:"Evolve a skill",goal:1,get:t=>t.stats?.evos||0},
level:{name:"Reach level 8 in one round",goal:8,max:1,get:t=>t.juno.level},
elite:{name:"Take down 5 elites",goal:5,get:t=>t.stats?.elites||0},
curse:{name:"Win a round on Curse 2 or higher",goal:1,get:t=>t.phase==="won"&&(t.curse||0)>=2?1:0}},
RR_PERKTEXT={reroll:"+1 reroll every round",coin:"+10% coins for good",hp:"+10 max health for good"},
RR_PASSFN={
get(n){const d=new Date,day=`${d.getFullYear()}-${d.getMonth()+1}-${d.getDate()}`,p=n.pass||(n.pass={xp:0,claimed:{},day:"",m:[]});p.claimed||(p.claimed={});if(p.day!==day||!p.m||p.m.length!==3){p.day=day;const ids=Object.keys(RR_MISSIONS);let h=7;for(const c of day)h=(h*31+c.charCodeAt(0))%100003;p.m=[];for(;p.m.length<3;){const id=ids.splice(h%ids.length,1)[0];h=Math.floor(h/7)+13;p.m.push({id,v:0,done:0})}}return p},
need(i){return i<=20?150:150+15*(i-20)},
pos(p){let x=p.xp,t=0;const N=RR_PASS.tiers.length;for(;t<N&&x>=this.need(t+1);)x-=this.need(t+1),t++;return{tier:t,into:x,need:t<N?this.need(t+1):0}},
tier(p){return this.pos(p).tier},
perk(n,K){const p=this.get(n);let k=0;RR_PASS.tiers.forEach((t,i)=>{t.perk===K&&p.claimed[i+1]&&k++});return k},
ready(n){const p=this.get(n),T=this.tier(p);let k=0;for(let i=1;i<=T;i++)p.claimed[i]||k++;return k},
finish(n,run,xg,won){const p=this.get(n),t0=this.tier(p),done=[];let add=xg;for(const m of p.m){if(m.done)continue;const M=RR_MISSIONS[m.id],v=M.get(run);m.v=M.max?Math.max(m.v,v):m.v+v;m.v>=M.goal&&(m.v=M.goal,m.done=1,add+=RR_PASS.mission,done.push(M.name))}won&&run.mode.id==="daily"&&p.dailyWin!==p.day&&(p.dailyWin=p.day,add+=300,done.push("Daily Challenge"));p.xp+=add;return{xp:add,tier:this.tier(p),up:this.tier(p)>t0,done}},
claim(n,i){const p=this.get(n),t=RR_PASS.tiers[i-1];if(!t||p.claimed[i]||this.tier(p)<i)return!1;p.claimed[i]=1;t.coins&&(n.bank+=t.coins);return!0},
label(t){const a=[];if(t.look){const[c,id]=t.look.split(".");a.push(`${RR_LOOKS[c][id].name} ${RR_LOOK_NAMES[c].toLowerCase()}`)}t.perk&&a.push(RR_PERKTEXT[t.perk]);t.coins&&a.push(`${t.coins} coins`);return a.join(" + ")}};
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
Object.assign(RR_LOOKS.hat,{"s2mohawk":{"name":"Mohawk","parts":[["b",0.04,0.14,0.3,0.24,0,16726891]],"pass":22,"text":"Battle pass tier 22."},"s2fez":{"name":"Fez","parts":[["c",0.09,0.11,0.14,0.22,0,11542061],["c",0.012,0.012,0.1,0.3,0.06,1710626]],"pass":30,"text":"Battle pass tier 30."},"s2wizardhat":{"name":"Wizard Hat","parts":[["c",0.24,0.24,0.02,0.15,0,3812751],["c",0.01,0.14,0.4,0.36,0,3812751]],"cost":500,"text":"Sold in the store."},"s2chefhat":{"name":"Chef Hat","parts":[["c",0.13,0.13,0.12,0.2,0,16777215],["c",0.18,0.15,0.12,0.32,0,16777215]],"pass":38,"text":"Battle pass tier 38."},"s2sombrero":{"name":"Sombrero","parts":[["c",0.34,0.34,0.02,0.15,0,14725184],["c",0.08,0.14,0.16,0.24,0,14725184],["c",0.145,0.145,0.03,0.18,0,13644844]],"pass":46,"text":"Battle pass tier 46."},"s2propellercap":{"name":"Propeller Cap","parts":[["c",0.14,0.14,0.07,0.16,0,3126952],["c",0.012,0.012,0.08,0.24,0,16765503],["b",0.3,0.012,0.04,0.28,0,15026253]],"rank":14,"text":"A reward for ranking up."},"s2buckethat":{"name":"Bucket Hat","parts":[["c",0.11,0.2,0.12,0.19,0,8365648]],"pass":54,"text":"Battle pass tier 54."},"s2visor":{"name":"Visor","parts":[["c",0.145,0.145,0.04,0.15,0,16777215],["b",0.24,0.02,0.14,0.14,0.17,2282437]],"cost":900,"text":"Sold in the store."},"s2antenna":{"name":"Antenna","parts":[["c",0.012,0.012,0.3,0.3,0,10132122],["c",0.035,0.035,0.035,0.47,0,16726815]],"pass":62,"text":"Battle pass tier 62."},"s2cookingpot":{"name":"Cooking Pot","parts":[["c",0.15,0.15,0.14,0.2,0,9080728],["b",0.14,0.02,0.03,0.2,0.2,1710626]],"pass":70,"text":"Battle pass tier 70."},"s2cowboyhat":{"name":"Cowboy Hat","parts":[["c",0.26,0.26,0.02,0.15,0,8014369],["c",0.11,0.13,0.13,0.22,0,8014369]],"cost":1400,"text":"Sold in the store."},"s2nightcap":{"name":"Night Cap","parts":[["c",0.01,0.15,0.26,0.27,0,3890139],["c",0.04,0.04,0.04,0.42,0,16777215]],"pass":78,"text":"Battle pass tier 78."},"s2flattop":{"name":"Flat Top","parts":[["b",0.26,0.1,0.26,0.2,0,1710626]],"pass":86,"text":"Battle pass tier 86."},"s2flyingsaucer":{"name":"Flying Saucer","parts":[["c",0.26,0.26,0.03,0.3,0,11055296],["c",0.06,0.12,0.08,0.35,0,8118467]],"rank":18,"text":"A reward for ranking up."},"s2pumpkin":{"name":"Pumpkin","parts":[["c",0.15,0.15,0.16,0.22,0,16742938],["c",0.02,0.02,0.06,0.33,0,2980397]],"pass":94,"text":"Battle pass tier 94."},"s2royalcrown":{"name":"Royal Crown","parts":[["c",0.15,0.12,0.13,0.21,0,16763196],["c",0.125,0.125,0.04,0.17,0,6953937]],"cost":2200,"text":"Sold in the store."}});
Object.assign(RR_LOOKS.gun,{"s2rust":{"name":"Rust","c":9063210,"pass":24,"text":"Battle pass tier 24."},"s2bone":{"name":"Bone","c":15261896,"pass":32,"text":"Battle pass tier 32."},"s2slate":{"name":"Slate","c":4871528,"cost":500,"text":"Sold in the store."},"s2lime":{"name":"Lime","c":10741301,"pass":40,"text":"Battle pass tier 40."},"s2cherry":{"name":"Cherry","c":13644844,"pass":48,"text":"Battle pass tier 48."},"s2cobalt":{"name":"Cobalt","c":2381526,"rank":15,"text":"A reward for ranking up."},"s2sand":{"name":"Sand","c":14271114,"pass":56,"text":"Battle pass tier 56."},"s2grape":{"name":"Grape","c":8273906,"cost":900,"text":"Sold in the store."},"s2tangerine":{"name":"Tangerine","c":16747039,"pass":64,"text":"Battle pass tier 64."},"s2mint":{"name":"Mint","c":8118467,"pass":72,"text":"Battle pass tier 72."},"s2rosegold":{"name":"Rose Gold","c":15245472,"cost":1400,"text":"Sold in the store."},"s2midnight":{"name":"Midnight","c":1053742,"pass":80,"text":"Battle pass tier 80."},"s2lava":{"name":"Lava","c":16726815,"pass":88,"text":"Battle pass tier 88."},"s2bubblegum":{"name":"Bubblegum","c":16743096,"rank":19,"text":"A reward for ranking up."},"s2emerald":{"name":"Emerald","c":1220944,"pass":96,"text":"Battle pass tier 96."},"s2diamond":{"name":"Diamond","c":12578815,"cost":2200,"text":"Sold in the store."}});
Object.assign(RR_LOOKS.tracer,{"s2ember":{"name":"Ember","c":16738859,"pass":26,"text":"Battle pass tier 26."},"s2frost":{"name":"Frost","c":12577023,"pass":34,"text":"Battle pass tier 34."},"s2limelight":{"name":"Lime Light","c":10741301,"cost":500,"text":"Sold in the store."},"s2rose":{"name":"Rose","c":16743096,"pass":42,"text":"Battle pass tier 42."},"s2ocean":{"name":"Ocean","c":2068479,"pass":50,"text":"Battle pass tier 50."},"s2toxic":{"name":"Toxic","c":3800852,"rank":16,"text":"A reward for ranking up."},"s2amber":{"name":"Amber","c":16756736,"pass":58,"text":"Battle pass tier 58."},"s2lilac":{"name":"Lilac","c":13213951,"cost":900,"text":"Sold in the store."},"s2ruby":{"name":"Ruby","c":14684511,"pass":66,"text":"Battle pass tier 66."},"s2aqua":{"name":"Aqua","c":58832,"pass":74,"text":"Battle pass tier 74."},"s2snow":{"name":"Snow","c":16777215,"cost":1400,"text":"Sold in the store."},"s2shadow":{"name":"Shadow","c":4473958,"pass":82,"text":"Battle pass tier 82."},"s2sunbeam":{"name":"Sunbeam","c":16773242,"pass":90,"text":"Battle pass tier 90."},"s2magenta":{"name":"Magenta","c":16722902,"rank":20,"text":"A reward for ranking up."},"s2jade":{"name":"Jade","c":2075243,"pass":98,"text":"Battle pass tier 98."},"s2starlight":{"name":"Starlight","c":15263999,"cost":2200,"text":"Sold in the store."}});
Object.assign(RR_LOOKS.outfit,{"s2streetsweeper":{"name":"Street Sweeper","top":7043727,"bottom":2830138,"pass":28,"text":"Battle pass tier 28."},"s2lifeguard":{"name":"Lifeguard","top":15026253,"bottom":16774880,"pass":36,"text":"Battle pass tier 36."},"s2nightshift":{"name":"Night Shift","top":2042436,"bottom":987936,"cost":500,"text":"Sold in the store."},"s2mintchip":{"name":"Mint Chip","top":8118467,"bottom":4863270,"pass":44,"text":"Battle pass tier 44."},"s2sunset":{"name":"Sunset","top":16747069,"bottom":8007531,"pass":52,"text":"Battle pass tier 52."},"s2royalblue":{"name":"Royal Blue","top":2381526,"bottom":15790320,"rank":13,"text":"A reward for ranking up."},"s2camo":{"name":"Camo","top":6122298,"bottom":3751967,"pass":60,"text":"Battle pass tier 60."},"s2cherrycola":{"name":"Cherry Cola","top":9117229,"bottom":2823192,"cost":900,"text":"Sold in the store."},"s2lemonade":{"name":"Lemonade","top":16770140,"bottom":16748465,"pass":68,"text":"Battle pass tier 68."},"s2deepsea":{"name":"Deep Sea","top":945804,"bottom":406599,"pass":76,"text":"Battle pass tier 76."},"s2ash":{"name":"Ash","top":10132122,"bottom":4868682,"cost":1400,"text":"Sold in the store."},"s2lava":{"name":"Lava","top":16726815,"bottom":2755848,"pass":84,"text":"Battle pass tier 84."},"s2orchid":{"name":"Orchid","top":11824127,"bottom":3808604,"pass":92,"text":"Battle pass tier 92."},"s2jade":{"name":"Jade","top":2075243,"bottom":736554,"rank":17,"text":"A reward for ranking up."},"s2ghost":{"name":"Ghost","top":16053503,"bottom":13620991,"pass":100,"text":"Battle pass tier 100."},"s2finchroyalty":{"name":"Finch Royalty","top":6953937,"bottom":16763196,"cost":2200,"text":"Sold in the store."}});
RR_PASS.tiers.push(...[{"coins":205},{"look":"hat.s2mohawk"},{"coins":215},{"look":"gun.s2rust"},{"perk":"coin"},{"look":"tracer.s2ember"},{"coins":235},{"look":"outfit.s2streetsweeper"},{"coins":245},{"look":"hat.s2fez"},{"coins":255},{"look":"gun.s2bone"},{"coins":265},{"look":"tracer.s2frost"},{"perk":"hp"},{"look":"outfit.s2lifeguard"},{"coins":285},{"look":"hat.s2chefhat"},{"coins":295},{"look":"gun.s2lime"},{"coins":305},{"look":"tracer.s2rose"},{"coins":315},{"look":"outfit.s2mintchip"},{"perk":"reroll"},{"look":"hat.s2sombrero"},{"coins":335},{"look":"gun.s2cherry"},{"coins":345},{"look":"tracer.s2ocean"},{"coins":355},{"look":"outfit.s2sunset"},{"coins":365},{"look":"hat.s2buckethat"},{"perk":"coin"},{"look":"gun.s2sand"},{"coins":385},{"look":"tracer.s2amber"},{"coins":395},{"look":"outfit.s2camo"},{"coins":405},{"look":"hat.s2antenna"},{"coins":415},{"look":"gun.s2tangerine"},{"perk":"hp"},{"look":"tracer.s2ruby"},{"coins":435},{"look":"outfit.s2lemonade"},{"coins":445},{"look":"hat.s2cookingpot"},{"coins":455},{"look":"gun.s2mint"},{"coins":465},{"look":"tracer.s2aqua"},{"perk":"coin"},{"look":"outfit.s2deepsea"},{"coins":485},{"look":"hat.s2nightcap"},{"coins":495},{"look":"gun.s2midnight"},{"coins":505},{"look":"tracer.s2shadow"},{"coins":515},{"look":"outfit.s2lava"},{"perk":"reroll"},{"look":"hat.s2flattop"},{"coins":535},{"look":"gun.s2lava"},{"coins":545},{"look":"tracer.s2sunbeam"},{"coins":555},{"look":"outfit.s2orchid"},{"coins":565},{"look":"hat.s2pumpkin"},{"coins":575},{"look":"gun.s2emerald"},{"coins":585},{"look":"tracer.s2jade"},{"coins":595},{"look":"outfit.s2ghost","coins":2000}]);
Object.assign(RR_MODES,{
hyper:{id:"hyper",name:"Hyper Drive",text:"3:00 with everyone 60% faster. Juno is quicker too.",goal:"Survive 3:00 at full speed",banner:"HYPER DRIVE!",win:"TOO FAST FOR THEM!",length:180,bossAt:[90,150],head:20,spawn:1.1,coins:1.5,espeed:1.6,jspeed:1.5},
hurry:{id:"hurry",name:"Double Time",text:"The whole 5:00 night at double speed: 2:30 on your watch, same crowd, same three Grudges. 25% more XP.",goal:"Hold the corner in half the time",banner:"DOUBLE TIME!",win:"CORNER HELD, FAST!",length:300,bossAt:[90,180,240],head:0,spawn:2,coins:1,clock:2,xp:1.25},
elite:{id:"elite",name:"Elite Hunt",text:"3:00. Thin crowd, but an elite every 8 seconds. Every elite drops a chest.",goal:"Hunt elites for 3:00",banner:"ELITE HUNT!",win:"HUNT OVER!",length:180,bossAt:[170],head:0,spawn:.5,coins:2,eliteEvery:8,eliteFrom:5}});
(()=>{const d=new Date,P=[{t:"zombies 40% faster",espeed:1.4},{t:"zombies with double health",ehp:2},{t:"a third more zombies",spawn:1.35},{t:"an elite every 12 seconds",eliteEvery:12,eliteFrom:10},{t:"the Starter Pistol and no Machine Gun card",forceGun:"pistol",noTier:!0},{t:"nothing but sprinters",only:"runner"}];
let h=d.getFullYear()*372+d.getMonth()*31+d.getDate();const a=P.splice(h%P.length,1)[0],b=P.splice(Math.floor(h/7)%P.length,1)[0];
RR_MODES.daily={id:"daily",name:"Daily Challenge",goal:"Beat today's challenge",banner:"DAILY CHALLENGE!",win:"CHALLENGE BEATEN!",length:180,bossAt:[120],head:10,spawn:1,coins:2,...a,...b,text:`3:00 with ${a.t} and ${b.t}. Changes every day. The first win of the day pays 300 pass XP.`}})();
'''
rep("];class gl{constructor(t={}){", "];" + DATA + "class gl{constructor(t={}){")

# ---------------------------------------------------------------- sim
rep("this.revives=t.revive?1:0,",
    "this.revives=t.revive?1:0,this.rerolls=2+(this.passPerk||0),this.evos={},this.vac=0,this.chestPick=!1,"
    "this.stats={chests:0,evos:0,bossKills:0,elites:0},this.eliteT=0,this.nextElite=0,"
    "this.hard=(c=>({hp:(1+.12*c)*(this.mode.ehp||1),speed:(1+.04*c)*(this.mode.espeed||1),spawn:1+.08*c,dmg:1+.05*c,pay:1+.15*c}))(this.curse||0),")
rep('get dmgMul(){return(1+.25*this.lv("haymaker"))*(1+.08*(this.meta.might||0))}',
    'get dmgMul(){return(1+.25*this.lv("haymaker"))*(1+.08*(this.meta.might||0))*(this.evos.dragon?1.5:1)}')
rep("/(1+.06*(this.meta.ammo||0))", "/(1+.06*(this.meta.ammo||0))*(this.evos.storm?.75:1)")
rep("*(1+.05*(this.meta.swift||0))", "*(1+.05*(this.meta.swift||0))*(this.evos.ghost?1.2:1)*(this.mode.jspeed||1)")
rep('get magnet(){return bt.xp.magnet*(1+.45*this.lv("magnet"))}',
    'get magnet(){return bt.xp.magnet*(1+.45*this.lv("magnet"))*(this.evos.payday?2:1)*(this.vac>0?40:1)}')
rep("get coinMul(){return(", "get coinMul(){return(this.evos.payday?1.5:1)*(1+.1*(this.passCoin||0))*this.hard.pay*(")

# drops on a kill: chest from Grudge and some brutes, rare magnet or bomb from anyone
rep('const a=this.juno,o=this.lv("secondwind");',
    '(t.kind==="boss"||t.elite||t.kind==="brute"&&Math.random()<.03)&&this.drop(t,"chest");t.elite&&this.stats.elites++;'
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
    'kt("reroll-btn").addEventListener("click",()=>this.onReroll?.()),'
    'kt("pass-all").addEventListener("click",()=>{const n=this.save;for(let i=1;i<=RR_PASS.tiers.length;i++)RR_PASSFN.claim(n,i);Or.store(n),this.openPass()}),'
    'kt("tab-looks").addEventListener("click",()=>this.renderShop("looks")),'
    'kt("curse-down").addEventListener("click",()=>this.setCurse(-1)),kt("curse-up").addEventListener("click",()=>this.setCurse(1)),')
rep('["title","hud","levelup","results","shop","modes","maps","locker","paused"]',
    '["title","hud","levelup","results","shop","modes","maps","locker","paused","pass"]')
rep('window.__idle?.(),this.screen("title")', 'this.passBadge(),this.showCurse(),window.__idle?.(),this.screen("title")')
rep("<span>${o.text(a)}</span></span>", "<span>${o.text(a)}${RR_EVOHINT(t,s)}</span></span>")
rep('kt("levelup-title").textContent=`LEVEL ${t.juno.level}!`,',
    'kt("levelup-title").textContent=t.chestPick?"CHEST! FREE UPGRADE":`LEVEL ${t.juno.level}!`,'
    'kt("reroll-btn").textContent=`REROLL (${t.rerolls} LEFT)`,kt("reroll-btn").hidden=!(t.rerolls>0)||e[0]==="heal",')
rep("n.xp=(n.xp||0)+xg;",
    'n.xp=(n.xp||0)+xg;const PX=RR_PASSFN.finish(n,t,xg,e),CM=n.curseMax??3,CU=e&&(t.curse||0)>=CM&&CM<10?(n.curseMax=CM+1):0;'
    'kt("res-pass").textContent=`PASS +${PX.xp} XP · TIER ${PX.tier}${PX.up?" · NEW REWARD!":""}'
    '${PX.done.length?` · Done: ${PX.done.join(", ")}`:""}${CU?` · CURSE ${CU} UNLOCKED`:""}`;')
rep("has(it,id){return it.rank?", "has(it,id){return it.pass?!!(this.save.pass&&this.save.pass.claimed[it.pass]):it.rank?")
rep("o.locked?(l.textContent=`RANK ${o.locked}`", "o.locked?(l.textContent=o.lockText||`RANK ${o.locked}`")
rep("locked:own||!it.rank?0:it.rank,cost:", 'locked:own?0:it.pass||it.rank||0,lockText:it.pass?`PASS ${it.pass}`:"",cost:')
rep("openMaps(){const t=this.save",
    'passBadge(){const n=this.save,k=RR_PASSFN.ready(n),T=RR_PASSFN.tier(RR_PASSFN.get(n));'
    'kt("pass-btn").innerHTML=`PASS · TIER ${T}${k?` <span class="pip">${k}</span>`:""}`}'
    'openPass(){const n=this.save,p=RR_PASSFN.get(n),Q=RR_PASSFN.pos(p),T=Q.tier,N=RR_PASS.tiers.length,e=kt("pass-list"),K=RR_PASSFN.ready(n);'
    'kt("pass-all").hidden=!K,kt("pass-all").textContent=`CLAIM ALL (${K})`,'
    'kt("pass-season").textContent=RR_PASS.season,kt("pass-tier").textContent=`TIER ${T} / ${N}`,'
    'kt("pass-fill").style.width=`${T>=N?100:Q.into/Q.need*100}%`,kt("pass-xp").textContent=T>=N?"PASS COMPLETE":`${Q.into} / ${Q.need} XP`,'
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
rep("we.meta=me.save.shop,", 'we.meta=me.save.shop,we.passPerk=RR_PASSFN.perk(me.save,"reroll"),we.passCoin=RR_PASSFN.perk(me.save,"coin"),we.passHp=RR_PASSFN.perk(me.save,"hp"),we.curse=Number($a.get("curse")??(me.save.curse||0)),', 2)
rep('case"levelup":Qe("success")',
    'case"evolve":me.banner(`EVOLVED: ${i.name.toUpperCase()}!`,2200),Qe("success");break;'
    'case"drop":{const n=e(i.x,i.z);me.pop(n.x,n.y,i.kind==="chest"?"CHEST!":i.kind==="vac"?"MAGNET!":"BOOM!","big")}Qe("medium");break;'
    'case"levelup":Qe("success")')
rep("#shop-list,#mode-list,#map-list,#locker-list,#debug", "#shop-list,#mode-list,#map-list,#locker-list,#pass-list,#debug")
rep("Object.assign(window,{__run:we,", "Object.assign(window,{__LOOKS:RR_LOOKS,__PASS:RR_PASS,__PASSFN:RR_PASSFN,__EVO:RR_EVO,__run:we,")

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
    <div class="menu-row"><button id="pass-all" class="small">CLAIM ALL</button><button id="pass-close" class="small">BACK</button></div>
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

# ---------------------------------------------------------------- curse, elites, new modes, store looks
rep("const h=Math.round(s.hp*(1+bt.spawn.hpGrowth*this.time)*e);",
    "const EL=this.nextElite?(this.nextElite=0,1):0,h=Math.round(s.hp*(1+bt.spawn.hpGrowth*this.time)*e*this.hard.hp*(EL?8:1));")
rep("radius:s.radius,hp:h,", "radius:s.radius*(EL?1.3:1),hp:h,")
rep("strafe:Math.random()<.5?1:-1})}moveJuno", "strafe:Math.random()<.5?1:-1,elite:EL})}moveJuno")
rep("let l=a/c,h=o/c,u=r.speed;", "let l=a/c,h=o/c,u=r.speed*this.hard.speed*(1+this.time/1500)*(s.elite?1.15:1);")
rep("*M.spawn;for(this.spawnAcc+=s*t;", "*M.spawn*this.hard.spawn;for(this.spawnAcc+=s*t;")
rep("spawn(t){const e=bt.spawn,M=this.mode,",
    'spawn(t){if((this.eliteT-=t)<=0&&this.time>=(this.mode.eliteFrom??60)){this.eliteT=this.mode.eliteEvery||30,this.nextElite=1;'
    'this.addEnemy(this.mode.only||(this.time>150&&Math.random()<.4?"brute":Math.random()<.5?"runner":"grunt"),1),this.emit({type:"elite"})}'
    "const e=bt.spawn,M=this.mode,")
rep("this.time+=t;const n=this.juno;", "this.time+=t*(this.mode.clock||1);const n=this.juno;")
rep("const n=e.hp+15*(t.vitality||0);", "const n=e.hp+15*(t.vitality||0)+10*(this.passHp||0);")
rep("r.hp-=this.mode.oneHit?1e4:t*(1-.06*(this.meta.armor||0)),", "r.hp-=this.mode.oneHit?1e4:t*this.hard.dmg*(1-.06*(this.meta.armor||0)),")
rep("xg=Math.round(t.score/50+t.time/2)+(e?100:0);", "xg=Math.round((t.score/50+t.time/2+(e?100:0))*(t.hard?.pay||1)*(t.mode.xp||1));")
rep("let l=a.scale,h=.16", "let l=a.scale*(r.elite?1.3:1),h=.16")
rep('d.role==="body"?this.c.setHex(a.color)', 'd.role==="body"?this.c.setHex(r.elite?16729344:a.color)')
rep('case"evolve":me.banner(', 'case"elite":me.banner("ELITE!",900),Qe("medium");break;case"evolve":me.banner(')
rep("passBadge(){const n=this.save,",
    "setCurse(d){const n=this.save,m=n.curseMax??3;n.curse=Math.max(0,Math.min(m,(n.curse||0)+d)),Or.store(n),this.showCurse()}"
    'showCurse(){const n=this.save,m=n.curseMax??3,c=Math.min(m,n.curse||0);kt("curse-n").textContent=`CURSE ${c}`,'
    'kt("curse-desc").textContent=c?`Zombies: +${12*c}% health, +${4*c}% speed, +${8*c}% more, hit ${5*c}% harder. You: +${15*c}% coins and XP.`'
    ':"The normal night. Raise it for tougher zombies and better pay.",'
    'kt("curse-down").disabled=c<=0,kt("curse-up").disabled=c>=m,'
    'kt("curse-lock").textContent=m<10?`Win on Curse ${m} to unlock ${m+1}.`:""}'
    "passBadge(){const n=this.save,")
rep('kt("tab-ups").setAttribute("aria-selected",T==="ups"),e.innerHTML="";if(T==="guns"){',
    'kt("tab-ups").setAttribute("aria-selected",T==="ups"),kt("tab-looks").setAttribute("aria-selected",T==="looks"),e.innerHTML="";'
    'if(T==="looks"){t.owned||(t.owned={}),t.look||(t.look={});const L=[];for(const[C,q]of Object.entries(RR_LOOKS))for(const[id,it]of Object.entries(q))it.cost&&L.push([C,id,it]);'
    'L.sort((a,b)=>a[2].cost-b[2].cost);for(const[C,id,it]of L){const key=C+"."+id,own=!!t.owned[key];'
    'e.appendChild(this.row({id:`buy-look-${C}-${id}`,name:it.name,text:`${RR_LOOK_NAMES[C]} · ${own?"Yours.":it.text}`,on:own&&t.look[C]===id,cost:own?0:it.cost,'
    'go:()=>{if(!own){if(t.bank<it.cost)return;t.bank-=it.cost,t.owned[key]=1}t.look[C]=id,Or.store(t),window.__view?.applyLook(t.look),this.renderShop()}}))}return}'
    'if(T==="guns"){')
rep('<button id="tab-ups" class="small tab" role="tab">UPGRADES</button>',
    '<button id="tab-ups" class="small tab" role="tab">UPGRADES</button>\n      <button id="tab-looks" class="small tab" role="tab">LOOKS</button>')
rep('<p class="sub" id="title-loadout"></p>',
    '<p class="sub" id="title-loadout"></p>\n    <div id="curse"><button id="curse-down" class="small" aria-label="Lower curse">−</button>'
    '<span><b id="curse-n">CURSE 0</b><span id="curse-desc"></span><span id="curse-lock"></span></span>'
    '<button id="curse-up" class="small" aria-label="Raise curse">+</button></div>')
rep("#pass-list{display:grid;",
    "#curse{display:flex;align-items:center;gap:10px;width:min(420px,92vw)}#curse>span{flex:1;display:grid;gap:1px;text-align:center}"
    "#curse b{font-size:24px;font-weight:400;color:var(--red);text-shadow:2px 2px 0 var(--ink)}"
    "#curse-desc,#curse-lock{font-family:var(--body);font-size:12px;letter-spacing:0;text-shadow:1px 1px 0 var(--ink)}#curse-lock{opacity:.8}"
    "#curse button{min-width:44px;min-height:44px;padding:4px 0 2px;font-size:26px}#curse button:disabled{opacity:.45}"
    "@media (max-height:560px){#curse-desc,#curse-lock,#title-loadout{display:none}#curse{width:auto}#curse button{min-height:36px;font-size:20px}}"
    "#pass-list{display:grid;")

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
