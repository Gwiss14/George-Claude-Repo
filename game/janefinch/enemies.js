/* ENEMY MODELS. Zombies: real textured models (zombie-data.js, baked by bake-zombies.mjs) whose walk is
   played on the graphics chip from a small table of bone matrices. Bots: robots built here from
   bevelled plates and tubes, with hips, knees, gun recoil and a glow that builds before a shot. */
const RR_BYTES=s=>{const b=atob(s),u=new Uint8Array(b.length);for(let i=0;i<b.length;i++)u[i]=b.charCodeAt(i);return u.buffer};
const RR_RAMP=()=>{const d=new Uint8Array(64);for(let i=0;i<64;i++){const n=i/63*2-1;d[i]=Math.round(255*(.3+.7*Math.pow(Math.max(0,n*.85+.15),.9)))}const t=new ka(d,64,1,is);t.minFilter=t.magFilter=en;t.needsUpdate=!0;return t};
/* shared surface: per-enemy tint, elite heat, white hit flash, and a rim of light so they read on dark asphalt */
const RR_FRAG=(S,metal)=>{S.fragmentShader=S.fragmentShader.replace("#include <common>","#include <common>\nvarying vec3 vFx;"+(metal?"varying vec2 vGlow;":""))
.replace("#include <color_fragment>","#include <color_fragment>\ndiffuseColor.rgb*=vFx.z;diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.7,.85,.45)+vec3(.16,.035,0.),vFx.x);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(1.),vFx.y*.8);")
.replace("#include <opaque_fragment>",`vec3 rrN=normalize(normal),rrV=normalize(vViewPosition);float rrR=pow(1.-max(0.,dot(rrN,rrV)),3.);
`+(metal?`vec3 rrF=reflect(-rrV,rrN);float rrE=smoothstep(.35,.75,rrF.y*.5+.5)*.55+pow(max(0.,dot(rrF,normalize(vec3(.4,.7,.6)))),24.)*.9;
outgoingLight+=rrE*(diffuseColor.rgb*.8+.05)*(1.-vGlow.x)+rrR*vec3(.10,.13,.2);outgoingLight=mix(outgoingLight,diffuseColor.rgb*(1.1+vGlow.y*2.2),vGlow.x);`
:`outgoingLight+=rrR*vec3(.16,.19,.26)*(.4+diffuseColor.rgb);`)+"\n#include <opaque_fragment>")};
function RRskinned(mat,Z,lit){mat.onBeforeCompile=S=>{S.uniforms.uT={value:Z.tab};S.uniforms.uS={value:new ft(Z.bones*3,Z.frames+1)};
let v=S.vertexShader.replace("#include <common>",`#include <common>
attribute vec3 aSkin;attribute float aFrame;uniform highp sampler2D uT;uniform vec2 uS;${lit?"attribute vec3 aFx;varying vec3 vFx;":""}
mat4 rrBone(float b){float y=(aFrame+.5)/uS.y;vec4 a=texture2D(uT,vec2((b*3.+.5)/uS.x,y)),c=texture2D(uT,vec2((b*3.+1.5)/uS.x,y)),d=texture2D(uT,vec2((b*3.+2.5)/uS.x,y));
return mat4(a.x,c.x,d.x,0.,a.y,c.y,d.y,0.,a.z,c.z,d.z,0.,a.w,c.w,d.w,1.);}
mat4 rrM;`).replace("#include <begin_vertex>",(lit?"":"rrM=rrBone(aSkin.x);\n")+"#include <begin_vertex>\ntransformed=(rrM*vec4(transformed,1.)).xyz;"+(lit?"vFx=aFx;":""));
if(lit)v=v.replace("#include <beginnormal_vertex>","rrM=rrBone(aSkin.x)*aSkin.z+rrBone(aSkin.y)*(1.-aSkin.z);\n#include <beginnormal_vertex>\nobjectNormal=normalize(mat3(rrM)*objectNormal);"),RR_FRAG(S,!1);
S.vertexShader=v};mat.customProgramCacheKey=()=>"rr-skin"+lit;return mat}
function RRjointed(mat,Z,lit){mat.onBeforeCompile=S=>{S.uniforms.uH={value:new ft(Z.hip,Z.hipZ||0)};
let v=S.vertexShader.replace("#include <common>",`#include <common>
attribute vec4 aPart;attribute vec4 aPose;uniform vec2 uH;${lit?"attribute vec3 aFx;varying vec3 vFx;varying vec2 vGlow;":""}
vec3 rrT(vec3 v,float a){float c=cos(a),s=sin(a);return vec3(v.x,v.y*c-v.z*s,v.y*s+v.z*c);}
vec3 rrP(vec3 v,float w){float b=aPart.x;vec3 p=vec3(0.,aPart.y,aPart.z)*w;vec3 h=vec3(0.,uH)*w;
if(b>2.5&&b<4.5){float k=.12+.95*max(0.,b<3.5?-aPose.y:aPose.y);v=rrT(v-p,k)+p;v=rrT(v-h,(b<3.5?1.:-1.)*aPose.x*.62-.06)+h;}
else if(b>.5&&b<2.5)v=rrT(v-h,(b<1.5?1.:-1.)*aPose.x*.62-.06)+h;
else if(b>4.5&&b<6.5)v=rrT(v-p,(b<5.5?1.:-1.)*aPose.x*.7)+p;
else if(b>6.5)v.z-=aPose.z*.12*w;
return v;}`).replace("#include <begin_vertex>","#include <begin_vertex>\ntransformed=rrP(transformed,1.);transformed.y+=abs(aPose.y)*.03;"+(lit?"vFx=aFx;vGlow=vec2(aPart.w,aPose.w);":""));
if(lit)v=v.replace("#include <beginnormal_vertex>","#include <beginnormal_vertex>\nobjectNormal=rrP(objectNormal,0.);"),RR_FRAG(S,!0);
S.vertexShader=v};mat.customProgramCacheKey=()=>"rr-bot"+lit;return mat}
/* robot parts: [shape, x,y,z, sizeX,sizeY,sizeZ, colour, bone, pivotY,pivotZ, tiltX,tiltZ, glow]. b = bevelled plate, c = tube along z, y = upright tube.
   bones: 0 body, 1/2 thighs, 3/4 shins, 5/6 paired legs with their own pivot, 7 gun (kicks back) */
const RR_MIR=L=>L.flatMap(p=>{const q=[...p];q[1]=-p[1];q[8]=[0,2,1,4,3,6,5,7][p[8]||0];q[12]=-(p[12]||0);return[p,q]}),
RRc1=0x66717d,RRc2=0x2c3138,RRc3=0x16191e,RR_BOTS={
grunt:{hip:.84,pace:1.15,parts:[["b",0,1.16,0,.36,.4,.24,0x56636f],["b",0,1.2,.1,.26,.24,.1,RRc2],["b",0,.92,0,.26,.14,.2,RRc2],["b",0,1.18,-.17,.28,.34,.14,RRc3],["y",.09,1.42,-.2,.02,.26,.02,RRc2],
 ["y",0,1.4,0,.07,.08,.07,RRc3],["b",0,1.52,.02,.2,.2,.22,0x7c8894],["b",0,1.53,.13,.17,.05,.03,0xff3b22,0,0,0,0,0,1],["b",0,1.63,-.02,.08,.04,.2,0xd99a22],
 ...RR_MIR([["b",.26,1.32,0,.16,.14,.2,0xd99a22,0,0,0,0,-.2],["b",.12,.68,0,.14,.32,.17,RRc1,1],["y",.12,.5,.01,.07,.17,.07,RRc3,1,0,0,0,1.57],["b",.12,.3,.01,.12,.34,.15,0x56636f,3,.5,.01],["b",.12,.06,.05,.13,.1,.28,RRc2,3,.5,.01],["b",.29,1.12,.03,.1,.26,.11,RRc1,0,0,0,-.3]]),
 ["b",.24,.99,.17,.09,.1,.28,RRc2],["b",-.16,1.0,.24,.09,.1,.34,RRc2,0,0,0,0,0],["b",.06,1.04,.36,.08,.13,.46,RRc3,7],["c",.06,1.06,.68,.035,.035,.26,RRc1,7],["b",.06,1.06,.8,.06,.06,.05,0xff3b22,7,0,0,0,0,1],["b",.06,.92,.3,.05,.16,.09,RRc2,7]]},
runner:{hip:.5,pace:1.5,parts:[["b",0,.66,0,.3,.22,.72,0x3b4149],["b",0,.78,-.04,.2,.06,.5,0xb3261e],["b",0,.66,-.42,.2,.16,.16,RRc3],["c",0,.76,-.58,.03,.03,.3,RRc1],["b",0,.74,.42,.16,.14,.14,RRc3],["b",0,.82,.56,.2,.17,.28,0x59636e],["b",0,.74,.68,.16,.05,.16,0xc9ccd0],["b",0,.86,.7,.17,.04,.03,0xff3b22,0,0,0,0,0,1],
 ...RR_MIR([["y",.19,.66,.28,.1,.1,.1,RRc3,5,.66,.28,0,1.57],["b",.2,.48,.25,.08,.32,.11,RRc1,5,.66,.28,.25],["b",.2,.2,.3,.06,.32,.07,RRc2,5,.66,.28,-.25],["b",.2,.04,.35,.09,.07,.13,RRc3,5,.66,.28],
 ["y",.19,.66,-.28,.11,.1,.11,RRc3,6,.66,-.28,0,1.57],["b",.2,.48,-.25,.09,.34,.14,RRc1,6,.66,-.28,-.3],["b",.2,.2,-.25,.06,.32,.07,RRc2,6,.66,-.28,.3],["b",.2,.04,-.27,.09,.07,.13,RRc3,6,.66,-.28]])]},
thrower:{hip:.5,pace:1,parts:[...RR_MIR([["b",.3,.2,0,.2,.3,.86,RRc3],["b",.3,.37,0,.24,.07,.9,0x59643d],["c",.41,.2,.28,.09,.09,.04,RRc1],["c",.41,.2,0,.09,.09,.04,RRc1],["c",.41,.2,-.28,.09,.09,.04,RRc1],["b",.22,.86,-.14,.1,.26,.2,RRc2]]),
 ["b",0,.42,0,.46,.26,.66,0x6d7a4a],["y",0,.6,0,.2,.12,.2,RRc3],["b",0,.82,0,.4,.34,.42,0x59643d],["b",0,.9,.22,.24,.08,.04,0xffb02a,0,0,0,0,0,1],["y",-.01,1.16,.02,.15,.52,.15,RRc2,7,0,0,.5],["y",-.01,1.38,.14,.17,.08,.17,0xd99a22,7,0,0,.5],["b",.26,1.02,-.16,.12,.26,.18,RRc1]]},
brute:{hip:.72,pace:.9,parts:[["b",0,1.06,0,.62,.5,.44,0x35537f],["b",0,1.12,.2,.4,.3,.12,0x27406a],["b",0,.76,0,.4,.16,.3,RRc3],["b",0,1.06,-.28,.46,.42,.2,RRc2],["y",.15,1.36,-.3,.05,.18,.05,RRc3],["y",-.15,1.36,-.3,.05,.18,.05,RRc3],["b",0,1.36,.1,.24,.16,.24,RRc1],["b",0,1.37,.23,.2,.05,.03,0xff3b22,0,0,0,0,0,1],
 ...RR_MIR([["b",.44,1.26,0,.28,.24,.36,0xdfe3e8,0,0,0,0,-.12],["b",.19,.56,0,.2,.3,.24,RRc1,1],["y",.19,.4,.01,.1,.24,.1,RRc3,1,0,0,0,1.57],["b",.19,.24,0,.2,.28,.24,0x35537f,3,.4,.01],["b",.19,.06,.05,.24,.12,.38,RRc2,3,.4,.01],
 ["b",.48,1.02,.02,.16,.24,.18,RRc2],["b",.48,.86,.24,.2,.22,.48,0x35537f,7],["c",.44,.9,.58,.04,.04,.3,RRc3,7],["c",.52,.9,.58,.04,.04,.3,RRc3,7],["c",.48,.82,.58,.04,.04,.3,RRc3,7],["c",.48,.87,.7,.1,.1,.05,RRc1,7]])]},
boss:{hip:.76,pace:.8,parts:[["b",0,1.12,0,.56,.46,.42,0x22252b],["b",0,1.16,.2,.34,.28,.12,0x8f1d18],["y",0,1.14,.27,.09,.05,.09,0xff3b22,0,0,0,1.57,0,1],["b",0,.82,0,.36,.18,.28,RRc3],["b",0,1.16,-.28,.5,.5,.2,RRc2],["b",0,1.5,.06,.24,.22,.26,0x8f1d18],["b",0,1.52,.2,.2,.05,.03,0xffd23f,0,0,0,0,0,1],["b",0,1.4,.16,.16,.07,.1,RRc1],
 ...RR_MIR([["b",.13,1.7,.02,.05,.24,.07,0xe2c25a,0,0,0,0,-.4],["b",.42,1.36,0,.3,.22,.38,0x8f1d18,0,0,0,0,-.15],["b",.42,1.49,0,.22,.05,.3,0xe2c25a,0,0,0,0,-.15],["b",.17,.6,0,.18,.32,.22,RRc1,1],["y",.17,.42,.01,.09,.22,.09,RRc3,1,0,0,0,1.57],["b",.17,.26,0,.18,.3,.22,0x22252b,3,.42,.01],["b",.17,.06,.05,.22,.12,.36,0x8f1d18,3,.42,.01],["y",.2,1.5,-.32,.06,.34,.06,RRc1,0,0,0,-.3]]),
 ["b",.48,1.08,.02,.16,.3,.18,RRc2],["b",.48,.9,.22,.24,.26,.46,0x22252b,7],["c",.48,.9,.56,.1,.1,.34,RRc1,7],["c",.48,.9,.72,.075,.075,.04,0xff3b22,7,0,0,0,0,1],
 ["b",-.48,1.08,.02,.18,.32,.2,RRc2],["b",-.52,.78,.1,.28,.4,.32,0x22252b],["b",-.52,.54,.14,.34,.2,.4,0x8f1d18],["b",-.52,.52,.36,.3,.08,.08,0xe2c25a]]}};
function RRbuild(Z){const P=[],N=[],C=[],A=[],col=new Rt,e=new sn,q=new Dn,v=new R,a=new R,b=new R;
for(const[sh,x,y,z,sx,sy,sz,c,bone=0,py=0,pz=0,tx=0,tz=0,glow=0]of Z.parts){col.setHex(c);q.setFromEuler(e.set(tx,0,tz));
const tri=(...t)=>{const w=t.map(p=>v.set(...p).applyQuaternion(q).clone().add(a.set(x,y,z)));const n=b.copy(w[1]).sub(w[0]).cross(a.copy(w[2]).sub(w[0])).normalize();for(const p of w)P.push(p.x,p.y,p.z),N.push(n.x,n.y,n.z),C.push(col.r,col.g,col.b),A.push(bone,py,pz,glow)};
const poly=p=>{for(let i=1;i<p.length-1;i++)tri(p[0],p[i],p[i+1])},ring=(r0,r1)=>{for(let i=0;i<r0.length;i++){const j=(i+1)%r0.length;poly([r0[i],r0[j],r1[j],r1[i]])}};
if(sh==="b"){const X=sx/2,Y=sy/2,D=sz/2,k=Math.min(.035,Math.min(sx,sy,sz)*.28),o=(u,w,c0,h)=>[[u-c0,-w],[u,-w+c0],[u,w-c0],[u-c0,w],[-u+c0,w],[-u,w-c0],[-u,-w+c0],[-u+c0,-w]].map(p=>[p[0],p[1],h]);
const L=[o(X-k,Y-k,k*.6,-D),o(X,Y,k,-D+k),o(X,Y,k,D-k),o(X-k,Y-k,k*.6,D)];poly([...L[0]].reverse());for(let i=0;i<3;i++)ring(L[i],L[i+1]);poly(L[3])}
else{const n=10,o=h=>Array.from({length:n},(_,i)=>{const t=i/n*Math.PI*2;return sh==="c"?[Math.cos(t)*sx,Math.sin(t)*sy,h*sz/2]:[Math.cos(t)*sx,-h*sy/2*-1,-Math.sin(t)*sz]}),p=o(-1),r=o(1);poly([...p].reverse()),ring(p,r),poly(r)}}
const G=new Be;G.setAttribute("position",new ce(P,3)),G.setAttribute("normal",new ce(N,3)),G.setAttribute("color",new ce(C,3)),G.setAttribute("aPart",new ce(A,4));return G}
class u0{constructor(t){const ramp=RR_RAMP();this.models={},this.bots={};
const add=(g,M,D,cap,set,k,x)=>{const fx=g.attributes.aFx=new Ta(new Float32Array(cap*3),3),mesh=new Yn(g,M,cap);mesh.customDepthMaterial=D,mesh.castShadow=!0,mesh.frustumCulled=!1,mesh.count=0,mesh.visible=!1,t.add(mesh);set[k]={mesh,fx,cap,n:0,...x}};
for(const[k,z]of Object.entries(RR_ZDATA)){const V=new Float32Array(RR_BYTES(z.v)),at=(n,o)=>{const A=[];for(let i=0;i<V.length;i+=11)for(let j=0;j<n;j++)A.push(V[i+o+j]);return new ce(A,n)},g=new Be,cap=k==="boss"?40:Us;
g.setAttribute("position",at(3,0)),g.setAttribute("normal",at(3,3)),g.setAttribute("uv",at(2,6)),g.setAttribute("aSkin",at(3,8));const I=new Uint16Array(RR_BYTES(z.i)),H=new Uint16Array(RR_BYTES(z.s)),J=new Uint16Array(I.length+H.length);J.set(I),J.set(H,I.length),g.setIndex(new Ke(J,1)),g.setDrawRange(0,I.length);
const tab=new ka(new Uint16Array(RR_BYTES(z.m)),z.bones*3,z.frames+1,$e,ns);tab.minFilter=tab.magFilter=en,tab.needsUpdate=!0;
const map=new be;map.colorSpace=Ue,map.flipY=!1;const im=new Image;im.onload=()=>{map.image=im,map.needsUpdate=!0},im.src="data:image/jpeg;base64,"+z.t;
const frame=g.attributes.aFrame=new Ta(new Float32Array(cap),1),Z={bones:z.bones,frames:z.frames,tab};
add(g,RRskinned(new el({color:16777215,gradientMap:ramp,map}),Z,!0),RRskinned(new RRDEPTH({depthPacking:3201}),Z,!1),cap,this.models,k,{frame,map,tris:I.length/3,frames:z.frames,step:{runner:4.4,grunt:3.2}[k]||3});
const me=this.models[k].mesh;me.onBeforeShadow=()=>g.setDrawRange(I.length,H.length),me.onAfterShadow=()=>g.setDrawRange(0,I.length)}
for(const[k,Z]of Object.entries(RR_BOTS)){const g=RRbuild(Z),cap=k==="boss"?40:Us,pose=g.attributes.aPose=new Ta(new Float32Array(cap*4),4),M=new el({color:16777215,gradientMap:ramp});M.vertexColors=!0;
add(g,RRjointed(M,Z,!0),RRjointed(new RRDEPTH({depthPacking:3201}),Z,!1),cap,this.bots,k,{pose,Z})}
this.bolts=new Yn(new Ce(.1,.1,.55),new je({color:16729122}),64),this.bolts.frustumCulled=!1,this.bolts.count=0,t.add(this.bolts);
this.m=new Ht,this.q=new Dn,this.e=new sn,this.v=new R,this.s=new R}
draw(t,e,n){for(const S of[this.models,this.bots])for(const k in S)S[k].n=0;
for(const r of t){const S=r.bot?this.bots:this.models,M=S[r.kind]||S.grunt;if(M.n>=M.cap)continue;const i=M.n++,a=bt.enemies[r.kind],o=Ie(r.px,r.x,e),c=Ie(r.pz,r.z,e),vary=(r.id*.618)%1;
let l=a.scale*(r.elite?1.3:1)*(r.kind==="boss"?1:.95+vary*.12),h=r.bot?0:r.kind==="runner"?.16:.04,u=0,f=0,z=0;
r.dead&&(u=Math.min(1,r.deadT/.25),f=Math.max(0,(r.deadT-.3)/.3),l*=1-f*.6),r.hurtT>0&&(h=r.bot?-.14:-.3),r.windup>0&&(h=-.42),r.kind==="thrower"&&!r.bot&&r.throwT<.4&&(h=-.35*(1-r.throwT/.4)),r.dead&&!r.bot&&(z=(vary-.5)*.9*u);
this.m.compose(this.v.set(o,r.rise>0&&r.riseMax>.5?-1.7*r.rise/r.riseMax:0,c),this.q.setFromEuler(this.e.set(-Math.PI/2*u+h*(1-u),r.yaw+z,0,"YXZ")),this.s.set(l,l,l)),M.mesh.setMatrixAt(i,this.m);
if(r.bot){const w=(r.stride||0)*M.Z.pace,go=Math.min(1,r.go??1);M.pose.setXYZW(i,Math.sin(w)*go,Math.cos(w)*go,Math.max(0,r.kick||0),r.aim||0)}
else M.frame.setX(i,r.dead?(r.walk*M.step+vary*M.frames)%M.frames:(r.walk*M.step+vary*M.frames)%M.frames);
M.fx.setXYZ(i,r.elite?1:0,r.flash>0?1:0,r.bot?1:.8+vary*.45)}
for(const S of[this.models,this.bots])for(const k in S){const M=S[k];M.mesh.count=M.n,M.mesh.visible=M.n>0,M.n&&(M.mesh.instanceMatrix.needsUpdate=M.fx.needsUpdate=!0,(M.pose||M.frame).needsUpdate=!0)}}
drawBolts(t,e){let n=0;for(const x of t){if(!x.bolt||n>=64)continue;this.m.compose(this.v.set(Ie(x.px,x.x,e),1.02,Ie(x.pz,x.z,e)),this.q.setFromEuler(this.e.set(0,Math.atan2(x.vx,x.vz),0)),this.s.set(1,1,1)),this.bolts.setMatrixAt(n++,this.m)}this.bolts.count=n,this.bolts.instanceMatrix.needsUpdate=!0}}
