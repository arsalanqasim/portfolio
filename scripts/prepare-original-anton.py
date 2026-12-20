"""Prepare only the original backup; run with Blender --background --python."""
import bpy, os, json, hashlib, math
from mathutils import Vector

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BASE = os.path.join(ROOT, 'assets', 'anton', 'original')
SOURCE = os.path.join(BASE, 'source', 'rango_sheriff_master.blend')
bpy.ops.wm.open_mainfile(filepath=SOURCE)
report = {'images':[], 'mesh':{}, 'source_hashes':{}}
for fn in os.listdir(os.path.join(BASE,'source')):
    with open(os.path.join(BASE,'source',fn),'rb') as f: report['source_hashes'][fn] = hashlib.sha256(f.read()).hexdigest()
texdir=os.path.join(BASE,'textures')
os.makedirs(texdir,exist_ok=True)
for im in bpy.data.images:
    if im.source != 'FILE': continue
    resolved = bpy.path.abspath(im.filepath)
    report['images'].append({'name':im.name, 'path':resolved, 'exists':os.path.isfile(resolved), 'packed':bool(im.packed_file), 'size':list(im.size)})
    if os.path.isfile(resolved):
        import shutil
        dest=os.path.join(texdir,os.path.basename(resolved))
        shutil.copy2(resolved,dest)
        im.filepath=dest
        im.reload()
    elif not im.packed_file:
        raise RuntimeError('Missing original texture: '+resolved)
    im.pack()
mesh=bpy.data.objects['Rango_Sheriff_HD']
rig=bpy.data.objects['Rango_Rig']
report['mesh']={'groups':{g.name:sum(1 for v in mesh.data.vertices for w in v.groups if w.group==g.index and w.weight>0.001) for g in mesh.vertex_groups}, 'modifiers': [{'name':m.name,'type':m.type,'levels':getattr(m,'levels',None),'render_levels':getattr(m,'render_levels',None)} for m in mesh.modifiers], 'pose': {p.name:list(p.rotation_euler) for p in rig.pose.bones}, 'uv_layers':[u.name for u in mesh.data.uv_layers]}
for o in bpy.data.objects:
    if o.type=='MESH': report.setdefault('props',[]).append({'name':o.name,'hide_render':o.hide_render,'hide_viewport':o.hide_viewport,'scale':list(o.scale),'parent_type':o.parent_type,'parent_bone':o.parent_bone})
with open(os.path.join(BASE,'reports','preparation.json'),'w') as f: json.dump(report,f,indent=2)
# A faithful initial review, before rig changes.
scene=bpy.context.scene
scene.render.engine='CYCLES'
scene.cycles.samples=24
scene.render.resolution_x=700
scene.render.resolution_y=850
scene.render.resolution_percentage=100
scene.render.film_transparent=True
camera=bpy.data.objects.get('Cam_Hero_Front')
camera.location=(1.8,-3.8,1.65)
target=Vector((0,0,0.72))
camera.rotation_euler=(target-camera.location).to_track_quat('-Z','Y').to_euler()
camera.data.type='ORTHO'
camera.data.ortho_scale=1.75
scene.camera=camera
scene.render.image_settings.file_format='PNG'
scene.render.filepath=os.path.join(BASE,'reports','master-before.png')
bpy.ops.render.render(write_still=True)
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(BASE,'original-prepared.blend'))
