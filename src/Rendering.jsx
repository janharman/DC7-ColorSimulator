import React from 'react'


const swatches=['#d89089','#c9ad66','#97ac52','#68ab80','#59acb4','#689cd3','#9b8ec8','#ca85af','#ff5359','#ffd64e','#4dd784','#5388ff','#ecb38c','#92a755','#e9a186']
const names=['Šedavě červená','Šedavě žlutá','Žlutozelená','Žlutavě zelená','Modrozelená','Světle modrá','Fialová','Červenofialová','Sytá červená','Sytá žlutá','Sytá zelená','Sytá modrá','Světlá pleť','Listová zeleň','Japonský odstín pleti · TCS15']
export default function Rendering({result}){

 return <section className="rendering">
   <h2>Podání barev <small>CRI · CIE 13.3 + TCS15</small></h2>
   <div className="indices">
    {[0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15].map(i=>{
      const v=i?result?.ri[i-1]:result?.ra
      return <div key={i} style={{'--sample':i?swatches[i-1]:'#fff'}} className={i===15?'skin-index':i===9||!i?'focus-index':''}
        title={i?names[i-1]:'Průměr R1 až R8'}>
        <span>{i?'R'+i:'Ra'}</span>
        <div className="cri-track" aria-hidden="true">
          <i className={v<0?'negative':''} style={{width:Math.min(100,Math.abs(v??0))+'%'}}/>
        </div><b>{v==null?'—':Math.round(v)}</b>
      </div>
    })}
    <small>{result?'Ra = průměr R1–R8 · šrafování označuje záporné hodnoty':'CRI vyžaduje světlo blízké referenční bílé.'}</small>
   </div>
 </section>
}
