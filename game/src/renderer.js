// SPDX-License-Identifier: MIT
// JADE RINK: Last Freeze — Three.js 3D Cinematic Multi-Camera Renderer
import*as T from '../vendor/three.min.js';
import {
CANVAS_W,CANVAS_H,SHEET_LEN_M,SHEET_WID_M,SHEET_HALF_W,
HACK_X,RELEASE_X,HOG_LINE_X,TEE_X,BACK_LINE_X,
HOUSE_R12,HOUSE_R8,HOUSE_R4,BUTTON_R,STONE_R,TEAM,clamp,
}from './constants.js';
import {evaluateHouseStandings}from './rules.js';
const STONE_H=.138,DYN_W=1024,DYN_H=512;
const v3=(x,y,z)=>new T.Vector3(x,y,z),v2=(x,y)=>new T.Vector2(x,y),plG=(w,h)=>new T.PlaneGeometry(w,h),rgG=(a,b,n)=>new T.RingGeometry(a,b,n),cTex=(c)=>new T.CanvasTexture(c),grp=()=>new T.Group();
const col=(v)=>new T.Color(v),spG=(r,w,h)=>new T.SphereGeometry(r,w,h),cyG=(a,b,h,s)=>new T.CylinderGeometry(a,b,h,s),bxG=(w,h,d)=>new T.BoxGeometry(w,h,d),DS=T.DoubleSide,SRGB=T.SRGBColorSpace,RWRAP=T.RepeatWrapping,PI=Math.PI,HP=Math.PI/2;
const mTr=(o)=>new T.MeshBasicMaterial({transparent:true,depthWrite:false,...o}),HY=Math.hypot,SN=Math.sin,CS=Math.cos,MN=Math.min,MX=Math.max,AB=Math.abs,FL=Math.floor;
const isShot=()=>document.body.classList.contains('shot-mode'),shotDs=()=>document.body.dataset.shot;
const mkC=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c;};
const mkT=(c,sr=true,an=0)=>{const t=cTex(c);if(sr)t.colorSpace=SRGB;if(an)t.anisotropy=an;return t;};
const gSt=(g,s)=>{for(const[k,v]of s)g.addColorStop(k,v);return g;};
const lGr=(g,x0,y0,x1,y1,s)=>gSt(g.createLinearGradient(x0,y0,x1,y1),s);
const rGr=(g,x0,y0,r0,x1,y1,r1,s)=>gSt(g.createRadialGradient(x0,y0,r0,x1,y1,r1),s);
const mkRnd=(s)=>()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return s/4294967295;};
const bG=()=>new T.BufferGeometry(),bA=(a,n)=>new T.BufferAttribute(a,n);
const am=(p,geo,mat,x=0,y=0,z=0,rx=0,ry=0,rz=0,sh=0)=>{
const m=new T.Mesh(geo,mat);
m.position.set(x,y,z);
if(rx||ry||rz)m.rotation.set(rx,ry,rz);
if(sh&1)m.castShadow=true;
if(sh&2)m.receiveShadow=true;
p.add(m);
return m;
};
const ab=(p,w,h,d,mat,x,y,z,rx=0,ry=0,rz=0,sh=0)=>am(p,bxG(w,h,d),mat,x,y,z,rx,ry,rz,sh);
const ac=(p,rt,rb,h,seg,mat,x,y,z,sh=0)=>am(p,cyG(rt,rb,h,seg),mat,x,y,z,0,0,0,sh);
const mStd=(color,roughness,metalness=0,extra=null)=>new T.MeshStandardMaterial(extra?{color,roughness,metalness,...extra}:{color,roughness,metalness});
const mPhy=(o)=>new T.MeshPhysicalMaterial(o);
const mBas=(o)=>new T.MeshBasicMaterial(o);
function createGraniteTextures(){
const sz=512,c1=mkC(sz,sz),c2=mkC(sz,sz),c3=mkC(sz,sz);
const cg=c1.getContext('2d'),rg=c2.getContext('2d'),bg=c3.getContext('2d');
const fg=(x,s)=>{x.fillStyle=lGr(x,0,sz,0,0,s);x.fillRect(0,0,sz,sz);};
fg(cg,[[0,'#303740'],[.18,'#444d58'],[.24,'#949ca4'],[.49,'#a2aab2'],[.55,'#3f4854'],[.84,'#323b46'],[1,'#262d36']]);
fg(rg,[[0,'#4c4c4c'],[.19,'#343434'],[.24,'#d2d2d2'],[.49,'#d8d8d8'],[.55,'#242424'],[1,'#181818']]);
bg.fillStyle='#808080';bg.fillRect(0,0,sz,sz);
const rnd=mkRnd(419283);
for(let i=0;i<18500;i++){
const x=rnd()*sz,y=rnd()*sz,v=1-y/sz,b=v>.22&&v<.51;
const r=(b?.8:.68)+rnd()*(b?2:1.55),t=rnd();
cg.fillStyle=t<.36?(b?'rgba(40,46,54,.45)':'rgba(14,18,24,.54)'):t<.72?(b?'rgba(220,226,232,.48)':'rgba(124,136,148,.34)'):(b?'rgba(150,158,166,.38)':'rgba(182,194,206,.24)');
cg.beginPath();cg.arc(x,y,r,0,PI*2);cg.fill();
const bt=t<.5?102:156;
bg.fillStyle=`rgba(${bt},${bt},${bt},${b?.46:.22})`;
bg.fillRect(x,y,r,r);
}
for(let i=0;i<240;i++){
cg.fillStyle=`rgba(232,238,244,${.05+rnd()*.11})`;
cg.fillRect(rnd()*sz,sz*(.49+rnd()*.27),8+rnd()*34,1+rnd()*1.4);
}
const map=mkT(c1,true,8),roughnessMap=mkT(c2,false,8),bumpMap=mkT(c3,false);
map.wrapS=roughnessMap.wrapS=bumpMap.wrapS=RWRAP;
return{map,roughnessMap,bumpMap};
}
function createIceBaseTexture(){
const W=2048,H=1024,c=mkC(W,H),g=c.getContext('2d');
g.fillStyle=lGr(g,0,0,0,H,[[0,'#b9cedb'],[.08,'#d4e4ee'],[.5,'#e2eef5'],[.92,'#d4e4ee'],[1,'#b9cedb']]);
g.fillRect(0,0,W,H);
for(const[y0,y1]of[[0,58],[H,H-58]]){
g.fillStyle=lGr(g,0,y0,0,y1,[[0,'rgba(10,22,36,.46)'],[1,'rgba(10,22,36,0)']]);
g.fillRect(0,MN(y0,y1),W,58);
}
for(const lx of[0,2.8,5.6,8.4,11.2]){
const px=(lx/SHEET_LEN_M)*W;
for(const py of[36,H-36]){
g.fillStyle=rGr(g,px,py,8,px,py,140,[[0,'rgba(255,190,104,.11)'],[1,'rgba(255,190,104,0)']]);
g.fillRect(px-140,py-140,280,280);
}
}
const tx=(wx)=>(wx/SHEET_LEN_M)*W,ty=(wy)=>((wy+SHEET_HALF_W)/SHEET_WID_M)*H;
g.save();g.globalAlpha=.042;g.strokeStyle='#294c60';g.lineWidth=4;g.lineCap='round';
g.beginPath();
g.moveTo(tx(2.1),ty(-2.05));g.bezierCurveTo(tx(4.3),ty(-1.45),tx(5.7),ty(-.96),tx(7.3),ty(-1.42));
g.moveTo(tx(3),ty(2.08));g.bezierCurveTo(tx(5.1),ty(1.52),tx(6.5),ty(1.12),tx(7.9),ty(1.56));
g.stroke();g.restore();
const rnd=mkRnd(99173);
for(let i=0;i<28000;i++){
const sz=1.3+rnd()*.9;
g.fillStyle=rnd()<.52?'rgba(255,255,255,.22)':'rgba(92,132,162,.13)';
g.fillRect(rnd()*W,rnd()*H,sz,sz);
}
g.lineWidth=.95;
for(let i=0;i<320;i++){
const x=rnd()*W*.88,y=24+rnd()*(H-48),l=75+rnd()*360;
g.strokeStyle=i%4===0?`rgba(72,112,142,${.045+rnd()*.05})`:`rgba(255,255,255,${.07+rnd()*.11})`;
g.beginPath();g.moveTo(x,y);g.quadraticCurveTo(x+l*.5,y+(rnd()-.5)*18,x+l,y+(rnd()-.5)*26);g.stroke();
}
return mkT(c,true,16);
}
function createIceBumpTexture(){
const W=512,H=256,c=mkC(W,H),g=c.getContext('2d'),rnd=mkRnd(1234567);
g.fillStyle='#808080';g.fillRect(0,0,W,H);
for(let i=0;i<30000;i++){const v=96+FL(rnd()*62);g.fillStyle=`rgb(${v},${v},${v})`;g.fillRect(rnd()*W,rnd()*H,1.8,1.8);}
g.lineWidth=.8;
for(let i=0;i<80;i++){const x=rnd()*W,y=rnd()*H,l=30+rnd()*110;g.strokeStyle='rgba(176,176,176,.28)';g.beginPath();g.moveTo(x,y);g.lineTo(x+l,y+(rnd()-.5)*8);g.stroke();}
const t=mkT(c,false);t.wrapS=t.wrapT=RWRAP;t.repeat.set(7,3.5);
return t;
}
function createRadialTex(stops){
const c=mkC(128,128),g=c.getContext('2d');
g.fillStyle=rGr(g,64,64,1,64,64,62,stops);g.fillRect(0,0,128,128);
return mkT(c);
}
function createShojiWindowTexture(){
const W=256,H=320,c=mkC(W,H),g=c.getContext('2d');
g.fillStyle=rGr(g,W*.5,H*.55,14,W*.5,H*.5,H*.66,[[0,'#dfa662'],[.38,'#ad642a'],[.76,'#5e2d16'],[1,'#29130b']]);
g.fillRect(0,0,W,H);
g.strokeStyle='rgba(20,10,6,.72)';g.lineWidth=14;g.strokeRect(7,7,W-14,H-14);
g.fillStyle='#24130c';
for(const fx of[.25,.5,.75])g.fillRect(W*fx-3,0,6,H);
for(const fy of[.22,.44,.66,.84])g.fillRect(0,H*fy-3,W,6);
return mkT(c);
}
function createPavilionPlaqueTexture(){
const W=512,H=160,c=mkC(W,H),g=c.getContext('2d');
g.fillStyle=lGr(g,0,0,0,H,[[0,'#231610'],[.5,'#170f0b'],[1,'#241710']]);
g.fillRect(0,0,W,H);
g.strokeStyle='#d4a346';g.lineWidth=7;g.strokeRect(10,10,W-20,H-20);
g.strokeStyle='rgba(212,163,70,.42)';g.lineWidth=2;g.strokeRect(20,20,W-40,H-40);
g.textAlign='center';g.textBaseline='middle';
g.fillStyle='#f5d484';g.font='700 54px Georgia,"Palatino Linotype",serif';
g.fillText('JADE RINK',W*.5,H*.44);
g.fillStyle='rgba(232,196,120,.82)';g.font='600 20px "Segoe UI",sans-serif';
g.fillText('CELADON COURTYARD · SHEET 01',W*.5,H*.75);
return mkT(c,true,8);
}
function createBrassRulerTexture(){
const W=512,H=64,c=mkC(W,H),g=c.getContext('2d');
g.fillStyle=lGr(g,0,0,0,H,[[0,'#f4d378'],[.5,'#dca940'],[1,'#b98324']]);
g.fillRect(0,0,W,H);
g.fillStyle='rgba(46,28,8,.62)';
for(let i=0;i<=40;i++){
const x=(i/40)*W,b=i%5===0,h=b?24:13,w=b?2.6:1.4;
g.fillRect(x,0,w,h);g.fillRect(x,H-h,w,h);
}
return mkT(c,true,8);
}
function createSkyDomeTexture(){
const W=512,H=256,c=mkC(W,H),g=c.getContext('2d');
g.fillStyle=lGr(g,0,0,0,H,[[0,'#060e1c'],[.36,'#0e1f34'],[.56,'#1e354d'],[.68,'#28425c'],[1,'#142436']]);
g.fillRect(0,0,W,H);
for(const[cl,yb,a1,a2,f1,f2]of[['rgba(18,34,52,.52)',.57,16,8,.022,.055],['rgba(12,24,38,.68)',.61,11,5,.031,.078]]){
g.fillStyle=cl;g.beginPath();g.moveTo(0,H*.66);
for(let x=0;x<=W;x+=12)g.lineTo(x,H*yb-SN(x*f1)*a1-CS(x*f2)*a2);
g.lineTo(W,H);g.lineTo(0,H);g.closePath();g.fill();
}
return mkT(c);
}
function createArenaEnvironment(renderer){
const pmrem=new T.PMREMGenerator(renderer);
pmrem.compileEquirectangularShader();
const es=new T.Scene();
es.background=col(0x0c1929);
am(es,spG(28,24,16),mBas({color:0x172b42,side:T.BackSide}));
const boxMat=mBas({color:col(1.9,2.25,2.75)});
for(const z of [-2.2,0,2.2])for(let x=-3;x<=15;x+=4.2)am(es,plG(2.8,.42),boxMat,x,8.2,z,HP);
const warmMat=mBas({color:col(3.3,1.85,.76)});
for(let x=.5;x<=11.5;x+=2.8)for(const s of [-1,1])am(es,spG(.32,10,8),warmMat,x,2.4,s*4.8);
const winRefMat=mBas({color:col(2.4,1.45,.62),side:DS});
for(const wz of [-2.7,-.9,.9,2.7])am(es,plG(1.1,1.4),winRefMat,14.8,1.85,wz,0,-HP);
const rt=pmrem.fromScene(es,.038);
pmrem.dispose();
return rt.texture;
}
function buildStoneGeometry(){
const R=STONE_R,H=STONE_H;
const pts=[[0,.004],[.48,.002],[.62,0],[.78,.008],[.92,H*.17],[.99,H*.3],[1,H*.42],[1,H*.56],[.97,H*.69],[.88,H*.82],[.72,H*.93],[.52,H*.985],[.32,H],[0,H]].map(([r,y])=>v2(R*r,y));
const geo=new T.LatheGeometry(pts,56);
geo.computeVertexNormals();
return geo;
}
function buildHandleGroup(team,m){
const g=grp(),pm=team===TEAM.CINNABAR?m.redHandle:m.goldHandle;
ac(g,STONE_R*.5,STONE_R*.53,.009,36,m.steel,0,STONE_H+.002,0);
ac(g,STONE_R*.44,STONE_R*.47,.014,36,pm,0,STONE_H+.008,0,1);
const curve=new T.CatmullRomCurve3([
v3(-.048,STONE_H+.01,0),v3(-.056,STONE_H+.052,0),
v3(-.022,STONE_H+.072,0),v3(.048,STONE_H+.07,0),v3(.088,STONE_H+.064,0),
]);
am(g,new T.TubeGeometry(curve,28,.0142,16,false),pm,0,0,0,0,0,0,1);
const gripPts=Array.from({length:9},(_,i)=>curve.getPoint(.45+(i / 8)*.44));
am(g,new T.TubeGeometry(new T.CatmullRomCurve3(gripPts),18,.0176,16,false),m.rubber,0,0,0,0,0,0,1);
for(const tEnd of [.45,.89]){
const f=ac(g,.0182,.0182,.006,16,m.steel,0,0,0);
f.position.copy(curve.getPoint(tEnd));
f.quaternion.setFromUnitVectors(v3(0,1,0),curve.getTangent(tEnd).normalize());
}
am(g,spG(.0148,14,12),pm,.088,STONE_H+.064,0);
ac(g,.014,.014,.008,18,m.steel,0,STONE_H+.015,0);
return g;
}
function buildCraftBroomRig(m){
const root=grp(),pad=grp();
root.add(pad);
ab(pad,.24,.014,.086,m.rubber,0,.007,0);
const shell=ab(pad,.255,.024,.096,m.broomHeadRed,0,.024,0,0,0,0,1);
ab(pad,.21,.006,.026,m.brassBright,0,.038,0);
ac(pad,.018,.022,.034,14,m.brass,0,.048,0);
const shaftPivot=grp();
shaftPivot.position.set(0,.056,0);
pad.add(shaftPivot);
ac(shaftPivot,.0125,.014,2.02,14,m.broomShaft,0,1.01,0,1);
ac(shaftPivot,.0158,.0158,.03,14,m.brassBright,0,.14,0);
ac(shaftPivot,.0166,.0166,.28,14,m.rubber,0,1.25,0);
const sh=am(pad,plG(.36,.22),mTr({map:m.shadowTex,opacity:.68}),0,.0028,0,-HP);
sh.renderOrder=3;
return {root,padGroup:pad,shaftPivot,shell};
}
function buildBrassCaliper(m){
const root=grp();root.visible=false;
ac(root,.078,.084,.012,36,m.brass,0,.008,0,1);
ac(root,.036,.036,.016,32,m.bronzeDark,0,.012,0);
ac(root,.026,.032,.044,24,m.brassBright,0,.03,0,1);
ac(root,.019,.015,.016,20,m.brass,0,.058,0);
const makeArm=(barMat,dotMat)=>{
const pivot=grp();
const bar=ab(pivot,1,.010,.020,barMat,.5,.034,0,0,0,0,1);
const jawGroup=grp();jawGroup.position.set(1,0,0);
ab(jawGroup,.016,.042,.028,m.brassBright,-.008,.03,0,0,0,0,1);
ab(jawGroup,.012,.028,.064,m.brassBright,-.004,.052,0);
const stud=ac(jawGroup,.011,.011,.010,16,dotMat,-.010,.056,0);
pivot.add(jawGroup);root.add(pivot);
return {pivot,bar,jawGroup,stud};
};
const arm1=makeArm(m.brassRuler,m.redHandle);
const arm2=makeArm(m.brassRuler,m.goldHandle);
const mkArc=(rIn,rOut,color,opacity,y)=>{
const r=am(root,rgG(rIn,rOut,96),mTr({color,opacity,side:DS}),0,y,0,-HP);
r.renderOrder=6;return r;
};
const arc1=mkArc(.948,1.006,0xd82018,.96,.0076),arc2=mkArc(.948,1.006,0xb86a00,.95,.0071);
const deltaBand=mkArc(.9,1,0xe25428,.36,.0062);
deltaBand.visible=false;
return{root,arm1,arm2,arc1,arc2,deltaBand};
}
export class RinkRenderer{
constructor(canvas){
this.canvas=canvas;
this.camera={cx:5.98,cy:0,zoom:1,screenCy:400};
this.cPos=v3(-.82,.56,-.14);
this.cTgt=v3(8.65,.06,-.04);
this.cUp=v3(0,1,0);
this.cFov=36;
this._camInited=false;
this._rc=new T.Raycaster();
this._pl=new T.Plane(v3(0,1,0),0);
this.pC=document.getElementById('house-pip');
this.pX=this.pC?.getContext('2d')||null;
this.ren=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance',preserveDrawingBuffer:true});
this.ren.setSize(CANVAS_W,CANVAS_H,false);
this.ren.setPixelRatio(1);
this.ren.toneMapping=T.ACESFilmicToneMapping;
this.ren.toneMappingExposure=1.10;
this.ren.outputColorSpace=SRGB;
this.ren.shadowMap.enabled=true;
this.ren.shadowMap.type=T.PCFSoftShadowMap;
this.scene=new T.Scene();
this.scene.background=col(0x132234);
this.scene.fog=new T.FogExp2(0x16283c,.027);
this.scene.environment=createArenaEnvironment(this.ren);
this.cam3=new T.PerspectiveCamera(36,CANVAS_W / CANVAS_H,.06,95);
this._initMaterials();
this._initLights();
this._initIceSheet();
this._initArena();
this._initDynamicObjects();
}
async loadAssets(){return Promise.resolve();}
sAdd(...x){this.scene.add(...x);}
_initMaterials(){
const gr=createGraniteTextures();
this.gMat=mPhy({
map:gr.map,roughnessMap:gr.roughnessMap,bumpMap:gr.bumpMap,bumpScale:.0042,
roughness:.82,metalness:.07,clearcoat:.70,clearcoatRoughness:.20,envMapIntensity:1.28,
});
this.shTex=createRadialTex([[0,'rgba(4,12,22,.82)'],[.40,'rgba(5,15,26,.66)'],[.68,'rgba(8,20,34,.26)'],[1,'rgba(8,20,34,0)']]);
this.spTex=createRadialTex([[0,'rgba(255,255,255,1)'],[.14,'rgba(236,248,255,.78)'],[.42,'rgba(195,228,255,.20)'],[1,'rgba(180,220,255,0)']]);
this.hTex=createRadialTex([[0,'rgba(255,216,148,.90)'],[.28,'rgba(255,164,72,.38)'],[.65,'rgba(255,128,38,.10)'],[1,'rgba(255,110,20,0)']]);
const winTex=createShojiWindowTexture(),rulerTex=createBrassRulerTexture(),plaqueTex=createPavilionPlaqueTexture();
this.mt={
shadowTex:this.shTex,
redHandle:mPhy({color:0xc92c22,roughness:.15,metalness:.08,clearcoat:1,clearcoatRoughness:.09}),
goldHandle:mPhy({color:0xdba028,roughness:.17,metalness:.26,clearcoat:1,clearcoatRoughness:.11}),
steel:mStd(0xd8dfe6,.20,.90),
rubber:mStd(0x1a2026,.88,.04),
brass:mStd(0xc69232,.25,.86),
brassBright:mStd(0xf2cd6a,.15,.92),
brassRuler:mStd(0xffffff,.20,.86,{map:rulerTex}),
bronzeDark:mStd(0x3a2c1c,.42,.65),
woodDark:mStd(0x36241b,.68,.05),
woodTrim:mStd(0x523726,.58,.08),
snow:mStd(0xcbdbe8,.88,.02),
farSnow:mStd(0x8ea4b6,.92,.02),
stoneWall:mStd(0x283644,.84,.04),
plasterWall:mStd(0x415263,.92,.02),
broomShaft:mStd(0x1e242a,.28,.50),
broomHeadRed:mStd(0xbc2f24,.38,.12),
broomHeadGold:mStd(0xcf9728,.38,.14),
lanternPaper:mStd(0xf5cf96,.58,0,{emissive:0xff9432,emissiveIntensity:1.18}),
windowShoji:mStd(0xffffff,.54,0,{map:winTex,emissiveMap:winTex,emissive:col(0xe89b4c),emissiveIntensity:.48}),
plaque:mStd(0xffffff,.46,.20,{map:plaqueTex,emissiveMap:plaqueTex,emissive:col(0xffd890),emissiveIntensity:.18}),
};
}
_initLights(){
this.sAdd(new T.HemisphereLight(0xcce2f6,0x22303e,.76));
const key=new T.DirectionalLight(0xfff9f0,1.66);
key.position.set(4.6,10.4,-5.6);key.target.position.set(7.4,0,0);
key.castShadow=true;key.shadow.mapSize.set(2048,2048);
Object.assign(key.shadow.camera,{near:1.5,far:28,left:-9.5,right:9.5,top:7.5,bottom:-7.5});
key.shadow.bias=-.0005;key.shadow.normalBias=.015;
this.sAdd(key,key.target);
const houseSpot=new T.SpotLight(0xf6fbff,2.4,17,PI/3.5,.74,1.2);
houseSpot.position.set(8.6,7.6,-.8);houseSpot.target.position.set(TEE_X,0,0);
this.sAdd(houseSpot,houseSpot.target);
const rim=new T.DirectionalLight(0x88bce8,.68);
rim.position.set(13.5,5.2,4.5);this.sAdd(rim);
for(const x of [2.6,8.8])for(const s of [-1,1]){
const pl=new T.PointLight(0xffac52,1.65,7.8,1.7);
pl.position.set(x,2.0,s*3.15);this.sAdd(pl);
}
const pavWash=new T.PointLight(0xffb060,1.55,9.5,1.5);
pavWash.position.set(13.2,2.45,0);this.sAdd(pavWash);
}
_initIceSheet(){
const baseTex=createIceBaseTexture(),bumpTex=createIceBumpTexture();
this.rC=mkC(DYN_W,DYN_H);this.rX=this.rC.getContext('2d');
this.rX.fillStyle='#989898';this.rX.fillRect(0,0,DYN_W,DYN_H);
this.rT=cTex(this.rC);this.rT.anisotropy=16;
this.gC=mkC(DYN_W,DYN_H);this.gX=this.gC.getContext('2d');
this.gT=cTex(this.gC);this.gT.colorSpace=SRGB;this.gT.anisotropy=16;
const iceMat=mPhy({
map:baseTex,roughnessMap:this.rT,bumpMap:bumpTex,bumpScale:.0046,
roughness:.72,metalness:.04,clearcoat:.58,clearcoatRoughness:.22,envMapIntensity:1.04,
});
this.iMesh=am(this.scene,plG(SHEET_LEN_M,SHEET_WID_M),iceMat,SHEET_LEN_M*.5,0,0,-HP,0,0,2);
const mkG=grp();
const mkMat=(hex,op=.88)=>mStd(hex,.34,.03,{transparent:true,opacity:op,depthWrite:false});
for(const [rIn,rOut,hex,y,op]of [
[HOUSE_R8,HOUSE_R12,0x174d82,.0011,.90],[HOUSE_R4,HOUSE_R8,0xeef5f8,.00115,.86],
[BUTTON_R,HOUSE_R4,0xbe2e24,.0012,.92],[0,BUTTON_R,0xf7fafc,.00125,.94],
]){
const m=am(mkG,rIn<=0?new T.CircleGeometry(rOut,128):rgG(rIn,rOut,128),mkMat(hex,op),TEE_X,y,0,-HP,0,0,2);
m.renderOrder=1;
}
for(const [x,w,l,hex,op]of [
[HOG_LINE_X,.11,SHEET_WID_M-.04,0xb82b24,.78],[TEE_X,.018,SHEET_WID_M-.04,0x1a3852,.52],
[BACK_LINE_X,.020,SHEET_WID_M-.04,0x1a3852,.48],[HACK_X,.020,1.10,0x1a3852,.45],
[(HACK_X+BACK_LINE_X)*.5,BACK_LINE_X-HACK_X,.016,0x1a3852,.42],
]){
const m=am(mkG,plG(w,l),mkMat(hex,op),x,.0014,0,-HP,0,0,2);
m.renderOrder=1;
}
this.sAdd(mkG);
const glazeMat=mPhy({
map:this.gT,transparent:true,depthWrite:false,
roughness:.04,metalness:.12,clearcoat:.96,clearcoatRoughness:.04,envMapIntensity:1.65,
});
this.gMesh=am(this.scene,plG(SHEET_LEN_M,SHEET_WID_M),glazeMat,SHEET_LEN_M*.5,.0022,0,-HP,0,0,2);
this.gMesh.renderOrder=2;
const apronMat=mStd(0xb7ccd9,.62,.03);
for(const [ax,aw]of [[-1.6,3.2],[SHEET_LEN_M+1.2,2.4]])am(this.scene,plG(aw,SHEET_WID_M),apronMat,ax,-.001,0,-HP,0,0,2);
}
_initArena(){
const a=grp(),m=this.mt;
this.sAdd(a);
am(a,spG(56,32,20),mBas({map:createSkyDomeTexture(),side:T.BackSide,fog:false}),6,0,0);
am(a,plG(90,80),m.snow,10,-.04,0,-HP,0,0,2);
const bLen=SHEET_LEN_M+4.4,bX=SHEET_LEN_M*.5-.3;
for(const s of [-1,1]){
const z=s*(SHEET_HALF_W+.09);
ab(a,bLen,.22,.18,m.woodDark,bX,.10,z,0,0,0,3);
ab(a,bLen,.045,.022,m.rubber,bX,.022,z-s*.095);
ab(a,bLen,.022,.20,m.woodTrim,bX,.215,z);
ab(a,bLen,.016,.075,m.farSnow,bX,.232,z+s*.055);
ab(a,bLen,.014,.012,m.brass,bX,.135,z-s*.092);
for(let rx=-1;rx<=12;rx+=2)ab(a,.055,.20,.022,m.woodTrim,rx,.11,z-s*.093);
ab(a,bLen+1.4,.14,1.35,m.stoneWall,bX,.03,s*(SHEET_HALF_W+.88),0,0,0,2);
for(const mx of [HOG_LINE_X,TEE_X])ab(a,.22,.05,.016,m.brassBright,mx,.14,z-s*.098);
}
ab(a,.22,.26,SHEET_WID_M+.36,m.woodDark,SHEET_LEN_M+.95,.12,0,0,0,0,3);
for(const s of [-1,1])ab(a,.22,.055,.15,m.rubber,HACK_X-.14,.024,s*.23,0,0,-.18,1);
const addLantern=(lx,ly,lz,sc=1)=>{
const g=grp();
ac(g,.008,.008,.50*sc,6,m.woodDark,0,.40*sc,0);
ac(g,.125*sc,.105*sc,.34*sc,16,m.lanternPaper,0,0,0);
for(const ry of [-.085,0,.085])am(g,new T.TorusGeometry(.118*sc,.007*sc,6,18),m.woodDark,0,ry*sc,0,HP);
ac(g,.10*sc,.138*sc,.05*sc,14,m.woodDark,0,.19*sc,0);
ac(g,.105*sc,.085*sc,.04*sc,14,m.woodDark,0,-.185*sc,0);
const halo=new T.Sprite(new T.SpriteMaterial({map:this.hTex,color:0xffa040,transparent:true,opacity:.38,blending:T.AdditiveBlending,depthWrite:false}));
halo.scale.set(1.25*sc,1.25*sc,1);halo.renderOrder=7;g.add(halo);
g.position.set(lx,ly,lz);a.add(g);
};
const pXs=[-1.4,1.4,4.2,7.0,9.8,12.6];
for(const s of [-1,1]){
const pz=s*3.92;
ab(a,16.2,.22,.24,m.woodDark,5.6,2.95,pz);
ab(a,16.8,.12,1.85,m.stoneWall,5.6,3.22,pz+s*.42,s*.26);
ab(a,16.7,.055,1.72,m.snow,5.6,3.29,pz+s*.42,s*.26);
for(let i=0;i<pXs.length;i++){
const px=pXs[i];
ac(a,.10,.115,3.0,12,m.woodDark,px,1.5,pz,1);
ab(a,.32,.20,.32,m.stoneWall,px,.10,pz);
if(i<pXs.length-1)addLantern((px+pXs[i+1])*.5,2.28,pz-s*.42,1);
}
}
const pX=15.2;
ab(a,2.8,.52,9.0,m.stoneWall,pX,.24,0);
ab(a,1.9,2.68,7.6,m.woodDark,pX+.42,1.84,0);
for(const cz of [-3.6,-1.8,0,1.8,3.6])ac(a,.11,.125,2.82,12,m.woodTrim,pX-.62,1.86,cz);
ab(a,.24,.22,8.2,m.woodTrim,pX-.62,3.10,0);
for(let rz=-3.9;rz<=3.91;rz+=.52)ab(a,.72,.08,.08,m.woodDark,pX-.84,3.22,rz);
for(const wz of [-2.7,-.9,.9,2.7]){
ab(a,.14,1.66,1.34,m.woodTrim,pX-.54,1.82,wz);
am(a,plG(1.22,1.54),m.windowShoji,pX-.625,1.82,wz,0,-HP);
}
ab(a,.10,.44,1.96,m.woodTrim,pX-.78,2.74,0);
am(a,plG(1.86,.39),m.plaque,pX-.84,2.74,0,0,-HP);
ab(a,3.6,.18,9.8,m.stoneWall,pX-.05,3.38,0,0,0,-.15);
ab(a,3.45,.08,9.65,m.farSnow,pX-.09,3.49,0,0,0,-.15);
ab(a,2.5,.22,6.4,m.stoneWall,pX+.35,4.24,0,0,0,-.16);
ab(a,2.35,.08,6.25,m.farSnow,pX+.31,4.36,0,0,0,-.16);
ab(a,.18,.16,6.6,m.woodTrim,pX+.55,4.56,0);
for(const s of [-1,1]){
ab(a,1.25,.14,.85,m.stoneWall,pX-.52,3.50,s*5.05,s*-.28,0,-.16);
ab(a,1.15,.06,.78,m.farSnow,pX-.54,3.59,s*5.05,s*-.28,0,-.16);
ab(a,.95,.14,.68,m.stoneWall,pX+.05,4.36,s*3.35,s*-.30,0,-.16);
ab(a,.86,.06,.62,m.farSnow,pX+.03,4.44,s*3.35,s*-.30,0,-.16);
addLantern(pX-1.12,2.46,s*2.95,1.15);
ab(a,.32,1.48,8.6,m.plasterWall,pX+.5,.74,s*8.4);
ab(a,.54,.14,8.8,m.stoneWall,pX+.5,1.54,s*8.4);
ab(a,.48,.06,8.7,m.farSnow,pX+.5,1.63,s*8.4);
ab(a,1.4,2.4,5.4,m.stoneWall,pX+3.2,1.2,s*7.2);
}
const trussMat=mStd(0x1a2634,.6,.5),lampMat=mBas({color:0xe6f2ff});
this.truss=grp();
for(const bx of [1.2,5.6,10.0]){
ab(this.truss,.14,.18,9.2,trussMat,bx,6.4,0);
ab(this.truss,.32,.05,2.2,lampMat,bx,6.28,0);
}
a.add(this.truss);
}
_initDynamicObjects(){
this.sGeo=buildStoneGeometry();
this.sPool=[];
this.sGrp=grp();
this.sAdd(this.sGrp);
const rackGroup=grp();
for(const [side,team]of [[-1,TEAM.CINNABAR],[1,TEAM.GOLD]]){
for(let k=0;k<2;k++){
const st=grp();
am(st,this.sGeo,this.gMat,0,0,0,0,0,0,3);
st.add(buildHandleGroup(team,this.mt));
st.position.set(SHEET_LEN_M+.44,0,side*(1.88+k*.35));
st.rotation.y=side*.6+k*.4;
rackGroup.add(st);
}
}
this.sAdd(rackGroup);
for(let i=0;i<20;i++){
const root=grp();
am(root,this.sGeo,this.gMat,0,0,0,0,0,0,3);
const redHandle=buildHandleGroup(TEAM.CINNABAR,this.mt);
const goldHandle=buildHandleGroup(TEAM.GOLD,this.mt);
root.add(redHandle,goldHandle);
const sh=am(root,plG(STONE_R*2.55,STONE_R*2.55),mTr({map:this.shTex,opacity:.88}),0,.0029,0,-HP);
sh.renderOrder=3;
root.visible=false;
this.sGrp.add(root);
this.sPool.push({root,redHandle,goldHandle});
}
this.brm=[buildCraftBroomRig(this.mt),buildCraftBroomRig(this.mt)];
for(const b of this.brm){b.root.visible=false;this.sAdd(b.root);}
this.cal=buildBrassCaliper(this.mt);
this.sAdd(this.cal.root);
this.gGrp=grp();this.sAdd(this.gGrp);
this.pLine=this._mkRib(0x4be2d8,.88,5);this.aLine=this._mkRib(0xf2c25b,.66,5);this.cLine=this._mkRib(0x98b6cf,.62,5);
this.gGrp.add(this.pLine,this.aLine,this.cLine);
this.tRing=this._mkRng(STONE_R*1.06,0x5ef2e6,.88,5);this.aRing=this._mkRng(STONE_R*.94,0xf2c25b,.74,5);this.cRing=this._mkRng(STONE_R*.90,0xa8c4da,.64,5);
this.gGrp.add(this.tRing,this.aRing,this.cRing);
this.gBar=am(this.gGrp,plG(.026,.78),mTr({color:0x7df2e6,opacity:.62}),0,.006,0,-HP);
this.gBar.renderOrder=5;this.gBar.visible=false;
this.spA=am(this.gGrp,new T.RingGeometry(STONE_R*1.18,STONE_R*1.32,28,1,0,PI*1.25),mTr({color:0xf6d378,opacity:.78,side:DS}),RELEASE_X,.008,0,-HP);
this.spA.renderOrder=5;this.spA.visible=false;
this.wGrp=grp();this.sAdd(this.wGrp);
this.wRib=[this._mkRib(0xffd058,.85,5),this._mkRib(0xffd058,.85,5),this._mkRib(0xff7260,.74,5)];
for(const w of this.wRib)this.wGrp.add(w);
this.shR=am(this.wGrp,rgG(.24,.30,64),mTr({color:0xe8f9ff,opacity:.86,side:DS}),0,.009,0,-HP);
this.shR.renderOrder=5;this.shR.visible=false;
const maxP=280;
this.pPos=new Float32Array(maxP*3);this.pCol=new Float32Array(maxP*3);
const pGeo=bG();
pGeo.setAttribute('position',bA(this.pPos,3));pGeo.setAttribute('color',bA(this.pCol,3));
this.pPts=new T.Points(pGeo,new T.PointsMaterial({size:.036,map:this.spTex,vertexColors:true,transparent:true,opacity:.88,depthWrite:false,blending:T.AdditiveBlending}));
this.pPts.frustumCulled=false;this.pPts.renderOrder=7;
this.sAdd(this.pPts);
const snowN=160;
this.snP=new Float32Array(snowN*3);this.snS=[];
for(let i=0;i<snowN;i++){
const x=-2+((i*73.13)%21),y=.4+((i*31.7)%6.2),z=-6.5+((i*47.9)%13);
this.snP[i*3]=x;this.snP[i*3+1]=y;this.snP[i*3+2]=z;
this.snS.push({x,y,z,spd:.34+(i%7)*.08,ph:i*.61});
}
const sGeo=bG();sGeo.setAttribute('position',bA(this.snP,3));
this.sPts=new T.Points(sGeo,new T.PointsMaterial({size:.042,map:this.spTex,color:0xe6f4ff,transparent:true,opacity:.50,depthWrite:false}));
this.sPts.renderOrder=7;this.sAdd(this.sPts);
}
_mkRib(color,opacity,order=5){
const m=new T.Mesh(bG(),mTr({color,opacity,side:DS}));
m.renderOrder=order;m.visible=false;return m;
}
_mkRng(r,color,opacity,order=5){
const m=new T.Mesh(rgG(r*.85,r,48),mTr({color,opacity,side:DS}));
m.rotation.x=-HP;m.position.y=.008;m.renderOrder=order;m.visible=false;return m;
}
_uRib(mesh,pts,hw=.022,y=.007,tf=true){
if(!pts||pts.length<2){mesh.visible=false;return;}
const n=pts.length,v=new Float32Array(n*6),ix=[];
for(let i=0;i<n;i++){
const p=pts[i],pr=pts[MX(0,i-1)],nx0=pts[MN(n-1,i+1)];
let dx=nx0.x-pr.x,dz=nx0.y-pr.y;
const l=HY(dx,dz)||1;dx/=l;dz/=l;
const nx=-dz,nz=dx,w=hw*(tf?(1-(i/(n-1))*.45):(.15+.85*(i/(n-1)))),b=i*6;
v[b]=p.x+nx*w;v[b+1]=y;v[b+2]=p.y+nz*w;v[b+3]=p.x-nx*w;v[b+4]=y;v[b+5]=p.y-nz*w;
if(i<n-1){const a=i*2;ix.push(a,a+1,a+2,a+1,a+3,a+2);}
}
mesh.geometry.dispose();
const g=bG();g.setAttribute('position',bA(v,3));g.setIndex(ix);
mesh.geometry=g;mesh.visible=true;
}
screenToWorld(sx,sy){
const ndc=v2((sx / CANVAS_W)*2-1,-(sy / CANVAS_H)*2+1);
this._rc.setFromCamera(ndc,this.cam3);
const hit=v3();
if(this._rc.ray.intersectPlane(this._pl,hit)&&hit.x>1&&hit.x<18){
return {x:clamp(hit.x,5.2,11.2),y:clamp(hit.z,-2.05,2.05)};
}
return {x:TEE_X,y:clamp((sx / CANVAS_W-.5)*4.1,-2.05,2.05)};
}
_resolveCameraTarget(state){
if(state.cameraOverride?.pos){
const o=state.cameraOverride;
return {pos:v3(...o.pos),target:v3(...o.target),up:v3(...(o.up||[0,1,0])),fov:o.fov||36,snap:true};
}
const mode=state.cameraMode||'auto',active=state.stones.find((s)=>s.id===state.activeStoneId&&s.inPlay);
if(state.phase==='end_measure'||state.phase==='match_over')return {pos:v3(TEE_X-.14,3.65,.36),target:v3(TEE_X,.04,0),up:v3(0,1,0),fov:34,snap:false};
if(state.recapTimer>0&&mode==='auto')return {pos:v3(9.35,5.75,.01),target:v3(9.35,0,0),up:v3(0,0,-1),fov:38,snap:false};
if(mode==='overhead'||mode==='full')return {pos:v3(5.98,12.2,.01),target:v3(5.98,0,0),up:v3(0,0,-1),fov:38,snap:false};
if(mode==='house')return {pos:v3(9.4,5.9,.01),target:v3(9.4,0,0),up:v3(0,0,-1),fov:38,snap:false};
if(mode==='athlete'||(mode==='auto'&&(state.phase==='aim'||state.phase==='ai_think'))){
const ay=state.aim?state.aim.y*.18:0;
return {pos:v3(-.82,.56,ay*.42-.10),target:v3(8.75,.07,ay*.52),up:v3(0,1,0),fov:36,snap:false};
}
if(active){
const p=clamp((active.x-RELEASE_X)/(TEE_X-RELEASE_X),0,1);
return {
pos:v3(active.x-2.55+p*.25,1.02+p*p*2.25,active.y*.72+(active.y>0?-.42:.42)),
target:v3(MN(TEE_X+.15,active.x+1.65-p*.65),.06,active.y*.72),
up:v3(0,1,0),fov:42,snap:false,
};
}
return {pos:v3(-.82,.56,0),target:v3(8.75,.07,0),up:v3(0,1,0),fov:36,snap:false};
}
_updateCamera(state){
const goal=this._resolveCameraTarget(state),shot=isShot(),flw=!shot&&state.phase==='sliding'&&state.cameraMode==='auto';
const a=(!this._camInited||goal.snap||shot)?1:(flw?.28:.12);
this.cPos.lerp(goal.pos,a);this.cTgt.lerp(goal.target,a);this.cUp.lerp(goal.up,a).normalize();
this.cFov+=(goal.fov-this.cFov)*a;this._camInited=true;
this.cam3.fov=this.cFov;this.cam3.position.copy(this.cPos);
if(!shot&&state.shakeAmp>.1){const s=state.shakeAmp*.007;this.cam3.position.x+=SN(state.clock*95)*s;this.cam3.position.y+=CS(state.clock*113)*s;}
this.cam3.up.copy(this.cUp);this.cam3.lookAt(this.cTgt);
this.cam3.updateProjectionMatrix();this.cam3.updateMatrixWorld();
if(flw){
const act=state.stones.find((s)=>s.id===state.activeStoneId&&s.inPlay);
if(act){const pr=v3(act.x,.08,act.y).project(this.cam3);if(AB(pr.x)>.72||AB(pr.y)>.72){this.cTgt.lerp(v3(act.x,.06,act.y),.48);this.cam3.lookAt(this.cTgt);this.cam3.updateMatrixWorld();}}
}
if(this.truss)this.truss.visible=this.cam3.position.y<4.2;
}
_updateLivingIceTextures(state){
const ice=state.ice,isM=state.phase==='end_measure'||state.phase==='match_over'?1:0,stOn=state.showTrails!==false?1:0;
let tk=ice.brushTrails.length*997+ice.cracks.length*31+(state.showIceReader?7:0)+isM*13+stOn*29;
for(const tr of ice.brushTrails)tk+=tr.points.length*17+tr.age*5;
for(const cr of ice.cracks)tk+=Math.round(cr.glow*100);
if(tk===this._iceKey)return;
this._iceKey=tk;
const W=DYN_W,H=DYN_H,rc=this.rX,gc=this.gX;
const wxToX=(wx)=>(wx / SHEET_LEN_M)*W,wyToY=(wy)=>((wy+SHEET_HALF_W)/ SHEET_WID_M)*H,pxM=W / SHEET_LEN_M;
rc.fillStyle='#9a9a9a';rc.fillRect(0,0,W,H);
gc.clearRect(0,0,W,H);
for(const tr of ice.brushTrails){
if(tr.points.length<2||(!stOn&&!tr.active))continue;
const isGold=tr.team===TEAM.GOLD,fade=tr.active?1:(tr.age<=1?.88:MX(.06,.58*Math.pow(.56,tr.age-2)));
const trace=(ctx)=>{
ctx.beginPath();ctx.moveTo(wxToX(tr.points[0].x),wyToY(tr.points[0].y));
for(let i=1;i<tr.points.length-1;i++){
ctx.quadraticCurveTo(wxToX(tr.points[i].x),wyToY(tr.points[i].y),wxToX((tr.points[i].x+tr.points[i+1].x)*.5),wyToY((tr.points[i].y+tr.points[i+1].y)*.5));
}
const last=tr.points[tr.points.length-1];ctx.lineTo(wxToX(last.x),wyToY(last.y));
};
rc.save();rc.lineCap=rc.lineJoin='round';
for(const [wM,al]of [[.58,.26],[.38,.58],[.24,.92]]){
rc.strokeStyle=`rgba(8,8,8,${al * fade})`;rc.lineWidth=wM*pxM;trace(rc);rc.stroke();
}
rc.restore();
gc.save();gc.lineCap=gc.lineJoin='round';
gc.strokeStyle=isGold?`rgba(112,178,216,${.24 * fade})`:`rgba(60,186,198,${.28 * fade})`;
gc.lineWidth=.48*pxM;trace(gc);gc.stroke();
gc.strokeStyle=isGold?`rgba(234,248,255,${.36 * fade})`:`rgba(218,254,252,${.40 * fade})`;
gc.lineWidth=.22*pxM;trace(gc);gc.stroke();
gc.strokeStyle=isGold?`rgba(255,216,128,${.40 * fade})`:`rgba(130,248,238,${.36 * fade})`;
gc.lineWidth=.072*pxM;trace(gc);gc.stroke();
gc.strokeStyle=isGold?`rgba(255,238,200,${.24 * fade})`:`rgba(212,255,250,${.28 * fade})`;
gc.lineWidth=1.2;
for(let i=2;i<tr.points.length;i+=2){
const a=tr.points[i-1],b=tr.points[i],dx=b.x-a.x,dy=b.y-a.y,l=HY(dx,dy)||1,nx=-dy / l,ny=dx / l;
gc.beginPath();gc.moveTo(wxToX(b.x-nx*.14),wyToY(b.y-ny*.14));gc.lineTo(wxToX(b.x+nx*.14),wyToY(b.y+ny*.14));gc.stroke();
}
gc.restore();
}
if(state.showIceReader){
const gw=ice.width,gh=ice.height;
gc.save();
for(let gy=0;gy<gh;gy+=2)for(let gx=0;gx<gw;gx+=3){
const f=ice.frost[gy*gw+gx],fast=clamp(1-f,0,1);
gc.fillStyle=fast>.45?`rgba(88,224,218,${.14 + fast * .22})`:`rgba(38,88,128,${.06 + f * .10})`;
gc.fillRect((gx / gw)*W,(gy / gh)*H,(3 / gw)*W,(2 / gh)*H);
}
gc.restore();
}
const crackFade=(state.phase==='end_measure'||state.phase==='match_over')?.12:.88;
for(const cr of ice.cracks){
const a=cr.glow*crackFade;
if(a<.05)continue;
gc.save();gc.lineCap=gc.lineJoin='round';
for(const br of cr.branches){
if(br.length<2)continue;
gc.strokeStyle=`rgba(32,86,126,${.44 * a})`;gc.lineWidth=1.6;
gc.beginPath();for(let i=0;i<br.length;i++){const x=wxToX(br[i].x),y=wyToY(br[i].y);i===0?gc.moveTo(x,y):gc.lineTo(x,y);}
gc.stroke();
gc.strokeStyle=`rgba(234,248,255,${.82 * a})`;gc.lineWidth=.75;gc.stroke();
}
const ox=wxToX(cr.x),oy=wyToY(cr.y);
gc.fillStyle=rGr(gc,ox,oy,1,ox,oy,15,[[0,`rgba(255,224,142,${.48*a})`],[1,'rgba(255,224,142,0)']]);
gc.beginPath();gc.arc(ox,oy,15,0,PI*2);gc.fill();
gc.restore();
}
this.rT.needsUpdate=this.gT.needsUpdate=true;
}
_uStn(state){
let i=0;
for(const s of state.stones){
if(!s.inPlay||i>=this.sPool.length)continue;
const sl=this.sPool[i++];
sl.root.visible=true;sl.root.position.set(s.x,0,s.y);sl.root.rotation.y=-s.angle;
sl.redHandle.visible=s.team===TEAM.CINNABAR;sl.goldHandle.visible=!sl.redHandle.visible;
}
if((state.phase==='aim'||state.phase==='ai_think')&&i<this.sPool.length){
const sl=this.sPool[i++];
sl.root.visible=true;sl.root.position.set(RELEASE_X,0,0);sl.root.rotation.y=(state.aim?.turn??1)>0?.44:-.44;
sl.redHandle.visible=state.currentTurn===TEAM.CINNABAR;sl.goldHandle.visible=!sl.redHandle.visible;
}
for(;i<this.sPool.length;i++)this.sPool[i].root.visible=false;
}
_uBrm(state){
const act=state.stones.find((s)=>s.id===state.activeStoneId&&s.inPlay),shot=isShot();
const spd=act?HY(act.vx,act.vy):0,sw=state.sweep.active&&state.sweep.intensity>.08;
if(!(state.phase==='sliding'&&act&&spd>.28&&act.x>1.4&&act.x<BACK_LINE_X-.2&&(shot?sw:act.x<TEE_X-2.05))){
this.brm[0].root.visible=this.brm[1].root.visible=false;return;
}
const dx=act.vx/spd,dz=act.vy/spd,h=Math.atan2(-dz,dx),nx=-dz,nz=dx,isRed=act.team===TEAM.CINNABAR,st=sw?SN(state.clock*28):0;
const clr=shot?.48:.64,lp=state.predLivePlanned?.stopPos||state.predLiveRelease?.stopPos;
for(let i=0;i<2;i++){
const sd=i===0?-1:1,br=this.brm[i],pf=.62+(i===0?.16:-.04),pl=st*.08*sd+sd*(sw?(i===0?.34:.25):.68);
const px=act.x+dx*pf+nx*pl,pz=act.y+dz*pf+nz*pl;
if((!shot&&lp&&HY(lp.x-px,lp.y-pz)<.58)||state.stones.some((o)=>o.inPlay&&o.id!==act.id&&HY(o.x-px,o.y-pz)<clr)){br.root.visible=false;continue;}
br.root.visible=true;br.shell.material=isRed?this.mt.broomHeadRed:this.mt.broomHeadGold;
br.root.position.set(px,sw?0:.08,pz);br.root.rotation.y=h;
br.shaftPivot.rotation.set(sd*(sw?.98:1.16),0,-.16+st*.05);
}
}
_uWak(state){
for(const w of this.wRib)w.visible=false;
this.shR.visible=false;
if(state.phase!=='sliding')return;
const mv=state.stones.filter((s)=>s.inPlay&&HY(s.vx,s.vy)>.45).sort((a,b)=>HY(b.vx,b.vy)-HY(a.vx,a.vy));
if(!mv.length)return;
const mkP=(m,c,mn,mx)=>{const sp=HY(m.vx,m.vy),dx=m.vx/sp,dy=m.vy/sp,l=clamp(sp*c,mn,mx);return Array.from({length:9},(_,k)=>({x:m.x-dx*l*(1-k/8),y:m.y-dy*l*(1-k/8)}));};
if(mv.length===1){
const r=this.wRib[0];r.material.color.setHex(0xeaf8ff);r.material.opacity=.24;
this._uRib(r,mkP(mv[0],.34,.32,1.15),.042,.0055,false);return;
}
for(let i=0;i<MN(mv.length,this.wRib.length);i++){
const m=mv[i],g=m.team===TEAM.GOLD,r=this.wRib[i];
r.material.color.setHex(g?0xffcb4c:0xff6b5c);r.material.opacity=g?.85:.74;
this._uRib(r,mkP(m,.36,.38,1.25),g?.10:.072,.009,false);
}
const lt=state.ice.cracks[state.ice.cracks.length-1];
if(lt&&lt.glow>.5){this.shR.position.set(lt.x,.009,lt.y);this.shR.visible=true;}
}
_uGde(state){
this.pLine.visible=this.aLine.visible=this.cLine.visible=this.tRing.visible=this.aRing.visible=this.cRing.visible=this.gBar.visible=this.spA.visible=false;
const sk=shotDs()||'',cp=(pts)=>pts?.filter((p)=>p.x>=RELEASE_X+STONE_R+.08);
if(state.phase==='aim'){
state.ensurePredictions();
if(sk!=='aim'){this.spA.visible=true;this.spA.rotation.z=(state.aim.turn>0?-1:1)*(state.clock*1.4%(PI*2));this.spA.scale.x=state.aim.turn>0?1:-1;}
const pl=state.predPlanned||state.predSwept,pp=cp(pl?.path);
if(pp?.length>1){this._uRib(this.pLine,pp,.018,.007);if(pl.finalStone){this.tRing.position.set(pl.finalStone.x,.0085,pl.finalStone.y);this.tRing.visible=true;}}
const alt=state.trackView&&state.predBare?.path?.length>1?[state.predBare,this.cLine,this.cRing]:state.predNatural?.path?.length>1?[state.predNatural,this.aLine,this.aRing]:null;
if(alt){const ap=cp(alt[0].path);if(ap?.length>1)this._uRib(alt[1],ap,.013,.0065);if(alt[0].finalStone){alt[2].position.set(alt[0].finalStone.x,.008,alt[0].finalStone.y);alt[2].visible=true;}}
if(Number.isFinite(state.aim.releaseX)&&sk!=='aim'){this.gBar.position.set(state.aim.releaseX,.006,state.aim.y*.25);this.gBar.visible=true;}
return;
}
if(state.phase==='sliding'&&!state.hideLiveHint&&sk!=='cover'){
const act=state.stones.find((s)=>s.id===state.activeStoneId&&s.inPlay),gt=state.aim?.releaseX;
if(act&&act.team===TEAM.CINNABAR&&state.sweep.active&&Number.isFinite(gt)&&act.x<gt){
this.gBar.position.set(gt,.006,act.y);this.gBar.visible=true;
if(state.predLivePlanned?.path?.length>1){this._uRib(this.pLine,state.predLivePlanned.path,.016,.007);if(state.predLivePlanned.stopPos){this.tRing.position.set(state.predLivePlanned.stopPos.x,.0085,state.predLivePlanned.stopPos.y);this.tRing.visible=true;}}
if(state.predLiveRelease?.stopPos){this.aRing.position.set(state.predLiveRelease.stopPos.x,.008,state.predLiveRelease.stopPos.y);this.aRing.visible=true;}
}
}
}
_uCal(state){
if(state.phase!=='end_measure'&&state.phase!=='match_over'){this.cal.root.visible=false;return;}
const st=evaluateHouseStandings(state.stones),f=st.decidingStone||st.allHouse?.[0]||null,s2=st.secondTeamStone||st.allHouse?.[1]||null;
if(!f){this.cal.root.visible=false;return;}
this.cal.root.visible=true;this.cal.root.position.set(TEE_X,0,0);
const setA=(arm,arc,e)=>{
if(!e?.stone){arm.pivot.visible=arc.visible=false;return 0;}
arm.pivot.visible=arc.visible=true;
const dx=e.stone.x-TEE_X,dz=e.stone.y,ed=MX(.06,HY(dx,dz)-STONE_R),ir=e.stone.team===TEAM.CINNABAR;
arm.pivot.rotation.y=Math.atan2(-dz,dx);arm.bar.scale.x=ed;arm.bar.position.x=ed*.5;arm.jawGroup.position.x=ed;
arm.stud.material=ir?this.mt.redHandle:this.mt.goldHandle;
arc.material.color.setHex(ir?0xd82018:0xb86a00);arc.scale.set(ed,ed,1);
return ed;
};
const r1=setA(this.cal.arm1,this.cal.arc1,f),r2=setA(this.cal.arm2,this.cal.arc2,s2);
if(r1>0&&r2>r1+.002){this.cal.deltaBand.geometry.dispose();this.cal.deltaBand.geometry=rgG(r1,r2,96);this.cal.deltaBand.visible=true;}
else this.cal.deltaBand.visible=false;
}
_uPrt(state){
let n=0;const mx=this.pPos.length/3;
for(const p of state.particles){
if(n>=mx)break;
const k=clamp(p.life/(p.maxLife||.4),0,1),[r,g,b]=p.gold?[1,.85,.48]:[.88,.96,1];
this.pPos[n*3]=p.x;this.pPos[n*3+1]=.015+SN(k*PI)*(p.gold?.17:.09);this.pPos[n*3+2]=p.y;
this.pCol[n*3]=r;this.pCol[n*3+1]=g;this.pCol[n*3+2]=b;n++;
}
const act=state.stones.find((s)=>s.id===state.activeStoneId&&s.inPlay);
if(state.phase==='sliding'&&act&&state.sweep.active&&state.sweep.intensity>.1){
const sp=HY(act.vx,act.vy)||1,dx=act.vx/sp,dy=act.vy/sp,nx=-dy,ny=dx;
for(let i=0;i<44&&n<mx;i++){
const a=(i*1.91+state.clock*11)%(PI*2),fw=.42+((i*37)%100)/100*.42,lt=SN(a)*.30;
this.pPos[n*3]=act.x+dx*fw+nx*lt;this.pPos[n*3+1]=.008+((i*17)%100)/100*.046;this.pPos[n*3+2]=act.y+dy*fw+ny*lt;
this.pCol[n*3]=.88;this.pCol[n*3+1]=.97;this.pCol[n*3+2]=1;n++;
}
}
for(let i=n;i<mx;i++)this.pPos[i*3+1]=-10;
this.pPts.geometry.attributes.position.needsUpdate=this.pPts.geometry.attributes.color.needsUpdate=true;
const t=state.clock||0;
for(let i=0;i<this.snS.length;i++){
const sd=this.snS[i];
this.snP[i*3]=sd.x+SN(t*.7+sd.ph)*.25;this.snP[i*3+1]=((sd.y-t*sd.spd)%6.2+6.2)%6.2+.15;this.snP[i*3+2]=sd.z+CS(t*.55+sd.ph)*.22;
}
this.sPts.geometry.attributes.position.needsUpdate=true;
}
_uPip(state){
const c=this.pX;if(!c)return;
const W=192,H=192,sc=37.5,toX=(wy)=>W*.5+wy*sc,toY=(wx)=>H*.38-(wx-TEE_X)*sc,hx=toX(0),hy=toY(TEE_X);
c.clearRect(0,0,W,H);c.fillStyle='#bdd4e2';c.fillRect(0,0,W,H);
for(const[r,cl]of[[HOUSE_R12,'#195085'],[HOUSE_R8,'#e2eef4'],[HOUSE_R4,'#c23026'],[BUTTON_R,'#f2f7fa']]){
c.beginPath();c.arc(hx,hy,r*sc,0,PI*2);c.fillStyle=cl;c.fill();
}
c.strokeStyle='rgba(16,42,66,.32)';c.lineWidth=1;
c.beginPath();c.moveTo(0,hy);c.lineTo(W,hy);c.moveTo(hx,0);c.lineTo(hx,H);c.moveTo(0,toY(BACK_LINE_X));c.lineTo(W,toY(BACK_LINE_X));c.stroke();
const ds=(pt,cl,da=false)=>{
if(!pt||pt.x<5.6)return;
c.save();if(da)c.setLineDash([3,3]);c.strokeStyle=cl;c.lineWidth=2.1;
c.beginPath();c.arc(toX(pt.y),toY(pt.x),STONE_R*sc,0,PI*2);c.stroke();c.restore();
};
if(state.phase==='aim'){
const n=state.predNatural?.finalStone,p=state.predPlanned?.finalStone,f=state.predSwept?.finalStone;
if(n&&f&&n.x>5.4){c.strokeStyle='rgba(16,178,168,.75)';c.lineWidth=2.4;c.beginPath();c.moveTo(toX(n.y),toY(n.x));c.lineTo(toX(f.y),toY(f.x));c.stroke();}
ds(n,'#d98418',true);ds(p||f,'#0fb8aa',false);
}else if(state.phase==='sliding'){ds(state.predLiveRelease?.stopPos,'#d98418',true);ds(state.predLivePlanned?.stopPos,'#0fb8aa',false);}
const st=evaluateHouseStandings(state.stones),rm=new Map();
st.allHouse.slice(0,3).forEach((e,i)=>rm.set(e.stone.id,i+1));
for(const s of state.stones){
if(!s.inPlay||s.x<5.5)continue;
const sx=toX(s.y),sy=toY(s.x),r=STONE_R*sc,ac=s.id===state.activeStoneId;
c.beginPath();c.arc(sx,sy,r+1,0,PI*2);c.fillStyle='rgba(10,20,30,.42)';c.fill();
c.beginPath();c.arc(sx,sy,r,0,PI*2);c.fillStyle=s.team===TEAM.CINNABAR?'#c93126':'#dca22c';c.fill();
c.strokeStyle=ac?'#7ef7ee':'#f4f7f9';c.lineWidth=ac?2.2:1.2;c.stroke();
const rk=rm.get(s.id);
if(rk){c.fillStyle='#fff';c.font='bold 9px Consolas,monospace';c.textAlign='center';c.textBaseline='middle';c.fillText(String(rk),sx,sy+.5);}
}
}
render(state){
this._updateCamera(state);this._updateLivingIceTextures(state);this._uStn(state);this._uBrm(state);this._uWak(state);this._uGde(state);this._uCal(state);this._uPrt(state);
this.ren.render(this.scene,this.cam3);this._uPip(state);
}
}
