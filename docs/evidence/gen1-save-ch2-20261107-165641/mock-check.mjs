// Offline only: imports pure transaction/protocol, never native MIDI.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { KEYS, saveApprovedCh2 } from './transaction.mjs';
import { parameter } from '../../../dist/gen1/parameters.js';
import { encodeData } from '../../../dist/gen1/protocol.js';
const plan=JSON.parse(fs.readFileSync(new URL('./plan.json',import.meta.url),'utf8'));
function rig(failure){
  const mem=new Map(),sent=[];let retained=false;
  const put=(address,data)=>data.forEach((v,i)=>mem.set([...address.slice(0,3),address[3]+i].join(','),v));
  for(const key of KEYS){const p=parameter(key,true),v=plan.expected[key]??(key==='BoosterType'?12:0);put(p.address,p.length===2?[v>>7,v&127]:[v]);}
  put([96,0,0,0],Array.from('MY GEN CLEAN    ',c=>c.charCodeAt(0)));
  if(failure==='drift')put([96,0,5,102],[1]);
  if(failure==='reapply') {put([96,0,0,81],[23]);put([96,0,0,88],[30]);}
  const io={close:async()=>{},exchange:async frame=>{
    sent.push([...frame]);if(frame[1]===126)return [240,126,0,6,2,65,51,3,0,0,0,0,0,0,247];
    const a=frame.slice(8,12);return encodeData(a,Array.from({length:frame[15]},(_,i)=>mem.get([...a.slice(0,3),a[3]+i].join(','))??0));
  },send:async frame=>{
    assert(retained,'backup before every write');sent.push([...frame]);const a=frame.slice(8,12);
    if(a.join(',')==='127,0,0,1' && frame[12]===1 && failure==='fresh-drift')put([96,0,5,102],[1]);
    if(a.join(',')==='127,0,1,4'){
      assert.deepEqual(frame.slice(12,-2),[0,2]);if(failure==='uncertain')throw Error('uncertain');
      for(const [k,v]of [...mem])if(k.startsWith('96,0,'))mem.set(k.replace('96,0,','16,2,'),v);
    } else put(a,frame.slice(12,-2));
  }};
  const backup=async()=>{if(failure==='backup')throw Error('disk failed');retained=true;};
  return {io,sent,backup,saves:()=>sent.filter(f=>f[7]===18&&f.slice(8,12).join(',')==='127,0,1,4'),writes:()=>sent.filter(f=>f[7]===18)};
}
let passed=0;
{
  const r=rig();await assert.rejects(saveApprovedCh2(r.io,{...plan,overwriteChannel2Approved:false},r.backup,()=>{}),/approval/);assert.equal(r.sent.length,0);passed++;
}
for(const kind of ['drift','backup']){const r=rig(kind);await assert.rejects(saveApprovedCh2(r.io,{...plan,reapplyApprovedTone:false},r.backup,()=>{},async()=>{}));assert.equal(r.writes().length,0);passed++;}
{
  const r=rig();await saveApprovedCh2(r.io,plan,r.backup,()=>{},async()=>{});assert.equal(r.saves().length,1);
  assert.deepEqual(r.writes().map(f=>f.slice(8,12)),[[127,0,0,1],[96,0,0,0],[127,0,1,4],[127,0,0,1]]);passed++;
}
for(const kind of ['fresh-drift','uncertain']){const r=rig(kind);await assert.rejects(saveApprovedCh2(r.io,plan,r.backup,()=>{},async()=>{}));assert.equal(r.saves().length,kind==='uncertain'?1:0);assert.deepEqual(r.writes().at(-1),encodeData([127,0,0,1],[0]));passed++;}
{
 const r=rig('reapply');await saveApprovedCh2(r.io,plan,r.backup,()=>{},async()=>{});assert.equal(r.saves().length,1);
 assert.deepEqual(r.writes()[0],encodeData(parameter('TemporaryLevel').address,[0]));
 const modeIndex=r.writes().findIndex(f=>f.slice(8,12).join(',')==='127,0,0,1');
 assert.deepEqual(r.writes()[modeIndex-1],encodeData(parameter('TemporaryLevel').address,[70]));passed++;
}
console.log(JSON.stringify({status:'PASS',offline:true,hardwareIO:false,passed,cases:['approval','preflight-drift','backup-failure','CH2-only-once','fresh-drift','uncertain-no-retry','approved-reapply-muted']},null,2));
