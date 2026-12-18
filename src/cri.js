import {tcs,daylight} from './criData.js'
import {nm,xyz} from './spectrum.js'

// CIE 13.3:1995 test-colour method, with the simulator's estimated CCT.
export function referenceSPD(t,useDaylight=t>=5000){
 if(!useDaylight)return nm.map(w=>(560/w)**5/Math.expm1(14387769/(w*t)))
 const k=1000/t
 const x=t<=7000?.244063+.09911*k+2.9678*k*k-4.607*k**3:
   .23704+.24748*k+1.9018*k*k-2.0064*k**3
 const y=-3*x*x+2.87*x-.275
 const m=.0241+.2562*x-.7341*y
 const m1=(-1.3515-1.7703*x+5.9114*y)/m
 const m2=(.03-31.4424*x+30.0717*y)/m
 return daylight.map(([s0,s1,s2])=>s0+m1*s1+m2*s2)
}
function uvY(s){
 const [x,y,z]=xyz(s),den=x+15*y+3*z
 const u=4*x/den,v=6*y/den
 return {u,v,y,c:(4-u-10*v)/v,d:(1.708*v+.404-1.481*u)/v}
}
function sample(s,j,white,ref,adapt){
 const a=uvY(s.map((v,i)=>v*tcs[i][j]/1000))
 let {u,v}=a
 if(adapt){
   const c=a.c*ref.c/white.c,d=a.d*ref.d/white.d
   const den=16.518+1.481*c-d
   u=(10.872+.404*c-4*d)/den
   v=5.52/den
 }
 const w=25*Math.cbrt(100*a.y/white.y)-17
 return [13*w*(u-ref.u),13*w*(v-ref.v),w]
}
export function cri(s,cct){
 if(!cct)return null
 const r=referenceSPD(cct),ref=uvY(r),white=uvY(s)
 const distance=Math.hypot(white.u-ref.u,white.v-ref.v)
 if(!Number.isFinite(distance)||distance>.0054)return null
 const ri=tcs[0].map((_,j)=>{
   const a=sample(s,j,white,ref,true),b=sample(r,j,ref,ref,false)
   return 100-4.6*Math.hypot(...a.map((v,i)=>v-b[i]))
 })
 return {ri,ra:ri.slice(0,8).reduce((a,b)=>a+b)/8}
}
