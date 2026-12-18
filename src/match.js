import {mix,sources} from './model.js'
import {xyz} from './spectrum.js'

// XYZ is linear in spectral power. Integrate each LED once for fast trials.
const bases=Object.fromEntries(Object.entries(sources).map(([id,a])=>[id,a.map(xyz)]))
// Continue from the actual previous mix. Work before PWM quantization so
// rounding noise and Master changes cannot select a different metamer.
function follow(p,target,previous,distance){
  const basis=bases[p.source]??bases.datasheet
  const origin=mix({...p,input:previous})
  if(!origin.full.some(Boolean))return null
  const bound=12*distance
  let best=previous,score=Infinity
  function evaluate(input){
    const {full,flux}=mix({...p,input})
    let X=0,Y=0,Z=0,motion=0
    for(let i=0;i<6;i++){
      const delta=full[i]-origin.full[i]
      if(Math.abs(delta)>bound)return
      motion+=delta*delta
      const light=full[i]*flux[i]
      X+=light*basis[i][0]
      Y+=light*basis[i][1]
      Z+=light*basis[i][2]
    }
    const total=X+Y+Z
    if(!total)return
    const cost=(X/total-target.x)**2+(Y/total-target.y)**2+.0001*motion
    if(cost<score){score=cost;best=input}
  }
  evaluate(previous)
  for(let step=16;step>=.00005;step/=2){
    for(let pass=0;pass<4;pass++){
      const start=best
      for(let i=0;i<4;i++){
        const base=best
        for(const sign of [-1,1]){
          const v=Math.max(0,Math.min(100,base[i]+sign*step))
          if(v!==base[i])evaluate(base.with(i,v))
        }
      }
      if(best===start)break
    }
  }
  return best
}

export function matchColor(p,target,sliding=false){
  const basis=bases[p.source]??bases.datasheet
  if(sliding||p.target){
    const previous=p.xyInput??p.input
    const from=p.target??mix({...p,input:previous}).at(100)
    if(from.x!=null){
      const distance=Math.hypot(target.x-from.x,target.y-from.y)
      if(!distance)return previous
      if(sliding||distance<=.01){
        const result=follow(p,target,previous,distance)
        if(result)return result
      }
    }
  }
  const master=p.master||100
  function trial(input){
    const light=mix({...p,input}).drive(master).light
    let x=0,y=0,z=0
    for(let i=0;i<6;i++){
      x+=light[i]*basis[i][0]
      y+=light[i]*basis[i][1]
      z+=light[i]*basis[i][2]
    }
    const total=x+y+z
    if(!total)return {input,score:Infinity}
    // Prefer brighter solutions when xy errors are almost equal.
    const score=(x/total-target.x)**2+(y/total-target.y)**2-1e-6*y*100/master
    return {input,score}
  }
  const seeds=[trial(p.input),trial([100,100,100,100])]
  for(let i=1;i<6**4;i++){
    seeds.push(trial([1,6,36,216].map(k=>Math.floor(i/k)%6*20)))
  }
  seeds.sort((a,b)=>a.score-b.score)
  let best=seeds[0]
  if(!Number.isFinite(best.score))return null
  for(let candidate of seeds.slice(0,16)){
    for(const step of [10,5,2,1,.5,.2,.1]){
      for(let pass=0;pass<12;pass++){
        const prev=candidate
        for(let i=0;i<4;i++)for(const d of [-step,step]){
          const v=Math.round((candidate.input[i]+d)*10)/10
          if(v<0||v>100)continue
          const next=trial(candidate.input.with(i,v))
          if(next.score<candidate.score)candidate=next
        }
        if(prev===candidate)break
      }
    }
    if(candidate.score<best.score)best=candidate
  }
  return best.input
}
