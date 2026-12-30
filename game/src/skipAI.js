// SPDX-License-Identifier: MIT
// Personality-driven Skip AI: simulates real candidate draws, guards, freezes, come-arounds,
// and take-outs on the identical physics kernel, respecting 5-Rock FGZ and hammer tactics.
import {
	TEE_X,
	HOUSE_R12,
	HOUSE_R4,
	STONE_R,
	TEAM,
	FGZ_ROCK_LIMIT,
	clamp,
	distToButton,
} from './constants.js';
import { predictShotTrajectory, buildAiSweepPlan } from './physics.js';
import { evaluateHouseStandings, isInHouse, isInFreeGuardZone, captureFgzSnapshot, enforcePostShotRules } from './rules.js';
function scoreBoardPosition(stones,aiTeam,hasHammer,stonesLeftAfter,fgzViolation){
	if (fgzViolation)return -999;
	const opp=aiTeam===TEAM.CINNABAR?TEAM.GOLD:TEAM.CINNABAR;
	const st=evaluateHouseStandings(stones);
	let score=0;
	if (st.shotTeam===aiTeam){
		score+=36+st.points*28;
		score+=clamp(22-st.scoringStones[0].centerDistM*12,0,22);
	}else if (st.shotTeam===opp){
		score-=38+st.points*28;
	}else {
		score+=hasHammer&&stonesLeftAfter<=2?12:-4;
	}
	for (const s of stones){
		if (!s.inPlay)continue;
		const d=distToButton(s);
		if (isInHouse(s)){
			const val=clamp(14-d*6,2,14);
			score+=s.team===aiTeam?val:-val*1.05;
		}else if (isInFreeGuardZone(s)&&stonesLeftAfter>=4){
			const centerBonus = clamp(1 - Math.abs(s.y) / 1.1, 0, 1);
			const guardVal=hasHammer?(1-centerBonus)*5.5:(2.5+centerBonus*6.5);
			score+=s.team===aiTeam?guardVal:-guardVal*0.6;
		}
	}
	return score;
}
export function chooseSkipShot(matchState,seed=1){
	const aiTeam=matchState.currentTurn;
	const oppTeam=aiTeam===TEAM.CINNABAR?TEAM.GOLD:TEAM.CINNABAR;
	const style=matchState.rival?.aiStyle||{
		difficulty:0.78,
		guardBias:1.0,
		takeoutBias:1.0,
		freezeBias:1.0,
		sweepPrecision:0.82,
		aimJitter:0.032,
		speedJitter:0.036,
	};
	const stones=matchState.stones.filter((s)=>s.inPlay);
	const fgzActive=matchState.stonesThrownInEnd<FGZ_ROCK_LIMIT;
	const hasHammer=matchState.hammer===aiTeam;
	const stonesLeftAfter=15-matchState.stonesThrownInEnd;
	const houseNow=evaluateHouseStandings(stones);
	const candidates=[];
	const pushCand=(intent,aimX,aimY,speed,turn,sweepPlan=0)=>{
		candidates.push({
			intent,
			aimX:clamp(aimX,6.2,11.1),
			aimY:clamp(aimY,-1.75,1.75),
			speed:clamp(speed,2.90,6.00),
			turn,
			sweepPlan,
		});
	};
	for (const turn of [1,-1]){
		const offset=turn===1?-0.44:0.44;
		pushCand('draw', TEE_X, offset, 3.58, turn, 0.25);
		pushCand('draw', TEE_X, offset * 0.75, 3.62, turn, 0.65);
		pushCand('draw', TEE_X, offset * 1.45, 3.64, turn, 0.20);
		pushCand('draw', TEE_X - 0.35, offset + (turn === 1 ? -0.22 : 0.22), 3.48, turn, 0.30);
		if (stonesLeftAfter<=6&&matchState.ice.brushTrails.length>0){
			candidates.push({
				intent: 'draw',
				aimX:TEE_X,
				aimY:clamp(offset*1.65,-1.75,1.75),
				speed:3.16,
				turn,
				sweepPlan:0.9,
				sweepEndX:5.2,
			});
		}
	}
	if (stonesLeftAfter>=5){
		const guardY=hasHammer?(seed%2===0?-0.82:0.82):0.0;
		for (const turn of [1,-1]){
			pushCand('guard', 7.45, guardY - turn * 0.34, 3.14, turn, 0.15);
		}
	}
	const oppHouse=stones
		.filter((s)=>s.team===oppTeam&&isInHouse(s))
		.sort((a,b)=>distToButton(a)-distToButton(b))
		.slice(0,3);
	for (const target of oppHouse){
		for (const turn of [1,-1]){
			const lead=-turn*0.22;
			pushCand('takeout', target.x, target.y + lead, 4.96, turn, 0.35);
			pushCand('takeout', target.x, target.y + lead * 0.72, 5.78, turn, 0.20);
			pushCand('freeze', target.x - STONE_R * 2.1, target.y - turn * 0.42, 3.54, turn, 0.55);
		}
	}
	if (!fgzActive){
		const oppGuards=stones.filter((s)=>s.team===oppTeam&&isInFreeGuardZone(s)).slice(0,2);
		for (const g of oppGuards){
			pushCand('takeout', g.x, g.y - 0.16, 5.65, 1, 0.2);
			pushCand('takeout', g.x, g.y + 0.16, 5.65, -1, 0.2);
		}
	}
	const fgzSnap=captureFgzSnapshot(matchState.stones,aiTeam,matchState.stonesThrownInEnd);
	let best=null;
	let bestScore=-Infinity;
	for (let i=0;i<candidates.length;i++){
		const c=candidates[i];
		const sweepIntensity=clamp(c.sweepPlan*style.sweepPrecision,0,0.95);
		const sweepEndX=c.sweepEndX??(TEE_X-0.25);
		const sweepStartX=c.sweepStartX??1.4;
		const plan=buildAiSweepPlan(sweepIntensity,sweepEndX,sweepStartX,0);
		const sim=predictShotTrajectory(
			stones,
			matchState.ice,
			{aimX:c.aimX,aimY:c.aimY,speed:c.speed,turn:c.turn,team:aiTeam},
			matchState.modifiersForTeam(aiTeam),
			plan,
		);
		const ruleRes=enforcePostShotRules(sim.finalStones,sim.finalStone.id,fgzSnap);
		let val=scoreBoardPosition(sim.finalStones,aiTeam,hasHammer,stonesLeftAfter,ruleRes.fgzViolation);
		if (c.intent === 'guard') val += (style.guardBias - 1) * 18;
		if (c.intent === 'takeout') val += (style.takeoutBias - 1) * 20;
		if (c.intent === 'freeze') val += (style.freezeBias - 1) * 16;
		if (houseNow.shotTeam === oppTeam && c.intent === 'takeout' && sim.firstHit) {
			val+=10*style.takeoutBias;
		}
		if (val>bestScore){
			bestScore=val;
			best=c;
		}
	}
	let h=(Math.imul(seed+matchState.stonesThrownInEnd*37+matchState.currentEnd*113,1664525)+1013904223)>>>0;
	const r1 = (h / 4294967295) * 2 - 1;
	h=(Math.imul(h,1664525)+1013904223)>>>0;
	const r2 = (h / 4294967295) * 2 - 1;
	const chosen = best || { intent: 'draw', aimX: TEE_X, aimY: -0.42, speed: 3.58, turn: 1, sweepPlan: 0.3 };
	return {
		intent:chosen.intent,
		aimX:chosen.aimX,
		aimY:clamp(chosen.aimY+r1*style.aimJitter,-1.85,1.85),
		speed:clamp(chosen.speed+r2*style.speedJitter,2.95,6.00),
		turn:chosen.turn,
		sweepIntensity:clamp(chosen.sweepPlan*style.sweepPrecision,0,0.95),
		sweepEndX:chosen.sweepEndX??(TEE_X-0.25),
	};
}
