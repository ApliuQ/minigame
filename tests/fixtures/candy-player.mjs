import S from "../../games/candy-match/core.js";

export function choose(r,style="objective",roll=()=>.5) {
  const options=S.possible(r).map(([a,b])=>{
    const next={ ...r,board:r.board.slice(),ground:r.ground.map((g)=>({ ...g })),collect:r.collect.slice(),tools:{ ...r.tools } };
    S.play(next,a,b,false,false);
    const cherries=next.board.reduce((sum,p,i)=>sum+(p?.s==="cherry"?S.row(i):0),next.delivered*9);
    const objective=S.progress(next),points=next.score-r.score;
    const value=style==="waste"?-objective*35000-cherries*12000+points*.04:
      style==="casual"?points+(objective-S.progress(r))*75+roll()*420:
      next.phase==="won"?1e9:objective*35000+cherries*12000+next.score;
    return { a,b,next,value };
  });
  return options.sort((a,b)=>b.value-a.value)[0];
}
