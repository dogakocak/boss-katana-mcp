# Independent retained-byte verification only; no MIDI imports or hardware access.
from pathlib import Path
import json,hashlib
f=Path(__file__).resolve().parent
plan=json.loads((f/'plan.json').read_text())
backup=json.loads((f/'result/partial-backup.json').read_text())
save=json.loads((f/'result/report.json').read_text())
verify=json.loads((f/'readonly-verification/report.json').read_text())
relative={'TemporaryLevel':[0,88],'TemporaryAmpType':[0,81],'TemporaryGain':[0,82],'TemporaryBass':[0,84],'TemporaryMiddle':[0,85],'TemporaryTreble':[0,86],'TemporaryPresence':[0,87],'NoiseSuppressorOn':[6,99],'NoiseSuppressorThreshold':[6,100],'ModOn':[1,64],'FxOn':[3,76],'DelayOn':[5,96],'BoosterType':[0,49],'BoosterDrive':[0,50],'BoosterLevel':[0,55],'BoosterSoloOn':[0,53],'BoosterDirectMix':[0,56],'ReverbType':[6,17],'ReverbLevel':[6,24],'BoosterOn':[0,48],'ReverbOn':[6,16],'DelayLevel':[5,102],'DelayTime':[5,98],'DelayFeedback':[5,100]}
address={}
for slot in (0,1,2):
 for key,tail in relative.items():address[tuple([96 if slot==0 else 16,slot]+tail)]=(slot,key,2 if key=='DelayTime' else 1)
 for offset in range(0,16,2):address[(96 if slot==0 else 16,slot,0,offset)]=(slot,'Name'+str(offset),2)
address[(0,1,0,0)]=(-1,'Selected',2)
identity=bytes([240,126,127,6,1,247])
def replay(directory,readonly=False):
 report=verify if readonly else save
 raw=(f/directory/'midi-audit.jsonl').read_bytes()
 assert hashlib.sha256(raw).hexdigest()==report['audit']['sha256']
 rows=[json.loads(x) for x in raw.splitlines()]
 counts={'identity':0,'rq1':0,'dt1':0,'persistentSaves':0,'rx':0,'blocked':0}
 observed={};attempt=None;backup_retained=False;writes=[];pending=None
 for seq,row in enumerate(rows,1):
  assert row['sequence']==seq
  direction=row['direction']
  if direction=='JOURNAL':
   if row['stage']=='backup-retained':backup_retained=True
   continue
  assert direction in ('TX_ATTEMPT','TX_NATIVE_RETURNED','RX','KNOWN_UNRELATED_RX')
  b=bytes.fromhex(row['hex'])
  if direction=='KNOWN_UNRELATED_RX':continue
  if direction=='TX_ATTEMPT':assert attempt is None;attempt=b;continue
  if direction=='TX_NATIVE_RETURNED':
   assert attempt==b;attempt=None
   if b==identity:counts['identity']+=1;continue
   assert b[:7]==bytes([240,65,0,0,0,0,51]) and b[-1]==247 and sum(b[8:-1])%128==0
   a=tuple(b[8:12]);data=list(b[12:-2])
   if b[7]==17:
    assert len(b)==18 and a in address
    slot,key,length=address[a];assert list(b[12:16])==[0,0,0,length]
    counts['rq1']+=1;pending=(a,slot,key,length);continue
   assert b[7]==18 and not readonly and backup_retained
   counts['dt1']+=1;writes.append({'address':list(a),'data':data})
   if a==(127,0,0,1):assert data in ([1],[0])
   elif a==(127,0,1,4):
    assert data==[0,2]
    assert all(observed.get((0,k))==v for k,v in backup['temporary']['values'].items())
    counts['persistentSaves']+=1
   elif a==(96,0,0,0):assert data==backup['temporary']['name']
   else:
    assert a in address
    slot,key,length=address[a];assert slot==0 and length==1 and key in plan['expected']
    value=data[0];assert len(data)==1
    if key=='TemporaryLevel':
     assert value in (0,70)
     if value:assert all(observed.get((0,k))==v for k,v in backup['temporary']['values'].items() if k!='TemporaryLevel')
    else:assert value==plan['expected'][key] and observed.get((0,'TemporaryLevel'))==0
  else:
   counts['rx']+=1
   if b[:2]==bytes([240,126]):
    assert len(b)==15 and b[:10]==bytes([240,126,0,6,2,65,51,3,0,0]) and b[-1]==247;continue
   assert b[:8]==bytes([240,65,0,0,0,0,51,18]) and b[-1]==247 and sum(b[8:-1])%128==0
   a=tuple(b[8:12])
   if a in address:
    slot,key,length=address[a]
    if len(b)==14+length:
     value=0
     for x in b[12:-2]:value=value*128+x
     observed[(slot,key)]=value
   if readonly:
    assert pending and a==pending[0] and len(b)==14+pending[3];pending=None
 assert attempt is None and counts=={k:report['audit'][k] for k in counts}
 assert counts['persistentSaves']==(0 if readonly else 1)
 if readonly:
  assert pending is None
  for slot,field in [(2,'saved'),(1,'protectedCh1'),(0,'temporary')]:
   snap=verify[field]
   for key,value in snap['values'].items():assert observed[(slot,key)]==value
   name=[]
   for offset in range(0,16,2):v=observed[(slot,'Name'+str(offset))];name.extend([v>>7,v&127])
   assert name==snap['name']
  assert observed[(-1,'Selected')]==verify['selectedChannelRaw']==2
 return counts,writes
assert save['status']==verify['status']=='PASS' and save['cleanupFailure'] is None and verify['cleanupFailure'] is None
save_counts,writes=replay('result')
readonly_counts,_=replay('readonly-verification',True)
assert verify['saved']==verify['temporary']==backup['temporary']
assert verify['protectedCh1']==backup['protectedCh1']
assert all(verify['saved']['values'][k]==v for k,v in plan['expected'].items())
previous=f.parent/'gen1-save-ch2-20261107-165338'
prior=json.loads((previous/'result/report.json').read_text())
assert prior['audit']['persistentSaves']==prior['audit']['dt1']==0
for name,sha in save['sourceSha256'].items():assert hashlib.sha256((f/name).read_bytes()).hexdigest()==sha
result={'status':'PASS','mode':'offline-only','persistentSavesAcrossAttempts':1,'saveData':[0,2],'saveCounts':save_counts,'readOnlyCounts':readonly_counts,'storedMatchesApproved':True,'protectedCh1SampleUnchanged':True,'temporaryMatchesStored':True,'savedName':bytes(verify['saved']['name']).decode('ascii').rstrip(),'powerCycleVerified':False,'saveAuditSha256':save['audit']['sha256'],'readonlyAuditSha256':verify['audit']['sha256']}
(f/'offline-verification.json').write_text(json.dumps(result,indent=2)+'\n')
print(json.dumps(result,indent=2))
