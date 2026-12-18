import test from 'node:test'
import assert from 'node:assert/strict'
import {mix,whitePresets,defaults,power,linkedCalibration} from './src/model.js'
test('white calibration',()=>{
 const m=mix({...defaults,cal:[40,20,10,30]})
 assert.equal(power(m.full),75)
 assert.ok(Math.abs(m.full[2]-.0145)<1e-12)
 assert.ok(Math.abs(m.full[5]-.271)<1e-12)
})
test('sharing and booster',()=>{
 assert.deepEqual(mix({...defaults,input:[0,100,0,100]}).full,[0,.5,0,.5,0,0])
 assert.deepEqual(mix({...defaults,input:[0,0,100,0]}).full,[0,0,1,0,0,1])
 const m=mix({...defaults,input:[0,0,10,0]})
 assert.ok(m.full[5]>190*m.full[2])
 assert.ok(Math.abs(power(m.full)-.75)<1e-10)
})
test('master within one count, power capped',()=>{
 for(const temp of [25,75,95,110])for(const input of [[85,32,55,12],[0,0,10,0],defaults.input]){
 const m=mix({...defaults,input,temp,thermal:true})
 for(let i=0;i<=100;i++){
 const a=m.at(i)
 assert.ok(a.w<=m.limit+1e-9)
 a.ticks.forEach((v,j)=>assert.ok(Math.abs(v-m.full[j]*defaults.steps*i/100)<1))
 }
 }
})

test('500000 steps preserves Blue at B=10%, Master=10%',()=>{
  assert.equal(defaults.steps,500000)
  const out=mix({...defaults,input:[0,0,10,0]}).at(10)
  assert.equal(out.ticks[2],7)
  assert.equal(out.ticks[5],1485)
})

test('timer period and full duty',()=>{
 for(const steps of [123,500000,625000]){
 const expected=Math.max(500000,steps)
 const m=mix({...defaults,input:[0,0,100,0],steps})
 assert.equal(m.at(100).ticks[2],expected)
 assert.equal(m.at(50).ticks[2],expected/2)
 assert.equal(m.at(0).ticks[2],0)
 }
 assert.equal(250e6/defaults.steps,500)
})

test('linked blue calibration before split',()=>{
 assert.deepEqual(linkedCalibration([40,20,12,30,40,6]),[40,20,10,30])
 for(const gain of [0,10,50,100]){
   const m=mix({...defaults,input:[0,0,50,0],boost:false,cal:defaults.cal.with(2,gain)})
   const x=.25*gain/100
   assert.ok(Math.abs(m.full[5]-(1-(1-x)**3))<1e-12)
   assert.ok(Math.abs(power(m.full)-75*x)<1e-10)
 }
})

test('red and blue share the same split curve and preserve legacy power',()=>{
 assert.deepEqual(linkedCalibration([45,20,10,30,30]),[40,20,10,30])
 assert.deepEqual(linkedCalibration([45,20,12,30,30,6]),[40,20,10,30])
 for(const gain of [0,10,40,100]){
   const m=mix({...defaults,input:[100,0,100,0],boost:false,share:false,cal:[gain,0,gain,0]})
   assert.equal(m.full[0],m.full[2])
   assert.equal(m.full[4],m.full[5])
   assert.ok(Math.abs(power(m.full)-150*gain/100)<1e-10)
 }
})

import {color,nm,spectra,xyz,specs} from './src/spectrum.js'
test('blackbody reference and darkness',()=>{
 const ref=color(nm.map(w=>(550/w)**5/Math.expm1(14387769/w/3200)))
 assert.ok(Math.abs(ref.cct-3200)<=1 && Math.abs(ref.duv)<.00001)
 assert.equal(ref.x.toFixed(3),'0.423')
 assert.ok(!mix(defaults).at(0).cct)
 assert.ok(!mix({...defaults,input:[0,0,100,0]}).at(100).cct)
})
test('spectra reproduce flux bins at 1 A',()=>{
 spectra.forEach((s,i)=>{
 const flux=i<4?683*xyz(s)[1]:5*s.reduce((a,b)=>a+b)
 assert.ok(Math.abs(flux*specs[i][3]-specs[i][4])<1e-8)
 })
})
test('calibrated mix has stable CCT while dimming',()=>{
 const m=mix(defaults)
 assert.equal(m.at(100).cct,m.at(10).cct)
})
test('Royal Blue sampled peak and asymmetric tails',()=>{
 const y=spectra[5]
 assert.equal(nm[y.indexOf(Math.max(...y))],445)
 assert.ok(y[nm.indexOf(470)]>2*y[nm.indexOf(420)])
})
test('Blue maximum on the 5 nm grid',()=>{
 const b=spectra[2]
 assert.equal(nm[b.indexOf(Math.max(...b))],460)
 assert.ok(b[nm.indexOf(480)]>b[nm.indexOf(445)])
})
test('Green peak and broad long-wavelength tail',()=>{
 const g=spectra[1]
 assert.equal(nm[g.indexOf(Math.max(...g))],525)
 assert.ok(g[nm.indexOf(550)]>1.5*g[nm.indexOf(500)])
})

test('PC Amber has a blue shoulder and broad emission through 780 nm',()=>{
 const a=spectra[3], peak=Math.max(...a)
 assert.equal(nm[a.indexOf(peak)],605)
 assert.ok(Math.abs(a[nm.indexOf(430)]/peak-.02)<1e-8)
 assert.ok(a[nm.indexOf(680)]/peak>.2)
 assert.ok(a.at(-1)>0)
})
test('Red peak and broader short-wavelength side',()=>{
 const r=spectra[0]
 assert.equal(nm[r.indexOf(Math.max(...r))],630)
 assert.ok(r[nm.indexOf(620)]>r[nm.indexOf(640)])
})
test('Photo Red peak, asymmetry and all six sampled spectra',()=>{
 const d=spectra[4]
 assert.equal(nm[d.indexOf(Math.max(...d))],655)
 assert.ok(d[nm.indexOf(640)]>d[nm.indexOf(670)])
 for(const s of spectra) assert.ok(s.length===nm.length && s.every(v=>Number.isFinite(v)&&v>=0))
})

test('white presets at rated power',()=>{
 for(const [k,cal] of Object.entries(whitePresets)){
  const m=mix({...defaults,cal})
  const {w,cct,duv}=m.at(100)
  assert.equal(cct,+k)
  assert.ok(Math.abs(duv)<.0003)
  assert.ok(Math.abs(w-75)<.001)
  assert.equal(m.scale,1)
  assert.ok(Math.abs(m.at(10).cct-k)<=2)
 }
})
test('XE-G blue compensation at 100 C before common power scaling',()=>{
 const full=mix({...defaults,input:[0,0,50,0],thermal:true,temp:100,share:false}).full
 const cold=mix({...defaults,input:[0,0,50,0]}).full
 assert.ok(Math.abs(full[2]*1.01125-cold[2])<1e-10)
 assert.ok(Math.abs(full[5]*.892-cold[5])<1e-10)
})
test('Green and PC Amber linear fit including intermediate temperatures',()=>{
 for(const [i,loss,tolerance] of [[1,[2.4,4.8,7.2,9.5,11.8,14],.25],[3,[1.9,3.8,5.1,6,7.1,9.5],.9]]){
   loss.forEach((v,j)=>assert.ok(Math.abs(v-defaults.loss[i]*(j+1)*12.5)<tolerance))
 }
})
test('Red linear loss at 1 A, 25 to 100 C',()=>{
 ;[16.2,33,50.4].forEach((v,i)=>assert.ok(Math.abs(v-defaults.loss[0]*25*(i+1))<.6))
})
test('Photo Red radiant flux fit at 1 A and correction before limiting',()=>{
 const k=defaults.loss[4]
 ;[16.2,31.3,45.2].forEach((v,i)=>assert.ok(Math.abs(v-k*25*(i+1))<.9))
 const p={...defaults,input:[25,0,0,0],thermal:true,temp:100}
 assert.ok(Math.abs(mix(p).full[4]*(1-.75*k)-mix({...p,temp:25}).full[4])<1e-10)
})
import {restore,persist,coefficient} from './src/settings.js'
test('settings survive reload including custom coefficients',t=>{
 const memory=new Map()
 Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:k=>memory.get(k)??null,setItem:(k,v)=>memory.set(k,v)}})
 t.after(()=>delete globalThis.localStorage)
 const p={...defaults,...modeDefaults,mode:'HSI',hue:276,saturation:67,kelvin:3900,input:[1,2,3,4],master:22.3,cal:[40,20,10,30],thermal:true,temp:74,boost:false,share:false,steps:625000,loss:[.45,.15,-.023,.3,.5,.1]}
 persist(p)
 const saved=restore()
 for(const k of Object.keys(p))assert.deepEqual(saved[k],p[k])
 assert.equal(coefficient('-0,023'),-.023)
 assert.equal(coefficient('0.667'),.667)
 assert.equal(coefficient(''),null)
 assert.equal(coefficient('1.5'),null)
})

import {matchColor} from './src/match.js'
test('CIE selection follows model with calibration, PWM and thermal limits',()=>{
 for(const p of [defaults,{...defaults,master:35,temp:80,thermal:true,boost:false}]){
   const target=mix({...p,input:[70,88,60,35]}).at(p.master)
   const input=matchColor(p,target)
   const m=mix({...p,input}),result=m.at(p.master)
   assert.ok(Math.hypot(result.x-target.x,result.y-target.y)<.003)
   assert.ok(result.w<=m.limit*p.master/100+1e-8)
 }
})
test('CIE selection handles zero master and unreachable targets',()=>{
 const input=matchColor({...defaults,master:0},{x:.18,y:.78})
 assert.ok(input.every(v=>v>=0&&v<=100))
 assert.ok(mix({...defaults,input}).at(100).y>.7)
 assert.equal(matchColor({...defaults,thermal:true,temp:110},{x:.33,y:.33}),null)
})
import {resolveMode,modeDefaults} from './src/modes.js'
test('CCT sweep 3200 through 5600 with shared intensity',()=>{
 for(let kelvin=3200;kelvin<=5600;kelvin++){
   const m=mix(resolveMode({...defaults,mode:'CCT',kelvin}))
   const o=m.at(100)
   assert.ok(Math.abs(o.cct-kelvin)<=6 && Math.abs(o.duv)<.0012)
   assert.ok(Math.abs(o.w-75)<.001)
   assert.ok(Math.abs(m.at(50).w-37.5)<.001)
 }
})
test('HSI white, wrap, amber and power',()=>{
 const h=(hue,saturation)=>mix(resolveMode({...defaults,mode:'HSI',hue,saturation}))
 for(const sat of [0,50,100])assert.deepEqual(h(360,sat).full,h(0,sat).full)
 assert.ok(h(30,100).full[3]>.7)
 for(let i=0;i<360;i++){
   assert.equal(h(i,0).at(100).cct,3200)
   assert.ok(Math.abs(h(i,70).at(100).w-75)<.001)
 }
})
test('CIE mix is independent of manual sliders',()=>{
 const p={...defaults,mode:'CIE xy',xyInput:[10,20,30,40]}
 assert.deepEqual(resolveMode(p).input,p.xyInput)
 assert.deepEqual(resolveMode({...p,mode:'RGBA'}).input,defaults.input)
})

test('HSI at zero saturation matches all six RGBA white outputs',()=>{
 for(const cal of [...Object.values(whitePresets),[38,23,9,30]])for(const thermal of [true,false]){
   const p={...defaults,cal,thermal,temp:82,master:37}
   const hsi=resolveMode({...p,mode:'HSI',hue:157,saturation:0,input:[0,20,30,40]})
   assert.deepEqual(mix(hsi).at(p.master).ticks,mix(p).at(p.master).ticks)
 }
})

test('CIE slider follows the 5600 K metamer across the reported discontinuity',()=>{
 let p={...defaults,mode:'CIE xy',cal:whitePresets[5600],target:{x:.3799,y:.2788},xyInput:[3,24,40,87.5]}
 let last=mix(resolveMode(p)).at(100)
 for(const y of [.2789,.279,.2791,.2792,.2791,.279,.2789,.2788]){
   const target={x:.3799,y}
   p={...p,target,xyInput:matchColor(p,target,true)}
   const out=mix(resolveMode(p)).at(100)
   assert.ok(Math.hypot(out.x-target.x,out.y-y)<.00001)
   assert.ok(out.ticks.every((t,i)=>Math.abs(t-last.ticks[i])<=601))
   last=out
 }
})
test('continuous xy sweeps across both axes at each calibration',()=>{
 for(const cal of Object.values(whitePresets))for(const axis of ['x','y']){
   let p={...defaults,cal,mode:'CIE xy'}
   const start={x:.3799,y:.2788}
   p={...p,target:start,xyInput:matchColor(p,start)}
   let last=mix(resolveMode(p)).at(100)
   for(let i=1;i<=200;i++){
     const target={...start,[axis]:start[axis]+i/10000}
     p={...p,target,xyInput:matchColor(p,target,true)}
     const out=mix(resolveMode(p)).at(100)
     assert.ok(out.ticks.every((t,j)=>Math.abs(t-last.ticks[j])<=601))
     assert.ok(Math.hypot(out.x-target.x,out.y-target.y)<.0002)
     last=out
   }
 }
})

import {deltaUV} from './src/spectrum.js'
test('CIE 1960 distance includes saturated colors and excludes darkness',()=>{
 const m=mix({...defaults,input:[0,0,10,0]})
 assert.equal(deltaUV(m.at(100),m.at(100)),0)
 assert.ok(deltaUV(m.at(1),m.at(100))>0)
 assert.equal(deltaUV(m.at(0),m.at(100)),null)
})
test('unshared G+A follows the same Master',()=>{
 const p={...defaults,input:[0,100,0,100]}
 assert.equal(mix(p).at(50).w,37.5)
 assert.equal(mix({...p,share:false}).at(50).w,75)
})

import {cri,referenceSPD} from './src/cri.js'
test('CIE 015:2018 FL2 and FL7, reference Ra and R1–R14',()=>{
 const fixtures=[[[1.18,1.48,1.84,2.15,3.44,15.69,3.85,3.74,4.19,4.62,5.06,34.98,11.81,6.27,6.63,6.93,7.19,7.4,7.54,7.62,7.65,7.62,7.62,7.45,7.28,7.15,7.05,7.04,7.16,7.47,8.04,8.88,10.01,24.88,16.64,14.59,16.16,17.56,18.62,21.47,22.79,19.29,18.66,17.73,16.54,15.21,13.8,12.36,10.95,9.65,8.4,7.32,6.31,5.43,4.68,4.02,3.45,2.96,2.55,2.19,1.89,1.64,1.53,1.27,1.1,0.99,0.88,0.76,0.68,0.61,0.56,0.54,0.51,0.47,0.47,0.43,0.46,0.47,0.4,0.33,0.27],[56,77,90,57,59,67,74,33,-84,45,46,54,60,94,64]],[[2.56,3.18,3.84,4.53,6.15,19.37,7.37,7.05,7.71,8.41,9.15,44.14,17.52,11.35,12,12.58,13.08,13.45,13.71,13.88,13.95,13.93,13.82,13.64,13.43,13.25,13.08,12.93,12.78,12.6,12.44,12.33,12.26,29.52,17.05,12.44,12.58,12.72,12.83,15.46,16.75,12.83,12.67,12.45,12.19,11.89,11.6,11.35,11.12,10.95,10.76,10.42,10.11,10.04,10.02,10.11,9.87,8.65,7.27,6.44,5.83,5.41,5.04,4.57,4.12,3.77,3.46,3.08,2.73,2.47,2.25,2.06,1.9,1.75,1.62,1.54,1.45,1.32,1.17,0.99,0.81],[89,92,91,91,90,89,92,87,61,78,89,87,90,94,90]]]
 for(const [s,expected] of fixtures){
   const {ri,ra}=cri(s,color(s).cct)
   if(s===fixtures[0][0]){
     const q=tm30(s,color(s).cct)
     assert.ok(Math.abs(q.rf-70.12)<.05)
     assert.equal(q.points.length,16)
   }
   ;[...ri.slice(0,14),ra].forEach((v,i)=>assert.ok(Math.abs(Math.round(v)-expected[i])<=1))
 }
})
test('CRI references and invalid sources',()=>{
 for(const t of [3200,4400,5600,6500]){
   const c=cri(referenceSPD(t),t)
   assert.equal(c.ri.length,15)
   assert.ok(c.ri.every(v=>Math.round(v)===100))
 }
 assert.equal(cri(nm.map(()=>0),null),null)
 assert.equal(cri(spectra[0],3200),null)
})
for(const r9Min of [80,90])test('Ra priority, minimum R9 '+r9Min+' across the entire CCT range at 25 C',()=>{
 for(let kelvin=3200;kelvin<=5600;kelvin++){
   const o=mix(resolveMode({...defaults,priority:r9Min===80?'ra':'r9',mode:'CCT',kelvin})).at(100)
   const c=cri(o.spectrum,o.cct)
   assert.ok(c.ri[8]>=r9Min && c.ra>=(r9Min===80?86:85.4))
   assert.ok(Math.abs(o.cct-kelvin)<=1 && Math.abs(o.duv)<.00105)
 }
})

import {tm30,tmReference} from './src/tm30.js'
test('TM-30 reference vectors on unit circle, blackbody, blend and daylight',()=>{
 for(const t of [3200,4400,5600]){
   const q=tm30(tmReference(t),t)
   assert.equal(Math.round(q.rf),100)
   assert.equal(Math.round(q.rg),100)
   assert.ok(q.points.every(p=>Math.abs(Math.hypot(...p.to)-1)<1e-10))
 }
 assert.equal(tm30(nm.map(()=>0),null),null)
})
test('Priority Rf improves fidelity at white presets and preserves R9 across CCT',()=>{
 for(let kelvin=3200;kelvin<=5600;kelvin++){
   const output=priority=>mix(resolveMode({...defaults,priority,mode:'CCT',kelvin})).at(100)
   const o=output('rf')
   assert.ok(Math.abs(o.w-75)<.001 && Math.abs(o.cct-kelvin)<=2 && Math.abs(o.duv)<.001)
   assert.ok(cri(o.spectrum,o.cct).ri[8]>90)
   if([3200,4400,5600].includes(kelvin)){
     const fidelity=v=>tm30(v.spectrum,v.cct).rf
     assert.ok(fidelity(o)>Math.max(fidelity(output('ra')),fidelity(output('r9'))))
   }
 }
})
import {measuredProfiles,sources} from './src/model.js'
test('Measured RGBADY agrees with the spectrometer at common Master',()=>{
 const lux=[1590,3360,800,3080,207,82.1]
 const xy=[[.6843,.2951],[.1532,.7402],[.1263,.0747],[.5565,.4211],[.7126,.2738],[.1545,.0213]]
 const base=xyz(sources.measured[1])[1]
 sources.measured.forEach((s,i)=>{
   const {x,y}=color(s)
   assert.ok(Math.hypot(x-xy[i][0],y-xy[i][1])<.003)
   assert.ok(Math.abs(xyz(s)[1]/base*3360/lux[i]-1)<.02)
 })
})
test('Measured profiles track white with linked channels and power sharing',()=>{
 for(const priority of Object.keys(measuredProfiles)){
   for(let kelvin=3200;kelvin<=5600;kelvin+=10){
     const p=resolveMode({...defaults,mode:'CCT',source:'measured',priority,kelvin})
     const o=mix(p).at(100)
     assert.ok(Math.abs(o.cct-kelvin)<=3 && Math.abs(o.duv)<.00005)
     assert.ok(o.w<=75.000001 && o.w>74.99)
     assert.ok(cri(o.spectrum,o.cct).ri[8]>(priority==='r9'?90:80))
   }
 }
})
