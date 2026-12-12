# Offline only. Reads retained files; never imports MIDI or accesses hardware.
from pathlib import Path
import json,hashlib
folder=Path(__file__).resolve().parent
plan=json.loads((folder/'plan.json').read_text(encoding='utf-8'))
report=json.loads((folder/'result/mcp-report.json').read_text(encoding='utf-8'))
data=(folder/'result/midi-audit.jsonl').read_bytes()
assert report['status']=='PASS' and report['failure'] is None and report['cleanupFailure'] is None
assert report['audit']['sha256']==hashlib.sha256(data).hexdigest()
addresses={'TemporaryAmpType':[96,0,0,81],'TemporaryGain':[96,0,0,82],'TemporaryBass':[96,0,0,84],'TemporaryMiddle':[96,0,0,85],'TemporaryTreble':[96,0,0,86],'TemporaryPresence':[96,0,0,87],'TemporaryLevel':[96,0,0,88],'BoosterOn':[96,0,0,48],'ModOn':[96,0,1,64],'FxOn':[96,0,3,76],'DelayOn':[96,0,5,96],'ReverbOn':[96,0,6,16],'NoiseSuppressorOn':[96,0,6,99],'NoiseSuppressorThreshold':[96,0,6,100]}
addresses.update(BoosterType=[96,0,0,49],BoosterDrive=[96,0,0,50],BoosterLevel=[96,0,0,55],BoosterSoloOn=[96,0,0,53],BoosterDirectMix=[96,0,0,56],ReverbType=[96,0,6,17],ReverbLevel=[96,0,6,24])
expected_keys={'TemporaryLevel',*[c['key'] for c in plan['changes']],*plan['readOnlyKeys']}
addresses={k:v for k,v in addresses.items() if k in expected_keys}
assert set(addresses)==expected_keys
lengths={k:2 if k=='DelayTime' else 1 for k in addresses}
keys={tuple(v):k for k,v in addresses.items()}; targets={c['key']:c['value'] for c in plan['changes']}
observed={}; initial={}; pending=None; attempt=None; writes=[]; written=set(); counts={'identity':0,'rq1':0,'dt1':0,'received':0}; identity_seen=False
final_level=min(report['application']['before']['TemporaryLevel'],30)
for index,row in enumerate(map(json.loads,data.splitlines()),1):
 assert row['sequence']==index
 direction=row['direction']
 if direction=='GUARD_READY':
  assert index==1; continue
 assert direction in ('TX_ATTEMPT','TX_NATIVE_RETURNED','RX'), direction
 frame=bytes.fromhex(row['hex'])
 if direction=='TX_ATTEMPT':
  assert attempt is None; attempt=frame; continue
 if direction=='TX_NATIVE_RETURNED':
  assert attempt==frame; attempt=None
  if frame==bytes([240,126,127,6,1,247]):
   assert pending is None and not identity_seen; pending='identity'; counts['identity']+=1; continue
  assert frame[:7]==bytes([240,65,0,0,0,0,51]) and frame[-1]==247 and sum(frame[8:-1])%128==0
  key=keys[tuple(frame[8:12])]
  if frame[7]==17:
   assert len(frame)==18 and frame[12:16]==bytes([0,0,0,lengths[key]]) and pending is None
   pending=key; counts['rq1']+=1
  else:
   assert frame[7]==18 and len(frame)==15 and identity_seen
   value=frame[12]; counts['dt1']+=1
   if not writes:
    assert len(initial)==len(addresses)
    if initial['TemporaryLevel'] != 0: assert key=='TemporaryLevel' and value==0
   writes.append({'key':key,'value':value})
   if key=='TemporaryLevel':
    assert value in (0,final_level)
    if value: assert all(observed.get(k)==v for k,v in targets.items())
   else:
    assert value==targets[key] and observed.get('TemporaryLevel')==0 and key not in written
    written.add(key)
 else:
  counts['received']+=1
  if pending=='identity':
   assert len(frame)==15 and frame[:10]==bytes([240,126,0,6,2,65,51,3,0,0]) and frame[-1]==247
   identity_seen=True
  else:
   assert pending in addresses and len(frame)==14+lengths[pending]
   assert frame[:8]==bytes([240,65,0,0,0,0,51,18]) and frame[-1]==247 and sum(frame[8:-1])%128==0
   assert list(frame[8:12])==addresses[pending]
   value=0
   for byte in frame[12:-2]:value=value*128+byte
   observed[pending]=value; initial.setdefault(pending,value)
  pending=None
assert pending is None and attempt is None
assert all(observed[k]==v for k,v in targets.items())
assert observed==report['application']['after'] and initial==report['application']['before']
assert all(observed[k]==initial[k] for k in plan['readOnlyKeys'])
assert not any(w['key'] in plan['readOnlyKeys'] for w in writes)
assert observed['TemporaryLevel']==report['application']['finalLevel']==final_level
if final_level > 0: assert writes[-1]=={'key':'TemporaryLevel','value':final_level}
assert counts=={k:report['audit'][k] for k in counts} and report['audit']['blocked']==0
assert not report['disconnected']['connected'] and not report['disconnected']['locked']
for name in ['runner.mjs','guard.mjs','plan.json']:
 assert hashlib.sha256((folder/name).read_bytes()).hexdigest()==report['sourceFiles']['session/'+name]
print(json.dumps({'status':'PASS','mode':'offline-only-no-hardware','counts':counts,'writes':writes,'before':initial,'finalReadbacks':observed,'auditSha256':hashlib.sha256(data).hexdigest(),'audibleResultVerified':False},indent=2))
