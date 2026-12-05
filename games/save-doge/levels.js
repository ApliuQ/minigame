(function (root) {
  "use strict";
  const sets=[
    ["蜂蜜野餐","栅栏小径","小小侦察蜂","两面包夹","蜂巢垂降"],
    ["雨后水塘","岩浆岛","尖刺桥","浮木平台","双巢水道"],
    ["弹簧草原","滚木斜坡","木箱避难所","跳跳坡","堆箱山谷"],
    ["一线天","跷跷板岗","爆桶走廊","双巢窄门","高塔哨口"],
    ["门后花园","风扇天井","紫门河岸","扇叶小径","折返门廊"],
    ["黄昏峡谷","偏心天平","风过熔岩","落石密室","蜂王封锁线"],
  ];
  const arch=(x,y,r,h)=>[[x-r,y-7],[x-r,y-h*.69],[x-r*.64,y-h],[x+r*.64,y-h],[x+r,y-h*.69],[x+r,y-7]];
  function level(n) {
    const group=Math.floor((n-1)/5),i=(n-1)%5,flip=n%2===0,items=[],hazards=[],hives=[];
    const add=(kind,x,y,w,h,angle=0)=>items.push({ kind,x,y,w,h,angle });
    const pit=(kind,x,y,w,h)=>hazards.push({ kind,x,y,w,h });
    let dog,reference;
    if (group===3 || group===5 && i%2===1) {
      const x=163+i*16,y=294+i*27,h=67+i%3*5;
      add("earth",195,637,354,28);
      add("earth",x,(150+y)/2,19,y-150);
      add("earth",x,(y+h+625)/2,19,625-y-h);
      dog=[flip?296:93,608];
      const hx=flip?74:314;
      hives.push([hx,y-43]);
      if (i>=3 || group===5) hives.push([hx+(flip?12:-12),540]);
      reference=[[x-7,y+h-7],[x-7,y+7],[x+7,y+7],[x+7,y+h-7]];
      add("seesaw",flip?313:77,470-i*6,82,11);
      if (i>=2) add("bomb",hx,603,27,24);
      if (group===5) {
        add("fan",flip?66:330,450,28,23);
        pit("spikes",x+(flip?13:-64),610,51,14);
      }
    } else if (group===1 || group===5) {
      const x=[183,206,155,227,189][i],y=526+i%3*14,w=135-i*2+(group===5?12:0);
      add("earth",x,y+11,w,22);
      add("earth",195,656,354,14);
      dog=[x,y-16];
      const kind=group===5?"lava":["water","lava","spikes","water","water"][i];
      pit(kind,19,y+72,352,653-(y+72));
      if (i===2||group===5) pit("spikes",x+w/2+9,y-9,56,17);
      add("ramp",flip?311:70,422+i*8,73,14,flip?-.29:.29);
      if (group===5) {
        add("spring",flip?304:75,505,34,12);
        add("crate",flip?85:311,256,26,26);
        add(i===4?"bomb":"fan",flip?113:275,i===4?406:334,25,23);
      }
      hives.push([i%2?68:311,278+i*8]);
      if (i>=3||group===5) hives.push([i%2?321:69,359]);
      reference=arch(x,y,49+i%2*4,77+i%3*5);
    } else {
      const x=[192,218,145,242,173][i]+(group===4?5:0),y=600-(i%3)*12;
      dog=[x,y-16]; add("earth",195,y+18,354,36);
      hives.push([i===4?195:flip?72:318,286+i%3*46]);
      if (i===3||group>=2) hives.push([i===4?318:flip?323:68,372-i*9]);
      if (i>0) add("earth",flip?105:293,414-i*8,66+i*3,15);
      if (group===2) {
        add("ramp",flip?315:75,y-122,67,13,flip?-.33:.33);
        add("spring",flip?326:62,y-8,34,16);
        add("crate",flip?310:72,y-163,30,30);
        if (i>=2) add("crate",flip?319:64,y-195,25,25);
      }
      if (group===4) {
        add("portalA",flip?312:72,474,26,39);
        add("portalB",flip?83:309,328,26,39);
        add("fan",flip?81:308,y-43,28,23);
        if (i>=1) add("seesaw",flip?313:70,244+i*13,67,11);
        if (i===4) add("bomb",65,y-19,27,25);
      }
      reference=arch(x,y,49+i%3*3,77+i%2*13);
    }
    const length=reference.slice(1).reduce((d,p,i)=>d+Math.hypot(p[0]-reference[i][0],p[1]-reference[i][1]),0);
    return { n,name:sets[group][i],group,items,hazards,hives,dog,ref:reference,ink:Math.ceil(length/(.70+i*.012)) };
  }
  const api={ level,count:30 };
  if (typeof module==="object" && module.exports) module.exports=api;
  else root.DogeLevels=api;
})(globalThis);
