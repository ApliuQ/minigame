(function(g) {
  "use strict";
  const B=g.BeatCat, hz=(n)=>440*2**((n-69)/12);
  function synth(context) {
    const output=context.createGain();
    output.gain.value=.68;
    output.connect(context.destination);
    const noise=context.createBuffer(1,Math.round(context.sampleRate*.22),context.sampleRate);
    let x=2137;
    const data=noise.getChannelData(0);
    for(let i=0;i<data.length;i++) {
      x=(Math.imul(1664525,x)+1013904223)>>>0; data[i]=x/2147483648-1;
    }
    let bus=null,job=null,startAt=0,index=0;
    function channel() {
      const node=context.createGain(); node.connect(output); return node;
    }
    function tone(dest,t,f,length,level,type="sine",end=f,attack=.008) {
      const osc=context.createOscillator(),gain=context.createGain();
      osc.type=type;
      osc.frequency.setValueAtTime(f,t);
      if(end!==f) osc.frequency.exponentialRampToValueAtTime(end,t+length*.78);
      gain.gain.setValueAtTime(.0001,t);
      gain.gain.exponentialRampToValueAtTime(level,t+attack);
      gain.gain.exponentialRampToValueAtTime(.0001,t+length);
      osc.connect(gain).connect(dest);
      osc.onended=()=>{ osc.disconnect(); gain.disconnect(); };
      osc.start(t); osc.stop(t+length+.005);
    }
    function drum(dest,t,length,level,frequency) {
      const src=context.createBufferSource(),eq=context.createBiquadFilter(),gain=context.createGain();
      src.buffer=noise; eq.type="highpass"; eq.frequency.value=frequency;
      gain.gain.setValueAtTime(level,t);
      gain.gain.exponentialRampToValueAtTime(.0001,t+length);
      src.connect(eq).connect(gain).connect(dest);
      src.onended=()=>{ src.disconnect(); eq.disconnect(); gain.disconnect(); };
      src.start(t); src.stop(t+length);
    }
    function arrange(song,row,t,charted) {
      const k=Math.floor(row.i%16/2),beat=B.beat(song),r=song.rhythm;
      const intro=row.section==="intro",chorus=row.section==="chorus",solo=row.section==="break",outro=row.section==="outro";
      const fade=outro?Math.max(.22,(B.STEPS-row.i)/48):1;
      const lead=hz(row.lead),soft=r==="house"||r==="chip"||r==="wave";
      if(row.i%2) {
        if(chorus||k%2===1&&!intro&&!outro) tone(bus,t,lead,beat*.22,.045*fade,song.wave);
        else if(charted) drum(bus,t,.065,.08*fade,2500);
        if(chorus&&k>=4) drum(bus,t,.039,.035,7700);
        return;
      }
      const kick=r==="house"?k%2===0:r==="funk"?[0,3,4,7].includes(k):
        r==="swing"?[0,6].includes(k):r==="half"?[0,7].includes(k):[0,4].includes(k);
      const snare=r==="half"?k===4:r==="waltz"?k===6:k===2||k===6;
      if(kick&&!solo&&(!intro||k===0)) tone(bus,t,115,.17,(r==="house"?.34:.25)*fade,"sine",43,.004);
      if(snare&&!intro&&!solo&&!outro) drum(bus,t,.13,(r==="swing"?.10:.18)*(chorus?1:.8),1350);
      if(!intro&&!outro&&(r!=="waltz"||k%2===0)) drum(bus,t,k%2?.083:.048,solo?.031:r==="waltz"?.025:.073,7200);
      if(!intro&&!solo&&(k%2===0||["chip","funk","wave"].includes(r)&&k%2===1&&k>=3)) {
        tone(bus,t,hz(row.bass),beat*(r==="wave"?.5:.67),.16*fade,r==="chip"?"triangle":"sine");
      }
      if(r==="waltz"?[0,2,4].includes(k):r==="swing"?[0,3,6].includes(k):k===0||k===4) {
        row.chord.forEach((n,i)=>tone(bus,t+(r==="waltz"?.022*i:0),hz(n),
          beat*(r==="wave"?1.85:r==="swing"?.57:1.34),.047*fade,r==="chip"?"square":"triangle",hz(n),.024));
      }
      tone(bus,t,lead,beat*(k%2?.36:.68),(soft?.067:.115)*fade,song.wave);
      if((chorus||r==="waltz"||r==="half")&&!outro) tone(bus,t,lead*(chorus&&lead>880?.5:2),beat*.32,.038,"sine");
    }
    function stop() {
      if(job!==null) { clearInterval(job); job=null; }
      if(bus) { bus.disconnect(); bus=null; }
    }
    function play(song,position) {
      stop(); bus=channel();
      startAt=context.currentTime+.075-position;
      const rows=B.sequence(song);
      const charted=new Set([0,1,2].flatMap((difficulty)=>B.chart(song,difficulty).map((note)=>note.step)));
      index=rows.findIndex((event)=>event.time>=position);
      if(index<0) index=rows.length;
      const schedule=()=>{
        const now=context.currentTime;
        while(index<rows.length&&startAt+rows[index].time<now+.22) {
          const row=rows[index++],t=startAt+row.time;
          if(t>=now-.02) arrange(song,row,Math.max(t,now+.003),charted.has(row.i));
        }
      };
      schedule(); job=setInterval(schedule,25);
      return startAt;
    }
    function metronome(times) {
      stop(); bus=channel();
      for(const t of times) tone(bus,t,880,.115,.25,"sine",620,.004);
    }
    function mute(value) {
      output.gain.setValueAtTime(value?0:.68,context.currentTime);
    }
    return {play,stop,metronome,mute};
  }
  g.BeatCatAudio={synth};
})(globalThis);
