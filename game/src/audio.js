// SPDX-License-Identifier: MIT
// Procedural Web Audio: granite rumble, broom sweep hiss, collisions, fracture & end bell.
import {clamp}from './constants.js';
export class CurlingAudio{
constructor(){
this.ctx=null;this.enabled=true;this.unlocked=false;
this.roarGain=null;this.roarFilter=null;this.sweepGain=null;this.sweepFilter=null;
}
unlock(){
if(!this.enabled)return;
if(this.unlocked){
if(this.ctx&&this.ctx.state==='suspended')this.ctx.resume().catch(()=>{});
return;
}
const AC=window.AudioContext||window.webkitAudioContext;
if(!AC)return;
try{
this.ctx=new AC();
this.unlocked=true;
this._initLoops();
if(this.ctx.state==='suspended')this.ctx.resume().catch(()=>{});
}catch {this.unlocked=false;}
}
_noise(sec=2){
const len=Math.floor(this.ctx.sampleRate*sec),buf=this.ctx.createBuffer(1,len,this.ctx.sampleRate),d=buf.getChannelData(0);
let last=0;
for(let i=0;i<len;i++){const w=Math.random()*2-1;last=(last+.08*w)/ 1.08;d[i]=last*2.4+w*.25;}
return buf;
}
_initLoops(){
const buf=this._noise(2.5);
const rs=this.ctx.createBufferSource();rs.buffer=buf;rs.loop=true;
this.roarFilter=this.ctx.createBiquadFilter();this.roarFilter.type='bandpass';this.roarFilter.frequency.value=145;this.roarFilter.Q.value=1.6;
this.roarGain=this.ctx.createGain();this.roarGain.gain.value=.0001;
rs.connect(this.roarFilter).connect(this.roarGain).connect(this.ctx.destination);rs.start();
const ss=this.ctx.createBufferSource();ss.buffer=buf;ss.loop=true;
this.sweepFilter=this.ctx.createBiquadFilter();this.sweepFilter.type='highpass';this.sweepFilter.frequency.value=1850;
this.sweepGain=this.ctx.createGain();this.sweepGain.gain.value=.0001;
ss.connect(this.sweepFilter).connect(this.sweepGain).connect(this.ctx.destination);ss.start();
}
setEnabled(flag){
this.enabled=Boolean(flag);
if(!this.enabled&&this.ctx&&this.roarGain&&this.sweepGain){
const t=this.ctx.currentTime;
this.roarGain.gain.setTargetAtTime(.0001,t,.05);this.sweepGain.gain.setTargetAtTime(.0001,t,.05);
}else if(this.enabled&&this.ctx&&this.ctx.state==='suspended'){
this.ctx.resume().catch(()=>{});
}
}
updateMotion(maxSpd,frost,swInt,swPhase){
if(!this.enabled||!this.unlocked||!this.ctx||!this.roarGain||this.ctx.state==='suspended')return;
const t=this.ctx.currentTime;
const rv=maxSpd>.05?clamp((maxSpd / 5.5)*(.09+frost*.14),0,.24):.0001;
this.roarGain.gain.setTargetAtTime(rv,t,.04);
this.roarFilter.frequency.setTargetAtTime(95+clamp(maxSpd*42,0,260)+frost*75,t,.05);
const pulse=.55+.45*Math.abs(Math.sin(swPhase*11));
this.sweepGain.gain.setTargetAtTime(swInt>.05&&maxSpd>.08?clamp(swInt*.13*pulse,0,.16):.0001,t,.03);
this.sweepFilter.frequency.setTargetAtTime(1600+pulse*900,t,.04);
}
playRelease(){
if(!this.enabled||!this.unlocked||!this.ctx)return;
const t=this.ctx.currentTime,o=this.ctx.createOscillator(),g=this.ctx.createGain();
o.type='triangle';o.frequency.setValueAtTime(150,t);o.frequency.exponentialRampToValueAtTime(84,t+0.14);
g.gain.setValueAtTime(.11,t);g.gain.exponentialRampToValueAtTime(.001,t+.16);
o.connect(g).connect(this.ctx.destination);o.start(t);o.stop(t+.17);
}
playGraniteHit(spd,frac=false){
if(!this.enabled||!this.unlocked||!this.ctx)return;
const t=this.ctx.currentTime,amp=clamp(spd / 5.2,.16,1);
[920,1680,2740].forEach((f,i)=>{
const o=this.ctx.createOscillator(),g=this.ctx.createGain();
o.type=i?'sine':'triangle';o.frequency.setValueAtTime(f*(0.96+amp*0.08),t);o.frequency.exponentialRampToValueAtTime(f*0.72,t+0.085);
g.gain.setValueAtTime((.22 /(i+1))*amp,t);g.gain.exponentialRampToValueAtTime(.0008,t+.095);
o.connect(g).connect(this.ctx.destination);o.start(t);o.stop(t+.10);
});
if(frac){
const o=this.ctx.createOscillator(),g=this.ctx.createGain();
o.type='sawtooth';o.frequency.setValueAtTime(3400,t+0.015);o.frequency.exponentialRampToValueAtTime(420,t+0.28);
g.gain.setValueAtTime(.08*amp,t+.015);g.gain.exponentialRampToValueAtTime(.0008,t+.30);
o.connect(g).connect(this.ctx.destination);o.start(t+.015);o.stop(t+.32);
}
}
playEndBell(won){
if(!this.enabled||!this.unlocked||!this.ctx)return;
const t=this.ctx.currentTime;
(won?[523.25,659.25,783.99]:[440,392]).forEach((f,i)=>{
const at=t+i*.11,o=this.ctx.createOscillator(),g=this.ctx.createGain();
o.type='sine';o.frequency.setValueAtTime(f,at);
g.gain.setValueAtTime(.11,at);g.gain.exponentialRampToValueAtTime(.0008,at+.55);
o.connect(g).connect(this.ctx.destination);o.start(at);o.stop(at+.58);
});
}
}
