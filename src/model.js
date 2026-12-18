import {measured,measuredRows} from './measured.js'
import {nm,spectra,color} from './spectrum.js'
export const names=['Red','Green','Blue','PC Amber','Deep Red','Royal Blue']
export const codes='RGBADY'
export const watts=[50,75,50,75,25,25]
export const previousWhites={
  3200:[9.07,21.21,6.2,63.52],
  4400:[4.98,26.8,10.78,57.44],
  5600:[3.02,29.5,14.44,53.04]
}
// Maximize Ra at 75 W with margin for the R9 dip at the 5000 K reference change.
export const whitePresets={
  3200:[6.81,20.49,6.26,66.44],
  4400:[3.14,26.26,10.86,59.74],
  5600:[1.34,29.03,14.53,55.1]
}
export const whiteProfiles={ra:whitePresets,r9:{
  3200:[7.98,20.86,6.23,64.93],
  4400:[4.15,26.55,10.82,58.48],
  5600:[2.27,29.29,14.48,53.96]
},rf:{
  // Offline TM-30 search at 75 W, exact rounded CCT and |Duv| <= 0.00005.
  3200:[8.52,21.04,6.20,64.24],
  4400:[4.45,26.66,10.79,58.10],
  5600:[2.21,29.30,14.47,54.02]
}}
export const measuredProfiles=Object.fromEntries(Object.entries(measuredRows).map(([id,r])=>[id,{3200:r[0],4400:r[6],5600:r[12]}]))
// Both sources represent full PWM. One shared scale aligns preview brightness at green.
const previewScale=Math.max(...spectra[1])*watts[1]/Math.max(...measured[1])
export const sources={
 datasheet:spectra.map((s,i)=>s.map(v=>v*watts[i])),
 measured:measured.map(s=>s.map(v=>v*previewScale))
}
// XE-G at 1 A, approximate loss in percentage points at Tj 50/75/100 °C.
// Fit through 100% at 25 °C. Negative loss means increasing flux.
const fitLoss=([a,b,c])=>Math.round(1000*(a+2*b+3*c)/350)/1000
const redLoss=fitLoss([16.2,33,50.4])
const greenLoss=fitLoss([4.8,9.5,14])
const amberLoss=fitLoss([3.8,6,9.5])
const blueLoss=fitLoss([-.45,-.85,-1.05])
const photoRedLoss=fitLoss([16.2,31.3,45.2])
const royalLoss=fitLoss([3.5,7.1,10.9])
export const defaults={priority:'ra',input:[100,100,100,100],cal:whitePresets[3200],master:100,boost:true,share:true,temp:25,thermal:false,loss:[redLoss,greenLoss,blueLoss,amberLoss,photoRedLoss,royalLoss],steps:500000}
export const power=v=>v.reduce((s,x,i)=>s+x*watts[i],0)

export const pwmSteps=n=>Number.isSafeInteger(n)&&n>=defaults.steps?n:defaults.steps

export const calibrationWatts=[watts[0]+watts[4],watts[1],watts[2]+watts[5],watts[3]]

// Preserve nominal power to the nearest slider step for both legacy formats.
export function linkedCalibration(cal){
  if(cal.length===4)return cal
  const [r,g,b,a,d,y]=cal
  const pair=(main,aux)=>Math.round((2*main+aux)*10/3)/10
  return [pair(r,d),g,y===undefined?b:pair(b,y),a]
}

export function mix(p){
  const channels=sources[p.source]??sources.datasheet
  const [r,g,b,a]=p.input.map(x=>(x/100)**2)
  const main=x=>x*x*(3-x)/2
  const aux=x=>x*(3-3*x+x*x)

  const max=Math.max(r,g,b,a)
  const saturation=max?1-Math.min(r,g,b,a)/max:0
  const heat=p.thermal?Math.max(0,p.temp-25):0
  const limit=75*Math.max(0,1-Math.max(0,heat-45)/40)
  const flux=p.loss.map(k=>1-heat*k/100)
  const [red,green,blue,amber]=p.hsiPower??[r,g,b,a].map((x,i)=>{
    const gain=p.cal[i]/100
    return x*(gain+(p.boost?saturation:0)*(1-gain))
  })
  const raw=[main(red),green,main(blue),amber,aux(red),aux(blue)]
  const requested=raw.map((x,i)=>x/flux[i])
  const scale=1/Math.max(1,...requested,p.share?power(requested)/(limit||1):0)
  const full=requested.map(x=>limit?x*scale:0)
  const top=pwmSteps(p.steps)
  function drive(m){
    const ticks=full.map(x=>Math.floor(x*m/100*top+1e-9))
    const pwm=ticks.map(t=>t/top)
    const light=pwm.map((x,i)=>x*flux[i])
    return {ticks,pwm,light}
  }
  function at(m){
    const {ticks,pwm,light}=drive(m)
    return {ticks,pwm,w:power(pwm),...color(nm.map((_,j)=>light.reduce((s,v,i)=>s+v*channels[i][j],0)))}
  }
  return {full,flux,limit,drive,at,demand:power(requested),scale:limit?scale:0}
}

