// SPDX-License-Identifier: MIT
// Compact scoreboard, TRACK banner, frozen telemetry, Brazier card & mode menu.
import {TEAM,FGZ_ROCK_LIMIT,STONES_PER_TEAM,clamp}from './constants.js';
import {CAMPAIGN_CHAPTERS,RIVAL_SKIPS,getTeamDisplayName}from './campaign.js';
import {TACTICAL_SCENARIOS}from './scenarios.js';
import {evaluateHouseStandings}from './rules.js';
import {inferShotIntent}from './matchState.js';
const $=(id)=>document.getElementById(id);
export class HudController{
constructor(state,audio){
this.state=state;this.audio=audio;this.activeTab='scenarios';this.pickedChoiceId=null;this.choiceEnd=null;this.menuOpen=false;
this.touch=window.matchMedia('(pointer: coarse)').matches;this._wire();
}
_wire(){
$('btn-menu').onclick=()=>this.openMenu();$('btn-close-menu').onclick=()=>this.closeMenu();
$('btn-cam').onclick=()=>{this.state.cycleCameraMode();this.sync();};
$('btn-speed').onclick=()=>{this.state.toggleFastForward();this.sync();};
$('btn-ice-view').onclick=()=>{this.state.cycleIceView();this.sync();};
$('btn-audio').onclick=()=>{this.audio.unlock();this.audio.setEnabled(!this.audio.enabled);this.sync();};
$('btn-turn-cw').onclick=()=>{this.audio.unlock();this.state.setTurn(1);this.sync();};
$('btn-turn-ccw').onclick=()=>{this.audio.unlock();this.state.setTurn(-1);this.sync();};
$('weight-slider').oninput=(e)=>{this.state.setWeightSpeed(Number(e.target.value));this.sync();};
$('weight-presets').querySelectorAll('.wt-btn').forEach((b)=>{b.onclick=()=>{this.audio.unlock();this.state.setWeightPreset(b.dataset.weight);this.sync();};});
$('btn-deliver').onclick=()=>{this.audio.unlock();this.state.deliverCurrentShot();this.sync();};
$('btn-brazier-next').onclick=()=>this.confirmContinue();$('btn-measure-next').onclick=()=>this.confirmContinue();
$('btn-brazier-toggle').onclick=()=>{this.state.brazierOpen=!this.state.brazierOpen;this.sync();};
$('btn-retry-16').onclick=()=>{this.audio.unlock();this.state.retryStone16Checkpoint();this.sync();};
$('mode-overlay').addEventListener('pointerdown',(e)=>{if(e.target===$('mode-overlay'))e.stopPropagation();});
$('mode-overlay').addEventListener('click',(e)=>{if(e.target===$('mode-overlay')){e.stopPropagation();this.closeMenu();}});
document.querySelectorAll('.tab-btn').forEach((tab)=>{tab.onclick=()=>{document.querySelectorAll('.tab-btn').forEach((t)=>t.classList.remove('active'));tab.classList.add('active');this.activeTab=tab.dataset.tab;this._renderMenu();};});
}
confirmContinue(){
this.audio.unlock();const st=this.state;if(st.phase!=='end_measure'&&st.phase!=='match_over')return;
if(st.phase==='match_over'&&st.mode==='campaign'){
const choices=CAMPAIGN_CHAPTERS[st.chapterIndex]?.brazierChoices;
if(choices?.length&&st.totalScore(TEAM.CINNABAR)>st.totalScore(TEAM.GOLD))st.applyBrazierChoice(this.choiceEnd===st.lastEndSummary?this.pickedChoiceId:choices[0].id);
this.pickedChoiceId=null;this.choiceEnd=null;
}
st.proceedAfterEnd();this.sync();
}
openMenu(){this.menuOpen=true;this.onClearInput?.();this.audio.updateMotion(0,0.7,0,0);this._renderMenu();$('mode-overlay').classList.remove('hidden');}
closeMenu(){this.menuOpen=false;$('mode-overlay').classList.add('hidden');}
_renderMenu(){
const body=$('mode-body');body.innerHTML='';const grid=document.createElement('div');grid.className='card-list';
const addCard=(img,title,desc,fn)=>{const c=document.createElement('button');c.type='button';c.className='select-card';c.innerHTML=`<img src="${img}" alt="" /><div><h3>${title}</h3><p>${desc}</p></div>`;c.onclick=()=>{this.audio.unlock();fn();this.closeMenu();this.sync();};grid.appendChild(c);};
if(this.activeTab==='campaign')for(const ch of CAMPAIGN_CHAPTERS)addCard(RIVAL_SKIPS[ch.rivalId].portrait,`${ch.code} · ${ch.title} (${ch.ends}E)`,`vs. ${RIVAL_SKIPS[ch.rivalId].name} — ${ch.storyIntro}`,()=>this.state.selectCampaignChapter(ch.index));
else if(this.activeTab==='scenarios')for(const sc of TACTICAL_SCENARIOS)addCard(RIVAL_SKIPS[sc.rivalId].portrait,`${sc.title} · [${sc.tag}]`,sc.desc,()=>this.state.startScenario(sc.id));
else{
addCard(RIVAL_SKIPS.shen.portrait,'4E vs. Old Master Shen','Guard-heavy classic curling',()=>this.state.startQuickMatch('shen',4,false));
addCard(RIVAL_SKIPS.lin.portrait,'4E vs. Lin Yao','Swept seams & steals',()=>this.state.startQuickMatch('lin',4,false));
addCard(RIVAL_SKIPS.su.portrait,'6E vs. Lady Su','Grandmaster bonspiel',()=>this.state.startQuickMatch('su',6,false));
addCard('./assets/portrait_player.png','2P Pass & Play (4E)','Local Red vs. Gold duel',()=>this.state.startQuickMatch('su',4,true));
}
body.appendChild(grid);
}
_pips(el,team,rem,inPlay){let h='';for(let i=0;i<STONES_PER_TEAM;i++)h+=`<span class="rack-pip ${i<rem?team:(inPlay&&i===rem?`${team}in-play`:'spent')}"></span>`;el.innerHTML=h;}
sync(){
const st=this.state,hide=!st.showHud,done=st.phase==='match_over';
$('scoreboard-bar').classList.toggle('hidden',hide);
$('control-dock').classList.toggle('hidden',hide||st.phase==='end_measure'||done);
$('name-cinnabar').textContent=getTeamDisplayName(TEAM.CINNABAR,st);$('name-gold').textContent=getTeamDisplayName(TEAM.GOLD,st);
$('score-cinnabar').textContent=String(st.totalScore(TEAM.CINNABAR));$('score-gold').textContent=String(st.totalScore(TEAM.GOLD));
if(st.rival?.portrait)$('portrait-gold').src=st.rival.portrait;
for(const side of [TEAM.CINNABAR,TEAM.GOLD]){
$(`badge-${side}`).classList.toggle('active-turn',!done&&st.phase!=='end_measure'&&st.currentTurn===side);
const pin=$(`hammer-${side}`);pin.classList.toggle('hidden',done||st.hammer!==side);pin.textContent=st.phase==='end_measure'?'NEXT HAMMER':'⚒ HAMMER';
}
this._pips($('stones-cinnabar'),'cinnabar',st.stonesRemaining(TEAM.CINNABAR),st.phase==='sliding'&&st.currentTurn===TEAM.CINNABAR);
this._pips($('stones-gold'),'gold',st.stonesRemaining(TEAM.GOLD),st.phase==='sliding'&&st.currentTurn===TEAM.GOLD);
const ctxTxt=st.mode==='campaign'?`${CAMPAIGN_CHAPTERS[st.chapterIndex].code} · ${CAMPAIGN_CHAPTERS[st.chapterIndex].title.toUpperCase()}`:st.mode==='scenario'?(TACTICAL_SCENARIOS.find((x)=>x.id===st.scenarioId)?.tag||'SCENARIO'):(st.mode==='pvp'?'2P LOCAL':'MATCH');
const isLastRed=st.scenarioId==='last_freeze_track'&&st.stonesThrownInEnd>=15&&st.currentTurn===TEAM.CINNABAR;
$('match-context').textContent=done?(st.lastEndSummary?.isMidEndScenario?'PUZZLE':'FINAL'):isLastRed?'LAST STONE':ctxTxt;
const dEnd=st.currentEnd;$('end-pill').textContent=dEnd>st.totalEnds?`EE ${dEnd}`:`END ${Math.max(1,dEnd)}/${st.totalEnds}`;
const fgz=Math.max(0,FGZ_ROCK_LIMIT-st.stonesThrownInEnd),sTag=st.phase==='end_measure'||done?'FINAL':`S${Math.min(16,st.stonesThrownInEnd+(st.phase==='sliding'?0:1))}`;
$('fgz-pill').textContent=fgz>0&&!done?`${sTag} · FGZ ${fgz}`:`${sTag} · OPEN`;$('fgz-pill').classList.toggle('off',fgz===0||done);
const cols=Math.max(st.totalEnds,st.scores.cinnabar.length);let hh='<th></th>',rh='<td class="lbl-cinnabar">R</td>',gh='<td class="lbl-gold">G</td>';
for(let e=1;e<=cols;e++){hh+=`<th>${e>st.totalEnds?'EE':e}</th>`;const cls=e===st.currentEnd&&!done?' class="active-end"':'';rh+=`<td${cls}>${st.scores.cinnabar[e-1]??'·'}</td>`;gh+=`<td${cls}>${st.scores.gold[e-1]??'·'}</td>`;}
$('grid-head').innerHTML=hh;$('row-cinnabar').innerHTML=rh;$('row-gold').innerHTML=gh;
$('btn-cam').textContent=`CAM:${st.cameraMode.toUpperCase()}`;
const spdBtn=$('btn-speed');spdBtn.classList.toggle('active',st.fastForward||st.holdFast);spdBtn.textContent=st.fastForward||st.holdFast?'2.5×':'1× SPD';
const iceBtn=$('btn-ice-view');iceBtn.classList.toggle('active',st.showIceReader||st.trackView);iceBtn.textContent=st.canCompare()&&!st.showIceReader?'TRACK':'ICE';
iceBtn.title=st.canCompare()?'Tab cycles Gold’s track, ice contours and standard aim':'Tab shows ice contours';
$('btn-audio').textContent=this.audio.enabled?'SFX':'MUTE';
const sc=$('skip-call-banner');sc.classList.toggle('hidden',!st.trackView&&!(st.skipCall.ttl>0&&st.skipCall.text));
if(st.trackView){$('skip-call-speaker').textContent='GOLD 15 TRACK';$('skip-call-speaker').classList.add('gold');$('skip-call-text').textContent='→ RED 16';}
else if(st.skipCall.ttl>0&&st.skipCall.text){$('skip-call-speaker').textContent=st.skipCall.speaker;$('skip-call-speaker').classList.toggle('gold',st.skipCall.team===TEAM.GOLD);$('skip-call-text').textContent=this.touch?st.skipCall.text.replace('Hold SPACE','Hold the ice').replace('Press Enter','Tap DELIVER'):st.skipCall.text;}
const rt=$('rule-toast');rt.classList.toggle('hidden',!(st.ruleToast.ttl>0&&st.ruleToast.text));if(st.ruleToast.ttl>0&&st.ruleToast.text)rt.textContent=st.ruleToast.text;
const live=st.phase==='sliding'&&st.lastDelivery?st.lastDelivery:null,turn=live?.turn??st.aim.turn;
$('btn-turn-cw').classList.toggle('active',turn>0);$('btn-turn-ccw').classList.toggle('active',turn<0);
const spd=live?live.speed:st.aim.speed,intent=live?live.intent:inferShotIntent(st.aim.speed,st.aim.x);
$('weight-readout').textContent=`${intent} · ${spd.toFixed(2)} m/s`;$('weight-slider').value=spd.toFixed(2);
const preset=intent.toLowerCase();$('weight-presets').querySelectorAll('.wt-btn').forEach((b)=>b.classList.toggle('active',b.dataset.weight===preset));
const gate=st.aiPlan?(st.aiPlan.sweepIntensity>0.05?st.aiPlan.sweepEndX:null):st.aim.releaseX;$('release-val').textContent=Number.isFinite(gate)?`${gate.toFixed(2)} m`:'—';
$('btn-deliver').disabled=st.phase!=='aim';$('btn-deliver').textContent=st.phase==='sliding'?'IN PLAY':st.phase==='ai_think'?'RIVAL…':'DELIVER';
const act=st.stones.find((s)=>s.id===st.activeStoneId&&s.inPlay),swHint=this.touch?'HOLD ICE TO SWEEP':'SPACE: SWEEP',stam=Math.round(clamp((st.sweep.stamina??1)*100,0,100));
const dlt=st.phase==='aim'?st.getSweepDelta():null;
if(st.phase==='sliding'&&act){
const tired=stam<=0&&st.sweep.scriptedTicks==null;
$('sweep-label').textContent=tired?'FATIGUED (30%)':st.sweep.active?'SWEEPING':swHint;
$('sweep-value').textContent=`${stam}% STAM · F${Math.round(st.ice.sample(act.x,act.y).frost*100)}`;
$('sweep-fill').style.width=`${Math.max(4,stam)}%`;
}else if(dlt){
$('sweep-label').textContent='SWEEP GAIN (2.4s CAP)';
$('sweep-value').textContent=`+${Math.max(0,dlt.dxM).toFixed(2)}m · -${dlt.dyCm.toFixed(0)}cm curl`;
$('sweep-fill').style.width=`${stam}%`;
}else{
$('sweep-label').textContent=swHint;$('sweep-value').textContent=`${stam}% STAM`;$('sweep-fill').style.width=`${stam}%`;
}
const goal=st.getShotGoal(),gp=$('shot-goal-pill'),lg=$('line-legend');
gp.classList.toggle('hidden',hide||done||st.phase==='end_measure');
if(lg){lg.classList.toggle('hidden',hide||st.phase!=='aim');$('lg-bare')?.classList.toggle('hidden',!st.trackView);}
$('goal-tag').textContent=goal.tag;$('goal-text').textContent=goal.text;
const ah=$('action-hint'),isAiTurn=st.mode!=='pvp'&&st.currentTurn===TEAM.GOLD;
ah.classList.toggle('hidden',hide||done||st.phase==='end_measure');
if(st.recapTimer>0)ah.textContent=`OVERHEAD RECAP · ${st.lastShotRecap} · SPACE next`;
else if(st.phase==='aim')ah.textContent=`Drag ice to aim · Q/E spin · 1–5 Guard/Draw/Tap/Hit/Peel · SPACE throw · C cam · T trails:${st.showTrails?'ON':'OFF'}`;
else if(st.phase==='sliding'&&isAiTurn)ah.textContent='Rival stone… Hold SPACE or F to 4× fast-forward (auto-slows on collision)';
else if(st.phase==='sliding')ah.textContent='Hold SPACE to sweep (straighter + farther · 2.4s stamina) · Release to curl · Hold F 2.5×';
else ah.textContent='Rival reading the sheet… Hold F to speed up';
const h=evaluateHouseStandings(st.stones);$('tele-shot').textContent=h.isTieMeasure?'DEAD TIE':h.shotTeam?`${h.shotTeam===TEAM.CINNABAR?'RED':'GLD'} ${h.points} (${h.scoringStones[0].distCm.toFixed(0)}cm)`:'OPEN';
const pl=$('pip-lead'),pf=$('pip-foot');
if(pl)pl.textContent=h.isTieMeasure?'TIE':h.shotTeam?`${h.shotTeam===TEAM.CINNABAR?'RED':'GLD'} +${h.points}`:'OPEN';
if(pf){
const top=h.allHouse.slice(0,2).map((e,i)=>`#${i+1} ${e.team===TEAM.CINNABAR?'R':'G'} ${e.distCm.toFixed(0)}cm`).join(' · ');
pf.textContent=top||'No stones in house';
}
this._syncMeasure();
}
_syncMeasure(){
const st=this.state,show=st.phase==='end_measure'||st.phase==='match_over';
$('measure-strip').classList.toggle('hidden',!show);$('brazier-card').classList.toggle('hidden',!(show&&st.brazierOpen));
if(!show||!st.lastEndSummary)return;
const sum=st.lastEndSummary,over=st.phase==='match_over',rTot=st.totalScore(TEAM.CINNABAR),gTot=st.totalScore(TEAM.GOLD);
const who=sum.shotTeam===TEAM.CINNABAR?'RED':sum.shotTeam===TEAM.GOLD?'GOLD':'BLANK',ham=sum.nextHammer===TEAM.CINNABAR?'RED':'GOLD';
if(st.mode==='scenario'&&st.scenarioResult)$('measure-text').textContent=`${st.scenarioResult.passed?'PASS':'MISS'} · ${st.scenarioResult.title} — ${st.scenarioResult.detail}`;
else if(over){const lbl=rTot>gTot?`FINAL WIN ${rTot}–${gTot}`:rTot<gTot?`FINAL ${rTot}–${gTot}`:`FINAL DRAW ${rTot}–${gTot}`;$('measure-text').textContent=sum.secondTeamStone?`${lbl} · Δ ${sum.gapCm.toFixed(1)} cm`:lbl;}
else if(sum.isExtraEndNext)$('measure-text').textContent=`TIED ${rTot}–${gTot} · EXTRA END NEXT · HAMMER: ${ham}`;
else $('measure-text').textContent=sum.isTieMeasure?`DEAD TIE · BLANK · HAMMER: ${ham}`:`END ${sum.end}: ${who} +${sum.points} (${sum.outcomeType.toUpperCase()}) · HAMMER: ${ham}`;
$('btn-retry-16').classList.toggle('hidden',!st.trackCheckpoint);$('btn-brazier-toggle').classList.toggle('hidden',st.mode!=='campaign');
let nextLbl=sum.isExtraEndNext?'EXTRA END':`END ${st.currentEnd+1}`;
if(over&&st.mode==='campaign')nextLbl=rTot<=gTot?'RETRY CHAPTER':st.chapterIndex<CAMPAIGN_CHAPTERS.length-1?'NEXT CHAPTER':'REPLAY FINAL';
else if(over)nextLbl=st.mode==='scenario'?'NEXT SCENARIO':'PLAY AGAIN';
$('btn-measure-next').textContent=nextLbl;if(!st.brazierOpen)return;
const ch=CAMPAIGN_CHAPTERS[st.chapterIndex];$('brazier-portrait').src=st.rival?.portrait||'./assets/portrait_su.png';
$('brazier-kicker').textContent=over?'THE BRAZIER · MATCH COMPLETE':`END ${sum.end} SUMMARY`;
$('brazier-title').textContent=over?(rTot>gTot?`Victory ${rTot}–${gTot}`:`Final ${rTot}–${gTot}`):(sum.points===0?'Blank End':`${who} +${sum.points}`);
const quote=over
?(rTot>gTot?st.rival.calls.endLose:rTot<gTot?st.rival.calls.endWin:'An even sheet — honors shared by lantern light.')
:(sum.points===0||!sum.shotTeam?'Blank end — the hammer holds and the frost waits.':sum.shotTeam===TEAM.CINNABAR?st.rival.calls.endLose:st.rival.calls.endWin);
$('brazier-quote').textContent=`"${quote}"`;$('brazier-measure').textContent=over?`FINAL ${rTot}–${gTot}`:`HAMMER NEXT END: ${ham}`;
const choices=over&&st.mode==='campaign'&&rTot>gTot?(ch.brazierChoices||[]):[],bc=$('brazier-choices');
if(choices.length>0&&this.choiceEnd!==sum){
this.choiceEnd=sum;this.pickedChoiceId=choices[0].id;bc.innerHTML='';
for(const c of choices){
const b=document.createElement('button');b.type='button';
b.className=`choice-btn${c.id===this.pickedChoiceId?' picked':''}`;
b.innerHTML=`<span class="choice-title">${c.title}</span><span class="choice-desc">${c.desc}</span>`;
b.onclick=()=>{this.pickedChoiceId=c.id;bc.querySelectorAll('.choice-btn').forEach((x)=>x.classList.remove('picked'));b.classList.add('picked');};
bc.appendChild(b);
}
bc.classList.remove('hidden');
}else if(choices.length===0)bc.classList.add('hidden');
$('btn-brazier-next').textContent=nextLbl;
}
}
