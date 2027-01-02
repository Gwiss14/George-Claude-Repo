/* ZOMBIE MODELS. One seamless skin per type. Each type is a list of rounded limbs
   [ax,ay,az, bx,by,bz, radiusA,radiusB, colour, bone]; they are melted together into one surface
   when the page loads (surface nets over a smooth-union distance field), and the vertex shader
   bends that one skin at the hips and shoulders, so there are no separate parts or seams.
   Feet at y=0, facing +z. bones: 0 body, 1/2 left/right leg, 3/4 left/right arm, 5 head. */
const RR_SKIN=0x86b05a,RR_ZOMBIES={
grunt:{melt:.09,cell:.1,eyes:[[.06,1.5,.15,.03],[-.06,1.5,.15,.03]],eye:0xffe14a,hip:.78,sho:1.26,walk:.62,arm:.14,sway:.07,limbs:[
 [0,.86,-.02,0,1.2,.03,.17,.2,0x4b86ab,0],[-.2,1.27,.02,.2,1.24,.02,.1,.1,0x4b86ab,0],[0,1.3,.04,0,1.38,.07,.08,.08,RR_SKIN,5],[0,1.47,.07,0,1.56,.05,.13,.13,RR_SKIN,5],
 [.11,.78,0,.14,.42,.03,.11,.085,0x2b3140,1],[.14,.42,.03,.14,.07,0,.08,.07,0x2b3140,1],[.14,.05,0,.14,.05,.12,.065,.06,0x1a1a22,1],
 [-.11,.78,0,-.14,.42,.03,.11,.085,0x2b3140,2],[-.14,.42,.03,-.14,.07,0,.08,.07,RR_SKIN,2],[-.14,.05,0,-.14,.05,.12,.065,.06,RR_SKIN,2],
 [.25,1.26,.02,.28,1.2,.28,.085,.07,0x4b86ab,3],[.28,1.2,.28,.24,1.24,.55,.062,.055,RR_SKIN,3],[.24,1.24,.55,.23,1.2,.64,.07,.05,RR_SKIN,3],
 [-.25,1.26,.02,-.29,1.08,.24,.085,.07,0x4b86ab,4],[-.29,1.08,.24,-.22,1.0,.48,.062,.055,RR_SKIN,4],[-.22,1,.48,-.21,.94,.56,.07,.05,RR_SKIN,4]]},
runner:{melt:.07,cell:.088,eyes:[[.055,1.42,.5,.03],[-.055,1.42,.5,.03]],eye:0xffffff,hip:.86,sho:1.22,walk:1.05,arm:.55,sway:.04,limbs:[
 [0,.9,-.06,0,1.06,.08,.12,.12,0xb5452c,0],[0,1.06,.08,0,1.22,.2,.13,.14,0xb5452c,0],[-.14,1.24,.18,.14,1.24,.18,.08,.08,0xb5452c,0],[0,1.28,.26,0,1.36,.34,.06,.06,0xa9c46c,5],[0,1.4,.36,0,1.42,.44,.12,.105,0xa9c46c,5],
 [.09,.86,-.05,.12,.5,.12,.085,.065,0x3a2b4f,1],[.12,.5,.12,.12,.08,-.06,.06,.045,0xa9c46c,1],[.12,.05,-.06,.12,.04,.1,.05,.045,0xe8e4d8,1],
 [-.09,.86,-.05,-.12,.5,.12,.085,.065,0x3a2b4f,2],[-.12,.5,.12,-.12,.08,-.06,.06,.045,0xa9c46c,2],[-.12,.05,-.06,-.12,.04,.1,.05,.045,0xe8e4d8,2],
 [.18,1.23,.17,.28,1.06,-.06,.065,.05,0xa9c46c,3],[.28,1.06,-.06,.3,1.12,-.34,.045,.04,0xa9c46c,3],[.3,1.12,-.34,.3,1.12,-.44,.05,.02,0xa9c46c,3],
 [-.18,1.23,.17,-.28,1.06,-.06,.065,.05,0xa9c46c,4],[-.28,1.06,-.06,-.3,1.12,-.34,.045,.04,0xa9c46c,4],[-.3,1.12,-.34,-.3,1.12,-.44,.05,.02,0xa9c46c,4]]},
thrower:{melt:.12,cell:.108,eyes:[[.055,1.5,.2,.03],[-.055,1.5,.2,.03]],eye:0xff7a1a,hip:.62,sho:1.22,walk:.5,arm:.1,sway:.1,limbs:[
 [0,.84,.1,0,.96,.08,.32,.29,0xb9a13e,0],[0,1.16,0,0,1.24,.02,.19,.17,0xb9a13e,0],[0,1.2,-.16,.06,1.34,-.14,.13,.1,0xc96fa6,0],[-.16,1.06,-.2,-.16,1.1,-.22,.1,.1,0xc96fa6,0],[0,1.38,.06,0,1.5,.09,.11,.125,0x7fae8c,5],
 [.15,.62,.02,.17,.34,.03,.13,.1,0x4a3a2a,1],[.17,.34,.03,.17,.07,0,.09,.08,0x7fae8c,1],[.17,.05,0,.18,.05,.11,.075,.07,0x7fae8c,1],
 [-.15,.62,.02,-.17,.34,.03,.13,.1,0x4a3a2a,2],[-.17,.34,.03,-.17,.07,0,.09,.08,0x7fae8c,2],[-.17,.05,0,-.18,.05,.11,.075,.07,0x7fae8c,2],
 [.22,1.22,.02,.36,1.02,.14,.08,.06,0x7fae8c,3],[.36,1.02,.14,.3,.94,.38,.055,.05,0x7fae8c,3],
 [-.24,1.24,.02,-.44,1.14,.16,.12,.11,0x7fae8c,4],[-.44,1.14,.16,-.36,1.16,.46,.11,.13,0x7fae8c,4],[-.36,1.16,.5,-.34,1.18,.58,.15,.13,0xc96fa6,4]]},
brute:{melt:.13,cell:.11,eyes:[[.05,1.37,.33,.028],[-.05,1.37,.33,.028]],eye:0xff3b1f,hip:.6,sho:1.24,walk:.5,arm:.22,sway:.09,limbs:[
 [0,.72,0,0,.9,.02,.22,.24,0x3a3230,0],[-.2,1.16,.02,.2,1.16,.02,.25,.25,0x7a2b3a,0],[0,1.3,-.1,0,1.34,-.06,.2,.18,0x7a2b3a,0],[0,1.32,.18,0,1.38,.23,.11,.11,0xa3a9ba,5],
 [.16,.6,0,.19,.32,.03,.16,.13,0x3a3230,1],[.19,.32,.03,.19,.09,0,.12,.1,0x3a3230,1],[.19,.07,0,.2,.07,.13,.1,.09,0x22252e,1],
 [-.16,.6,0,-.19,.32,.03,.16,.13,0x3a3230,2],[-.19,.32,.03,-.19,.09,0,.12,.1,0x3a3230,2],[-.19,.07,0,-.2,.07,.13,.1,.09,0x22252e,2],
 [.42,1.24,.02,.56,.9,.12,.18,.13,0x7a2b3a,3],[.56,.9,.12,.5,.56,.3,.14,.16,0xa3a9ba,3],[.5,.5,.32,.48,.42,.36,.17,.14,0xa3a9ba,3],
 [-.42,1.24,.02,-.56,.9,.12,.18,.13,0x7a2b3a,4],[-.56,.9,.12,-.5,.56,.3,.14,.16,0xa3a9ba,4],[-.5,.5,.32,-.48,.42,.36,.17,.14,0xa3a9ba,4]]},
boss:{melt:.1,cell:.085,eyes:[[.07,1.5,.27,.035],[-.07,1.5,.27,.035]],eye:0xffc93c,hip:.68,sho:1.28,walk:.5,arm:.16,sway:.08,limbs:[
 [0,.78,0,0,1,.02,.21,.25,0x2a1f33,0],[-.17,1.2,0,.17,1.2,0,.22,.22,0x5a2f78,0],[0,1.4,.1,0,1.5,.13,.14,.16,0x93a85a,5],[0,1.38,.2,0,1.36,.25,.1,.09,0x93a85a,5],
 [.1,1.6,.1,.22,1.74,.06,.055,.04,0xe8dcb8,5],[.22,1.74,.06,.2,1.9,.12,.04,.015,0xe8dcb8,5],[-.1,1.6,.1,-.22,1.74,.06,.055,.04,0xe8dcb8,5],[-.22,1.74,.06,-.24,1.8,.08,.04,.03,0xe8dcb8,5],
 [0,1.36,-.16,0,1.52,-.34,.07,.015,0xe8dcb8,0],[0,1.14,-.2,0,1.24,-.42,.07,.015,0xe8dcb8,0],[0,.92,-.18,0,.98,-.38,.06,.015,0xe8dcb8,0],
 [.15,.68,0,.18,.36,.04,.14,.11,0x2a1f33,1],[.18,.36,.04,.18,.08,0,.1,.09,0x2a1f33,1],[.18,.06,0,.19,.06,.13,.09,.08,0x15121a,1],
 [-.15,.68,0,-.18,.36,.04,.14,.11,0x2a1f33,2],[-.18,.36,.04,-.18,.08,0,.1,.09,0x2a1f33,2],[-.18,.06,0,-.19,.06,.13,.09,.08,0x15121a,2],
 [.36,1.28,0,.48,1.02,.14,.12,.09,0x5a2f78,3],[.48,1.02,.14,.42,.9,.42,.08,.08,0x93a85a,3],[.42,.9,.42,.4,.88,.52,.1,.06,0x93a85a,3],
 [-.38,1.3,0,-.58,1,.1,.16,.15,0x5a2f78,4],[-.58,1,.1,-.56,.66,.32,.16,.21,0x93a85a,4],[-.56,.6,.36,-.55,.52,.4,.24,.2,0x6b4a8a,4]]}};
function RRskin(Z){
const L=Z.limbs,N=L.length,lo=[9,9,9],hi=[-9,-9,-9],D=new Float32Array(N),c=Z.cell;
for(const l of L)for(let a=0;a<3;a++)lo[a]=Math.min(lo[a],l[a]-l[6],l[a+3]-l[7]),hi[a]=Math.max(hi[a],l[a]+l[6],l[a+3]+l[7]);
const cap=(l,x,y,z)=>{const bx=l[3]-l[0],by=l[4]-l[1],bz=l[5]-l[2],px=x-l[0],py=y-l[1],pz=z-l[2],h=Math.max(0,Math.min(1,(px*bx+py*by+pz*bz)/(bx*bx+by*by+bz*bz||1)));return Math.hypot(px-bx*h,py-by*h,pz-bz*h)-(l[6]+(l[7]-l[6])*h)};
const fld=(x,y,z)=>{let d=9;for(let i=0;i<N;i++){const e=D[i]=cap(L[i],x,y,z),h=Math.max(0,Z.melt-Math.abs(d-e))/Z.melt;d=Math.min(d,e)-h*h*Z.melt/4}return d};
const o=lo.map(v=>v-c*1.6),n=lo.map((v,a)=>Math.ceil((hi[a]-lo[a])/c+3.2)+1),F=new Float32Array(n[0]*n[1]*n[2]),at=(i,j,k)=>i+n[0]*(j+n[1]*k);
for(let k=0;k<n[2];k++)for(let j=0;j<n[1];j++)for(let i=0;i<n[0];i++)F[at(i,j,k)]=fld(o[0]+i*c,o[1]+j*c,o[2]+k*c);
const P=[],NR=[],C=[],W=[],HD=[],CL=[],I=[],V=new Int32Array(F.length).fill(-1),col=new Rt;
const push=(x,y,z,nx,ny,nz,rgb,w,cloth)=>{P.push(x,y,z),NR.push(nx,ny,nz),C.push(...rgb),W.push(w[1],w[2],w[3],w[4]),HD.push(w[5]),CL.push(cloth)};
const E=[];for(let a=0;a<8;a++)for(const b of[1,2,4])a&b||E.push([a,a|b]);
const rgbs=L.map(l=>col.setHex(l[8]).toArray());
for(let k=0;k<n[2]-1;k++)for(let j=0;j<n[1]-1;j++)for(let i=0;i<n[0]-1;i++){
const g=[];let m=0;for(let q=0;q<8;q++){const v=g[q]=F[at(i+(q&1),j+(q>>1&1),k+(q>>2))];v<0&&(m|=1<<q)}if(!m||m===255)continue;
let x=0,y=0,z=0,t=0;for(const[a,b]of E){if((g[a]<0)===(g[b]<0))continue;const f=g[a]/(g[a]-g[b]);x+=(a&1)+((b&1)-(a&1))*f,y+=(a>>1&1)+((b>>1&1)-(a>>1&1))*f,z+=(a>>2)+((b>>2)-(a>>2))*f,t++}
x=o[0]+(i+x/t)*c,y=o[1]+(j+y/t)*c,z=o[2]+(k+z/t)*c;
const e=.012;let nx,ny,nz,nl;for(let r=0;r<2;r++){nx=fld(x+e,y,z)-fld(x-e,y,z),ny=fld(x,y+e,z)-fld(x,y-e,z),nz=fld(x,y,z+e)-fld(x,y,z-e),nl=Math.hypot(nx,ny,nz)||1,nx/=nl,ny/=nl,nz/=nl;const d=fld(x,y,z);x-=nx*d,y-=ny*d,z-=nz*d}
fld(x,y,z);let mn=9;for(const d of D)mn=Math.min(mn,d);const w=[0,0,0,0,0,0],rgb=[0,0,0];let ws=0,cs=0,cl=0;
for(let q=0;q<N;q++){const a=Math.exp((mn-D[q])*16),b=Math.exp((mn-D[q])*70);w[L[q][9]]+=a,ws+=a,cs+=b;for(let v=0;v<3;v++)rgb[v]+=rgbs[q][v]*b;L[q][9]===0&&(cl+=b)}
V[at(i,j,k)]=P.length/3;push(x,y,z,nx,ny,nz,rgb.map(v=>v/cs),w.map(v=>v/ws),cl/cs)}
const quad=(a,b,d,e,f)=>f?I.push(a,b,d,a,d,e):I.push(a,d,b,a,e,d);
for(let k=1;k<n[2]-1;k++)for(let j=1;j<n[1]-1;j++)for(let i=1;i<n[0]-1;i++){const s=F[at(i,j,k)]<0;
s!==F[at(i+1,j,k)]<0&&quad(V[at(i,j-1,k-1)],V[at(i,j,k-1)],V[at(i,j,k)],V[at(i,j-1,k)],s);
s!==F[at(i,j+1,k)]<0&&quad(V[at(i-1,j,k-1)],V[at(i-1,j,k)],V[at(i,j,k)],V[at(i,j,k-1)],s);
s!==F[at(i,j,k+1)]<0&&quad(V[at(i-1,j-1,k)],V[at(i,j-1,k)],V[at(i,j,k)],V[at(i-1,j,k)],s)}
const body=I.length,eye=col.setHex(Z.eye).toArray();
for(const[x,y,z,r]of Z.eyes){const b=P.length/3;for(const[a,d,f]of[[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]])push(x+a*r,y+d*r,z+f*r,a,d,f,eye,[0,0,0,0,0,1],0);for(const[a,d,f]of[[0,2,4],[2,1,4],[1,3,4],[3,0,4],[2,0,5],[1,2,5],[3,1,5],[0,3,5]])I.push(b+a,b+d,b+f)}
const G=new Be;G.setAttribute("position",new ce(P,3)),G.setAttribute("normal",new ce(NR,3)),G.setAttribute("color",new ce(C,3)),G.setAttribute("aBone",new ce(W,4)),G.setAttribute("aHead",new ce(HD,1)),G.setAttribute("aCloth",new ce(CL,1)),G.setIndex(I);G.userData.body=body;return G}
function RRbend(mat,Z,grow){mat.onBeforeCompile=S=>{S.uniforms.uJ={value:new ft(Z.hip,Z.sho)};
const head=`attribute vec4 aBone;attribute float aHead;attribute vec4 aPose;uniform vec2 uJ;
vec3 rrTurn(vec3 v,float a){float c=cos(a),s=sin(a);return vec3(v.x,v.y*c-v.z*s,v.y*s+v.z*c);}
float rrLeg(){return aPose.x*(aBone.x-aBone.y);}
float rrArm(){return aPose.y*aBone.z+aPose.z*aBone.w;}
vec3 rrAt(vec3 v){vec3 h=vec3(0.,uJ.x,0.),s=vec3(0.,uJ.y,0.);v=rrTurn(v-h,rrLeg())+h;v=rrTurn(v-s,rrArm())+s;v.x+=aPose.w*aHead;return v;}
`+(grow?"":"attribute float aCloth;attribute vec2 aFx;\n");
let v=S.vertexShader.replace("#include <common>","#include <common>\n"+head)
.replace("#include <begin_vertex>","#include <begin_vertex>\ntransformed=rrAt(transformed"+(grow?"+normal*"+grow.toFixed(3):"")+");");
grow||(v=v.replace("#include <beginnormal_vertex>","#include <beginnormal_vertex>\nobjectNormal=rrTurn(rrTurn(objectNormal,rrLeg()),rrArm());")
.replace("#include <color_vertex>","#include <color_vertex>\n#ifdef USE_COLOR\nvColor=mix(mix(vColor,vec3(1.,.06,0.),aFx.x*(.35+.65*aCloth)),vec3(1.),aFx.y*.75);\n#endif"));
S.vertexShader=v},mat.customProgramCacheKey=()=>"rr-zombie-"+(grow||0);return mat}
class u0{constructor(t){this.models={};for(const[k,Z]of Object.entries(RR_ZOMBIES)){
const g=RRskin(Z),cap=k==="boss"?40:Us,pose=g.attributes.aPose=new Ta(new Float32Array(cap*4),4),fx=g.attributes.aFx=new Ta(new Float32Array(cap*2),2);
const M=Yi(16777215);M.vertexColors=!0;const mesh=new Yn(g,RRbend(M,Z,0),cap),line=new Yn(g,RRbend(new je({color:723728,side:ve}),Z,.02),cap);
mesh.customDepthMaterial=RRbend(new RRDEPTH({depthPacking:3201}),Z,.001);line.instanceMatrix=mesh.instanceMatrix;
mesh.castShadow=!0,mesh.frustumCulled=line.frustumCulled=!1,mesh.count=line.count=0,t.add(mesh,line);this.models[k]={Z,mesh,line,pose,fx,cap,n:0}}
this.m=new Ht,this.q=new Dn,this.e=new sn,this.v=new R,this.s=new R}
draw(t,e,n){for(const k in this.models)this.models[k].n=0;
for(const r of t){const M=this.models[r.kind]||this.models.grunt;if(M.n>=M.cap)continue;const i=M.n++,Z=M.Z,a=bt.enemies[r.kind],o=Ie(r.px,r.x,e),c=Ie(r.pz,r.z,e);
let l=a.scale*(r.elite?1.3:1),h=r.kind==="runner"?.1:.14,u=0,f=0;
r.dead&&(u=Math.min(1,r.deadT/.25),f=Math.max(0,(r.deadT-.3)/.3),l*=1-f*.6),r.hurtT>0&&(h=-.35),r.windup>0&&(h=-.5);
const w=Math.sin(r.walk)*(r.dead?0:1),thr=r.kind==="thrower"&&r.throwT<.5?-1.3*(1-r.throwT/.5):0,up=r.windup>0?-1.7:0;
this.m.compose(this.v.set(o,r.rise>0&&r.riseMax>.5?-1.7*r.rise/r.riseMax:0,c),this.q.setFromEuler(this.e.set(-Math.PI/2*u+h*(1-u),r.yaw,w*Z.sway*(1-u),"YXZ")),this.s.set(l,l,l)),M.mesh.setMatrixAt(i,this.m);
M.pose.setXYZW(i,w*Z.walk,-w*Z.arm+up,w*Z.arm+thr+up,Math.sin(r.walk*.5)*.05),M.fx.setXY(i,r.elite?1:0,r.flash>0?1:0)}
for(const k in this.models){const M=this.models[k];M.mesh.count=M.line.count=M.n,M.mesh.visible=M.line.visible=M.n>0,M.n&&(M.mesh.instanceMatrix.needsUpdate=M.pose.needsUpdate=M.fx.needsUpdate=!0)}}}
