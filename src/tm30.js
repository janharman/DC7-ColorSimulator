import {observer,ces} from './tmData.js'
import {referenceSPD} from './cri.js'
import {xyz} from './spectrum.js'

export function tmReference(t){
 if(t<=4000||t>=5000)return referenceSPD(t)
 const p=referenceSPD(t,false),d=referenceSPD(t,true)
 const fraction=(t-4000)/1000,wp=(1-fraction)/xyz(p)[1],wd=fraction/xyz(d)[1]
 return p.map((v,i)=>v*wp+d[i]*wd)
}

// CIECAM02, average surround, complete adaptation, LA=100, Yb=20.
const k=1/501,fl=100*k**4+.1*(1-k**4)**2*Math.cbrt(500)
const nbb=.725*5**.2
function cat([x,y,z]){
 return [.7328*x+.4296*y-.1624*z,-.7036*x+1.6975*y+.0061*z,.003*x+.0136*y+.9834*z]
}
function appearance(s){
 function integrate(j){
   let x=0,y=0,z=0
   for(let i=0;i<s.length;i++){
     const a=s[i]*(j<0?1:ces[i][j])
     x+=a*observer[i][0];y+=a*observer[i][1];z+=a*observer[i][2]
   }
   return cat([x,y,z])
 }
 const white=integrate(-1)
 function response(c){
   const f=(fl*Math.abs(c))**.42
   return .1+Math.sign(c)*400*f/(27.13+f)
 }
 const aw=3.05*(response(1)-.1)*nbb
 return Array.from({length:99},(_,i)=>{
   const [r,g,b]=integrate(i).map((v,j)=>v/white[j])
   const R=response(.7409792*r+.218025*g+.0410058*b)
   const G=response(.2853532*r+.6242014*g+.0904454*b)
   const B=response(-.009628*r-.005698*g+1.015326*b)
   const A=(2*R+G+.05*B-.305)*nbb
   const J=100*(A/aw)**(.69*(1.48+Math.sqrt(.2)))
   const a=R-12*G/11+B/11,b2=(R+G-2*B)/9
   const h=(Math.atan2(b2,a)+2*Math.PI)%(2*Math.PI)
   const t=50000/13*nbb*(Math.cos(h+2)+3.8)/4*Math.hypot(a,b2)/(R+G+1.05*B)
   const M=t**.9*Math.sqrt(J/100)*(1.64-.29**.2)**.73*fl**.25
   const radius=Math.log1p(.0228*M)/.0228
   return [1.7*J/(1+.007*J),radius*Math.cos(h),radius*Math.sin(h),h]
 })
}
function area(points){
 return points.reduce((sum,[x,y],i)=>{
   const [u,v]=points[(i+1)%16]
   return sum+x*v-y*u
 },0)/2
}
export function tm30(s,t){
 if(!t||!s.some(v=>v>0))return null
 const ref=appearance(tmReference(t)),test=appearance(s)
 const bins=Array.from({length:16},()=>[0,0,0,0,0])
 let error=0
 ref.forEach(([j,x,y,h],i)=>{
   const [l,u,v]=test[i],bin=bins[Math.floor(h*8/Math.PI)]
   error+=Math.hypot(j-l,x-u,y-v)
   bin[0]+=x;bin[1]+=y;bin[2]+=u;bin[3]+=v;bin[4]++
 })
 if(!Number.isFinite(error)||bins.some(b=>!b[4]))return null
 const points=bins.map(([x,y,u,v,count])=>{
   const r=Math.hypot(x,y)
   return {ref:[x/count,y/count],test:[u/count,v/count],from:[x/r,y/r],to:[u/r,v/r]}
 })
 const rg=100*area(points.map(p=>p.test))/area(points.map(p=>p.ref))
 return {points,rg,rf:10*Math.log1p(Math.exp((100-6.73*error/99)/10))}
}
