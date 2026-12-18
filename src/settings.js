import {modeDefaults} from './modes.js'
import {measuredProfiles,previousWhites,whitePresets,defaults,linkedCalibration,pwmSteps} from './model.js'
const key='dc7-v1'
export function restore(){
  const stored=JSON.parse(localStorage.getItem(key))
  if(!stored)return {...modeDefaults,...defaults,source:'measured',cal:measuredProfiles.ra[3200]}
  const saved={...modeDefaults,...defaults,source:'datasheet',...stored}
  if(saved.r9Min===90)saved.priority='r9'
  delete saved.r9Min
  const oldKey=Object.keys(previousWhites).find(k=>String(saved.cal)===String(previousWhites[k]))
  if(!saved.raVersion && oldKey)saved.cal=whitePresets[oldKey]
  return {...saved,loss:saved.loss.map((v,i)=>{
    if(!saved.photoRedVersion && i===4 && v===.5)return defaults.loss[i]
    if(!saved.redLossVersion && i===0 && v===.45)return defaults.loss[i]
    if(!saved.blueLossVersion && (i===2||i===5) && v===.1)return defaults.loss[i]
    if(!saved.greenAmberVersion && ((i===1&&v===.15)||(i===3&&v===.3)))return defaults.loss[i]
    return v
  }),cal:!saved.whiteVersion&&String(saved.cal)==='40,20,10,30'?defaults.cal:linkedCalibration(saved.cal),steps:pwmSteps(saved.steps)}
}
export function persist(p){
  localStorage.setItem(key,JSON.stringify({...p,raVersion:1,whiteVersion:1,blueLossVersion:1,greenAmberVersion:1,redLossVersion:1,photoRedVersion:1}))
}
export function coefficient(text){
  const n=text.trim().replace(',','.')
  if(!/^-?(?:\d+|\d*\.\d{1,3})$/.test(n))return null
  return +n>=-.2 && +n<=1 ? +n : null
}
