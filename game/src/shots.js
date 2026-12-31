// SPDX-License-Identifier: MIT
// Unified End 6 3-stone screenshot director with 4 distinct 3D broadcast camera angles:
import {TEAM,TEE_X}from './constants.js';
import {END6_TRACK_CONSTANTS}from './scenarios.js';
function advanceUntilSettled(state,maxFrames=600){
for (let i=0;i<maxFrames&&state.phase==='sliding';i++)state.update(1 / 60);
}
export function replayEnd6To(stage,state){
const c=END6_TRACK_CONSTANTS;
state.startScenario('last_freeze_track');
state.aim={
x:c.red14Spec.aimX,y:c.red14Spec.aimY,speed:c.red14Spec.speed,
turn:c.red14Spec.turn,releaseX:c.red16Aim.releaseX,
};
state.deliverCurrentShot(c.red14Spec);
if (stage==='impact'){
while (state.shotTick<c.red14ImpactTick&&state.phase==='sliding')state.update(1 / 120);
state.hideLiveHint=true;
state.cameraOverride={pos:[6.65,2.56,2.22],target:[9.88,0.08,-0.22],up:[0,1,0],fov:33};
state.setSkipCall('RED 14',TEAM.CINNABAR,'DOUBLE TAKE-OUT',10);
return;
}
advanceUntilSettled(state);
state.aiTimer=0;
state.deliverCurrentShot(c.gold15Spec);
advanceUntilSettled(state);
state.aim={...c.red16Aim};
state.predDirty=true;
state.ensurePredictions();
if (stage==='aim'){
state.cameraOverride={pos:[-0.82,0.56,-0.14],target:[8.65,0.06,-0.04],up:[0,1,0],fov:36};
state.trackView=true;
state.showIceReader=false;
state.predDirty=true;
state.ensurePredictions();
state.setSkipCall('HACK POV',TEAM.GOLD,'READ GOLD 15 TRACK',10);
return;
}
state.deliverCurrentShot({
aimX:c.red16Aim.x,aimY:c.red16Aim.y,speed:c.red16Aim.speed,
turn:c.red16Aim.turn,scriptedTicks:c.red16OptTicks,
});
if (stage==='cover'){
while (state.shotTick<c.red16CoverTick&&state.phase==='sliding')state.update(1 / 120);
const act=state.stones.find((s)=>s.id===state.activeStoneId);
const sx=act?act.x:3.2,sy=act?act.y:-0.15;
state.hideLiveHint=false;
state.cameraOverride={pos:[sx-1.72,0.74,sy+0.44],target:[sx+5.2,0.04,-0.02],up:[0,1,0],fov:38};
state.skipCall.ttl=0;
return;
}
advanceUntilSettled(state,900);
state.brazierOpen=false;
state.skipCall.ttl=0;
state.cameraOverride={pos:[TEE_X-0.14,1.82,0.22],target:[TEE_X+0.04,0.04,0.02],up:[0,1,0],fov:32};
state.setSkipCall('RED +1 · 4–3',TEAM.CINNABAR,'Δ 1.8 cm MEASURE',10);
}
export function applyShotScenario(shotName,state,hud,renderer){
document.body.classList.add('shot-mode');
document.body.dataset.shot=shotName;
hud.closeMenu();
state.showIceReader=false;
replayEnd6To(shotName,state);
state.recapTimer=0;
if (renderer)renderer.camera={...state.cameraOverride};
hud.sync();
}
