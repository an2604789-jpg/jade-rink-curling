// SPDX-License-Identifier: MIT
// Unified world-camera 2.5D Celadon Courtyard renderer: distinct Gold/Red tracks,
// stone-avoiding sweepers, release-gate previews, bold double-takeout wakes & brass caliper.
import {CANVAS_W,CANVAS_H,PX_PER_M,SHEET_LEN_M,SHEET_WID_M,SHEET_HALF_W,HACK_X,RELEASE_X,HOG_LINE_X,TEE_X,BACK_LINE_X,HOUSE_R12,HOUSE_R8,HOUSE_R4,BUTTON_R,STONE_R,TEAM,FGZ_ROCK_LIMIT,PALETTE,worldToScreen,clamp,distToButton} from './constants.js';
import {evaluateHouseStandings} from './rules.js';
const LANTERNS_TOP=[0.72,2.52,9.48,11.24];
const LANTERNS_BOT=[0.72,2.52,9.48,11.24];
export class RinkRenderer{
  constructor(canvas){
    this.canvas=canvas;this.ctx=canvas.getContext('2d');this.assets={};this.assetsReady=false;
    this.camera={cx:6.18,cy:0,zoom:1.05,screenCy:400};
    this._frostCanvas=document.createElement('canvas');this._frostCanvas.width=120;this._frostCanvas.height=48;
    this._frostCtx=this._frostCanvas.getContext('2d');this._frostImg=this._frostCtx.createImageData(120,48);
  }
  async loadAssets(){
    const m={base:'./assets/courtyard_ice_base.png',stoneCinnabar:'./assets/stone_cinnabar.png',stoneGold:'./assets/stone_gold.png',handleCinnabar:'./assets/handle_cinnabar.png',handleGold:'./assets/handle_gold.png'};
    const entries=await Promise.all(Object.entries(m).map(([k,src])=>new Promise((res)=>{const img=new Image();img.onload=()=>res([k,img]);img.onerror=()=>res([k,null]);img.src=src;})));
    for(const [k,img] of entries)this.assets[k]=img;
    this.assetsReady=true;
  }
  _updateCamera(state){
    if(state.cameraOverride){this.camera={...state.cameraOverride};return;}
    let t={cx:6.18,cy:0,zoom:1.05,screenCy:400};
    if(state.cameraMode==='full')t={cx:5.98,cy:0,zoom:1.02,screenCy:400};
    else if(state.cameraMode==='house')t={cx:TEE_X-0.12,cy:0,zoom:2.15,screenCy:406};
    else if(state.phase==='sliding'){
      const sh=state.stones.find((s)=>s.id===state.activeStoneId&&s.inPlay);
      const u=sh?clamp((sh.x-2.2)/6.2,0,1):0;
      t={cx:6.15+u*1.45,cy:0,zoom:1.06+u*0.18,screenCy:400};
    }else if(state.phase==='end_measure'||state.phase==='match_over')t={cx:TEE_X,cy:0,zoom:2.35,screenCy:402};
    const lerp=(a,b)=>a+(b-a)*0.12;
    this.camera={cx:lerp(this.camera.cx,t.cx),cy:lerp(this.camera.cy,t.cy),zoom:lerp(this.camera.zoom,t.zoom),screenCy:lerp(this.camera.screenCy??400,t.screenCy)};
  }
  _sheetRect(cam){
    const tl=worldToScreen(0,-SHEET_HALF_W,cam),br=worldToScreen(SHEET_LEN_M,SHEET_HALF_W,cam);
    return {x:tl.x,y:tl.y,w:br.x-tl.x,h:br.y-tl.y};
  }
  _pill(ctx,text,x,y,font,bg,stroke,color='#faf6ee',padX=10,padY=6){
    ctx.font=font;
    const h=parseInt(font.match(/(\d+)px/)?.[1]||'14',10)+padY*2;
    const w=ctx.measureText(text).width+padX*2;
    ctx.fillStyle=bg;ctx.strokeStyle=stroke;ctx.lineWidth=2;
    ctx.beginPath();ctx.roundRect(x,y-h*0.5,w,h,6);ctx.fill();ctx.stroke();
    ctx.fillStyle=color;ctx.textAlign='left';ctx.textBaseline='middle';
    ctx.fillText(text,x+padX,y+1);ctx.textBaseline='alphabetic';
    return {w,h};
  }
  render(state){
    this._updateCamera(state);
    const cam=this.camera,ctx=this.ctx;
    ctx.save();ctx.fillStyle='#142028';ctx.fillRect(0,0,CANVAS_W,CANVAS_H);
    if(state.shakeAmp>0.1)ctx.translate(Math.sin(state.clock*78)*state.shakeAmp,Math.cos(state.clock*91)*state.shakeAmp*0.7);
    this._drawBackdrop(ctx,cam);this._drawPlumInlay(ctx,cam);this._drawMarkings(ctx,state,cam);
    this._drawFrost(ctx,state,cam);this._drawTrails(ctx,state,cam);this._drawCracks(ctx,state,cam);this._drawGlaze(ctx,cam);
    if(state.showIceReader)this._drawIceReader(ctx,state,cam);
    const active=state.stones.find((s)=>s.id===state.activeStoneId&&s.inPlay);
    const isSlowDraw=active&&(state.lastDelivery?.speed??0)<4.2&&active.x<TEE_X-0.65&&state.impactRings.length===0;
    if(state.phase==='aim'){this._drawPredictions(ctx,state,cam);this._drawBroom(ctx,state,cam);}
    else if(state.phase==='sliding'&&isSlowDraw&&state.predLiveRelease&&!state.hideLiveHint)this._drawLiveRelease(ctx,state,active,cam);
    const shotRockId=evaluateHouseStandings(state.stones).scoringStones[0]?.stone.id??null;
    this._drawWakes(ctx,state,cam);
    for(const s of state.stones)if(s.inPlay)this._drawStone(ctx,s,s.id===shotRockId,1,cam);
    this._drawSweepers(ctx,state,cam);this._drawEffects(ctx,state,cam);this._drawLanterns(ctx,state,cam);
    if(state.phase==='end_measure'||state.phase==='match_over')this._drawCaliper(ctx,state,cam);
    ctx.restore();
  }
  _drawBackdrop(ctx,cam){
    const tl=worldToScreen(-0.42,-3.995,cam),br=worldToScreen(12.38,4.005,cam);
    if(this.assets.base)ctx.drawImage(this.assets.base,tl.x,tl.y,br.x-tl.x,br.y-tl.y);
    const r=this._sheetRect(cam);
    if(!this.assets.base){ctx.fillStyle=PALETTE.celadonLight;ctx.fillRect(r.x,r.y,r.w,r.h);}
    ctx.strokeStyle='rgba(18,36,46,0.72)';ctx.lineWidth=clamp(3.5*Math.sqrt(cam.zoom),3,6);ctx.strokeRect(r.x,r.y,r.w,r.h);
    ctx.strokeStyle='rgba(245,252,255,0.45)';ctx.lineWidth=1.2;ctx.strokeRect(r.x+2,r.y+2,r.w-4,r.h-4);
  }
  _drawPlumInlay(ctx,cam){
    if(cam.zoom>1.35)return;
    const o=worldToScreen(2.35,2.36,cam);
    if(o.x<-170||o.y>1100)return;
    ctx.save();ctx.translate(o.x,o.y);ctx.scale(cam.zoom,cam.zoom);ctx.lineCap='round';ctx.lineJoin='round';ctx.globalAlpha=0.64;
    const limb=(w,pts)=>{
      ctx.beginPath();ctx.moveTo(pts[0],pts[1]);for(let i=2;i<pts.length;i+=2)ctx.lineTo(pts[i],pts[i+1]);
      ctx.lineWidth=w;ctx.strokeStyle='#19313d';ctx.stroke();
      if(w>=4){ctx.translate(-1,-2);ctx.lineWidth=w*0.45;ctx.strokeStyle='#68949a';ctx.stroke();ctx.translate(1,2);}
    };
    limb(10,[-110,-4,-72,-31,-32,-42,6,-40,26,-56]);limb(5,[12,-44,38,-64,62,-67,93,-87]);limb(4,[-67,-33,-39,-54,-34,-83,-18,-99]);limb(3,[-34,-81,-48,-104,-46,-120]);
    limb(2,[40,-65,46,-92,60,-111]);limb(2,[52,-66,85,-56,107,-59]);limb(2,[-26,-44,1,-66,11,-86]);limb(1.7,[-38,-61,-77,-74,-86,-91]);
    for(const [x,y,s] of [[-73,-75,7],[-48,-99,8],[-45,-119,5],[-22,-95,6],[-34,-74,5],[-34,-49,8],[-18,-45,5],[4,-66,8],[11,-86,4],[48,-93,7],[59,-107,4],[62,-66,8],[79,-78,6],[88,-56,5],[94,-88,4]]){
      ctx.save();ctx.translate(x,y);ctx.rotate(y);
      for(let k=0;k<5;k++){ctx.rotate(Math.PI*0.4);ctx.fillStyle=k%2?'#bb2937':'#e95657';ctx.beginPath();ctx.ellipse(0,-s*0.6,s*0.44,s*0.61,0,0,2*Math.PI);ctx.fill();}
      ctx.fillStyle='#ffe19a';ctx.beginPath();ctx.arc(0,0,s*0.3,0,2*Math.PI);ctx.fill();ctx.restore();
    }
    ctx.translate(114,-103);ctx.rotate(-0.07);ctx.fillStyle='#a82224';ctx.beginPath();ctx.roundRect(0,0,25,48,3);ctx.fill();
    ctx.strokeStyle='#fff2dd';ctx.lineWidth=1.6;
    ctx.stroke(new Path2D('M5 5H20M6 12H19M4 20H21M12 5V20M17 15L19 17M4 28H21M12 25V32M7 31H18M4 37V34H21V37M10 37V44M15 37V44M6 38L7 41M19 38L18 41M4 44H21'));
    ctx.restore();
  }
  _drawMarkings(ctx,state,cam){
    const r=this._sheetRect(cam),sc=PX_PER_M*cam.zoom,cy=worldToScreen(0,0,cam).y;
    const hogPx=worldToScreen(HOG_LINE_X,0,cam).x,teePx=worldToScreen(TEE_X,0,cam).x,backPx=worldToScreen(BACK_LINE_X,0,cam).x,hackPx=worldToScreen(HACK_X,0,cam).x;
    ctx.save();ctx.beginPath();ctx.rect(r.x+1,r.y+1,r.w-2,r.h-2);ctx.clip();
    const fgz=state.stonesThrownInEnd<FGZ_ROCK_LIMIT;
    if(fgz){ctx.fillStyle='rgba(28,128,152,0.06)';ctx.fillRect(hogPx,r.y,teePx-hogPx,r.h);}
    for(const [rm,fill,st] of [[HOUSE_R12,'rgba(12,65,105,0.96)','rgba(18,46,74,0.75)'],[HOUSE_R8,'rgba(234,245,247,0.90)','rgba(30,77,120,0.25)'],[HOUSE_R4,'rgba(195,40,27,0.97)','rgba(128,30,22,0.70)'],[BUTTON_R,'rgba(248,250,247,0.98)','rgba(217,164,60,0.95)']]){
      ctx.beginPath();ctx.arc(teePx,cy,rm*sc,0,Math.PI*2);ctx.fillStyle=fill;ctx.fill();ctx.strokeStyle=st;ctx.lineWidth=clamp(1.4*Math.sqrt(cam.zoom),1.2,2.8);ctx.stroke();
    }
    ctx.strokeStyle=PALETTE.lineInk;ctx.lineWidth=clamp(1.5*Math.sqrt(cam.zoom),1.3,2.8);
    ctx.beginPath();ctx.moveTo(hackPx,cy);ctx.lineTo(backPx+0.25*sc,cy);ctx.moveTo(teePx,r.y);ctx.lineTo(teePx,r.y+r.h);ctx.moveTo(backPx,r.y);ctx.lineTo(backPx,r.y+r.h);ctx.stroke();
    ctx.fillStyle=PALETTE.hogCrimson;const hw=clamp(7*cam.zoom,5,14);ctx.fillRect(hogPx-hw*0.5,r.y,hw,r.h);
    ctx.fillStyle='#253540';ctx.strokeStyle='rgba(217,164,60,0.78)';
    for(const off of [-0.28,0.10]){ctx.fillRect(hackPx-0.08*sc,cy+off*sc,0.12*sc,0.18*sc);ctx.strokeRect(hackPx-0.08*sc,cy+off*sc,0.12*sc,0.18*sc);}
    if(cam.zoom<1.8){
      ctx.font=`700 ${clamp(Math.round(11*cam.zoom),11,14)}px Consolas,monospace`;ctx.textAlign='center';const ly=r.y+20;
      ctx.fillStyle='rgba(24,52,68,0.65)';if(hogPx+40<CANVAS_W-40)ctx.fillText('HOG',hogPx+24,ly);
      if(fgz){ctx.fillStyle='rgba(20,102,124,0.80)';ctx.fillText('FGZ 5-ROCK',(hogPx+teePx-HOUSE_R12*sc)*0.5,ly);}
      if(teePx+40<CANVAS_W-30)ctx.fillText('TEE',teePx+22,ly);
      if(backPx+34<CANVAS_W-12)ctx.fillText('BACK',backPx+24,ly);
    }
    ctx.restore();
  }
  _drawFrost(ctx,state,cam){
    const fArr=state.ice.frost,d=this._frostImg.data;
    for(let i=0;i<fArr.length;i++){
      const f=fArr[i],o=i*4;
      if(f<0.48){d[o]=18;d[o+1]=128;d[o+2]=148;d[o+3]=Math.round(clamp(((0.48-f)/0.42)*92,0,96));}
      else{d[o]=246;d[o+1]=252;d[o+2]=255;d[o+3]=Math.round(clamp(((f-0.48)/0.52)*36,0,40));}
    }
    this._frostCtx.putImageData(this._frostImg,0,0);
    const r=this._sheetRect(cam);ctx.save();ctx.imageSmoothingEnabled=true;ctx.drawImage(this._frostCanvas,r.x,r.y,r.w,r.h);ctx.restore();
  }
  _drawGlaze(ctx,cam){
    const r=this._sheetRect(cam),sc=PX_PER_M*cam.zoom;
    ctx.save();ctx.beginPath();ctx.rect(r.x+1,r.y+1,r.w-2,r.h-2);ctx.clip();
    const g=ctx.createLinearGradient(r.x+0.1*r.w,r.y,r.x+0.9*r.w,r.y+r.h);
    g.addColorStop(0,'rgba(255,255,255,0.08)');g.addColorStop(0.5,'rgba(255,255,255,0.09)');g.addColorStop(1,'rgba(255,244,214,0.07)');
    ctx.fillStyle=g;ctx.fillRect(r.x,r.y,r.w,r.h);
    for(const wx of LANTERNS_TOP)for(const wy of [-SHEET_HALF_W+0.18,SHEET_HALF_W-0.18]){
      const p=worldToScreen(wx,wy,cam),rad=1.05*sc,rg=ctx.createRadialGradient(p.x,p.y,4,p.x,p.y,rad);
      rg.addColorStop(0,'rgba(255,206,118,0.24)');rg.addColorStop(1,'rgba(240,168,72,0)');
      ctx.fillStyle=rg;ctx.beginPath();ctx.arc(p.x,p.y,rad,0,Math.PI*2);ctx.fill();
    }
    ctx.restore();
  }
  _drawTrails(ctx,state,cam){
    const trails=state.ice.brushTrails;if(!trails.length)return;
    const r=this._sheetRect(cam),macroDim=cam.zoom>3.2?0.56:1.0;
    ctx.save();ctx.beginPath();ctx.rect(r.x+1,r.y+1,r.w-2,r.h-2);ctx.clip();ctx.lineCap='round';ctx.lineJoin='round';
    for(const tr of trails){
      const pts=tr.points;if(pts.length<2)continue;
      const isG=tr.team===TEAM.GOLD,fade=(tr.active?1.0:clamp(0.86-tr.age*0.08,0.36,0.86))*macroDim;
      const sp=pts.map((pt)=>worldToScreen(pt.x,pt.y,cam));
      const trace=(off)=>{
        ctx.beginPath();
        for(let i=0;i<sp.length;i++){
          const pv=sp[Math.max(0,i-1)],nx=sp[Math.min(sp.length-1,i+1)],a=Math.atan2(nx.y-pv.y,nx.x-pv.x)+Math.PI*0.5;
          const x=sp[i].x+Math.cos(a)*off,y=sp[i].y+Math.sin(a)*off;
          if(i===0)ctx.moveTo(x,y);else ctx.lineTo(x,y);
        }
      };
      const baseW=(tr.active?0.36:0.26)*PX_PER_M*cam.zoom;
      trace(0);ctx.strokeStyle=isG?`rgba(252,224,140,${(0.32*fade).toFixed(3)})`:`rgba(220,255,246,${(0.40*fade).toFixed(3)})`;ctx.lineWidth=baseW+8*cam.zoom;ctx.stroke();
      trace(0);ctx.strokeStyle=isG?`rgba(25,100,149,${(0.59*fade).toFixed(3)})`:`rgba(0,124,100,${(0.81*fade).toFixed(3)})`;ctx.lineWidth=baseW;ctx.stroke();
      const rim=isG?`rgba(244,198,86,${(0.90*fade).toFixed(3)})`:`rgba(224,255,248,${(0.80*fade).toFixed(3)})`;
      for(const sd of [-0.42,0.42]){trace(baseW*sd);ctx.strokeStyle=rim;ctx.lineWidth=clamp(1.8*cam.zoom,1.4,3.4);ctx.stroke();}
      if(!isG){
        for(const off of [-0.21,0,0.19]){trace(baseW*off);ctx.strokeStyle=`rgba(184,255,230,${(0.46*fade).toFixed(3)})`;ctx.lineWidth=off?1.4:2.4;ctx.stroke();}
        ctx.fillStyle=`rgba(232,255,249,${(0.94*fade).toFixed(2)})`;
        for(let i=1;i<sp.length;i++){
          const a=sp[i],b=sp[i-1],ang=Math.atan2(a.y-b.y,a.x-b.x);
          for(let j=1;j<=5;j++){const d=baseW*Math.sin(29*i+17*j)*0.54;ctx.fillRect(a.x+Math.cos(j*40+i)*5-Math.sin(ang)*d,a.y+Math.cos(ang)*d,1+i%3,1+j%2);}
        }
      }
    }
    ctx.restore();
  }
  _drawCracks(ctx,state,cam){
    if(!state.ice.cracks.length)return;
    const r=this._sheetRect(cam),zw=clamp(Math.sqrt(cam.zoom),1,2.2);
    ctx.save();ctx.beginPath();ctx.rect(r.x+1,r.y+1,r.w-2,r.h-2);ctx.clip();ctx.lineCap='round';ctx.lineJoin='round';
    for(const c of state.ice.cracks){
      const cen=worldToScreen(c.x,c.y,cam),rad=c.radius*PX_PER_M*cam.zoom*0.85,g=ctx.createRadialGradient(cen.x,cen.y,1,cen.x,cen.y,rad);
      g.addColorStop(0,`rgba(252,224,134,${(0.34*c.glow).toFixed(3)})`);g.addColorStop(1,'rgba(42,168,192,0)');
      ctx.fillStyle=g;ctx.beginPath();ctx.arc(cen.x,cen.y,rad,0,Math.PI*2);ctx.fill();
      for(const br of c.branches)for(let i=1;i<br.length;i++){
        const a=worldToScreen(br[i-1].x,br[i-1].y,cam),b=worldToScreen(br[i].x,br[i].y,cam),k=clamp(1-(i-1)/br.length,0.25,1);
        for(const [ox,oy,col,w] of [[2,2.5,`rgba(18,72,92,${(0.42*k).toFixed(3)})`,3.2*k*zw],[0,0,`rgba(232,252,255,${(0.92*k).toFixed(3)})`,2.2*k*zw],[0,0,`rgba(248,206,98,${(0.96*k*(0.6+0.4*c.glow)).toFixed(3)})`,Math.max(0.9,1.45*k*zw)]]){
          ctx.strokeStyle=col;ctx.lineWidth=w;ctx.beginPath();ctx.moveTo(a.x+ox,a.y+oy);ctx.lineTo(b.x+ox,b.y+oy);ctx.stroke();
        }
      }
    }
    ctx.restore();
  }
  _drawIceReader(ctx,state,cam){
    const r=this._sheetRect(cam);ctx.save();ctx.beginPath();ctx.rect(r.x+1,r.y+1,r.w-2,r.h-2);ctx.clip();
    for(let lane=-1.6;lane<=1.61;lane+=0.64){
      ctx.beginPath();for(let x=2;x<=9.2;x+=0.4){const p=worldToScreen(x,lane+state.ice.sample(x,lane).crown*1.4,cam);if(x===2)ctx.moveTo(p.x,p.y);else ctx.lineTo(p.x,p.y);}
      ctx.strokeStyle=state.ice.sample(6,lane).frost<0.55?'rgba(18,168,194,0.56)':'rgba(26,86,114,0.24)';ctx.lineWidth=2;ctx.setLineDash([12,8]);ctx.stroke();
    }
    ctx.setLineDash([]);ctx.restore();
  }
  _drawCurve(ctx,pred,cam,opts){
    if(!pred||pred.path.length<2)return;
    const lw=opts.weight??clamp(3.8*Math.sqrt(cam.zoom),3.4,5.8);
    ctx.save();ctx.beginPath();const p0=worldToScreen(pred.path[0].x,pred.path[0].y,cam);ctx.moveTo(p0.x,p0.y);
    for(let i=1;i<pred.path.length;i++){const p=worldToScreen(pred.path[i].x,pred.path[i].y,cam);ctx.lineTo(p.x,p.y);}
    ctx.strokeStyle='rgba(10,20,26,0.42)';ctx.lineWidth=lw+2.8;ctx.setLineDash(opts.dash);ctx.stroke();
    ctx.strokeStyle=opts.color;ctx.lineWidth=lw;ctx.stroke();ctx.setLineDash([]);
    const end=pred.path[pred.path.length-1],ep=worldToScreen(end.x,end.y,cam);
    ctx.beginPath();ctx.arc(ep.x,ep.y,STONE_R*PX_PER_M*cam.zoom,0,Math.PI*2);ctx.strokeStyle=opts.color;ctx.lineWidth=opts.weight??3.2;ctx.stroke();
    if(opts.label){
      const f=opts.font||'800 17px Consolas,monospace';ctx.font=f;
      const estW=ctx.measureText(opts.label).width+22;
      let lx=clamp(ep.x+(opts.dx??-estW*0.5),18,CANVAS_W-estW-18),ly=clamp(ep.y+(opts.dy??-56),146,CANVAS_H-115);
      const halfH=opts.weight?27:17,blocks=this.labelBlocks||[];
      const clear=(x,y)=>blocks.every((r)=>x+estW<r.x||x>r.x+r.w||y+halfH<r.y||y-halfH>r.y+r.h);
      outer:for(const dy of [0,55,-55,110,-110])for(const dx of [0,-85,-170,85,-270,170]){
        const x=clamp(lx+dx,18,CANVAS_W-estW-18),y=clamp(ly+dy,146,CANVAS_H-115);
        if(clear(x,y)){lx=x;ly=y;break outer;}
      }
      blocks.push({x:lx-4,y:ly-halfH-4,w:estW+8,h:halfH*2+8});
      ctx.strokeStyle=opts.color;ctx.lineWidth=opts.weight?4:2;
      ctx.beginPath();ctx.moveTo(ep.x,ep.y+(ly<ep.y?-STONE_R*PX_PER_M*cam.zoom:STONE_R*PX_PER_M*cam.zoom));ctx.lineTo(lx+estW*0.5,ly);ctx.stroke();
      this._pill(ctx,opts.label,lx,ly,f,opts.bg,opts.color,'#faf6ee',11,6);
    }
    ctx.restore();
  }
  _drawPredictions(ctx,state,cam){
    state.ensurePredictions();
    const pad=STONE_R*PX_PER_M*cam.zoom+6;
    this.labelBlocks=state.stones.filter((s)=>s.inPlay).map((s)=>{const p=worldToScreen(s.x,s.y,cam);return {x:p.x-pad,y:p.y-pad,w:pad*2,h:pad*2};});
    const peel=state.scenarioId==='last_freeze_track'&&state.stonesThrownInEnd===13&&state.aim.speed>=5.3&&!state.showIceReader;
    if(state.trackView&&state.predBare){
      const f='800 38px Georgia,serif';
      for(const on of [false,true]){
        const p=on?state.predPlanned:state.predBare,dTxt=p.finalStone.inPlay?`${Math.round(distToButton(p.finalStone)*100)} cm`:'out';
        this._drawCurve(ctx,p,cam,{label:`${on?'With track  ':'No track  '}${dTxt}`,font:f,color:on?'#00b993':'#ce3a24',bg:on?'#073c38':'#501911',dx:on?-455:-565,dy:on?192:-166,dash:on?[24,6]:[13,9],weight:6});
      }
    }else{
      if(state.showIceReader)this._drawCurve(ctx,state.predSwept,cam,{color:'rgba(130,212,232,0.72)',bg:'rgba(12,32,42,0.90)',dash:[10,6],label:'FULL SWEEP',dy:-98});
      this._drawCurve(ctx,state.predNatural,cam,{color:'rgba(232,68,50,0.98)',bg:'rgba(46,14,14,0.95)',dash:[7,5],label:'NO SWEEP',dx:peel?-326:-118,dy:peel?50:-82,font:'800 19px Consolas,monospace'});
      if(!peel)this._drawCurve(ctx,state.predPlanned,cam,{color:'rgba(18,214,178,0.98)',bg:'rgba(8,38,34,0.95)',dash:[14,5],label:`LIFT @ ${state.aim.releaseX.toFixed(2)}m`,dx:-148,dy:104,font:'800 19px Consolas,monospace'});
    }
    if(!peel&&state.predPlanned?.releasePoint){
      const rp=worldToScreen(state.predPlanned.releasePoint.x,state.predPlanned.releasePoint.y,cam),sz=clamp(14*Math.sqrt(cam.zoom),12,19);
      ctx.save();ctx.translate(rp.x,rp.y);ctx.fillStyle='#ffd66b';ctx.strokeStyle='#241804';ctx.lineWidth=2.6;
      ctx.beginPath();ctx.moveTo(0,-sz);ctx.lineTo(sz,0);ctx.lineTo(0,sz);ctx.lineTo(-sz,0);ctx.closePath();ctx.fill();ctx.stroke();
      const lbl=`STOP ${state.aim.releaseX.toFixed(2)}m`,f=state.trackView?'800 24px Consolas,monospace':'800 18px Consolas,monospace';
      ctx.font=f;const w=ctx.measureText(lbl).width+20;
      this._pill(ctx,lbl,-w*0.5,sz+26,f,'rgba(28,20,6,0.94)','#f5cc6c','#ffe69a',10,5);ctx.restore();
    }
    this._drawStone(ctx,{team:state.currentTurn,x:RELEASE_X,y:0,angle:state.aim.turn>0?-0.4:0.4},false,0.96,cam);
  }
  _drawLiveRelease(ctx,state,active,cam){
    const lr=state.predLiveRelease;if(!lr||lr.path.length<2)return;
    this._drawCurve(ctx,lr,cam,{color:'rgba(248,214,112,0.90)',dash:[8,6],label:null});
    if(state.aiPlan)return;
    const gateX=state.aim.releaseX,remain=gateX-active.x;
    if(remain<0&&!state.sweep.active)return;
    const sp=worldToScreen(gateX,state.predPlanned?.releasePoint?.y??active.y,cam);
    if(sp.x<0||sp.x>CANVAS_W)return;
    const urgent=remain<=0&&state.sweep.active;
    const txt=remain<-0.45?'PAST GATE':urgent?'LIFT NOW':`LIFT @ ${gateX.toFixed(2)}m`,col=urgent?'#fff087':'#ffdc74';
    ctx.save();ctx.fillStyle=col;ctx.strokeStyle='#332408';ctx.lineWidth=2;
    for(const dir of [-1,1]){ctx.beginPath();ctx.moveTo(sp.x,sp.y+dir*28);ctx.lineTo(sp.x-9,sp.y+dir*43);ctx.lineTo(sp.x+9,sp.y+dir*43);ctx.closePath();ctx.fill();ctx.stroke();}
    const f='900 24px Consolas,monospace';ctx.font=f;const w=ctx.measureText(txt).width+24;
    this._pill(ctx,txt,clamp(sp.x-w/2,10,CANVAS_W-w-10),sp.y>271?sp.y-139:sp.y+139,f,urgent?'#8f2015':'#241804',col,col,12,6);ctx.restore();
  }
  _drawBroom(ctx,state,cam){
    const p=worldToScreen(state.aim.x,state.aim.y,cam),sc=clamp(Math.sqrt(cam.zoom),1,1.7);
    ctx.save();ctx.translate(p.x,p.y);ctx.scale(sc,sc);
    ctx.strokeStyle='rgba(217,164,60,0.95)';ctx.lineWidth=2;ctx.setLineDash([4,3]);
    ctx.beginPath();ctx.arc(0,0,16*(1+Math.sin(state.clock*4)*0.08),0,Math.PI*2);ctx.stroke();ctx.setLineDash([]);
    ctx.rotate(-0.2);ctx.fillStyle=state.currentTurn===TEAM.CINNABAR?'#ba362a':'#cc9426';
    ctx.beginPath();ctx.roundRect(-11,-4.5,22,7.5,3);ctx.fill();ctx.strokeStyle='#f8e6bd';ctx.lineWidth=1.2;ctx.stroke();ctx.restore();
  }
  _drawWakes(ctx,state,cam){
    const sc=PX_PER_M*cam.zoom;ctx.save();ctx.lineCap='round';
    for(const s of state.stones){
      if(!s.inPlay||(s.id===state.activeStoneId&&!state.impactRings.length))continue;
      const spd=Math.hypot(s.vx,s.vy);if(spd<0.6)continue;
      const nx=s.vx/spd,ny=s.vy/spd,px=-ny,py=nx,pEnd=worldToScreen(s.x-nx*0.14,s.y-ny*0.14,cam);
      const trail=s.id===state.activeStoneId?0.52:clamp(0.28+spd*0.21,0.48,0.84),pTail=worldToScreen(s.x-nx*trail,s.y-ny*trail,cam);
      for(const off of [-0.11,0,0.11]){
        ctx.strokeStyle=s.team===TEAM.GOLD?'rgba(24,16,4,0.52)':'rgba(40,12,10,0.52)';ctx.lineWidth=off===0?15:8;
        ctx.beginPath();ctx.moveTo(pEnd.x+px*off*sc,pEnd.y+py*off*sc);ctx.lineTo(pTail.x+px*off*sc,pTail.y+py*off*sc);ctx.stroke();
        ctx.strokeStyle=s.team===TEAM.GOLD?'#ffe280':'#ff9886';ctx.lineWidth=off===0?9:4.5;
        ctx.beginPath();ctx.moveTo(pEnd.x+px*off*sc,pEnd.y+py*off*sc);ctx.lineTo(pTail.x+px*off*sc,pTail.y+py*off*sc);ctx.stroke();
      }
      const ar=worldToScreen(s.x-nx*0.30,s.y-ny*0.30,cam);ctx.strokeStyle='#fff5cf';ctx.lineWidth=3.2;
      ctx.beginPath();ctx.moveTo(ar.x-(nx*0.14-px*0.14)*sc,ar.y-(ny*0.14-py*0.14)*sc);ctx.lineTo(ar.x,ar.y);ctx.lineTo(ar.x-(nx*0.14+px*0.14)*sc,ar.y-(ny*0.14+py*0.14)*sc);ctx.stroke();
    }
    ctx.restore();
  }
  _drawStone(ctx,stone,isShot,alpha,cam){
    const p=worldToScreen(stone.x,stone.y,cam),r=STONE_R*PX_PER_M*cam.zoom,isRed=stone.team===TEAM.CINNABAR;
    const body=isRed?this.assets.stoneCinnabar:this.assets.stoneGold,hnd=isRed?this.assets.handleCinnabar:this.assets.handleGold;
    ctx.save();ctx.globalAlpha=alpha;
    if(isShot){ctx.strokeStyle='rgba(248,210,108,0.98)';ctx.lineWidth=clamp(2.8*Math.sqrt(cam.zoom),2.5,5.2);ctx.beginPath();ctx.arc(p.x,p.y,r+4.5*Math.sqrt(cam.zoom),0,Math.PI*2);ctx.stroke();}
    const sh=ctx.createRadialGradient(p.x+r*0.16,p.y+r*0.27,0.6*r,p.x+r*0.16,p.y+r*0.27,1.26*r);
    sh.addColorStop(0,'#0a1b27a8');sh.addColorStop(1,'#10283300');ctx.fillStyle=sh;ctx.fillRect(p.x-1.2*r,p.y-r,2.7*r,2.65*r);
    ctx.fillStyle='#12273493';ctx.beginPath();ctx.ellipse(p.x+r*0.08,p.y+r*0.16,r*1.02,r*0.96,0,0,Math.PI*2);ctx.fill();
    if(body&&hnd){
      const sz=r*2.18;ctx.drawImage(body,p.x-sz*0.5,p.y-sz*0.5,sz,sz);
      ctx.strokeStyle=isRed?'#b11c13a1':'#f4b424bd';ctx.lineWidth=r*0.094;ctx.beginPath();ctx.arc(p.x,p.y,r*0.63,0,Math.PI*2);ctx.stroke();
      ctx.save();ctx.translate(p.x,p.y);ctx.rotate(stone.angle||0);ctx.drawImage(hnd,-sz*0.5,-sz*0.5,sz,sz);ctx.restore();
    }else{ctx.fillStyle=isRed?'#c93d30':'#d9a43c';ctx.beginPath();ctx.arc(p.x,p.y,r,0,Math.PI*2);ctx.fill();}
    ctx.restore();
  }
  _drawSweepers(ctx,state,cam){
    if(state.phase!=='sliding'||state.impactRings.length>0)return;
    const stone=state.stones.find((s)=>s.id===state.activeStoneId&&s.inPlay);
    if(!stone||stone.x>TEE_X-0.55)return;
    const spd=Math.hypot(stone.vx,stone.vy);if(spd<0.14)return;
    const dx=stone.vx/spd,dy=stone.vy/spd,px=-dy,py=dx,sw=state.sweep.active||state.sweep.intensity>0.08,osc=sw?Math.sin(state.sweep.phase*15):0;
    const isRed=stone.team===TEAM.CINNABAR,sash=isRed?'#e64c3c':'#f0bf4c',robe=isRed?'#1f3644':'#2d333d',z=clamp(cam.zoom,1,1.8);
    const clear=(wx,wy)=>Math.abs(wy)<SHEET_HALF_W-0.32&&state.stones.every((o)=>!o.inPlay||o.id===stone.id||Math.hypot(wx-o.x,wy-o.y)>=0.54);
    for(const side of [-1,1]){
      let wx=stone.x+dx*(0.50+side*0.16)+px*side*0.62,wy=stone.y+dy*(0.50+side*0.16)+py*side*0.62;
      if(!clear(wx,wy)){wx=stone.x+dx*(0.50+side*0.16)+px*side*0.94;wy=stone.y+dy*(0.50+side*0.16)+py*side*0.94;if(!clear(wx,wy))continue;}
      const bp=worldToScreen(wx,wy,cam);
      const pad=worldToScreen(sw?stone.x+dx*(0.34+side*0.08)+px*(osc*0.14*side+side*0.05+state.sweep.carve*0.10):wx-px*side*0.18+dx*0.18,sw?stone.y+dy*(0.34+side*0.08)+py*(osc*0.14*side+side*0.05+state.sweep.carve*0.10):wy-py*side*0.18+dy*0.18,cam);
      const ang=Math.atan2(pad.y-bp.y,pad.x-bp.x);
      ctx.save();ctx.fillStyle='rgba(14,30,40,0.28)';ctx.beginPath();ctx.ellipse(bp.x+3,bp.y+4,19*z,13*z,ang,0,Math.PI*2);ctx.fill();
      ctx.lineCap='round';ctx.beginPath();ctx.moveTo(bp.x-Math.cos(ang)*13*z,bp.y-Math.sin(ang)*13*z);ctx.lineTo(pad.x,pad.y);
      ctx.strokeStyle='#263642';ctx.lineWidth=4.2*z;ctx.stroke();ctx.strokeStyle='#ffd689';ctx.lineWidth=1.9*z;ctx.stroke();
      ctx.save();ctx.translate(pad.x,pad.y);ctx.rotate(Math.atan2(dy,dx)+Math.PI*0.5);
      ctx.fillStyle=sw?'#ecfffb':'#586c77';ctx.beginPath();ctx.roundRect(-12*z,-4*z,24*z,8*z,2.5*z);ctx.fill();ctx.strokeStyle='#0a424a';ctx.lineWidth=z;ctx.stroke();
      ctx.fillStyle=sash;ctx.fillRect(-10*z,-2.2*z,20*z,3.2*z);ctx.restore();
      ctx.save();ctx.translate(bp.x,bp.y);ctx.rotate(ang);ctx.scale(z,z);
      const oval=(x,y,w,h,col,a=0)=>{ctx.fillStyle=col;ctx.beginPath();ctx.ellipse(x,y,w,h,a,0,Math.PI*2);ctx.fill();};
      const dark='#102731',trim='#ffedd0',gait=4*Math.sin(state.clock*10+side);
      for(const k of [-1,1]){
        const hand=22+k*side*5+osc*2;
        oval(-13+k*gait,11*k,12,5.6,robe,-k*0.44);oval(-17+k*gait,14*k,4.3,7.4,dark,k*0.14);oval(-18.5+k*gait,14*k,1.7,4.8,'#63808e',k*0.14);
        ctx.beginPath();ctx.moveTo(-5,k*15);ctx.lineTo(11,k*18);ctx.lineTo(hand,k*2);ctx.lineJoin='round';
        for(const [w,c] of [[10,dark],[8,sash]]){ctx.strokeStyle=c;ctx.lineWidth=w;ctx.stroke();}
        oval(15,k*12,1.8,5,trim,k*0.6);oval(hand,k*2,4.6,4.2,dark);oval(hand-1,k*2,3.4,3.0,trim);
      }
      oval(-4,0,15.2,19,dark);oval(-4,0,14.2,18,sash);oval(-10,0,7.5,14.6,robe);oval(-12,0,2,11,trim);
      oval(4,0,11.5,11.5,trim);oval(5,0,10,10,dark);oval(5,-2,8,6.5,'#334a58');oval(9,0,3,7,dark);oval(1,-4,3.5,2,'#68818c');oval(14,0,2,5,sash);oval(11,-1,1.5,5,trim);
      ctx.restore();ctx.restore();
    }
  }
  _drawEffects(ctx,state,cam){
    const sc=PX_PER_M*cam.zoom;
    for(const r of state.impactRings){
      const t=r.age/r.duration,p=worldToScreen(r.x,r.y,cam);
      ctx.save();ctx.strokeStyle=r.fractured?`rgba(252,222,126,${(0.9*(1-t)).toFixed(3)})`:`rgba(232,252,255,${(0.76*(1-t)).toFixed(3)})`;
      ctx.lineWidth=(r.fractured?4.2:2.5)*Math.sqrt(cam.zoom);ctx.beginPath();ctx.arc(p.x,p.y,(0.14+r.maxR*t)*sc,0,Math.PI*2);ctx.stroke();ctx.restore();
    }
    for(const pt of state.particles){
      const p=worldToScreen(pt.x,pt.y,cam),a=clamp(pt.life/pt.maxLife,0,1);
      ctx.fillStyle=pt.gold?`rgba(248,214,118,${a.toFixed(3)})`:`rgba(240,252,255,${(a*0.9).toFixed(3)})`;
      ctx.beginPath();ctx.arc(p.x,p.y,Math.min(3.6,pt.size*0.95),0,Math.PI*2);ctx.fill();
    }
    const vis=clamp(state.ice.profile.snowfall??0.3,0.08,1);ctx.fillStyle=`rgba(245,252,255,${(0.20+vis*0.32).toFixed(3)})`;
    for(let i=0;i<Math.floor(state.snowflakes.length*vis);i++){const fl=state.snowflakes[i];ctx.beginPath();ctx.arc(fl.x,fl.y,fl.r*0.85,0,Math.PI*2);ctx.fill();}
  }
  _drawCaliper(ctx,state,cam){
    const sum=state.lastEndSummary;if(!sum)return;
    const first=sum.decidingStone||sum.scoringStones?.[0];if(!first)return;
    const second=sum.secondTeamStone,btn=worldToScreen(TEE_X,0,cam),sc=PX_PER_M*cam.zoom,d1=first.distCm,d2=second?.distCm;
    ctx.save();
    const drawArm=(entry,rawCm,color,lbl,lx,ly)=>{
      const sp=worldToScreen(entry.stone.x,entry.stone.y,cam),rad=entry.centerDistM*sc,ang=Math.atan2(sp.y-btn.y,sp.x-btn.x);
      ctx.strokeStyle=color;ctx.lineWidth=2.6;ctx.setLineDash([7,5]);ctx.beginPath();ctx.arc(btn.x,btn.y,rad,0,Math.PI*2);ctx.stroke();ctx.setLineDash([]);
      const ex=btn.x+Math.cos(ang)*Math.max(12,rad-STONE_R*sc),ey=btn.y+Math.sin(ang)*Math.max(12,rad-STONE_R*sc);
      ctx.strokeStyle='rgba(20,14,4,0.72)';ctx.lineWidth=6.6;ctx.beginPath();ctx.moveTo(btn.x,btn.y);ctx.lineTo(ex,ey);ctx.stroke();
      ctx.strokeStyle=color;ctx.lineWidth=3.4;ctx.beginPath();ctx.moveTo(btn.x,btn.y);ctx.lineTo(ex,ey);ctx.stroke();
      const px=-Math.sin(ang),py=Math.cos(ang);ctx.beginPath();ctx.moveTo(ex-px*12,ey-py*12);ctx.lineTo(ex+px*12,ey+py*12);ctx.stroke();
      const f=cam.zoom>=3?'800 33px Consolas,monospace':'800 21px Consolas,monospace',txt=`${lbl} ${rawCm.toFixed(2)} cm`;
      ctx.font=f;const w=ctx.measureText(txt).width+24,cx=clamp(lx,20,CANVAS_W-w-20);
      let cy=clamp(ly,96,CANVAS_H-200);
      for(let i=0;i<4;i++){
        const hit=state.stones.some((s)=>{if(!s.inPlay)return false;const p=worldToScreen(s.x,s.y,cam),pad=STONE_R*sc+5;return p.x>cx-pad&&p.x<cx+w+pad&&Math.abs(p.y-cy)<pad+20;});
        if(!hit)break;cy+=ly<CANVAS_H/2?54:-54;
      }
      const ax=cx+w*0.5,rimA=Math.atan2(cy-sp.y,ax-sp.x);
      ctx.strokeStyle=color;ctx.lineWidth=2.2;ctx.beginPath();ctx.moveTo(sp.x+Math.cos(rimA)*(STONE_R*sc+4),sp.y+Math.sin(rimA)*(STONE_R*sc+4));ctx.lineTo(ax,cy);ctx.stroke();
      this._pill(ctx,txt,cx,cy,f,'rgba(12,20,26,0.96)',color,'#faf5e8',12,8);
    };
    if(second)drawArm(second,d2,'#b8e8f2',`#${sum.secondRank} ${second.team===TEAM.CINNABAR?'RED':'GOLD'}`,CANVAS_W*0.58,CANVAS_H*0.72);
    drawArm(first,d1,'#f7cf6a',`#${sum.decidingRank||1} ${first.team===TEAM.CINNABAR?'RED':'GOLD'}`,CANVAS_W*0.05,CANVAS_H*0.14);
    ctx.fillStyle='#d8a238';ctx.beginPath();ctx.arc(btn.x,btn.y,12,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#241804';ctx.lineWidth=2.2;ctx.stroke();
    ctx.fillStyle='#fff0bc';ctx.beginPath();ctx.arc(btn.x-2,btn.y-2,4,0,Math.PI*2);ctx.fill();
    const rTot=state.totalScore(TEAM.CINNABAR),gTot=state.totalScore(TEAM.GOLD);
    const l1=sum.isTieMeasure?'TIE · 0.0 cm':second?`Δ ${sum.gapCm.toFixed(1)} cm`:'UNCONTESTED';
    const who=sum.shotTeam===TEAM.CINNABAR?'RED':sum.shotTeam===TEAM.GOLD?'GOLD':'BLANK';
    const l2=sum.isMidEndScenario?`${who} LIES ${sum.points}`:sum.shotTeam?`${who} +${sum.points} · ${rTot}–${gTot}`:`BLANK · ${rTot}–${gTot}`;
    const bx=CANVAS_W*0.5,by=CANVAS_H-118,big=cam.zoom>=3;
    ctx.font=big?'900 58px Georgia,serif':'900 42px Georgia,serif';
    const bw=Math.max(big?432:360,ctx.measureText(l1).width+64);
    ctx.fillStyle='rgba(12,20,26,0.95)';ctx.strokeStyle='#f5cc6c';ctx.lineWidth=3;
    ctx.beginPath();ctx.roundRect(bx-bw*0.5,by-(big?70:50),bw,big?128:96,13);ctx.fill();ctx.stroke();
    ctx.fillStyle='#ffe28c';ctx.textAlign='center';ctx.fillText(l1,bx,by-6);
    ctx.font=big?'800 36px Consolas,monospace':'800 25px Consolas,monospace';ctx.fillStyle='#f0f8fa';ctx.fillText(l2,bx,by+(big?41:30));
    ctx.restore();
  }
  _drawLanterns(ctx,state,cam){
    if(cam.zoom>1.28)return;
    const glow=(state.ice.profile.lanternGlow??0.95)*(0.95+Math.sin(state.clock*3.1)*0.05);
    const list=LANTERNS_BOT.map((wx)=>worldToScreen(wx,2.66,cam)).filter((p)=>p.y>=88&&p.y<=CANVAS_H-74&&p.x>=24&&p.x<=CANVAS_W-24);
    const xs=list.length===3&&list[1].x>CANVAS_W*0.5?[list[0].x,CANVAS_W-list[1].x,list[1].x,CANVAS_W-list[0].x]:list.map((p)=>p.x);
    for(const lx of xs){
      const p={x:lx,y:worldToScreen(0,2.66,cam).y};
      const rad=34*glow,g=ctx.createRadialGradient(p.x,p.y,3,p.x,p.y,rad);
      g.addColorStop(0,'rgba(255,224,140,0.92)');g.addColorStop(0.45,'rgba(232,152,58,0.34)');g.addColorStop(1,'rgba(232,152,58,0)');
      ctx.fillStyle=g;ctx.beginPath();ctx.arc(p.x,p.y,rad,0,Math.PI*2);ctx.fill();
      ctx.save();ctx.translate(p.x,p.y);ctx.scale(cam.zoom,cam.zoom);
      const paper=ctx.createLinearGradient(-12,0,12,0);
      for(const [t,c] of [[0,'#9d3421'],[0.2,'#f89540'],[0.5,'#fff1a2'],[0.82,'#f69236'],[1,'#892319']])paper.addColorStop(t,c);
      for(const d of [11,7,3]){ctx.fillStyle=paper;ctx.strokeStyle='#923315a0';ctx.lineWidth=0.8;ctx.beginPath();ctx.ellipse(0,0,d,10,0,0,Math.PI*2);ctx.fill();ctx.stroke();}
      ctx.fillStyle='#472517';ctx.fillRect(-6,-12,12,3);ctx.fillRect(-5,9,10,3);ctx.restore();
    }
  }
}
