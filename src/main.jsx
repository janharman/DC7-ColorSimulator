import Vectors from './Vectors'
import {cri} from './cri'
import Rendering from './Rendering'
import {deltaUV} from './spectrum'
import {modeDefaults,resolveMode} from './modes'
import {matchColor} from './match'
import Charts,{CalibrationInfo,HelpChapters} from './Charts'
import React,{useState} from 'react'
import {createRoot} from 'react-dom/client'
import {mix,whiteProfiles,measuredProfiles,calibrationWatts,defaults,names,codes,watts} from './model'
import './style.css'

const colors=['#ff656b','#44db98','#55aaff','#ffbb48','#d93760','#7974ff']
const presets={'Bílá':[100,100,100,100],'B 10 %':[0,0,10,0],'Blue':[0,0,100,0],'G + A':[0,100,0,100],'Mix':[85,32,55,12],'Vypnout':[0,0,0,0]}
const percent=x=>(100*x).toFixed(3)+' %'
import {restore,persist,coefficient} from './settings'
function Slider({label,value,onChange,color='#63ded3',min=0,max=100,unit='%',step=1}){
  return <label className="slider" style={{'--color':color}}><b>{label}</b>
    <input type="range" {...{value,min,max,step}} onChange={e=>onChange(+e.target.value)}/>
    <output>{value} {unit}</output></label>
}
function Coefficient({index,value,change}){
  const [draft,setDraft]=useState(null)
  const invalid=draft!==null && coefficient(draft)===null
  return <label title={names[index]+' (−0,2 až 1 % / °C)'}>
    <b style={{color:colors[index]}}>{codes[index]}</b>
    <input aria-label={'Pokles toku '+names[index]} inputMode="decimal"
      aria-invalid={invalid} value={draft??value.toFixed(3).replace('.',',')}
      onFocus={e=>e.target.select()} onBlur={()=>setDraft(null)}
      onKeyDown={e=>{if(e.key==='Enter')e.target.blur()}}
      onChange={e=>{
        setDraft(e.target.value)
        const n=coefficient(e.target.value)
        if(n!==null)change(n)
      }}/>
  </label>
}
function DuvGauge({value}){
  const valid=Number.isFinite(value)
  const d=valid?Number(value.toFixed(5)):0
  const offset=Math.max(-1,Math.min(1,d/.005))
  const label=valid?(d>0?'+':'')+d.toFixed(5):'—'
  const color=valid?'color-mix(in srgb, white, '+(d<0?'#ff40d0':'#36ee80')+' '+Math.abs(offset)*100+'%)':'#94a3b8'
  return <div className="duv" style={{'--marker':(50+offset*50)+'%','--tint':color}}
    title="Duv · stupnice ±0,005. Záporné hodnoty směřují do magenty, kladné do zelena.">
    Duv<b>{label}</b>
    <div className="duv-scale" aria-hidden="true">
      <span>−</span><div className={'duv-track'+(valid?'':' unavailable')}>{valid&&<i/>}</div><span>+</span>
    </div>
  </div>
}
function Help({out}){
 const panel=React.useRef(null)
 return <>
   <button onClick={()=>panel.current.showModal()}>Help</button>
   <dialog className="help" ref={panel} aria-label="Nápověda" onClick={e=>{if(e.target===panel.current)panel.current.close()}}>
    <div><h2>Nápověda<button onClick={()=>panel.current.close()}>Zavřít ×</button></h2>
    <HelpChapters out={out}/>
    <section><h2>Jak funguje výpočet</h2><p>Priority Rf upřednostňuje věrnost barev podle TM-30. Priorita mění předvolby bílé, ruční kalibraci zachovává. V režimu CCT se interpolují kalibrační body s korekcí průběhu. HSI míchá referenční bílou s odstínem podle sytosti. Vstupy RGBA mají kvadratickou křivku. Pro x = (B / 100)² × společný násobek B + Y po Boosteru platí Y = 1 − (1 − x)³ a Blue = (3x² − x³) / 2. Stejná křivka rozděluje kalibrovanou červenou mezi Red a Deep Red. Booster posouvá kalibrační násobky k jedné podle 1 − min / max kvadratických vstupů. Teplotní model kompenzuje pokles jasu nad 25 °C a od 70 do 110 °C lineárně snižuje limit. Power Sharing omezuje celou směs před lineárním Masterem. Při vypnutí může výkon překročit limit. Koeficienty všech šesti kanálů vycházejí z grafů XE-G při 1 A pro 25–100 °C. Pro D a Y používáme zářivý tok, pro ostatní světelný.</p></section>
    </div>
   </dialog>
 </>
}
function App(){
  const [p,set]=useState(restore)
  const [stepDraft,setStepDraft]=useState(null)
  function update(change){
    const next={...p,...change}
    if(change.input&&!change.target){next.target=null;next.xyInput=null}
    set(next)
    persist(next)
  }
  const edit=(k,i)=>v=>update({[k]:p[k].with(i,v)})
  const active=resolveMode(p)
  const profiles=p.source==='measured'?measuredProfiles:whiteProfiles
  const whitePresets=profiles[p.priority]
  const selectedWhite=Object.keys(whitePresets).find(k=>String(whitePresets[k])===String(p.cal))
  function pick(target,sliding=false){
    const input=matchColor(p,target,sliding)
    update({mode:'CIE xy',target,xyInput:input??p.xyInput})
  }
  const model=mix(active),out=model.at(p.master),ref=model.at(100)
  const rendering=cri(out.spectrum,out.cct)
  const unshared=p.share?mix({...active,share:false}).at(p.master).w:out.w
  const point=p.target??{x:ref.x??.33,y:ref.y??.33}
  const sum=v=>v.reduce((a,b)=>a+b,0)
  const delta=out.pwm.map((v,i)=>sum(out.ticks)?100*(v/sum(out.pwm)-ref.pwm[i]/sum(ref.pwm)):null)
  return <main>
    <header><strong>DC7</strong><h1>ColorSimulator</h1><small>ART LIGHTING  /  CREE XE-G</small>
    <select aria-label="Zdroj spekter" value={p.source??'datasheet'} onChange={e=>{
      const source=e.target.value
      const next=source==='measured'?measuredProfiles:whiteProfiles
      const change={source,cal:selectedWhite?next[p.priority][selectedWhite]:p.cal}
      if(p.target)change.xyInput=matchColor({...p,...change,target:null},p.target)??p.xyInput
      update(change)
    }}>
      <option value="datasheet">Spektra · Datasheet</option>
      <option value="measured">Spektra · Měření 024–029</option>
    </select>
    <Help out={out}/><button onClick={()=>update({...defaults,...modeDefaults,cal:profiles.ra[3200]})}>Výchozí nastavení</button></header>
    <div className="layout"><aside>
    <section className="inputs"><h2>Vstupní režim</h2>
    <nav className="modes">{['RGBA','CCT','HSI','CIE xy'].map(mode=>
      <button key={mode} aria-pressed={p.mode===mode} className={p.mode===mode?'active':''}
        onClick={()=>update({mode})}>{mode}</button>)}</nav>
    <div className="mode-body">
    {p.mode==='RGBA'&&<><nav>{Object.entries(presets).map(([label,input])=><button key={label} className={String(input)===String(p.input)?'active':''} onClick={()=>update({input})}>{label}</button>)}</nav>
    {p.input.map((v,i)=><Slider key={i} label={codes[i]} step={.1} value={v} color={colors[i]} onChange={edit('input',i)}/>)}
    </>}
    {p.mode==='CCT'&&<>
      <Slider label="CCT" min={3200} max={5600} value={p.kelvin} unit="K" color="#ffd195" onChange={kelvin=>update({kelvin})}/>
      <nav>{[3200,4400,5600].map(k=><button key={k} className={p.kelvin===k?'active':''} onClick={()=>update({kelvin:k})}>{k} K</button>)}</nav>
      <p>Teplota bílé se plynule mění mezi třemi kalibračními body. Intensity ovládá jas celé směsi.</p>
    </>}
    {p.mode==='HSI'&&<>
      <Slider label="Hue" value={p.hue} max={360} unit="°" color={'hsl('+p.hue+' 85% 62%)'} onChange={hue=>update({hue})}/>
      <Slider label="Saturation" value={p.saturation} onChange={saturation=>update({saturation})}/>
      <nav>{[0,30,60,120,180,240,300].map(h=><button key={h} className="swatch" aria-label={'Hue '+h+'°'} title={h+'°'} style={{background:'hsl('+h+' 90% 55%)'}} onClick={()=>update({hue:h,saturation:100})}/>)}</nav>
      <p>Při sytosti 0 % platí bílá z RGBA ({selectedWhite?selectedWhite+" K":"vlastní kalibrace"}). Barevná směs využívá také PC Amber.</p>
    </>}
    {p.mode==='CIE xy'&&<>
      {['x','y'].map(axis=><Slider key={axis} label={axis} unit="" value={+(point[axis].toFixed(4))} step={.0001} max={1}
        onChange={v=>pick({ ...point,[axis]:v,[axis==='x'?'y':'x']:Math.min(1-v,point[axis==='x'?'y':'x']) },true)}/>)}
      <p>Klikni do CIE nebo uprav souřadnice. Křížek označuje požadovanou barvu, kroužek výsledek.</p>
      <p>RGBA · {active.input.map(v=>v.toFixed(2)+' %').join(' / ')}</p>
    </>}
    </div>
    <hr/><Slider label={p.mode==="RGBA"?"Master":"Intensity"} value={p.master} step={.1} onChange={master=>update({master})}/>
    <nav>{[0,1,10,50,100].map(master=><button key={master} onClick={()=>update({master})}>{master} %</button>)}</nav></section>
    <section><h2>Řízení výkonu</h2>
    {Object.entries({boost:'Color Booster',share:'Power Sharing',thermal:'Teplotní korekce'}).map(([k,label])=><label className="toggle" key={k}>{label}<input type="checkbox" checked={p[k]} onChange={()=>update({[k]:!p[k]})}/></label>)}
    <Slider label="LED" value={p.temp} max={110} unit="°C" onChange={temp=>update({temp})}/>
    </section>
    <section><h2>Kalibrace <select aria-label="Priorita kalibrace bílé" value={p.priority}
      onChange={e=>{
        const priority=e.target.value
        update({priority,cal:selectedWhite?profiles[priority][selectedWhite]:p.cal})
      }}>
      <option value="ra">Priority Ra</option>
      <option value="r9">Priority R9</option>
      <option value="rf">Priority Rf</option>
    </select></h2>
    {p.mode==='CCT'?<><p>Interpolace pro {p.kelvin} K</p>
    {active.cal.map((v,i)=><div key={i} className="slider"><b style={{color:colors[i]}}>{codes[i]}</b><meter min="0" max="100" value={v}/><output>{v.toFixed(2)} %</output></div>)}
    <small>Ruční kalibrace je dostupná v režimu RGBA.</small></>:<>
    <nav>{Object.entries(whitePresets).map(([k,cal])=><button key={k}
      className={String(p.cal)===String(cal)?'active':''}
      onClick={()=>update(p.mode==='HSI'?{cal}:{mode:'RGBA',cal,input:defaults.input,master:100,temp:25})}>{k} K</button>)}</nav>
    <small>{p.mode==='HSI'?'Volba bílé je společná pro RGBA a HSI.':'Předvolba nastaví RGBA i Master na 100 % a teplotu na 25 °C.'}</small>
    {p.cal.map((v,i)=><Slider key={i} label={codes[i]} color={colors[i]} value={v} step={.01} onChange={edit('cal',i)}/>)}
    </>}<p>Součet při 25 °C　{active.cal.reduce((s,v,i)=>s+v*calibrationWatts[i]/100,0).toFixed(2)} W · Ukládá se v prohlížeči.</p>
    </section>
    <section><h2>Pokles toku <small>% / °C</small></h2>
      <div className="coefficients">{p.loss.map((v,i)=>
        <Coefficient key={i} index={i} value={v} change={edit('loss',i)}/>
      )}</div>
    <small>Záporná hodnota znamená růst toku.</small></section>
    </aside><article>
    <section className="summary"><div className="sample" style={{background:out.rgb}}/>
    <div className="led-power">Výkon LED<b className={out.w>model.limit?'warn':''}>{out.w.toFixed(2)} W</b>limit {model.limit.toFixed(1)} W</div>
    <div className="unshared-power">Bez Power Sharingu<b>{unshared.toFixed(2)} W</b>Master {p.master} %</div>
    <div>Odhad CCT<b>{out.cct?out.cct+' K':'—'}</b>CIE 1960</div>
    <div title="Průměr indexů R1 až R8">CRI (Ra)<b>{rendering?Math.round(rendering.ra):"—"}</b><span>R9 <strong className="r9-value">{rendering?Math.round(rendering.ri[8]):"—"}</strong></span></div>
    <DuvGauge value={out.cct?out.duv:null}/>
    <div className="uv-change" title="Vzdálenost v CIE 1960 uv oproti plnému Masteru">Změna Δuv<b>{deltaUV(out,ref)?.toFixed(6)??"—"}</b>vůči M = 100 %</div></section>
    <section><h2>Výstupy PWM <small>0 až {p.steps.toLocaleString('cs-CZ')} kroků</small></h2>
    <div className="row head"><span>Kanál</span><span>M = 100 %</span><span>Aktuální</span><span>PWM</span><span>Výkon</span><span>Δ p. b.</span></div>
    {names.map((name,i)=><div className="channel" key={i} style={{'--color':colors[i]}}>
    <div className="row"><span><b>{codes[i]}</b> {name}</span><span>{percent(ref.pwm[i])}</span><span>{percent(out.pwm[i])}</span><span>{out.ticks[i]}</span><span>{(out.pwm[i]*watts[i]).toFixed(3)} W</span><span>{delta[i]?.toFixed(4)??'—'}</span></div>
    <div className="track"><div style={{width:ref.pwm[i]*100+'%'}}/><b style={{width:out.pwm[i]*100+'%'}}/></div></div>)}
    <p>Slabý pruh ukazuje PWM při plném Masteru. Δ porovnává podíl kanálu na součtu PWM s jeho podílem při 100 %. Zaokrouhlení dolů může malé impulzy zcela potlačit.</p></section>
    <Charts source={p.source} out={out} target={p.mode==="CIE xy"?p.target:null} onPick={pick}/>
    <Rendering result={rendering}/>
    </article>
    <div className="info">
    <section><label className="toggle">Rozlišení PWM<input type="number" aria-label="Počet kroků PWM" min={defaults.steps} step="1" value={stepDraft??p.steps} onKeyDown={e=>{if(e.key==='Enter')e.target.blur()}}
      onChange={e=>{
        setStepDraft(e.target.value)
        const steps=e.target.valueAsNumber
        if(Number.isSafeInteger(steps)&&steps>=defaults.steps)update({steps})
      }} onBlur={()=>setStepDraft(null)}/></label>
    <p>Min. 500 000 kroků za periodu. Přímá PWM při 250 MHz · {(250e6 / p.steps).toFixed(2)} Hz (čítání nahoru, dělič 1)</p></section>
    <CalibrationInfo model={model}/>
    <Vectors out={out}/>
    </div></div></main>
}
createRoot(document.getElementById('root')).render(<App/>)

