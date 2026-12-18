import React from 'react'
import {tm30} from './tm30'

const colors=['#ff6374','#ff8963','#ffad54','#ffd865','#d6e36c','#8fde76','#47dc94','#32d6ba','#43ccd7','#55baf9','#789afa','#9a8bff','#bb81fa','#db7cdb','#f470b5','#ff6f94']
const at=(r,h)=>[r*Math.cos(h),-r*Math.sin(h)]
export default function Vectors({out}){
 const result=tm30(out.spectrum,out.cct)
 const points=result?.points??[]
 const radius=119/Math.max(1.2,...points.map(p=>Math.hypot(...p.to)))
 const project=([x,y])=>[radius*x,-radius*y]
 return <section className="vectors">
  <h2>Posun barev <small>TM-30 · odhad</small></h2>
  <div className="metrics"><span>Věrnost Rf <b>{result?Math.round(result.rf):'—'}</b></span>
   <span>Gamut Rg <b>{result?Math.round(result.rg):'—'}</b></span></div>
  <svg viewBox="-150 -150 300 300" role="img" aria-label="Posuny v 16 oblastech odstínu oproti referenčnímu světlu">
   {colors.map((color,i)=>{
     const h=i*Math.PI/8,[x,y]=at(125,h),[a,b]=at(125,h+Math.PI/8),[tx,ty]=at(138,h+Math.PI/16)
     return <g key={i}>
       <path d={'M0 0L'+x+' '+y+'A125 125 0 0 0 '+a+' '+b+'Z'} fill={color} fillOpacity=".095" stroke="#14202d" strokeWidth=".7"/>
       <path d={'M'+x+' '+y+'A125 125 0 0 0 '+a+' '+b} fill="none" stroke={color} strokeWidth="4"/>
       <text x={tx} y={ty+3} textAnchor="middle" style={{fill:color,fontSize:10}}>{i+1}</text>
     </g>
   })}
   <circle r={radius} fill="none" stroke="#edf4ff" strokeDasharray="3 3" strokeWidth="1.3"/>
   {result?<><polygon points={points.map(p=>project(p.to).join(',')).join(' ')} fill="none" stroke="#c0d0e0" strokeWidth="1.4"/>
   {points.map(({from,to},i)=>{
     const [x,y]=project(from),[u,v]=project(to)
     const angle=Math.atan2(v-y,u-x)*180/Math.PI
     return <g key={i} stroke={colors[i]} fill={colors[i]}>
       <title>{'Oblast '+(i+1)+' · změna sytosti '+((Math.hypot(...to)-1)*100).toFixed(1)+' %'}</title>
       <line x1={x} y1={y} x2={u} y2={v} strokeWidth="2.5"/>
       {Math.hypot(u-x,v-y)>5?<path transform={'translate('+u+' '+v+') rotate('+angle+')'} d="M1 0L-4 -2.6V2.6Z"/>:<circle cx={u} cy={v} r="2"/>}
     </g>
   })}</>:<text textAnchor="middle" y="4">Mimo rozsah bílé</text>}
  </svg>
  <p>Čárkovaná kružnice je reference. Šipky ven znamenají vyšší sytost, dovnitř nižší. Posun do strany značí změnu odstínu.</p>
 </section>
}
