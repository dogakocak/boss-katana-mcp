import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { createNativeMidiBackend } from '../../../dist/gen1/native-midi.js';
import { selectPorts } from '../../../dist/gen1/adapter.js';
import { parameter, GEN1_PARAMETERS, validateWrite } from '../../../dist/gen1/parameters.js';
import { isKnownUnrelatedReply } from '../../../dist/gen1/save-channel1.js';
import { encodeRead, encodeData, decodeData, identityRequest, verifyIdentity } from '../../../dist/gen1/protocol.js';
import { KEYS, snapshot, equal, saveApprovedCh2 } from './transaction.mjs';
const [action, approval, master] = process.argv.slice(2);
if (!['save','verify'].includes(action)) throw Error('Explicit save or verify action required');
if (action === 'save' && (approval !== '--overwrite-ch2-approved' || master !== '--low-master-confirmed')) throw Error('CH2/MASTER approval flags required');
const session = path.dirname(fileURLToPath(import.meta.url)), plan = JSON.parse(fs.readFileSync(path.join(session,'plan.json'),'utf8'));
if (plan.overwriteChannel2Approved !== true) throw Error('Missing CH2 plan approval');
const dir = path.join(session, action === 'save' ? 'result' : 'readonly-verification'); fs.mkdirSync(dir);
const digest = p => createHash('sha256').update(fs.readFileSync(p)).digest('hex');
const jsonWrite = (file, value) => { const fd = fs.openSync(file,'wx'); try { fs.writeSync(fd,JSON.stringify(value,null,2)+'\n'); fs.fsyncSync(fd); } finally { fs.closeSync(fd); } };
const report = { status:'RUNNING', action, target:'Bank A / CH2', startedAtUtc:new Date().toISOString(), events:[], failure:null, cleanupFailure:null,
  sourceSha256:Object.fromEntries(['run.mjs','transaction.mjs','plan.json'].map(n=>[n,digest(path.join(session,n))])) };
const auditPath = path.join(dir,'midi-audit.jsonl'), auditFd = fs.openSync(auditPath,'wx'); let sequence=0;
const log = e => { fs.writeSync(auditFd,JSON.stringify({sequence:++sequence,timeUtc:new Date().toISOString(),...e})+'\n'); fs.fsyncSync(auditFd); };
const hex = a => Array.from(a,b=>b.toString(16).padStart(2,'0').toUpperCase()).join(' ');
const rules=new Map([[hex(identityRequest()),{kind:'identity'}]]), addresses=[];
for(const slot of [0,1,2]) {
  for(const key of KEYS) { const p=parameter(key,true), address=slot===0?p.address:[16,slot,...p.address.slice(2)]; const r={kind:'read',slot,key,address,length:p.length}; rules.set(hex(encodeRead(address,p.length)),r); addresses.push(r); }
  for(let i=0;i<16;i+=2){const r={kind:'read',slot,key:'Name'+i,address:[slot===0?96:16,slot,0,i],length:2};rules.set(hex(encodeRead(r.address,2)),r);addresses.push(r);}
}
const selected={kind:'read',key:'Selected',slot:-1,address:[0,1,0,0],length:2};rules.set(hex(encodeRead(selected.address,2)),selected);addresses.push(selected);
let backup, pending; const seen=new Map(), ownWrites=[], counts=new Map();
const midi=createRequire(import.meta.url)('@julusian/midi'), nativeSend=midi.Output.prototype.sendMessage, nativeEmit=midi.Input.prototype.emit;
midi.Output.prototype.sendMessage=function(bytes){
  const frame=hex(bytes);let rule=rules.get(frame);
  if(action==='save' && backup){
    if(frame===hex(encodeData([127,0,0,1],[1])))rule={kind:'mode-enter'};
    if(frame===hex(encodeData([127,0,0,1],[0])))rule={kind:'mode-exit'};
    const fresh=KEYS.every(k=>seen.get('0:'+k)===backup.temporary.values[k]);
    if(fresh && frame===hex(encodeData([96,0,0,0],backup.temporary.name)))rule={kind:'name-preserve'};
    if(fresh && counts.get(hex(encodeData([96,0,0,0],backup.temporary.name)))===1 && frame===hex(encodeData([127,0,1,4],[0,2])))rule={kind:'save-ch2'};
    if(plan.reapplyApprovedTone===true){
      for(const [key,value] of Object.entries(plan.expected)){
        if(['DelayTime','DelayFeedback'].includes(key))continue;
        const p=validateWrite(key,value);
        for(const raw of key==='TemporaryLevel'?[0,value]:[value]){
          const safe=key==='TemporaryLevel' ? raw===0 || KEYS.filter(k=>k!=='TemporaryLevel').every(k=>seen.get('0:'+k)===backup.temporary.values[k]) : seen.get('0:TemporaryLevel')===0;
          if(safe && frame===hex(encodeData(p.address,[raw])))rule={kind:'prepare-tone',key,value:raw};
        }
      }
    }
  }
  const count=(counts.get(frame)??0)+1;
  if(!rule || count>(rule.kind==='read'?(rule.key==='TemporaryLevel'?64:12):1)){log({direction:'BLOCKED_TX',hex:frame});throw Error('Unapproved/repeated frame blocked before native send');}
  counts.set(frame,count);pending=rule.kind==='read'?rule:undefined;
  log({direction:'TX_ATTEMPT',...rule,hex:frame});if(!['read','identity'].includes(rule.kind))ownWrites.push([...bytes]);
  const result=nativeSend.call(this,bytes);log({direction:'TX_NATIVE_RETURNED',...rule,hex:frame});return result;
};
midi.Input.prototype.emit=function(event,...args){
  if(event==='message'){
    const bytes=args[1];log({direction:'RX',hex:hex(bytes)});
    for(const r of addresses)try{seen.set(r.slot+':'+r.key,decodeData(bytes,r.address,r.length));}catch{}
    if(pending && isKnownUnrelatedReply(bytes,pending,[...addresses,...GEN1_PARAMETERS],ownWrites)){log({direction:'KNOWN_UNRELATED_RX',hex:hex(bytes)});return false;}
  }
  return nativeEmit.call(this,event,...args);
};
let io;
try {
  if(action==='verify') { const prior=JSON.parse(fs.readFileSync(path.join(session,'result/report.json'),'utf8')); if(prior.audit.persistentSaves!==1)throw Error('Verify requires exactly one previous save; never resends it'); }
  const backend=createNativeMidiBackend();report.discovery=await backend.list();const ports=selectPorts(report.discovery);io=await backend.open(ports.input,ports.output);
  if(action==='save')report.application=await saveApprovedCh2(io,plan,b=>{jsonWrite(path.join(dir,'partial-backup.json'),b);backup=b;},e=>{report.events.push(e);log({direction:'JOURNAL',...e});});
  else {
    backup=JSON.parse(fs.readFileSync(path.join(session,'result/partial-backup.json'),'utf8'));
    verifyIdentity(await io.exchange(identityRequest(),2000));
    report.saved=await snapshot(io,2);report.protectedCh1=await snapshot(io,1);report.temporary=await snapshot(io,0);
    report.selectedChannelRaw=decodeData(await io.exchange(encodeRead([0,1,0,0],2),2000),[0,1,0,0],2);
    report.storedMatches=equal(report.saved,backup.temporary);report.protectedCh1SampleUnchanged=equal(report.protectedCh1,backup.protectedCh1);
    report.temporaryMatches=equal(report.temporary,backup.temporary);report.powerCycleVerified=false;
    if(!report.storedMatches || !report.protectedCh1SampleUnchanged)throw Error('Saved CH2/protected CH1 snapshot mismatch; no retry or write');
  }
  report.status='PASS';
}catch(error){report.status='FAIL';report.failure=String(error);process.exitCode=1;}
finally{
  try{await io?.close();}catch(e){report.cleanupFailure=String(e);report.status='FAIL';process.exitCode=1;}
  fs.fsyncSync(auditFd);fs.closeSync(auditFd);
  const rows=fs.readFileSync(auditPath,'utf8').trim().split('\n').filter(Boolean).map(JSON.parse),tx=rows.filter(r=>r.direction==='TX_NATIVE_RETURNED');
  report.audit={sha256:digest(auditPath),identity:tx.filter(r=>r.kind==='identity').length,rq1:tx.filter(r=>r.kind==='read').length,dt1:tx.filter(r=>!['read','identity'].includes(r.kind)).length,persistentSaves:tx.filter(r=>r.kind==='save-ch2').length,rx:rows.filter(r=>r.direction==='RX').length,blocked:rows.filter(r=>r.direction==='BLOCKED_TX').length};
  report.completedAtUtc=new Date().toISOString();jsonWrite(path.join(dir,'report.json'),report);console.log(JSON.stringify(report,null,2));
}
