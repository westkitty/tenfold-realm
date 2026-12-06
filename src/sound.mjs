import {R} from './world.mjs';
const chords=[[0,7,12],[0,3,10],[0,7,14],[0,3,7],[0,5,10],[0,2,9],[0,5,12],[0,4,9],[0,5,11],[0,7,16]];
const roots=[48,45,52,43,41,46,50,53,47,55];
const hz=n=>440*2**((n-69)/12);
export class Sound{
 ctx=null; next=0; beat=0;
 open(s){try{if(!this.ctx){let A=window.AudioContext||window.webkitAudioContext;this.ctx=new A();this.bus={};for(const k of ['music','amb','sfx']){let g=this.ctx.createGain();g.connect(this.ctx.destination);this.bus[k]=g;}const len=this.ctx.sampleRate*2,b=this.ctx.createBuffer(1,len,this.ctx.sampleRate);const d=b.getChannelData(0);let n=0;for(let i=0;i<len;i++){n=(n+.026*(Math.random()*2-1))*.979;d[i]=n*2;}const src=this.ctx.createBufferSource();src.buffer=b;src.loop=true;this.filter=this.ctx.createBiquadFilter();this.filter.type='lowpass';this.filter.frequency.value=420;src.connect(this.filter);this.filter.connect(this.bus.amb);src.start();}this.ctx.resume().catch(()=>{});this.vol(s)}catch{}}
 vol(s){if(!this.ctx)return;for(const k of ['music','amb','sfx'])this.bus[k].gain.setTargetAtTime(s[k]*(k==='amb'?.7:.55),this.ctx.currentTime,.065);}
 tone(f,d=.3,vol=.19,type='sine',delay=0,tag='sfx',end=0){if(!this.ctx)return;const t=this.ctx.currentTime+delay;const osc=this.ctx.createOscillator(),g=this.ctx.createGain();osc.type=type;osc.frequency.setValueAtTime(f,t);if(end)osc.frequency.exponentialRampToValueAtTime(Math.max(20,end),t+d);g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(Math.max(.001,vol),t+.033);g.gain.exponentialRampToValueAtTime(.0001,t+d);osc.connect(g);g.connect(this.bus[tag]);osc.start(t);osc.stop(t+d+.03);}
 event(k,index=0){if(k==='hit')this.tone(130,.22,.29,'triangle',0,'sfx',40);if(k==='step')this.tone([100,70,150,63,90,58,62,111,87,140][index]||70,.13,.10,'triangle',0,'sfx',36);if(k==='spell'){this.tone(240+index*92,.52,.19,'sine',0,'sfx',550+index*72);this.tone(510+index*55,.63,.06,'triangle',.055);}if(k==='coin'){this.tone(680,.16,.10);this.tone(977,.28,.09,'sine',.07);}if(k==='discovery'||k==='end')for(let n=0;n<5;n++)this.tone(hz(52+[0,7,12,16,24][n]),1.4,.15,'sine',n*.16);}
 tick(i,boss=false,ending=false){if(!this.ctx)return;const t=this.ctx.currentTime;if(t<this.next)return;const c=chords[i], n=this.beat++;this.filter.frequency.setTargetAtTime([340,680,920,270,520,150,735,570,460,180][i],t,.6);
 const tempo=boss?.32:ending?1.15:.64+(i%3)*.16;this.next=t+tempo;
 if(boss){this.tone(hz(36+c[n%3]),.29,.16,'triangle',0,'music',hz(28));if(n%4===0)this.tone(58,.4,.20,'sine',0,'music',28);}
 else if(n%13<10){const root=roots[i];if(n%4===0)this.tone(hz(root-12),3.8,.21,'sine',0,'music');if(n%2===0){this.tone(hz(root+c[n%3]+12),1.9,.14,i===0?'triangle':'sine',0,'music');}if(n%7===0)this.tone(hz(root+19),3.5,.09,'sine',.25,'music');}
 }
}
