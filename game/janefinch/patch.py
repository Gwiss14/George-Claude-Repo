#!/usr/bin/env python3
"""Builds jane-and-finch.html from live.html.

live.html is the published page exactly as it was at version 1796937490-305a, which already
holds the battle pass, curse, cloud save and modes, plus exploding cars and speed-ups from
another session. Every anchor must match exactly once.

    python3 patch.py
"""
import pathlib
import re

here = pathlib.Path(__file__).parent
s = (here / "live.html").read_text()


def rep(old, new):
    global s
    n = s.count(old)
    assert n == 1, f"{n} matches for: {old[:70]}"
    s = s.replace(old, new)


# Slower battle pass: a round pays 1/slow of its XP to the pass. Tier costs stay the
# same, so nobody loses a tier. Missions and the daily win still pay in full.
rep('BLOCK PARTY",mission:100,tiers:[', 'BLOCK PARTY",mission:100,slow:4,tiers:[')
rep("done=[];let add=xg;", "done=[];let add=Math.round(xg/RR_PASS.slow);")

# Enemy models: real textured zombies with a baked walk, and the robots of Bot Battle.
depth = re.search(r'class (\w+) extends \w+\{static get type\(\)\{return"MeshDepthMaterial"\}', s).group(1)
a, b = s.index('const h0=[["torso"'), s.index("const RRfree=o=>")
s = s[:a] + (here / "zombie-data.js").read_text() + (here / "enemies.js").read_text().replace("RRDEPTH", depth) + s[b:]
rep("this.swarm.draw(s.enemies,t,n);", "this.swarm.draw(s.enemies,t,n),this.swarm.drawBolts(s.shots,t);")
rep("for(const x of[...s.shots,...s.tosses]){if(f>=64)break;", "for(const x of[...s.shots,...s.tosses]){if(x.bolt)continue;if(f>=64)break;")

# Bot Battle: robots instead of zombies, and most of them shoot.
rep("RR_MODES.daily={id:", 'RR_MODES.bots={id:"bots",name:"Bot Battle",text:"4:00 against robots instead of zombies, and they shoot back. Their eyes flare before they fire, so keep moving.",'
    'goal:"Outlast the machines for 4:00",banner:"BOT BATTLE!",win:"MACHINES SCRAPPED!",length:240,bossAt:[90,200],head:0,spawn:.5,coins:2,bots:!0,cap:45};\nRR_MODES.daily={id:')
rep("!(this.enemies.filter(l=>!l.dead).length>=e.maxAlive)", "!(this.enemies.filter(l=>!l.dead).length>=(M.cap||e.maxAlive))")
rep("elite:EL})}moveJuno", "elite:EL,bot:this.mode.bots?1:0,fireT:Un(1.2,3.2),aim:0,kick:0,stride:Math.random()*6})}moveJuno")
rep("*(s.elite?1.15:1);if(s.hurtT>0&&(u*=.25)", "*(s.elite?1.15:1);if(s.bot){const B=this.botMove(s,c,a,o,t);B&&(l=B[0],h=B[1],u*=B[2])}if(s.hurtT>0&&(u*=.25)")
rep("moveEnemies(t){const e=this.juno,", r"""clearShot(x,z,X,Z){const n=Math.ceil(Math.hypot(X-x,Z-z)/.45);for(let i=1;i<n;i++)if(this.penetration({x:x+(X-x)*i/n,z:z+(Z-z)*i/n,radius:.05})>0)return!1;return!0}
botMove(s,c,a,o,t){const e=this.juno,G={grunt:{R:5.4,n:1,dmg:5},brute:{R:4.8,n:3,dmg:5},boss:{R:0,n:5,dmg:7}}[s.kind],v=Math.hypot(s.vx,s.vz),see=()=>!this.canSee||this.canSee(s.x,s.z);
s.stride+=v*t*3.1,s.go=Math.min(1,v/1.1),s.kick=Math.max(0,s.kick-t*7);if(!G||s.windup>0)return s.aim=0,null;
if(s.aim>0){s.aim+=t/(s.kind==="boss"?.85:.7);if(s.aim<1)return[a/c,o/c,.08];s.aim=0,s.kick=1,s.fireT=Un(2.2,4);
const y=Math.atan2(a,o),V=7.5*Math.min(1.25,this.hard.speed);for(let i=0;i<G.n;i++){const q=y+(i-(G.n-1)/2)*.17+(Math.random()-.5)*.07,x=s.x+Math.sin(q)*(s.radius+.45),z=s.z+Math.cos(q)*(s.radius+.45);this.shots.push({bolt:1,x,z,y:1,px:x,pz:z,py:1,vx:Math.sin(q)*V,vz:Math.cos(q)*V,vy:0,life:1.5,damage:G.dmg})}
this.emit({type:"bolt",x:s.x,z:s.z,n:G.n});return[a/c,o/c,.08]}
if((s.fireT-=t)<=0){let n=0;for(const q of this.enemies)!q.dead&&q.aim>0&&n++;s.hurtT<=0&&c<(G.R||6)+2.4&&c>(G.R?0:3.2)&&n<2+this.time/60&&see()&&this.clearShot(s.x,s.z,e.x,e.z)?s.aim=.01:s.fireT=.25}
if(!G.R)return null;if((s.flipT=(s.flipT||0)-t)<=0){s.flipT=Un(1,2.8),Math.random()<.5&&(s.strafe*=-1)}
return c>G.R||!see()?null:c<G.R-2?[-a/c,-o/c,.85]:[-o/c*s.strafe,a/c*s.strafe,.7]}
moveEnemies(t){const e=this.juno,""")
# bots only shoot from where the player can see them aim
rep("Object.assign(window,{__LOOKS", "we.canSee=(x,z)=>{const p=Qs.project(x,1,z);return p.x>12&&p.x<innerWidth-12&&p.y>12&&p.y<innerHeight-12};Object.assign(window,{__LOOKS")
rep("for(const n of this.shots)n.vy-=12*t,", "for(const n of this.shots)n.vy-=n.bolt?0:12*t,")
rep('case"emerge":this.burst', 'case"bolt":this.sfx.tone(t.n>1?620:880,180,.11,"sawtooth",.05);break;case"emerge":this.burst')
rep('me.banner("GRUDGE IS DOWN!")', 'me.banner(t.mode.bots?"OVERSEER IS SCRAP!":"GRUDGE IS DOWN!")')
rep('case"boss":me.banner(i.last?', 'case"boss":me.banner(t.mode.bots?i.last?"THE OVERSEER IS BACK!":"BOSS: THE OVERSEER!":i.last?')
rep("me.pop(n.x,n.y,gc[Math.floor(Math.random()*gc.length)]", 'const gk=t.mode.bots?["CLANG!","SCRAPPED!","OFFLINE!","SHORTED!","KA-POW!"]:gc;me.pop(n.x,n.y,gk[Math.floor(Math.random()*gk.length)]')

# The hero: the player's own Higgsfield model (game/hero), his umbrella is the gun. He rides on the old
# body's "pose" group, so rolling, falling and blinking work as before; the old body is hidden.
hero = here.parent / "hero"
code = (hero / "hero-data.js").read_text().replace("export const", "const") + \
    (hero / "hero.js").read_text().split("from './hero-data.js';")[1].replace("export ", "")
names = ("{BufferAttribute:Ke,BufferGeometry:Be,Texture:be,SRGBColorSpace:Ue,Vector4:Kt,Vector2:ft,Mesh:he,MeshDepthMaterial:"
         + depth + ",RGBADepthPacking:3201,Group:re,SphereGeometry:qa}")
rep("class d0{constructor(t,e){this.run=e,", "const HERO3=" + names + ";\n" + code + "\nclass d0{constructor(t,e){this.run=e,")
rep('this.juno=gi("juno");', 'this.juno=gi("juno");{const P=this.juno.userData.parts.pose;P.traverse(o=>{o.isMesh&&(o.visible=!1)});'
    "const ramp=RR_RAMP(),H=this.hero=new Hero(HERO3,map=>new el({color:16777215,gradientMap:ramp,map}));"
    "H.hairMaterial=new el({color:2759704,gradientMap:ramp}),H.group.position.x=.1,P.add(H.group),this.juno.userData.materials.push(H.material)}")
rep("this.swarm.draw(s.enemies,t,n),this.swarm.drawBolts",
    "this.poseHero(s,r,e),"
    "this.swarm.draw(s.enemies,t,n),this.swarm.drawBolts")
# outfits repaint his coat and trousers, gun colours repaint the umbrella, other hats replace the bowler
i = s.index("applyLook(L={}){")
k, depth_ = s.index("{", i + len("applyLook(L={})")), 0
for e in range(k, len(s)):
    depth_ += (s[e] == "{") - (s[e] == "}")
    if depth_ == 0:
        break
s = s[:i] + r"""poseHero(s,r,e){const on=s.phase==="play"||s.phase==="levelup",q=Math.min(1,e*9),go=(k,v)=>this[k]=(this[k]||0)+(v-(this[k]||0))*q;
this.hero.pose({stride:this.stride*.9,move:go("moveK",on?Math.min(1,r.speedNow/3.4):0),aim:go("aimK",(on||this.closeup)&&!(r.rollT>0)?1:0),kick:Math.min(1,(r.recoil||0)*12),cheer:go("cheerK",s.phase==="won"?1:0)})}
applyLook(L={}){const H=this.hero,U=H.uniforms,O=RR_LOOKS.outfit[L.outfit]||{},set=(u,c)=>{const q=new Rt(c??0);u.value.set(q.r,q.g,q.b,c==null?0:1)};
set(U.uCoat,O.top),set(U.uLegs,O.bottom),set(U.uBrolly,L.gun&&L.gun!=="metal"?RR_LOOKS.gun[L.gun]?.c:null);this.gunMesh.visible=!1;
this.slugs.material.color.setHex((RR_LOOKS.tracer[L.tracer]||RR_LOOKS.tracer.brass).c),this.hat&&H.group.remove(this.hat),this.hat=null;
const P=RR_LOOKS.hat[L.hat]?.parts;H.bareHead(HERO3,!!P);if(P){const g=this.hat=new re;for(const[k,a,b,c,y,z,col]of P){const q=k==="r"?new he(new Xa(a,b,24),new je({color:col,side:pn})):new he(k==="c"?new Qi(a,b,c,16):new Ce(a,b,c),Yi(col));k==="r"&&(q.rotation.x=-Math.PI/2),q.castShadow=!0,q.position.set(0,y,z),g.add(q)}g.scale.setScalar(1.26),g.position.set(.01,1.5,-.142),H.group.add(g)}}""" + s[e + 1:]
rep("Juno shoots the nearest zombie on her own.", "Juno's umbrella shoots the nearest enemy on its own.")
rep('none:{name:"No Hat",text:"Wind in her hair."}', 'none:{name:"Bowler",text:"His own. Never leaves home without it."}')
rep("She has earned it.", "Well earned.")
rep('og:{name:"Rooftop Original",text:"What Juno wore the first night."}', 'og:{name:"Grey Overcoat",text:"What Juno wore the first night."}')
rep('metal:{name:"Gunmetal",text:"Plain and dark."', 'metal:{name:"Navy Brolly",text:"The umbrella as it came."')

# Search description for the page (required by the artifact server on every edit).
rep('<meta name="theme-color" content="#2b2a5e">',
    '<meta name="claude:search" content="A 3D zombie survival arcade game played in the browser. You steer Juno, a gentleman in a bowler hat with an umbrella gun, '
    'around a street while it fires on its own, pick upgrades as you level, and try to last the night. Top-down survivors-style roguelite '
    'with a battle pass, missions, maps, outfits and modes, one of them against robots that shoot back.">\n'
    '<meta name="theme-color" content="#2b2a5e">')

(here / "jane-and-finch.html").write_text(s)
print("wrote jane-and-finch.html", len(s.encode()), "bytes")
