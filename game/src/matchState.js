// SPDX-License-Identifier: MIT
// Match state machine: 120 Hz accumulator, campaign entry snapshots, End 6 TRACK counterfactual & scenarios.
import {TEE_X,RELEASE_X,HOUSE_R12,PHYSICS_DT,STONES_PER_TEAM,TEAM,WEIGHT_PRESETS,clamp} from './constants.js';
import {LivingIceField} from './livingIce.js';
import {createStone,stepPhysicsFrame,stepSweepIntensity,buildDeliveryVelocity,predictShotTrajectory,predictLiveRelease} from './physics.js';
import {captureFgzSnapshot,enforcePostShotRules,evaluateHouseStandings,resolveNextHammer,deriveEndState} from './rules.js';
import {CAMPAIGN_CHAPTERS,RIVAL_SKIPS,pickPlayerSweepCall,getTeamDisplayName} from './campaign.js';
import {chooseSkipShot} from './skipAI.js';
import {TACTICAL_SCENARIOS,evaluateScenarioObjective} from './scenarios.js';
const emptyMods=()=>({frictionMul:1,curlMul:1,crackSensMul:1,sweepBoost:1,preCracksDelta:0,sealCracks:false,keepScars:false,honorSpirit:false,chosenBadges:[]});
const cloneMods=(m)=>({...m,chosenBadges:[...(m.chosenBadges||[])]});
export function inferShotIntent(speed,aimX=TEE_X){
  const preset=WEIGHT_PRESETS.find(p=>p.speed===speed);
  if(preset)return preset.label;
  if(speed>=5.35)return 'PEEL';
  if(speed>=4.55)return 'BOARD';
  if(speed>=4.05)return 'HACK';
  return aimX<TEE_X-HOUSE_R12&&speed<3.45?'GUARD':'DRAW';
}
export class MatchState{
  constructor(audio){
    this.audio=audio;this.mode='campaign';this.chapterIndex=0;this.scenarioId=null;this.playerName='JADE COURT';this.rival=RIVAL_SKIPS.shen;
    this.totalEnds=4;this.startingHammer=TEAM.CINNABAR;this.currentEnd=1;this.hammer=TEAM.CINNABAR;this.currentTurn=TEAM.GOLD;
    this.stonesThrownInEnd=0;this.nextStoneId=1;this.scores={cinnabar:[],gold:[]};this.stones=[];this.activeStoneId=null;this.phase='aim';
    this.seed=42;this.clock=0;this.simAcc=0;this.shotTick=0;this.hitStopTicks=0;this.aiTimer=0;this.aiPlan=null;
    this.cameraMode='auto';this.cameraOverride=null;this.showHud=true;this.hideLiveHint=false;
    this.brazierOpen=false;this.brazierMods=emptyMods();this.chapterStartMods=emptyMods();this.entryMods=[];
    this.withoutGold=null;this.trackView=false;this.predBare=null;this.lastDelivery=null;this.preShotSnap=null;this.scenarioResult=null;this.scenarioShotCount=0;this.trackCheckpoint=null;
    this.aim={x:TEE_X,y:-0.44,speed:WEIGHT_PRESETS[1].speed,turn:1,releaseX:6.8};
    this.sweep={inputActive:false,inputCarve:0,scriptedTicks:null,active:false,intensity:0,carve:0,phase:0,lastCallAt:-10};
    this.showIceReader=false;this.shakeAmp=0;this.particles=[];this.impactRings=[];this.snowflakes=[];this.lastEndSummary=null;this.fgzSnap=null;
    this.skipCall={speaker:'',team:TEAM.CINNABAR,text:'',ttl:0};this.ruleToast={text:'',ttl:0};
    this.predNatural=null;this.predPlanned=null;this.predSwept=null;this.predLiveRelease=null;this.predDirty=true;
    this.ice=new LivingIceField(this.seed,CAMPAIGN_CHAPTERS[0].iceProfile);this._initSnowflakes();this.startCampaignChapter(0,true);
  }
  deliverCurrentShot(overrideSpec=null){
    if(this.phase!=='aim'&&this.phase!=='ai_think')return false;
    const spec=overrideSpec||{aimX:this.aim.x,aimY:this.aim.y,speed:this.aim.speed,turn:this.aim.turn,sweepIntensity:0};
    this.fgzSnap=captureFgzSnapshot(this.stones,this.currentTurn,this.stonesThrownInEnd);
    this.preShotSnap={stones:this.stones.map((s)=>({...s})),standings:evaluateHouseStandings(this.stones),crackCount:this.ice.cracks.length};
    if(this.scenarioId==='jade_seam_steal'){this.preShotSnap.seam=Uint8Array.from(this.ice.frost,(f,i)=>(this.ice.baseFrost[i]-f>0.05?1:0));this.preShotSnap.seamMeters=0;}
    const vel=buildDeliveryVelocity(spec.aimX,spec.aimY,spec.speed);
    const stone=createStone(this.nextStoneId++,this.currentTurn,RELEASE_X,0,vel.vx,vel.vy,spec.turn);
    this.stones.push(stone);this.activeStoneId=stone.id;this.stonesThrownInEnd+=1;
    this.simAcc=0;this.shotTick=0;this.hitStopTicks=0;this.sweep.active=false;this.sweep.intensity=0;this.sweep.carve=0;
    this.sweep.scriptedTicks=overrideSpec?.scriptedTicks??null;this.trackView=false;this.predBare=null;
    if(this.scenarioId==='last_freeze_track'&&this.stonesThrownInEnd===15){
      const unbrushed=this.ice.cloneForSim();unbrushed.coolBetweenShots();this.withoutGold=unbrushed.frost;
    }
    this.predLiveRelease=null;
    this.lastDelivery={team:this.currentTurn,stoneNumber:this.stonesThrownInEnd,speed:spec.speed,turn:spec.turn,intent:spec.intent?spec.intent.toUpperCase():inferShotIntent(spec.speed,spec.aimX)};
    this.phase='sliding';this.audio?.playRelease();
    if(this.mode!=='pvp'&&this.currentTurn===TEAM.GOLD){
      this.aiPlan=spec;const k=spec.intent==='guard'?'guard':spec.intent==='takeout'?'takeout':'draw';
      this.setSkipCall(this.rival.name,TEAM.GOLD,spec.callText||this.rival.calls[k]||this.rival.calls.draw,3.8);
    }else{
      const {team,intent}=this.lastDelivery;
      if(intent==='PEEL'||intent==='GUARD')this.setSkipCall(getTeamDisplayName(team,this),team,
        intent==='PEEL'?'PEEL WEIGHT! Clear the house!':'Guard weight — set the shield.',2.6);
    }
    return true;
  }
  update(dtSec){
    const dt=clamp(dtSec,0,0.05);this.clock+=dt;
    if(this.skipCall.ttl>0)this.skipCall.ttl=Math.max(0,this.skipCall.ttl-dt);
    if(this.ruleToast.ttl>0)this.ruleToast.ttl=Math.max(0,this.ruleToast.ttl-dt);
    if(this.shakeAmp>0)this.shakeAmp=Math.max(0,this.shakeAmp-dt*16);
    const snowRate=this.ice.profile.snowfall??0.3;
    for(const fl of this.snowflakes){fl.x+=(fl.vx*(0.5+snowRate)+Math.sin(this.clock*1.4+fl.phase)*9)*dt;fl.y+=fl.vy*(0.6+snowRate)*dt;if(fl.y>810){fl.y=-10;fl.x=(fl.x+317)%1280;}if(fl.x<-10)fl.x=1290;}
    for(let i=this.particles.length-1;i>=0;i--){const p=this.particles[i];p.x+=p.vx*dt;p.y+=p.vy*dt;p.vx*=0.94;p.vy*=0.94;p.life-=dt;if(p.life<=0)this.particles.splice(i,1);}
    for(let i=this.impactRings.length-1;i>=0;i--){this.impactRings[i].age+=dt;if(this.impactRings[i].age>=this.impactRings[i].duration)this.impactRings.splice(i,1);}
    if(this.phase==='ai_think'){
      this.aiTimer-=dt;
      if(this.aiTimer<=0){
        const sc=this.mode==='scenario'?TACTICAL_SCENARIOS.find((x)=>x.id===this.scenarioId):null;
        this.deliverCurrentShot(sc?.scriptedAiShot&&this.stonesThrownInEnd===sc.scriptedAiShot.atThrown?sc.scriptedAiShot.spec:chooseSkipShot(this,this.seed+this.currentEnd*19+this.stonesThrownInEnd*7));
      }
      return;
    }
    if(this.phase==='aim'){this.ensurePredictions();this.audio?.updateMotion(0,0.7,0,0);return;}
    if(this.phase!=='sliding'){this.audio?.updateMotion(0,0.7,0,0);return;}
    this.simAcc=Math.min(0.1,this.simAcc+dt);
    const mods=this.modifiersForTeam(this.currentTurn),isAi=this.mode!=='pvp'&&this.currentTurn===TEAM.GOLD&&Boolean(this.aiPlan),shotNum=this.stonesThrownInEnd;
    while(this.simAcc+1e-9>=PHYSICS_DT){
      this.simAcc-=PHYSICS_DT;if(this.hitStopTicks>0){this.hitStopTicks-=1;continue;}
      const st=this.stones.find((s)=>s.id===this.activeStoneId);let want=false,targetInt=0,carve=0;
      if(st?.inPlay&&st.x>=RELEASE_X+0.2){
        if(isAi){
          want=this.aiPlan.sweepIntensity>0.05&&st.x>=(this.aiPlan.sweepStartX??1.4)&&st.x<=(this.aiPlan.sweepEndX??(TEE_X-0.25))&&(this.aiPlan.sweepMaxTicks==null||this.shotTick<this.aiPlan.sweepMaxTicks);
          targetInt=want?clamp(this.aiPlan.sweepIntensity,0,1):0;carve=want?(this.aiPlan.carve??0):0;
        }else{
          want=Boolean(this.sweep.scriptedTicks!=null?this.shotTick<this.sweep.scriptedTicks:this.sweep.inputActive);
          targetInt=want?this.getEffectiveSweepIntensity():0;carve=want?this.sweep.inputCarve:0;
        }
      }
      if(this.sweep.active&&!want)this.ice.finishActiveTrail();
      this.sweep.active=want;this.sweep.intensity=stepSweepIntensity(this.sweep.intensity,want,targetInt);this.sweep.carve=carve;
      if(want&&st?.inPlay&&Math.hypot(st.vx,st.vy)>0.15){
        this.sweep.phase+=PHYSICS_DT*1.15;
        if(this.shotTick%5===0){const spd=Math.hypot(st.vx,st.vy);this._spawnFrostBurst(st.x+(st.vx/spd)*0.34,st.y+(st.vy/spd)*0.34,3,false);}
      }
      const events=[],seam=this.preShotSnap?.seam,prevX=st?.x,onSeam=Boolean(seam&&st?.inPlay&&seam[this.ice.cellIndex(prevX,st.y).idx]);
      const moving=stepPhysicsFrame(this.stones,this.ice,this.activeStoneId,this.sweep,mods,events,shotNum);
      if(onSeam)this.preShotSnap.seamMeters+=Math.max(0,st.x-prevX);
      this.shotTick+=1;
      for(const ev of events)if(ev.type==='collision'){
        this.audio?.playGraniteHit(ev.impactSpeed,ev.fractured);this._spawnFrostBurst(ev.x,ev.y,ev.fractured?18:8,ev.fractured);
        this.impactRings.push({x:ev.x,y:ev.y,maxR:ev.fractured?0.85:0.42,age:0,duration:ev.fractured?0.52:0.30,fractured:ev.fractured});
        if(ev.impactSpeed>1.8){this.shakeAmp=Math.max(this.shakeAmp,clamp(ev.impactSpeed*1.4,2,7.5));this.hitStopTicks=Math.max(this.hitStopTicks,ev.fractured?5:2);}
      }
      if(moving&&this.shotTick%4===0&&st?.inPlay&&st.x<TEE_X+0.25)this.predLiveRelease=predictLiveRelease(this.stones,this.ice,this.activeStoneId,mods);
      if(!moving){this.simAcc=0;this.predLiveRelease=null;this._onShotSettled();break;}
    }
    let maxSpd=0,frostUnder=0.7;
    for(const s of this.stones){if(!s.inPlay)continue;const spd=Math.hypot(s.vx,s.vy);if(spd>maxSpd){maxSpd=spd;frostUnder=this.ice.sample(s.x,s.y).frost;}}
    this.audio?.updateMotion(maxSpd,frostUnder,this.sweep.intensity,this.sweep.phase);
  }
  getEffectiveSweepIntensity(){return clamp(0.95*(this.mode==='campaign'?this.brazierMods.sweepBoost:1),0,1.15);}
  ensurePredictions(){
    if(!this.predDirty||this.phase!=='aim')return;
    const spec={aimX:this.aim.x,aimY:this.aim.y,speed:this.aim.speed,turn:this.aim.turn,team:this.currentTurn};
    const mods=this.modifiersForTeam(this.currentTurn),intensity=this.getEffectiveSweepIntensity();
    const plan={mode:'untilX',releaseX:this.aim.releaseX,intensity,carve:0};
    this.predNatural=predictShotTrajectory(this.stones,this.ice,spec,mods,false);
    this.predSwept=predictShotTrajectory(this.stones,this.ice,spec,mods,{mode:'full',intensity,carve:0});
    this.predPlanned=predictShotTrajectory(this.stones,this.ice,spec,mods,plan);
    this.predBare=null;
    if(this.trackView&&this.canCompare()){const bareIce=this.ice.cloneForSim();bareIce.frost.set(this.withoutGold);this.predBare=predictShotTrajectory(this.stones,bareIce,spec,mods,plan);}
    this.predDirty=false;
  }
  canCompare(){return this.phase==='aim'&&this.stonesThrownInEnd===15&&Boolean(this.withoutGold)&&this.ice.brushTrails.some((t)=>t.team===TEAM.GOLD&&t.shotNum===15);}
  cycleIceView(){if(this.canCompare()&&!this.trackView&&!this.showIceReader)this.trackView=true;else{this.showIceReader=!this.showIceReader;this.trackView=false;}this.predDirty=true;}
  setPlayerSweep(active,carve=0){
    if(this.phase!=='sliding'){this.sweep.inputActive=false;this.sweep.inputCarve=0;return;}
    if(this.mode!=='pvp'&&this.currentTurn===TEAM.GOLD)return;
    this.sweep.inputActive=Boolean(active);this.sweep.inputCarve=clamp(carve,-1,1);
    if(active&&this.clock-this.sweep.lastCallAt>2.2){
      this.sweep.lastCallAt=this.clock;
      if(this.trackCheckpoint&&this.stonesThrownInEnd===16&&this.ice.brushTrails.some((t)=>t.team===TEAM.GOLD&&t.shotNum===15))this.setSkipCall('RED 16',this.currentTurn,'Ride Gold’s track',2.2);
      else this.setSkipCall('SWEEPERS',this.currentTurn,pickPlayerSweepCall(carve,0.9),2.2);
    }
  }
  clearHeldInputs(){this.sweep.inputActive=false;this.sweep.inputCarve=0;}
  modifiersForTeam(team){return this.mode==='campaign'&&team===TEAM.CINNABAR?{frictionMul:this.brazierMods.frictionMul,curlMul:this.brazierMods.curlMul}:{frictionMul:1,curlMul:1};}
  totalScore(team){return this.scores[team].reduce((a,b)=>a+b,0);}
  stonesRemaining(team){const d=deriveEndState(this.scores,this.totalEnds,this.stonesThrownInEnd,this.startingHammer);return d.valid?(team===TEAM.CINNABAR?d.cinnabarRemaining:d.goldRemaining):0;}
  setSkipCall(speaker,team,text,ttl=4.6){this.skipCall={speaker,team,text,ttl};}
  setRuleToast(text,ttl=4.2){this.ruleToast={text,ttl};}
  _resetMatch(mode,rival,totalEnds){
    this.mode=mode;this.rival=rival;this.totalEnds=totalEnds;this.scenarioId=null;this.scenarioResult=null;this.trackCheckpoint=null;
    this.withoutGold=null;this.trackView=false;this.predBare=null;this.showIceReader=false;this.brazierOpen=false;this.lastDelivery=null;this.hideLiveHint=false;
    this.aiPlan=null;this.predLiveRelease=null;this.shotTick=0;this.hitStopTicks=0;this.simAcc=0;this.particles=[];this.impactRings=[];this.ruleToast.ttl=0;
    this.clearHeldInputs();this.sweep.active=false;this.sweep.intensity=0;this.sweep.carve=0;this.scores={cinnabar:[],gold:[]};this.startingHammer=TEAM.CINNABAR;this.currentEnd=1;this.hammer=this.startingHammer;
  }
  selectCampaignChapter(index){this.brazierMods=cloneMods(this.entryMods[index]??emptyMods());this.startCampaignChapter(index,index===0);}
  startCampaignChapter(index,resetMods=false,isRetry=false){
    const idx=clamp(index,0,CAMPAIGN_CHAPTERS.length-1),ch=CAMPAIGN_CHAPTERS[idx];this.chapterIndex=idx;
    this._resetMatch('campaign',RIVAL_SKIPS[ch.rivalId],ch.ends);
    if(resetMods){this.brazierMods=emptyMods();this.entryMods=[];}else if(isRetry)this.brazierMods=cloneMods(this.chapterStartMods);
    this.chapterStartMods=cloneMods(this.brazierMods);this.entryMods[idx]=this.chapterStartMods;
    const prof={...ch.iceProfile};prof.crackSensitivity=(prof.crackSensitivity??1)*this.brazierMods.crackSensMul;
    prof.preCracks=Math.max(0,(prof.preCracks??0)+(this.brazierMods.preCracksDelta??0));
    if(this.brazierMods.sealCracks)prof.preCracks=0;if(this.brazierMods.keepScars)prof.preCracks=Math.max(prof.preCracks,2);
    this.ice.reset(this.seed+idx*17,prof);this._startFreshEnd();this.setSkipCall(this.rival.name,TEAM.GOLD,this.rival.calls.opening,5.5);
  }
  startQuickMatch(rivalId='lin',ends=4,isPvp=false){
    const rival=isPvp?{...RIVAL_SKIPS.su,name:'AMBER COURT (2P)',title:'Local Rival'}:(RIVAL_SKIPS[rivalId]||RIVAL_SKIPS.lin);
    this._resetMatch(isPvp?'pvp':'quick',rival,ends);
    this.ice.reset(this.seed+ends*13,{name:isPvp?'Courtyard Match':`${rival.name} Sheet`,frostLevel:0.82,crownBias:0.03,crackSensitivity:1.15,preCracks:0,snowfall:0.3,lanternGlow:0.96});
    this._startFreshEnd();this.setSkipCall(isPvp?'COURTYARD':rival.name,TEAM.GOLD,isPvp?'Two skips — non-hammer throws first!':rival.calls.opening,5);
  }
  startScenario(scenarioId){
    const sc=TACTICAL_SCENARIOS.find((s)=>s.id===scenarioId)||TACTICAL_SCENARIOS[0];
    this._resetMatch('scenario',RIVAL_SKIPS[sc.rivalId]||RIVAL_SKIPS.su,sc.totalEnds);this.scenarioId=sc.id;this.scenarioShotCount=0;
    this.scores={cinnabar:[...sc.scores.cinnabar],gold:[...sc.scores.gold]};this.startingHammer=sc.startingHammer??TEAM.CINNABAR;this.stonesThrownInEnd=sc.stonesThrown;
    const d=deriveEndState(this.scores,this.totalEnds,this.stonesThrownInEnd,this.startingHammer);
    this.currentEnd=d.valid?d.currentEnd:sc.end;this.hammer=d.valid?d.hammer:sc.hammer;this.currentTurn=d.valid?d.currentTurn:TEAM.CINNABAR;this.nextStoneId=1;
    this.stones=sc.stones.map((st)=>{const s=createStone(this.nextStoneId++,st.team,st.x,st.y,0,0,0);s.omega=0;s.crossedHog=true;return s;});
    this.ice.reset(sc.seed??(this.seed+71),sc.iceProfile);
    if(sc.preSweptLane){for(let i=0;i<65;i++){const t=i/64;this.ice.applySweep(2.4+t*6.8,sc.preSweptLane.y0+(sc.preSweptLane.y1-sc.preSweptLane.y0)*t,3.2,0.05,0.92,0,TEAM.GOLD,sc.stonesThrown);}this.ice.finishActiveTrail();}
    this.activeStoneId=null;this.phase='aim';this.lastEndSummary=null;this.sweep.scriptedTicks=null;
    this.aim={x:sc.suggestedAim.aimX,y:sc.suggestedAim.aimY,speed:sc.suggestedAim.speed,turn:sc.suggestedAim.turn,releaseX:sc.suggestedAim.releaseX??6.8};
    this.predDirty=true;this.setSkipCall('SCENARIO',TEAM.CINNABAR,sc.introCall,6);
  }
  saveStone16Checkpoint(){
    this.trackCheckpoint=structuredClone({scores:this.scores,currentEnd:this.currentEnd,scenarioShotCount:this.scenarioShotCount,nextStoneId:this.nextStoneId,stonesThrownInEnd:this.stonesThrownInEnd,currentTurn:this.currentTurn,hammer:this.hammer,aim:this.aim,stones:this.stones,ice:{frost:this.ice.frost,baseFrost:this.ice.baseFrost,brushTrails:this.ice.brushTrails,cracks:this.ice.cracks}});
  }
  retryStone16Checkpoint(){
    if(!this.trackCheckpoint)return false;
    const {ice,...turnState}=structuredClone(this.trackCheckpoint);Object.assign(this,turnState);Object.assign(this.ice,ice);
    this.trackView=false;this.showIceReader=false;this.predBare=null;this.brazierOpen=false;this.activeStoneId=null;
    this.shotTick=0;this.hitStopTicks=0;this.simAcc=0;this.shakeAmp=0;this.particles=[];this.impactRings=[];this.ruleToast.ttl=0;
    this.lastDelivery=null;this.lastEndSummary=null;this.scenarioResult=null;this.clearHeldInputs();this._prepareTurn();
    this.setSkipCall('LAST ROCK',TEAM.CINNABAR,'Ride Gold’s lane — lift broom at the golden gate!',5.2);return true;
  }
  applyBrazierChoice(choiceId){
    const c=CAMPAIGN_CHAPTERS[this.chapterIndex]?.brazierChoices?.find((x)=>x.id===choiceId);if(!c)return;const ef=c.effect||{};
    if(ef.frictionMul)this.brazierMods.frictionMul*=ef.frictionMul;if(ef.curlMul)this.brazierMods.curlMul*=ef.curlMul;if(ef.crackSensMul)this.brazierMods.crackSensMul*=ef.crackSensMul;
    if(ef.sweepBoost)this.brazierMods.sweepBoost*=ef.sweepBoost;if(ef.preCracksDelta)this.brazierMods.preCracksDelta+=ef.preCracksDelta;
    if(ef.sealCracks)this.brazierMods.sealCracks=true;if(ef.keepScars)this.brazierMods.keepScars=true;if(ef.honorSpirit)this.brazierMods.honorSpirit=true;
    this.brazierMods.chosenBadges.push(ef.label||c.title);
  }
  proceedAfterEnd(){
    this.brazierOpen=false;
    if(this.phase==='end_measure'){if(this.lastEndSummary?.isExtraEndNext||this.currentEnd<this.totalEnds){this.currentEnd+=1;this._startFreshEnd();}else this.phase='match_over';return;}
    if(this.phase==='match_over'){
      if(this.mode==='campaign'){
        const advance=this.chapterIndex<CAMPAIGN_CHAPTERS.length-1&&this.totalScore(TEAM.CINNABAR)>this.totalScore(TEAM.GOLD);
        if(advance)this.entryMods.length=this.chapterIndex+1;
        this.startCampaignChapter(advance?this.chapterIndex+1:this.chapterIndex,false,!advance);
      }else if(this.mode==='scenario'){const idx=TACTICAL_SCENARIOS.findIndex((s)=>s.id===this.scenarioId);this.startScenario(TACTICAL_SCENARIOS[(idx+1)%TACTICAL_SCENARIOS.length].id);}
      else this.startQuickMatch(this.rival?.id||'lin',this.totalEnds,this.mode==='pvp');
    }
  }
  setAimTarget(wx,wy){if(this.phase!=='aim')return;this.aim.x=clamp(wx,5.2,11.2);this.aim.y=clamp(wy,-2.05,2.05);this.predDirty=true;}
  nudgeAim(dy){if(this.phase!=='aim')return;this.aim.y=clamp(this.aim.y+dy,-2.05,2.05);this.predDirty=true;}
  nudgeReleaseX(dx){if(this.phase!=='aim')return;this.aim.releaseX=clamp(this.aim.releaseX+dx,RELEASE_X+0.4,TEE_X+0.4);this.predDirty=true;}
  setWeightSpeed(speed){if(this.phase!=='aim')return;this.aim.speed=clamp(speed,2.8,6.1);this.predDirty=true;}
  setWeightPreset(id){const p=WEIGHT_PRESETS.find((w)=>w.id===id);if(p)this.setWeightSpeed(p.speed);}
  setTurn(dir){if(this.phase!=='aim')return;this.aim.turn=dir>=0?1:-1;this.predDirty=true;}
  toggleTurn(){this.setTurn(-this.aim.turn);}
  cycleCameraMode(){const o=['auto','full','house'];this.cameraMode=o[(o.indexOf(this.cameraMode)+1)%o.length];this.cameraOverride=null;}
  _startFreshEnd(){
    this.stones=[];this.stonesThrownInEnd=0;this.nextStoneId=1;this.activeStoneId=null;this.lastEndSummary=null;this.lastDelivery=null;this.particles=[];this.impactRings=[];
    this.currentTurn=this.hammer===TEAM.CINNABAR?TEAM.GOLD:TEAM.CINNABAR;this.aim={x:TEE_X,y:-0.44,speed:WEIGHT_PRESETS[1].speed,turn:1,releaseX:6.8};this.predDirty=true;
    if(this.currentEnd>1)this.ice.reset(this.seed+this.currentEnd*29,this.ice.profile);this._prepareTurn();
  }
  _prepareTurn(){
    this.sweep.inputActive=false;this.sweep.active=false;this.sweep.intensity=0;this.sweep.carve=0;this.sweep.scriptedTicks=null;
    this.aiPlan=null;this.predLiveRelease=null;this.predDirty=true;
    if(this.mode!=='pvp'&&this.currentTurn===TEAM.GOLD){this.phase='ai_think';this.aiTimer=0.65;}else this.phase='aim';
  }
  _initSnowflakes(){
    this.snowflakes=[];for(let i=0;i<56;i++){const s=(i*1973+9277)%10000;this.snowflakes.push({x:s%1280,y:(s*37)%800,r:1.1+(i%4)*0.55,vy:14+(i%7)*5,vx:-10-(i%5)*4,phase:i*0.7});}
  }
  _spawnFrostBurst(wx,wy,count,isCrack=false){
    for(let i=0;i<count;i++){const a=(i*2.39996+this.clock*9)%(Math.PI*2),spd=isCrack?0.8+(i%5)*0.45:0.35+(i%4)*0.22;this.particles.push({x:wx,y:wy,vx:Math.cos(a)*spd,vy:Math.sin(a)*spd,life:isCrack?0.58:0.36,maxLife:isCrack?0.58:0.36,size:isCrack?2.2+(i%3):1.5+(i%2),gold:isCrack&&i%3===0});}
    if(this.particles.length>180)this.particles.splice(0,this.particles.length-180);
  }
  _onShotSettled(){
    this.ice.finishActiveTrail();this.ice.coolBetweenShots();this.sweep.active=false;this.sweep.intensity=0;this.sweep.scriptedTicks=null;
    const ruleRes=enforcePostShotRules(this.stones,this.activeStoneId,this.fgzSnap);if(ruleRes.notices.length>0)this.setRuleToast(ruleRes.notices[0],4.5);
    if(this.mode==='scenario'){
      const sc=TACTICAL_SCENARIOS.find((x)=>x.id===this.scenarioId);this.scenarioShotCount+=1;
      if(sc?.shotsToPlay===1||this.stonesThrownInEnd>=STONES_PER_TEAM*2){this.scenarioResult=evaluateScenarioObjective(sc.id,this,this.preShotSnap,ruleRes);this._finishEnd(sc?.shotsToPlay===1);return;}
      this.currentTurn=this.currentTurn===TEAM.CINNABAR?TEAM.GOLD:TEAM.CINNABAR;
      if(sc?.stone16Aim&&this.stonesThrownInEnd===15){this.aim={...sc.stone16Aim};this.showIceReader=false;this.saveStone16Checkpoint();this.setSkipCall('LAST STONE',TEAM.CINNABAR,'TRACK compares both lines. Hold SPACE to sweep. Lift at the gate.',6);}
      this._prepareTurn();return;
    }
    if(this.stonesThrownInEnd>=STONES_PER_TEAM*2){this._finishEnd(false);return;}
    this.currentTurn=this.currentTurn===TEAM.CINNABAR?TEAM.GOLD:TEAM.CINNABAR;this._prepareTurn();
  }
  _finishEnd(isMidEndScenario=false){
    const st=evaluateHouseStandings(this.stones),cPts=st.shotTeam===TEAM.CINNABAR?st.points:0,gPts=st.shotTeam===TEAM.GOLD?st.points:0;
    if(!isMidEndScenario){this.scores.cinnabar.push(cPts);this.scores.gold.push(gPts);}
    const {nextHammer,outcomeType}=resolveNextHammer(this.hammer,st.shotTeam,st.points);if(!isMidEndScenario)this.hammer=nextHammer;
    const rTot=this.totalScore(TEAM.CINNABAR),gTot=this.totalScore(TEAM.GOLD);
    const needsExtra=this.mode!=='scenario'&&!isMidEndScenario&&this.currentEnd>=this.totalEnds&&rTot===gTot&&this.currentEnd<this.totalEnds+2;
    this.lastEndSummary={end:this.currentEnd,shotTeam:st.shotTeam,points:st.points,isTieMeasure:st.isTieMeasure,outcomeType:st.isTieMeasure?'tie':outcomeType,nextHammer,scoringStones:st.scoringStones,decidingStone:st.decidingStone,decidingRank:st.decidingRank,secondTeamStone:st.secondTeamStone,secondRank:st.secondRank,gapCm:st.gapCm,needsMeasure:st.needsMeasure,isExtraEndNext:needsExtra,isMidEndScenario};
    const isEnd=this.mode==='scenario'||(this.currentEnd>=this.totalEnds&&!needsExtra);
    this.phase=isEnd?'match_over':'end_measure';
    this.brazierOpen=isEnd&&this.mode==='campaign'&&(CAMPAIGN_CHAPTERS[this.chapterIndex]?.brazierChoices?.length>0)&&rTot>gTot;
    this.audio?.playEndBell(cPts>0);
  }
}
