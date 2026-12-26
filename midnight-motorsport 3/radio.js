// Original, locally synthesized instrumental radio. Audio starts after user interaction.
export class Radio {
 constructor(){this.station=0;this.volume=.35;this.ctx=null;this.timer=null;this.step=0;this.next=0}
 start(ctx,station){this.stop();this.ctx=ctx;this.station=station;if(!station)return;
  this.bus=ctx.createGain();this.bus.gain.value=this.volume;this.bus.connect(ctx.destination);
  this.next=ctx.currentTime+.08;this.step=0;this.timer=setInterval(()=>this.schedule(),80);this.schedule()
 }
 stop(){if(this.timer)clearInterval(this.timer);this.timer=null;if(this.bus){this.bus.gain.setTargetAtTime(0,this.ctx.currentTime,.03);let b=this.bus;setTimeout(()=>b.disconnect(),250);this.bus=null}}
 tone(freq,t,d,type,amp,filter=2500){
  let c=this.ctx,o=c.createOscillator(),g=c.createGain(),f=c.createBiquadFilter();o.type=type;o.frequency.value=freq;f.type='lowpass';f.frequency.value=filter;
  g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(amp,t+.012);g.gain.exponentialRampToValueAtTime(.0001,t+d);
  o.connect(f);f.connect(g);g.connect(this.bus);o.start(t);o.stop(t+d+.03)
 }
 drum(t,kind){
  let c=this.ctx,g=c.createGain();g.connect(this.bus);
  if(kind==='kick'){let o=c.createOscillator();o.frequency.setValueAtTime(140,t);o.frequency.exponentialRampToValueAtTime(42,t+.14);g.gain.setValueAtTime(.38,t);g.gain.exponentialRampToValueAtTime(.0001,t+.19);o.connect(g);o.start(t);o.stop(t+.2)}
  else{let dur=kind==='snare'?.12:.035,b=c.createBuffer(1,Math.ceil(c.sampleRate*dur),c.sampleRate),a=b.getChannelData(0);for(let i=0;i<a.length;i++)a[i]=Math.random()*2-1;
   let s=c.createBufferSource(),f=c.createBiquadFilter();s.buffer=b;f.type='highpass';f.frequency.value=kind==='snare'?1100:6500;
   g.gain.setValueAtTime(kind==='snare'?.19:.065,t);g.gain.exponentialRampToValueAtTime(.0001,t+dur);s.connect(f);f.connect(g);s.start(t)}
 }
 schedule(){
  if(!this.bus)return;let bpm=[0,118,88,132][this.station],stepTime=60/bpm/2;
  let roots=[[0],[45,41,48,43],[38,41,36,43],[40,43,45,38]][this.station];
  while(this.next<this.ctx.currentTime+.22){
   let s=this.step%8,bar=Math.floor(this.step/8)%4,root=roots[bar],t=this.next;
   if(s===0||s===4||(this.station===3&&s===6))this.drum(t,'kick');
   if(s===2||s===6)this.drum(t,'snare');this.drum(t,'hat');
   if([0,3,4,7].includes(s)){let note=root+([0,0,0,7,0,0,0,12][s]);this.tone(440*2**((note-69)/12),t,stepTime*1.65,this.station===3?'sawtooth':'triangle',.13,420)}
   if(this.station===1&&[1,3,5,7].includes(s)){let n=root+12+[0,7,3,10][Math.floor(s/2)];this.tone(440*2**((n-69)/12),t,stepTime*1.5,'sine',.06,3500)}
   if(this.station===2&&s===5)this.tone(440*2**((root+19-69)/12),t,.25,'triangle',.045,1200);
   if(this.station===3&&[0,4,6].includes(s))for(let n of [12,19,24])this.tone(440*2**((root+n-69)/12),t,.19,'sawtooth',.045,1700);
   this.next+=stepTime;this.step++
  }
 }
}
