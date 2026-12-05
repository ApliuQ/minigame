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
    function arrange(song,row,t) {
      const k=row.i%8,beat=B.beat(song),r=song.rhythm;
      const kick=r==="house"?k%2===0:r==="funk"?[0,3,4,7].includes(k):
        r==="swing"?[0,6].includes(k):r==="half"?[0,7].includes(k):[0,4].includes(k);
      const snare=r==="half"?k===4:r==="waltz"?k===6:k===2||k===6;
      if(kick) tone(bus,t,115,.17,r==="house"?.37:.27,"sine",43,.004);
      if(snare) drum(bus,t,.13,r==="swing"?.10:.18,1350);
      if(r!=="waltz"||k%2===0) drum(bus,t,k%2?.083:.048,r==="waltz"?.025:.073,7200);
      if(k%2===0||["chip","funk","wave"].includes(r)&&k%2===1&&k>=3) {
        tone(bus,t,hz(row.bass),beat*(r==="wave"?.5:.67),.16,r==="chip"?"triangle":"sine");
      }
      if(r==="waltz"?[0,2,4].includes(k):r==="swing"?[0,3,6].includes(k):k===0||k===4) {
        row.chord.forEach((n,i)=>tone(bus,t+(r==="waltz"?.022*i:0),hz(n),
          beat*(r==="wave"?1.85:r==="swing"?.57:1.34),.047,r==="chip"?"square":"triangle",hz(n),.024));
      }
      const lead=hz(row.lead),soft=r==="house"||r==="chip"||r==="wave";
      tone(bus,t,lead,beat*(k%2?.36:.68),soft?.067:.115,song.wave);
      if(r==="waltz"||r==="half") tone(bus,t,lead*2,beat*.32,.038,"sine");
    }
    function stop() {
      if(job!==null) { clearInterval(job); job=null; }
      if(bus) { bus.disconnect(); bus=null; }
    }
    function play(song,position) {
      stop(); bus=channel();
      startAt=context.currentTime+.075-position;
      const rows=B.sequence(song);
      index=rows.findIndex((event)=>event.time>=position);
      if(index<0) index=rows.length;
      const schedule=()=>{
        const now=context.currentTime;
        while(index<rows.length&&startAt+rows[index].time<now+.22) {
          const row=rows[index++],t=startAt+row.time;
          if(t>=now-.02) arrange(song,row,Math.max(t,now+.003));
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
      output.gain.setTargetAtTime(value?0:.68,context.currentTime,.02);
    }
    return {play,stop,metronome,mute};
  }
  g.BeatCatAudio={synth};
})(globalThis);
