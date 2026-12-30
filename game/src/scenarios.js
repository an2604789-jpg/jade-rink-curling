// SPDX-License-Identifier: MIT
// 6 legal curling scenarios anchored by End 6's 3-stone "Ride Their Track" showdown.
import {TEAM,TEE_X,RELEASE_X,STONE_R,HOUSE_R4,distToButton} from './constants.js';
import {evaluateHouseStandings,isInHouse} from './rules.js';
export const END6_TRACK_CONSTANTS={
  seed:42,
  red14Spec:{team:TEAM.CINNABAR,aimX:9.47,aimY:-0.62,speed:5.56,turn:1,intent:'takeout'},
  gold15Spec:{team:TEAM.GOLD,aimX:9.65,aimY:0.72,speed:3.14,turn:-1,sweepIntensity:0.95,sweepStartX:1.4,sweepEndX:TEE_X-0.25,intent:'draw',callText:'Full sweep! Ride the outside port and lock the button!'},
  red16Aim:{x:9.65,y:0.72,speed:3.10,turn:-1,releaseX:4.40},
  red16OptTicks:153,red16CoverTick:148,red14ImpactTick:244,
};
export const TACTICAL_SCENARIOS=[
  {id:'last_freeze_track',title:'End 6 · Ride Their Track',tag:'LAST 3 STONES',rivalId:'su',seed:42,shotsToPlay:3,
    desc:'Tied 3–3 with hammer. Peel 14, watch Gold sweep 15, then ride the lane or attack.',
    startingHammer:TEAM.CINNABAR,hammer:TEAM.CINNABAR,end:6,totalEnds:6,scores:{cinnabar:[1,0,2,0,0],gold:[0,2,0,0,1]},stonesThrown:13,
    iceProfile:{name:'The Last Freeze',frostLevel:0.86,crownBias:0.02,crackSensitivity:1.25,preCracks:0,snowfall:0.36,lanternGlow:1.12},
    stones:[{team:TEAM.GOLD,x:TEE_X-0.18,y:-0.22},{team:TEAM.GOLD,x:TEE_X+0.16,y:-0.58},{team:TEAM.GOLD,x:7.15,y:0.56},{team:TEAM.GOLD,x:TEE_X+0.95,y:1.15},{team:TEAM.CINNABAR,x:TEE_X+0.88,y:-1.12},{team:TEAM.CINNABAR,x:TEE_X-1.05,y:-1.08},{team:TEAM.CINNABAR,x:7.45,y:-1.16}],
    suggestedAim:{aimX:9.47,aimY:-0.62,speed:5.56,turn:1,releaseX:4.40},scriptedAiShot:{atThrown:14,spec:END6_TRACK_CONSTANTS.gold15Spec},stone16Aim:{...END6_TRACK_CONSTANTS.red16Aim},
    introCall:'Stone 14 · Press Enter for a double take-out. No sweeping.'},
  {id:'double_takeout',title:'The Double Peel',tag:'DOUBLE TAKE-OUT',rivalId:'thorne',seed:113,shotsToPlay:1,
    desc:'Gold sits two in the house. Peel the front shoulder to clear both and crack the glaze.',
    startingHammer:TEAM.CINNABAR,hammer:TEAM.GOLD,end:4,totalEnds:4,scores:{cinnabar:[1,0,1],gold:[0,2,0]},stonesThrown:12,
    iceProfile:{name:'Cracked Glaze',frostLevel:0.72,crownBias:0.02,crackSensitivity:1.45,preCracks:0,snowfall:0.22,lanternGlow:0.95},
    stones:[{team:TEAM.GOLD,x:9.47,y:-0.22},{team:TEAM.GOLD,x:9.81,y:-0.58},{team:TEAM.CINNABAR,x:TEE_X+0.88,y:-1.18},{team:TEAM.GOLD,x:7.55,y:1.06}],
    suggestedAim:{aimX:9.47,aimY:-0.63,speed:5.56,turn:1,releaseX:4.0},introCall:'Peel CW onto the high edge — send both Gold rocks out of play!'},
  {id:'come_around_freeze',title:'Come-Around Freeze',tag:'LATE CURL',rivalId:'lin',seed:42,shotsToPlay:1,
    desc:'Curl behind your guard. Take shot within 4 cm of the leading Gold. Move it at most 8 cm.',
    startingHammer:TEAM.CINNABAR,hammer:TEAM.CINNABAR,end:3,totalEnds:4,scores:{cinnabar:[2,0],gold:[0,1]},stonesThrown:9,
    iceProfile:{name:'Drifting Snow',frostLevel:0.94,crownBias:-0.05,crackSensitivity:1.0,preCracks:0,snowfall:0.65,lanternGlow:0.88},
    stones:[{team:TEAM.CINNABAR,x:7.30,y:0.02},{team:TEAM.GOLD,x:TEE_X+0.26,y:0.04},{team:TEAM.GOLD,x:TEE_X-0.45,y:-0.88},{team:TEAM.CINNABAR,x:TEE_X+0.75,y:0.78}],
    suggestedAim:{aimX:TEE_X,aimY:-1.10,speed:3.36,turn:1,releaseX:7.6},introCall:'Sweep to the gate. Curl behind your guard within 4 cm of Gold.'},
  {id:'fgz_discipline',title:'5-Rock FGZ Trap',tag:'RULES MASTERY',rivalId:'shen',seed:42,shotsToPlay:1,
    desc:'3 rocks thrown — 5-Rock FGZ is LIVE. Draw around Gold’s guard without clearing it.',
    startingHammer:TEAM.CINNABAR,hammer:TEAM.CINNABAR,end:2,totalEnds:4,scores:{cinnabar:[0],gold:[1]},stonesThrown:3,
    iceProfile:{name:'First Frost',frostLevel:0.82,crownBias:0.04,crackSensitivity:0.85,preCracks:0,snowfall:0.15,lanternGlow:0.78},
    stones:[{team:TEAM.GOLD,x:7.15,y:-0.08},{team:TEAM.CINNABAR,x:7.45,y:0.86},{team:TEAM.GOLD,x:TEE_X+0.28,y:-0.24}],
    suggestedAim:{aimX:TEE_X,aimY:0.88,speed:3.56,turn:-1,releaseX:6.2},introCall:'FGZ active! Leave Gold’s front guard intact and draw cleanly into the house.'},
  {id:'jade_seam_steal',title:'Ride the Jade Seam',tag:'ICE MEMORY',rivalId:'lin',seed:42,shotsToPlay:1,
    desc:'Use at least 2 m of the old Gold lane. Finish closest inside the four-foot.',
    startingHammer:TEAM.CINNABAR,hammer:TEAM.GOLD,end:4,totalEnds:4,scores:{cinnabar:[1,0,1],gold:[0,2,0]},stonesThrown:14,
    iceProfile:{name:'Drifting Snow',frostLevel:0.96,crownBias:0.0,crackSensitivity:1.0,preCracks:0,snowfall:0.72,lanternGlow:0.92},
    preSweptLane:{y0:-0.35,y1:-0.08},
    stones:[{team:TEAM.GOLD,x:7.60,y:0.42},{team:TEAM.GOLD,x:TEE_X+0.34,y:0.34},{team:TEAM.CINNABAR,x:TEE_X-0.56,y:-0.82},{team:TEAM.GOLD,x:TEE_X-0.18,y:0.78}],
    suggestedAim:{aimX:TEE_X,aimY:-0.76,speed:3.16,turn:1,releaseX:6.8},introCall:'Sweep to the gate along Gold’s lane. Take shot within 61 cm.'},
  {id:'hit_and_roll',title:'Hit & Roll for Shot',tag:'PRECISION ROLL',rivalId:'su',seed:42,shotsToPlay:1,
    desc:'Remove the closest Gold rock. Roll your shooter into first place.',
    startingHammer:TEAM.CINNABAR,hammer:TEAM.GOLD,end:5,totalEnds:6,scores:{cinnabar:[0,2,0,1],gold:[1,0,2,0]},stonesThrown:10,
    iceProfile:{name:'The Last Freeze',frostLevel:0.80,crownBias:0.03,crackSensitivity:1.15,preCracks:1,snowfall:0.3,lanternGlow:1.05},
    stones:[{team:TEAM.CINNABAR,x:7.55,y:-0.45},{team:TEAM.GOLD,x:TEE_X-0.10,y:0.26},{team:TEAM.CINNABAR,x:TEE_X+0.55,y:-0.58},{team:TEAM.GOLD,x:TEE_X+0.72,y:0.84}],
    suggestedAim:{aimX:TEE_X-0.10,aimY:0.44,speed:4.92,turn:-1,releaseX:4.8},introCall:'Hit the shoulder firmly to knock Gold off and take shot rock!'},
];
export function evaluateScenarioObjective(scenarioId,state,preSnap,ruleRes){
  const standings=evaluateHouseStandings(state.stones),active=state.stones.find((s)=>s.id===state.activeStoneId);
  const live=(id)=>state.stones.find((s)=>s.id===id&&s.inPlay);
  const goldHouse=preSnap.standings.allHouse.filter((r)=>r.team===TEAM.GOLD).map((r)=>r.stone.id);
  const isShooterShot=standings.shotTeam===TEAM.CINNABAR&&standings.allHouse[0]?.stone===active;
  if(scenarioId==='last_freeze_track'){
    const rTot=state.totalScore(TEAM.CINNABAR)+(standings.shotTeam===TEAM.CINNABAR?standings.points:0);
    const gTot=state.totalScore(TEAM.GOLD)+(standings.shotTeam===TEAM.GOLD?standings.points:0);
    const passed=rTot>gTot&&standings.shotTeam===TEAM.CINNABAR,status=passed?'RED WINS':rTot===gTot?'TIED':'GOLD WINS';
    return {passed,title:`${status} · ${rTot}–${gTot}`,detail:passed?`Red +${standings.points}${standings.secondTeamStone?` · Δ ${standings.gapCm.toFixed(1)} cm`:' · Gold cleared'}`:'Try the default draw and lift near 4.40 m, or attack the house.'};
  }
  if(scenarioId==='double_takeout'){
    const removed=goldHouse.filter((id)=>!live(id)).length,passed=removed>=2;
    return {passed,title:passed?'TRUE DOUBLE TAKE-OUT':`CLEARED ${removed} OF 2 TARGETS`,detail:passed?`Both targets removed${state.ice.cracks.length>(preSnap?.crackCount??0)?' & glaze fractured':''}.`:'Clear both original Gold rocks in the house. The guard does not count.'};
  }
  if(scenarioId==='fgz_discipline'){
    const passed=!ruleRes?.fgzViolation&&active&&isInHouse(active);
    return {passed,title:passed?'CLEAN FGZ BYPASS':(ruleRes?.fgzViolation?'FGZ VIOLATION':'SHORT OF HOUSE'),detail:passed?`Guard preserved; shooter rests ${(distToButton(active)*100).toFixed(1)} cm from button.`:'Curl around Gold’s guard without knocking it out of play.'};
  }
  if(scenarioId==='come_around_freeze'){
    const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y),guard=preSnap.stones.find((s)=>s.team===TEAM.CINNABAR&&!isInHouse(s)),target=live(goldHouse[0]);
    const gap=target&&isShooterShot?Math.max(0,dist(active,target)-2*STONE_R):Infinity;
    const behind=isShooterShot&&guard&&live(guard.id)&&dist(guard,live(guard.id))<0.01&&active.x>guard.x&&Math.abs(guard.y-(active.y*(guard.x-RELEASE_X))/(active.x-RELEASE_X))<2*STONE_R;
    const passed=Boolean(behind)&&gap<=0.04&&dist(target,preSnap.stones.find((s)=>s.id===target?.id))<=0.08;
    return {passed,title:passed?'FROZEN SHOT ROCK':'FREEZE MISSED',detail:passed?`Behind cover · ${(gap*100).toFixed(1)} cm off Gold.`:'Leave the guard in place. Finish closest within 4 cm of Gold. Max tap 8 cm.'};
  }
  if(scenarioId==='jade_seam_steal'){
    const used=preSnap.seamMeters??0,passed=isShooterShot&&distToButton(active)<=HOUSE_R4&&used>=2;
    return {passed,title:passed?'SEAM STOLEN':'SEAM MISSED',detail:`${used.toFixed(2)} m on Gold’s lane · ${passed?`${(distToButton(active)*100).toFixed(1)} cm from center`:'Ride 2 m and take shot inside 61 cm.'}`};
  }
  if(scenarioId==='hit_and_roll'){
    const passed=isShooterShot&&goldHouse.length>0&&!live(goldHouse[0]);
    return {passed,title:passed?'HIT & STAY FOR SHOT':'MISSED TARGET OR ROLL',detail:passed?`Target removed. Shooter holds shot at ${standings.scoringStones[0].distCm.toFixed(1)} cm.`:'Remove the nearest Gold rock. Leave your shooter closest.'};
  }
  return {passed:standings.shotTeam===TEAM.CINNABAR,title:'SHOT COMPLETE',detail:''};
}
