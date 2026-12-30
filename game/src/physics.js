// SPDX-License-Identifier: MIT
// 120 Hz fixed-step curling physics, shared sweep ramp, collision spin transfer,
// side-effect-free planned-release prediction, and live sliding release projection.
import {
	PHYSICS_HZ,
	PHYSICS_DT,
	STONE_R,
	STONE_RESTITUTION,
	STOP_SPEED,
	SHEET_LEN_M,
	SHEET_HALF_W,
	HOG_LINE_X,
	BACK_LINE_X,
	RELEASE_X,
	clamp,
} from './constants.js';
export const BASE_DECEL=0.72;
export const BASE_CURL=0.265;
export function stepSweepIntensity(current,wantSweep,targetIntensity=0.95){
	if (!wantSweep)return 0;
	return Math.min(targetIntensity,current+PHYSICS_DT*12);
}
export function buildAiSweepPlan(sweepIntensity,sweepEndX=9.4,sweepStartX=1.4,carve=0,sweepMaxTicks=null){
	const intensity=clamp(sweepIntensity,0,1);
	return {
		mode: intensity > 0.05 ? 'ai' : 'none',
		intensity,
		startX:Math.max(RELEASE_X+0.2,sweepStartX),
		releaseX:sweepEndX,
		carve,
		maxTicks:sweepMaxTicks,
	};
}
export function stepPhysicsFrame(stones,ice,activeId,sweepState,modifiers,events,shotNum=0){
	const dt=PHYSICS_DT;
	const bandFriction=modifiers?.frictionMul??1.0;
	const bandCurl=modifiers?.curlMul??1.0;
	let anyMoving=false;
	for (let i=0;i<stones.length;i++){
		const s=stones[i];
		if (!s.inPlay)continue;
		const speed=Math.hypot(s.vx,s.vy);
		if (speed<STOP_SPEED){
			s.vx=0;
			s.vy=0;
			s.omega*=0.82;
			if (Math.abs(s.omega)<0.05)s.omega=0;
			continue;
		}
		anyMoving=true;
		const isShooter=s.id===activeId;
		const sweeping=isShooter&&sweepState?.active&&s.x>=RELEASE_X+0.2;
		const sweepPower=sweeping?clamp(sweepState.intensity??1.0,0,1.15):0;
		const carveBias=sweeping?clamp(sweepState.carve??0,-1,1):0;
		if (sweeping){
			ice.applySweep(s.x,s.y,s.vx,s.vy,sweepPower,carveBias,s.team,shotNum);
			s.wasSwept=true;
			s.sweptMeters+=speed*dt;
		}
		const sample=ice.sample(s.x,s.y);
		const dirX = s.vx / speed;
		const dirY = s.vy / speed;
		const rightX=-dirY;
		const rightY=dirX;
		const lowSpeedGrip = 1 + 0.24 / (speed + 0.55);
		const activeSweepBonus=sweeping?(1-0.14*sweepPower):1.0;
		const decel=BASE_DECEL*sample.frictionMul*bandFriction*activeSweepBonus*lowSpeedGrip;
		const spinSign=Math.abs(s.omega)>0.08?Math.sign(s.omega):0;
		const lateBreak=clamp(1.35-speed*0.19,0.35,1.32);
		const spinFactor = clamp(Math.abs(s.omega) / 2.2, 0.25, 1.25);
		const activeSweepStraight=sweeping?(1-0.26*sweepPower):1.0;
		let curlAcc=spinSign*BASE_CURL*sample.curlMul*bandCurl*lateBreak*spinFactor*activeSweepStraight;
		if (sweeping&&Math.abs(carveBias)>0.05){
			curlAcc+=carveBias*0.085*sweepPower;
		}
		const lateralAcc=curlAcc+sample.crown*0.075+sample.crackDeflect*0.24;
		const newSpeed=Math.max(0,speed-decel*dt);
		s.vx=dirX*newSpeed+rightX*lateralAcc*dt;
		s.vy=dirY*newSpeed+rightY*lateralAcc*dt;
		s.x+=s.vx*dt;
		s.y+=s.vy*dt;
		const omegaDecay=0.22*(0.7+sample.frost*0.5);
		s.omega*=Math.max(0,1-omegaDecay*dt);
		s.angle+=s.omega*dt;
		if (s.x>=HOG_LINE_X+STONE_R)s.crossedHog=true;
		if (Math.abs(s.y)+STONE_R>=SHEET_HALF_W-0.02){
			s.inPlay=false;
			s.vx=0;
			s.vy=0;
			events?.push({ type: 'out_sideboard', stoneId: s.id, team: s.team, x: s.x, y: s.y });
		}else if (s.x-STONE_R>=BACK_LINE_X||s.x>SHEET_LEN_M-0.05){
			s.inPlay=false;
			s.vx=0;
			s.vy=0;
			events?.push({ type: 'out_backline', stoneId: s.id, team: s.team, x: s.x, y: s.y });
		}
	}
	const minDist=STONE_R*2;
	for (let i=0;i<stones.length;i++){
		const a=stones[i];
		if (!a.inPlay)continue;
		for (let j=i+1;j<stones.length;j++){
			const b=stones[j];
			if (!b.inPlay)continue;
			const dx=b.x-a.x;
			const dy=b.y-a.y;
			const d2=dx*dx+dy*dy;
			if (d2>=minDist*minDist||d2<1e-9)continue;
			const d=Math.sqrt(d2);
			const nx = dx / d;
			const ny = dy / d;
			const overlap=minDist-d;
			a.x-=nx*overlap*0.505;
			a.y-=ny*overlap*0.505;
			b.x+=nx*overlap*0.505;
			b.y+=ny*overlap*0.505;
			const rvx=b.vx-a.vx;
			const rvy=b.vy-a.vy;
			const vn=rvx*nx+rvy*ny;
			if (vn>=0)continue;
			const jImpulse=-(1+STONE_RESTITUTION)*vn*0.5;
			a.vx-=jImpulse*nx;
			a.vy-=jImpulse*ny;
			b.vx+=jImpulse*nx;
			b.vy+=jImpulse*ny;
			const tx=-ny;
			const ty=nx;
			const vt=rvx*tx+rvy*ty;
			const tangImpulse=clamp(vt*0.09,-0.45,0.45);
			a.vx+=tangImpulse*tx;
			a.vy+=tangImpulse*ty;
			b.vx-=tangImpulse*tx;
			b.vy-=tangImpulse*ty;
			const spinSwap=(a.omega-b.omega)*0.22+vt*0.45;
			a.omega-=spinSwap;
			b.omega+=spinSwap;
			const impactSpeed=Math.abs(vn);
			const hitX=(a.x+b.x)*0.5;
			const hitY=(a.y+b.y)*0.5;
			const fractured=impactSpeed>=2.25;
			if (fractured){
				ice.addImpactCrack(hitX, hitY, clamp((impactSpeed - 1.8) / 2.6, 0.45, 1.4), a.id * 17 + b.id * 31);
			}
			events?.push({ type: 'collision', aId: a.id, bId: b.id, x: hitX, y: hitY, impactSpeed, fractured });
			anyMoving=true;
		}
	}
	return anyMoving;
}
export function predictShotTrajectory(existingStones,ice,shotSpec,modifiers,sweepPlan=false){
	const simIce=ice.cloneForSim();
	const simStones=existingStones
		.filter((s)=>s.inPlay)
		.map((s)=>({...s,vx:0,vy:0,omega:0}));
	const vel=buildDeliveryVelocity(shotSpec.aimX,shotSpec.aimY,shotSpec.speed);
	const shooter=createStone(999,shotSpec.team,RELEASE_X,0,vel.vx,vel.vy,shotSpec.turn);
	simStones.push(shooter);
	const plan = typeof sweepPlan === 'object' && sweepPlan !== null
		?sweepPlan
		: { mode: sweepPlan ? 'full' : 'none', intensity: 0.95, carve: 0 };
	const targetInt=plan.intensity??0.95;
	const carve=plan.carve??0;
	const startX=plan.startX??(RELEASE_X+0.2);
	const path=[{x:shooter.x,y:shooter.y}];
	const events=[];
	let firstHit=null;
	let releasePoint=null;
	let swInt=0;
	let wasSweeping=false;
	const maxSteps=PHYSICS_HZ*11;
	for (let step=0;step<maxSteps;step++){
		let wantSweep=false;
		if (shooter.inPlay&&shooter.x>=startX){
			if (plan.mode === 'full') wantSweep = true;
			else if (plan.mode === 'untilX') wantSweep = shooter.x < (plan.releaseX ?? 6.8);
			else if (plan.mode === 'untilTicks') wantSweep = step < (plan.releaseTicks ?? 0);
			else if (plan.mode === 'ai') {
				wantSweep=targetInt>0.05&&shooter.x<=(plan.releaseX??9.4)&&(plan.maxTicks==null||step<plan.maxTicks);
			}
		}
		if (wasSweeping&&!wantSweep&&!releasePoint){
			releasePoint={x:shooter.x,y:shooter.y};
		}
		wasSweeping=wantSweep;
		swInt=stepSweepIntensity(swInt,wantSweep,targetInt);
		const moving=stepPhysicsFrame(
			simStones,
			simIce,
			shooter.id,
			{active:wantSweep,intensity:swInt,carve},
			modifiers,
			events,
		);
		if (!firstHit){
			const hit = events.find((e) => e.type === 'collision');
			if (hit)firstHit={x:hit.x,y:hit.y,impactSpeed:hit.impactSpeed};
		}
		if (step%6===0&&shooter.inPlay)path.push({x:shooter.x,y:shooter.y});
		if (!moving)break;
	}
	if (shooter.inPlay)path.push({x:shooter.x,y:shooter.y});
	return {path,finalStone:shooter,finalStones:simStones,firstHit,releasePoint};
}
export function predictLiveRelease(existingStones,ice,activeId,modifiers){
	const simIce=ice.cloneForSim();
	const simStones=existingStones.filter((s)=>s.inPlay).map((s)=>({...s}));
	const shooter=simStones.find((s)=>s.id===activeId);
	if (!shooter||Math.hypot(shooter.vx,shooter.vy)<STOP_SPEED)return null;
	const path=[{x:shooter.x,y:shooter.y}];
	const events=[];
	let firstHit=null;
	const maxSteps=PHYSICS_HZ*8;
	for (let step=0;step<maxSteps;step++){
		const moving=stepPhysicsFrame(
			simStones,
			simIce,
			activeId,
			{active:false,intensity:0,carve:0},
			modifiers,
			events,
		);
		if (!firstHit){
			const hit = events.find((e) => e.type === 'collision');
			if (hit)firstHit={x:hit.x,y:hit.y,impactSpeed:hit.impactSpeed};
		}
		if (step%6===0&&shooter.inPlay)path.push({x:shooter.x,y:shooter.y});
		if (!moving)break;
	}
	if (shooter.inPlay)path.push({x:shooter.x,y:shooter.y});
	return {
		path,
		stopPos:{x:shooter.x,y:shooter.y},
		inPlay:shooter.inPlay,
		firstHit,
	};
}
export function predictLivePlanned(existingStones,ice,activeId,modifiers,sweepState,gateX,targetIntensity=0.95){
	const simIce=ice.cloneForSim();
	const simStones=existingStones.filter((s)=>s.inPlay).map((s)=>({...s}));
	const shooter=simStones.find((s)=>s.id===activeId);
	if (!shooter||Math.hypot(shooter.vx,shooter.vy)<STOP_SPEED)return null;
	let swInt=sweepState?.intensity??0;
	const carve=sweepState?.carve??0;
	let wasSweeping=Boolean(sweepState?.active);
	let releasePoint=null;
	const path=[{x:shooter.x,y:shooter.y}];
	const events=[];
	let firstHit=null;
	const maxSteps=PHYSICS_HZ*8;
	for (let step=0;step<maxSteps;step++){
		const want=shooter.inPlay&&shooter.x>=RELEASE_X+0.2&&shooter.x<gateX;
		if (wasSweeping&&!want&&!releasePoint)releasePoint={x:shooter.x,y:shooter.y};
		wasSweeping=want;
		swInt=stepSweepIntensity(swInt,want,want?targetIntensity:0);
		const moving=stepPhysicsFrame(simStones,simIce,activeId,{active:want,intensity:swInt,carve},modifiers,events);
		if (!firstHit){
			const hit = events.find((e) => e.type === 'collision');
			if (hit)firstHit={x:hit.x,y:hit.y,impactSpeed:hit.impactSpeed};
		}
		if (step%6===0&&shooter.inPlay)path.push({x:shooter.x,y:shooter.y});
		if (!moving)break;
	}
	if (shooter.inPlay)path.push({x:shooter.x,y:shooter.y});
	return {path,stopPos:{x:shooter.x,y:shooter.y},inPlay:shooter.inPlay,firstHit,releasePoint};
}
export function createStone(id,team,x,y,vx=0,vy=0,spin=1.0){
	return {
		id,
		team,
		x,
		y,
		vx,
		vy,
		angle:0,
		omega:spin*2.4,
		turn:spin>=0?1:-1,
		active:true,
		inPlay:true,
		crossedHog:x>=HOG_LINE_X+STONE_R,
		wasSwept:false,
		sweptMeters:0,
	};
}
export function buildDeliveryVelocity(aimX,aimY,speed){
	const dx=Math.max(1.2,aimX-RELEASE_X);
	const dy=aimY;
	const len=Math.hypot(dx,dy);
	return { vx: (dx / len) * speed, vy: (dy / len) * speed };
}
