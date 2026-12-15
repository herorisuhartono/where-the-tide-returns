"""Verify the Unity mesh catalog, joint references, weights and two spawn poses."""
from pathlib import Path
import io,struct,math
root=Path('unity/Assets/Resources')
f=io.BytesIO(b''.join((root/p).read_bytes() for p in ('Atoll_0.bytes','Atoll_1.bytes')))
def read(fmt):
 return struct.unpack('<'+fmt,f.read(struct.calcsize('<'+fmt)))
def num():return read('i')[0]
def name():return f.read(num()).decode('ascii')
assert num()==5505
meshes=[]
for _ in range(num()):
 kind=num()
 joints=[]
 if kind==6:
  tex=name()
  if tex:assert (root/('Skin_'+tex+'.bytes')).exists()
  for j in range(num()):
   joints.append(num()); assert all(map(math.isfinite,read('3f')))
  assert len(joints)==58
 meshes.append(joints)
 n,indices=read('ii')
 for i in range(n):
  f.seek(36,1)
  if kind==6:
   assert max(read('4B'))<58
   assert abs(sum(read('4f'))-1)<1e-5
 assert max(read(str(indices)+'I'))<n
slots=num()
bones={}
for i in range(slots):
 idx=num()
 if idx==-1:
  parent=num()
  assert parent==-1 or parent in bones
  bones[i]=name()
 else:
  assert all(j in bones for j in meshes[idx])
assert len(bones)==116
for _ in range(num()):
 assert num()<len(meshes);f.seek(num()*52,1)
frames=[read(str(24+11*slots)+'f') for _ in range(2)]
assert all(math.isfinite(x) for frame in frames for x in frame)
assert [sum(frame[24+11*j] for j in bones) for frame in frames]==[58,116]
assert not f.read()
print('Validated both skeletons, skin data, FPP and TPP pose lengths',len(frames[0]))
