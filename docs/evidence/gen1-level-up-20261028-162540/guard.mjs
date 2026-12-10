// Operator-requested single-level write guard; manual session only.
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { GEN1_PARAMETERS } from '../../../dist/gen1/parameters.js';
import { decodeData,encodeData,encodeRead,identityRequest,verifyIdentity } from '../../../dist/gen1/protocol.js';
const plan=JSON.parse(fs.readFileSync(new URL('./plan.json',import.meta.url),'utf8'));
if(!process.env.KATANA_METAL_AUDIT || process.env.KATANA_GEN1_ALLOW_WRITES!=='1' || process.env.KATANA_GEN1_LOW_MASTER_CONFIRMED!=='1')throw Error('Manual write gates missing');
const hex=data=>Array.from(data,n=>n.toString(16).padStart(2,'0').toUpperCase()).join(' ');
const allowed=new Map([[hex(identityRequest()),{key:'Identity',kind:'identity'}]]);
for(const key of plan.readKeys){const p=GEN1_PARAMETERS.find(p=>p.key===key);allowed.set(hex(encodeRead(p.address,p.length)),{key,kind:'read'});}
const level=GEN1_PARAMETERS.find(p=>p.key==='TemporaryLevel');
allowed.set(hex(encodeData(level.address,[8])),{key:'TemporaryLevel',kind:'write',value:8});
const fd=fs.openSync(process.env.KATANA_METAL_AUDIT,'wx');let sequence=0,identityMatched=false;const counts=new Map(),observed=new Map();
function log(e){fs.writeSync(fd,JSON.stringify({sequence:++sequence,timeUtc:new Date().toISOString(),...e})+'\n');fs.fsyncSync(fd);}
const require=createRequire(import.meta.url),midi=require('@julusian/midi'),send=midi.Output.prototype.sendMessage,emit=midi.Input.prototype.emit;
midi.Output.prototype.sendMessage=function(data){
 const frame=hex(data),rule=allowed.get(frame),counter=rule&&rule.kind+':'+rule.key,count=(counts.get(counter)??0)+1;
 const maximum=rule?.kind==='read'?8:1;
 const unsafe=rule?.kind==='write'&&(!identityMatched||!plan.readKeys.every(k=>observed.has(k))||observed.get('TemporaryLevel')>=8);
 if(!rule||count>maximum||unsafe){log({direction:'BLOCKED_TX',hex:frame});throw Error('Unapproved or repeated frame blocked');}
 counts.set(counter,count);log({direction:'TX_ATTEMPT',...rule,hex:frame});const r=send.call(this,data);log({direction:'TX_NATIVE_RETURNED',...rule,hex:frame});return r;
};
midi.Input.prototype.emit=function(event,...args){
 if(event==='message'){
  log({direction:'RX',hex:hex(args[1])});try{verifyIdentity(args[1]);identityMatched=true;}catch{}
  for(const key of plan.readKeys){const p=GEN1_PARAMETERS.find(p=>p.key===key);try{observed.set(key,decodeData(args[1],p.address,p.length));}catch{}}
 }
 return emit.call(this,event,...args);
};
log({direction:'GUARD_READY',mode:'operator-approved-level8-only',allowedFrames:allowed.size});
process.once('exit',()=>{fs.fsyncSync(fd);fs.closeSync(fd);});
