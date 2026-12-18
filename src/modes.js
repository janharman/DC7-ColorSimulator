import {measuredRows} from './measured.js'
import {whiteProfiles} from './model.js'

export const modeDefaults={
  mode:'RGBA',kelvin:4400,hue:30,saturation:100,target:null,xyInput:null
}

// Correct the curvature of this XE-G model while keeping all three anchors exact.
export function whiteAt(k,priority='ra',source){
  if(source==='measured'){
    const rows=measuredRows[priority],u=(k-3200)/200,i=Math.min(11,Math.floor(u))
    return rows[i].map((v,j)=>v+(rows[i+1][j]-v)*(u-i))
  }
  const whitePresets=whiteProfiles[priority]
  const low=k<4400?3200:4400
  const t=(k-low)/1200
  const f=t+t*(1-t)*(low===3200 ? .274-.065*t : .211-.038*t)
  return whitePresets[low].map((v,i)=>v+(whitePresets[low+1200][i]-v)*f)
}

// Hue wheel in virtual RGBA power fractions. Amber spans orange and yellow.
const wheel=[
 [0,1,0,0,0],[30,.25,0,0,.75],[60,0,.36,0,.64],[120,0,1,0,0],
 [180,0,.5,.5,0],[240,0,0,1,0],[300,.5,0,.5,0],[360,1,0,0,0]
]
export function hueMix(hue){
 const i=wheel.findIndex((point,i)=>i>0&&point[0]>=hue)
 const a=wheel[i-1],b=wheel[i],t=(hue-a[0])/(b[0]-a[0])
 return a.slice(1).map((v,j)=>v+(b[j+1]-v)*t)
}

export function resolveMode(p){
 if(p.mode==='CCT')return {...p,input:[100,100,100,100],cal:whiteAt(p.kelvin,p.priority,p.source)}
 if(p.mode==='HSI'){
   const s=p.saturation/100
   const cal=p.cal
   const hsiPower=hueMix(p.hue).map((v,i)=>{
     const white=cal[i]/100
     return (1-s)*white+s*v*(p.boost?1:white)
   })
   return {...p,cal,hsiPower}
 }
 if(p.mode==='CIE xy')return {...p,input:p.xyInput??p.input}
 return p
}
