import React,{useState} from 'react'
import {cmf,nm,curve,srgb} from './spectrum'

const xy=cmf.slice(0,65).map(([X,Y,Z])=>[X/(X+Y+Z),Y/(X+Y+Z)])
const px=x=>22+230*x,py=y=>211-230*y
function paint(canvas){
 if(!canvas)return
 const ctx=canvas.getContext('2d')
 const img=ctx.createImageData(400,450)
 for(let i=0;i<400*450;i++){
   const x=(i%400)/500,y=(449-Math.floor(i/400))/500
   img.data.set([...srgb(x,y,1-x-y,true),255],4*i)
 }
 ctx.putImageData(img,0,0)
}
const Field=React.memo(function Field(){
 const [url,set]=useState(null)
 React.useEffect(()=>{
   const c=document.createElement('canvas')
   c.width=400;c.height=450;paint(c);set(c.toDataURL())
 },[])
 return <>
 <defs><clipPath id="horseshoe"><polygon points={xy.map(([x,y])=>px(x)+','+py(y)).join(' ')}/></clipPath></defs>
 {url&&<image href={url} x="22" y="4" width="184" height="207" clipPath="url(#horseshoe)"/>}
 {[0,.2,.4,.6,.8].map(a=><g key={a}>
 <path d={'M22 '+py(a)+'h184 M'+px(a)+' 4v207'} stroke="#fff" opacity=".22"/>
 <text x="17" y={py(a)+3} textAnchor="end">{a}</text><text x={px(a)} y="225" textAnchor="middle">{a}</text></g>)}
 <polyline points={curve.map(({x,y})=>px(x)+','+py(y)).join(' ')} stroke="#1b2130" strokeWidth="1.6" fill="none"/>
 </> 
})
function Cie({out,target,onPick}){
 return <div><b>CIE 1931 · xy</b>
 <svg viewBox="0 0 220 234" aria-label="Chromatičnost směsi">
 <Field/>
 <polygon points={xy.map(([x,y])=>px(x)+','+py(y)).join(' ')} fill="transparent" style={{cursor:'crosshair'}}
   onClick={e=>{
     const pt=new DOMPoint(e.clientX,e.clientY).matrixTransform(e.currentTarget.getScreenCTM().inverse())
     onPick({x:(pt.x-22)/230,y:(211-pt.y)/230})
   }}><title>Kliknutím namícháš barvu</title></polygon>
 <g pointerEvents="none">
 {target&&<g transform={'translate('+px(target.x)+' '+py(target.y)+')'}>
 {[3,1].map(w=><path key={w} d="M-7 0H7M0 -7V7" stroke={w===3?'white':'black'} strokeWidth={w}/>)}</g>}
 {out.x!=null&&<g transform={'translate('+px(out.x)+' '+py(out.y)+')'}>
 <circle r="5" stroke="white" fill="none" strokeWidth="3"/><circle r="5" stroke="black" strokeWidth="1.5" fill="none"/></g>}
 </g></svg>
 {out.x==null?'Zhasnuto':'x '+out.x.toFixed(4)+' · y '+out.y.toFixed(4)}
 </div>
}
function Spectrum({s}){
 const [hover,set]=useState(null)
 const peak=Math.max(...s)
 const values=s.map(v=>peak?v/peak:0)
 const index=hover??s.indexOf(peak)
 const x=i=>36+i*4.5,y=a=>184-165*a
 const line=values.map((a,i)=>x(i)+','+y(a)).join(' ')
 return <div><b>Relativní spektrum · 380–780 nm</b>
 <svg viewBox="0 0 414 220" onPointerLeave={()=>set(null)} onPointerMove={e=>{
   const svg=e.currentTarget
   const pt=new DOMPoint(e.clientX,e.clientY).matrixTransform(svg.getScreenCTM().inverse())
   set(Math.min(80,Math.max(0,Math.round((pt.x-36)/4.5))))
 }}>
 <defs><linearGradient id="visible">{cmf.map((c,i)=><stop key={i} offset={i/80} stopColor={'rgb('+srgb(...c,true).join(',')+')'}/>)}</linearGradient></defs>
 {[0,.25,.5,.75,1].map(a=><g key={a}><path d={'M36 '+y(a)+'h360'} stroke="#394a60"/><text x="31" y={y(a)+4} textAnchor="end">{100*a}%</text></g>)}
 {nm.map((w,i)=>i%10===0&&<g key={w}><path d={'M'+x(i)+' 19v165'} stroke="#324054"/><text x={x(i)} y="207" textAnchor="middle">{w}</text></g>)}
 <polygon points={'36,184 '+line+' 396,184'} fill="url(#visible)" opacity=".86"/>
 <polyline points={line} fill="none" stroke="#f0f7ff" strokeWidth="1.6"/>
 <path d="M36 190H396" stroke="url(#visible)" strokeWidth="4"/>
 {peak>0&&<g><path d={'M'+x(index)+' 19v165'} stroke="#fff" strokeDasharray="3 4" opacity=".6"/><circle cx={x(index)} cy={y(values[index])} r="4" fill="white" stroke="#132637"/></g>}
 </svg>
 {peak?(hover===null?'Maximum kolem ':'')+nm[index]+' nm · '+(100*values[index]).toFixed(1)+' %':'Zhasnuto'}
 </div>
}
function Drift({model}){
 const data=Array.from({length:100},(_,i)=>model.at(i+1).cct)
 const valid=data.filter(Boolean)
 const available=valid.length>0
 const lo=available?Math.min(...valid)-5:0,hi=available?Math.max(...valid)+5:1
 return <><svg viewBox="0 0 480 115">
 <path d="M468 12H52V90H468" fill="none" stroke="#52657a"/>
 {!available&&<text x="260" y="55" textAnchor="middle" style={{fontSize:15}}>Pro tento mix nelze určit CCT</text>}
 {[lo,hi].map(t=><text key={t} x="2" y={t===hi?15:92}>{available?t:'—'} K</text>)}
 <path d={data.map((t,i)=>t?((data[i-1]?'L':'M')+(52+4.2*i)+' '+(90-78*(t-lo)/(hi-lo))):'').join(' ')} stroke="#63ded3" strokeWidth="2" fill="none"/>
 <text x="52" y="110">1 %</text><text x="230" y="110">Master</text><text x="435" y="110">100 %</text>
 <text x="468" y="9" textAnchor="end">Rozpětí CCT {available?hi-lo-10:"—"} K</text></svg>
 <p>Vodorovná čára znamená stálou CCT. Při nízkém jasu může zaokrouhlení PWM změnit poměr kanálů.</p></>
}
export default function Charts({out,target,onPick,source}){
 return <section className="optics"><h2>Kolorimetrie <small>Cree XE-G · {source==='measured'?'měřená spektra':'datasheet'}</small></h2>
 <div className="plots"><Cie out={out} target={target} onPick={onPick}/><Spectrum s={out.spectrum}/></div>
 <p aria-live="polite">{!target?'Kliknutím do barevné plochy CIE nastavíš mix RGBA.':out.x==null?'Výstup je zhasnutý. Pro zobrazení výsledku zkontroluj Master a teplotu.':
 'Cíl + ('+target.x.toFixed(4)+', '+target.y.toFixed(4)+') · Δxy '+Math.hypot(out.x-target.x,out.y-target.y).toFixed(4)+(Math.hypot(out.x-target.x,out.y-target.y)>.005?' · Přibližná shoda':'')}</p>

 </section>
}

export function CalibrationInfo({model}){
 return <>
 <section><h2>Stálost CCT při stmívání <small>Master 1–100 %</small></h2>
 <Drift model={model}/></section>
 </>
}
export function HelpChapters({out}){
 return <>
 <section><h2>Jak číst grafy</h2>
 <p>Černá křivka znázorňuje barvu černého tělesa při různých teplotách. Křížek označuje cíl, kroužek výslednou směs. Mimo dosažitelný rozsah LED se simulátor pokusí najít nejbližší barvu. {out.x==null?'':!out.cct?'Směs je mimo rozsah odhadu CCT.':Math.abs(out.duv)>.006?'Výrazný posun '+(out.duv>0?'do zelena':'do růžova')+' od křivky. Samotná CCT barvu nevystihuje.':''}</p>
 <p>TM-30 porovnává 99 vzorků v 16 oblastech odstínu. Rf blízko 100 znamená věrné podání barev. Rg porovnává plochu gamutu s referencí (100). Protichůdné změny se mohou vyrovnat, proto sleduj i šipky. Barevný okraj označuje odstíny, bílá čárkovaná kružnice referenci. Při shodě leží na kružnici konce šipek.</p>
 <p>Nejvyšší bod spektra má vždy 100 %. Při stmívání proto vidíš změny tvaru spektra. Hodnoty odečteš kurzorem.</p>
 </section>
 <section><h2>Parametry odhadu</h2><p>XLamp XE-G Rev. 7F při 1 A. Příklady tříd toku a typická napětí, pořadí R, G, B, A, D, Y. Red 164 lm, Green 380 lm, Blue 107 lm, PC Amber 260 lm, Photo Red 1,2 W a Royal Blue 1,5 W zářivého toku. Odečtená maxima přibližně 630, 524, 462, 605, 656 a 444 nm.</p>
 <p>Datasheet používá ručně odečtené křivky XE-G. Měření 024–029 zachovává poměr spekter RGBADY při 100 % kanálu a 30 % DMX Grand Masteru. Společný faktor stmívání se v poměrech vykrátí. Pro D i Y předpokládáme 25 W při plném výkonu. Klidový příkon 1,7 W není součástí výkonu LED.</p>
 <p>Integrace CIE 1931 (2°) po 5 nm, CCT podle nejbližšího bodu Planckovy křivky v CIE 1960 uv, 1 000 až 25 000 K a |Duv| pod 0,05. Model nezahrnuje posun vlnových délek s proudem a teplotou.</p></section>
 </>
}
