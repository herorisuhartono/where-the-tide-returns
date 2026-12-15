"""Run from the project root after node tests/look.cjs with blender -b -P tools/fbx.py."""
import bpy, json, os, struct
from mathutils import Vector,Matrix,Quaternion
from pathlib import Path
from math import pi
src=Path.cwd()/'src/cast'
out=Path(os.environ.get('TIDE_OUTPUT','/tmp/mh5'))
out.mkdir(exist_ok=True,parents=True)
axis=Matrix.Rotation(pi/2,4,'X')
def v(p):return Vector((p[0],-p[2],p[1]))
def make(id):
 bpy.ops.wm.read_factory_settings(use_empty=True)
 sc=bpy.context.scene
 sc.render.fps=30
 sc.frame_start=1;sc.frame_end=91
 title=id.capitalize()
 data=json.load(open(src/(id+'.json')))
 bones=data['bones']
 rig=bpy.data.armatures.new(title+'Rig')
 obj=bpy.data.objects.new(title,rig)
 sc.collection.objects.link(obj)
 bpy.context.view_layer.objects.active=obj
 obj.select_set(True);obj.show_in_front=True
 bpy.ops.object.mode_set(mode='EDIT')
 for key,parent,head,tail in bones:
  b=rig.edit_bones.new(key);b.head=v(head);b.tail=v(tail)
  assert b.length>.0001,key
 for key,parent,head,tail in bones:
  if parent:rig.edit_bones[key].parent=rig.edit_bones[parent]
 bpy.ops.object.mode_set(mode='OBJECT')
 rig.display_type='STICK'
 buf=open(src/(id+'.bin'),'rb')
 def read(format,n):
  fmt='<'+format
  return list(struct.iter_unpack(fmt,buf.read(struct.calcsize(fmt)*n)))
 for label,tex,color,n,ni in data['parts']:
  pos=read('3f',n);uv=read('2f',n);bi=read('4B',n);bw=read('4B',n);tris=read('3H',ni//3)
  mesh=bpy.data.meshes.new(label)
  mesh.from_pydata([v(p) for p in pos],[],tris)
  layer=mesh.uv_layers.new()
  for li,loop in enumerate(mesh.loops):layer.data[li].uv=uv[loop.vertex_index]
  for f in mesh.polygons:f.use_smooth=True
  mesh.update()
  item=bpy.data.objects.new(label,mesh);sc.collection.objects.link(item)
  item.parent=obj
  mod=item.modifiers.new('Armature','ARMATURE');mod.object=obj
  vg=[item.vertex_groups.new(name=k[0]) for k in bones]
  for i in range(n):
   assert sum(bw[i])>0
   for j,w in zip(bi[i],bw[i]):
    if w:vg[j].add([i],w/sum(bw[i]),'REPLACE')
  mat=bpy.data.materials.new(title+'_'+label);mat.use_nodes=True
  nodes=mat.node_tree.nodes
  bsdf=nodes['Principled BSDF']
  bsdf.inputs['Roughness'].default_value=.72
  rgb=tuple((int(color[i:i+2],16)/255)**2.2 for i in range(0,6,2))+(1.,)
  mat.diffuse_color=rgb;bsdf.inputs['Base Color'].default_value=rgb
  if tex:
   im=bpy.data.images.load(str(src/(tex+('.png' if tex=='messy' else '.jpg'))),check_existing=True)
   t=nodes.new('ShaderNodeTexImage');t.image=im;t.location=(-550,280)
   mat.node_tree.links.new(t.outputs[0],bsdf.inputs['Base Color'])
   if tex=='messy':mat.node_tree.links.new(t.outputs[1],bsdf.inputs['Alpha'])
  mesh.materials.append(mat)
 assert not buf.read()
 # Bring the rest-space Three.js rotations into each Blender bone's local basis.
 motion=json.load(open('/tmp/mh5/'+id+'.motion'))
 obj.animation_data_create()
 for clip,frames in motion.items():
  action=bpy.data.actions.new(clip);action.use_fake_user=True
  obj.animation_data.action=action
  for frame,values in enumerate(frames,1):
   for (k,p,head,_),row in zip(bones,values):
    bone=obj.pose.bones[k]
    basis=rig.bones[k].matrix_local.to_3x3()
    q=Quaternion((row[6],row[3],-row[5],row[4]))
    local=(basis.inverted()@q.to_matrix()@basis).to_quaternion()
    if local.w<0:local.negate()
    bone.rotation_quaternion=local
    bone.keyframe_insert(data_path='rotation_quaternion',frame=frame)
    if k=='pelvis':
     bone.location=basis.inverted()@(v(row)-v(head))
     bone.keyframe_insert(data_path='location',frame=frame)
 obj.animation_data.action=bpy.data.actions['Idle'];sc.frame_set(1)
 bpy.ops.file.pack_all()
 bpy.ops.export_scene.fbx(filepath=str(out/(title+'.fbx')),object_types={'ARMATURE','MESH'},path_mode='COPY',embed_textures=True,add_leaf_bones=False,bake_anim=True,bake_anim_use_nla_strips=False,bake_anim_use_all_actions=True,bake_anim_simplify_factor=0.0,axis_forward='-Z',axis_up='Y',apply_scale_options='FBX_SCALE_UNITS')
 # Blender's shaded view uses the same color multipliers as the game.
 for mat in bpy.data.materials:
  if not mat.use_nodes:continue
  nodes=mat.node_tree.nodes
  tex=next((n for n in nodes if n.type=='TEX_IMAGE'),None)
  if tex is None:continue
  tint=nodes.new("ShaderNodeMixRGB")
  tint.blend_type='MULTIPLY'
  tint.location=(-275,300)
  tint.inputs[0].default_value=1
  tint.inputs[2].default_value=mat.diffuse_color
  mat.node_tree.links.new(tex.outputs[0],tint.inputs[1])
  mat.node_tree.links.new(tint.outputs[0],nodes['Principled BSDF'].inputs['Base Color'])
 bpy.ops.wm.save_as_mainfile(filepath=str(out/(title+'.blend')))
 bpy.ops.wm.read_factory_settings(use_empty=True)
 bpy.ops.import_scene.fbx(filepath=str(out/(title+'.fbx')),use_anim=True)
 arm=next(o for o in bpy.context.scene.objects if o.type=='ARMATURE')
 meshes=[o for o in bpy.context.scene.objects if o.type=='MESH']
 print('VERIFY',title,len(arm.data.bones),len(meshes),[a.name for a in bpy.data.actions])
 assert len(arm.data.bones)==58 and len(bpy.data.actions)==3
 assert all(o.find_armature()==arm and all(1<=len(pt.groups)<=4 and abs(sum(g.weight for g in pt.groups)-1)<.001 for pt in o.data.vertices) for o in meshes)
 for a in bpy.data.actions:
  arm.animation_data.action=a
  start,end=map(round,a.frame_range)
  assert end>start
  def pose(t):
   bpy.context.scene.frame_set(t)
   return [v for b in arm.pose.bones for row in b.matrix for v in row]
  first=pose(start); mid=pose(start+7)
  assert max(abs(x-y) for x,y in zip(first,mid))>.002
  if not a.name.endswith('Talk'):
   assert max(abs(x-y) for x,y in zip(first,pose(end)))<.002
 assert all(i.has_data for i in bpy.data.images if i.source=='FILE')
 print('PASS',title,'skinning and embedded images')
for name in ['survivor','nia']:make(name)
