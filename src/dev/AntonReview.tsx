// Local visual QA harness. This entry is not included in the portfolio build.
import { createRoot } from 'react-dom/client';
import { useState } from 'react';
import AntonFigure from '../components/anton/AntonFigure';
import { CLIPS,type Performance,type CharacterState } from '../components/anton/character';
import '../index.css';
import '../components/anton/anton.css';
function Review(){
  const [performance,set]=useState<Performance>({state:'idle',id:0});
  const [on,setOn]=useState(true);
  const [frozen,setFrozen]=useState(false);
  return <main style={{background:'#e2d4ba',minHeight:'100vh',display:'flex',alignItems:'center',justifyContent:'center',gap:30,color:'#2b1f14'}}>
    <style>{`.review-figure .anton-figure{width:390px;height:600px}`}</style>
    <div className="review-figure"><AntonFigure performance={performance} render3D={on} sampleTime={frozen?1.5:undefined}/></div>
    <div style={{maxWidth:300}}><h1 style={{fontSize:22}}>Anton · editorial refinement</h1><p style={{margin:'16px 0'}}>Refined from the preserved original model. Inspect each gesture in motion and at its held pose.</p>
    {Object.entries(CLIPS).map(([state,label])=><button style={{display:'block',margin:'8px 0',border:'1px solid',padding:'6px 16px'}} key={state} onClick={()=>set(p=>({state:state as CharacterState,id:p.id+1}))}>{label}</button>)}
    <button onClick={()=>setFrozen(!frozen)} style={{display:'block',margin:'14px 0'}}>{frozen?'Play live':'Inspect peak pose'}</button>
    <button onClick={()=>setOn(!on)}>{on?'Static fallback':'Load 3D'}</button></div>
  </main>;
}
createRoot(document.getElementById('root')!).render(<Review/>);
