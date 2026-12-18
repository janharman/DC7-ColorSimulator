// CIE 1931 2° observer, 380–780 nm, 5 nm spacing.
export const cmf=[
[.001368,.000039,.00645],[.002236,.000064,.01055],[.004243,.00012,.02005],[.00765,.000217,.03621],
[.01431,.000396,.06785],[.02319,.00064,.1102],[.04351,.00121,.2074],[.07763,.00218,.3713],
[.13438,.004,.6456],[.21477,.0073,1.039],[.2839,.0116,1.3856],[.3285,.01684,1.623],
[.34828,.023,1.7471],[.34806,.0298,1.7826],[.3362,.038,1.7721],[.3187,.048,1.7441],
[.2908,.06,1.6692],[.2511,.0739,1.5281],[.19536,.09098,1.2876],[.1421,.1126,1.0419],
[.09564,.13902,.813],[.05795,.1693,.6162],[.03201,.20802,.4652],[.0147,.2586,.3533],
[.0049,.323,.272],[.0024,.4073,.2123],[.0093,.503,.1582],[.0291,.6082,.1117],
[.06327,.71,.07825],[.1096,.7932,.05725],[.1655,.862,.04216],[.22575,.91485,.02984],
[.2904,.954,.0203],[.3597,.9803,.0134],[.43345,.99495,.00875],[.51205,1,.00575],
[.5945,.995,.0039],[.6784,.9786,.00275],[.7621,.952,.0021],[.8425,.9154,.0018],
[.9163,.87,.00165],[.9786,.8163,.0014],[1.0263,.757,.0011],[1.0567,.6949,.001],
[1.0622,.631,.0008],[1.0456,.5668,.0006],[1.0026,.503,.00034],[.9384,.4412,.00024],
[.85445,.381,.00019],[.7514,.321,.0001],[.6424,.265,.00005],[.5419,.217,.00003],
[.4479,.175,.00002],[.3608,.1382,.00001],[.2835,.107,0],[.2187,.0816,0],
[.1649,.061,0],[.1212,.04458,0],[.0874,.032,0],[.0636,.0232,0],
[.04677,.017,.0000],[.0329,.01192,0],[.0227,.00821,0],[.01584,.005723,0],
[.011359,.004102,0],[.008111,.002929,0],[.00579,.002091,0],[.004109,.001484,0],
[.002899,.001047,0],[.002049,.00074,0],[.00144,.00052,0],[.001,.000361,0],
[.00069,.000249,0],[.000476,.000172,0],[.000332,.00012,0],[.000235,.000085,0],
[.000166,.00006,0],[.000117,.000042,0],[.000083,.00003,0],[.000059,.000021,0],[.000042,.000015,0]]
export const nm=cmf.map((_,i)=>380+i*5)
const sum=a=>a.reduce((s,v)=>s+v,0)
export const xyz=s=>[0,1,2].map(j=>5*sum(s.map((v,i)=>cmf[i][j]*v)))

// XE-G Rev 7F pp. 75,41,23,63,83,19. Example flux bins at 1 A.
// [assumed peak, left/right half widths, typical Vf, lm or radiant W]
export const specs=[
 [630,null,null,2.4,164],[524,null,null,2.75,380],[462,null,null,2.9,107],
 [605,null,null,3,260],[656,null,null,2.25,1.2],[444,null,null,3,1.5]]
// XE-G Royal Blue, visually sampled from the supplied plot (380–780 nm).
// Peak near 444 nm. Values in percent at 5 nm intervals from 400 nm.
const royalBlue=[0.1,0.2,0.4,1,2.7,8,19.5,40,77,99,65,37,24,13,7,4.5,2.6,1.5,0.9,0.5,0.3,0.2,0.1]
// XE-G Blue, same sampling interval, starting at 420 nm.
const blue=[0.1,0.5,1.5,4,10,20,39,70,97,91,60,39,27,17,10,6.4,4,2.4,1.4,0.9,0.6,0.4,0.2,0.1]
// XE-G Green, relative radiant power (%) every 5 nm from 465 nm.
const green=[0.1,0.2,0.5,1.1,2.3,4.8,9.3,16.9,30.6,51,76,96,99,88,68,51,39,29,20.5,14,9.4,6.6,4.5,3.1,2.1,1.5,1,0.7,0.5,0.3,0.2,0.1]
// XE-G PC Amber, relative radiant power (%) every 5 nm from 380 nm.
const pcAmber=[
 0.3,0.4,0.3,0.4,0.3,0.4,0.5,0.8,1.3,1.8,
 2,1.9,1.4,0.8,0.3,0.1,0,0,0,0,
 0.1,0.3,0.8,1.8,3.5,5.8,8.5,11,13.4,15.3,
 17,19,21.5,25,29.3,35,42,50,59.5,69,
 78,86,92,96.5,99.2,100,99.3,96.7,92.2,86.5,
 80.5,74,67.5,60.5,54,47.5,41.5,36,31.5,27.5,
 24,21,18,15.6,13.5,11.7,10,8.6,7.5,6.5,
 5.6,4.9,4.1,3.5,3,2.6,2.3,2,1.8,1.5,1.2
]
// XE-G Red, relative radiant power (%) every 5 nm from 570 nm.
const red=[0.1,0.2,0.4,0.8,1.5,2.9,5.3,9.5,16,27,45,73,100,66,26,10,4,1.8,0.9,0.4,0.2,0.1]
// XE-G Photo Red, relative radiant power (%) every 5 nm from 590 nm.
const photoRed=[0.1,0.2,0.4,0.8,1.4,2.5,4.4,7.2,11.8,18.5,29,47,72,99,81,39,14.5,6.1,2.5,1.3,0.7,0.4,0.2,0.1]
const samples=[[570,red],[465,green],[420,blue],[380,pcAmber],[590,photoRed],[400,royalBlue]]
export const spectra=specs.map(([,,,vf,flux],i)=>{
 const [start,points]=samples[i]
 const shape=nm.map(w=>(points[(w-start)/5]??0)/100)
 const norm=i<4?683*xyz(shape)[1]:5*sum(shape)
 return shape.map(x=>x*flux/(norm*vf))
})
export function srgb(X,Y,Z,normalize=false){
 const c=[3.2406*X-1.5372*Y-.4986*Z,-.9689*X+1.8758*Y+.0415*Z,.0557*X-.204*Y+1.057*Z]
 const scale=Math.max(normalize?1e-10:1,...c)
 return c.map(v=>Math.round(255*Math.max(0,v/scale)**(1/2.2)))
}
const uv=(x,y)=>[4*x/(12*y-2*x+3),6*y/(12*y-2*x+3)]
export function deltaUV(a,b){
 if(a.x==null||b.x==null)return null
 const [u,v]=uv(a.x,a.y),[u0,v0]=uv(b.x,b.y)
 return Math.hypot(u-u0,v-v0)
}
function locus(t){
 const [X,Y,Z]=xyz(nm.map(w=>(560/w)**5/Math.expm1(14387769/(w*t))))
 const x=X/(X+Y+Z),y=Y/(X+Y+Z)
 return {x,y,t,uv:uv(x,y)}
}
export const curve=Array.from({length:481},(_,i)=>locus(1000*(25**(i/480))))
export function color(spectrum){
 const [X,Y,Z]=xyz(spectrum),sum=X+Y+Z
 if(!sum)return {spectrum,rgb:'black'}
 const x=X/sum,y=Y/sum,[u,v]=uv(x,y)
 let d=Infinity,t,duv
 for(let i=1;i<curve.length;i++){
   const {uv:[a,b],t:t0}=curve[i-1],{uv:[c,e],t:t1}=curve[i]
   const dx=c-a,dy=e-b
   const f=Math.max(0,Math.min(1,((u-a)*dx+(v-b)*dy)/(dx*dx+dy*dy)))
   const dist=(u-a-f*dx)**2+(v-b-f*dy)**2
   if(dist<d){
     d=dist;t=t0+f*(t1-t0)
     duv=Math.sqrt(d)*Math.sign(dy*(u-a)-dx*(v-b))
   }
 }
 const rgb='rgb('+srgb(X/12,Y/12,Z/12).join(',')+')'
 return {spectrum,x,y,rgb,duv,cct:d<.05**2&&t>1000&&t<25000?Math.round(t):null}
}
