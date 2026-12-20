"""Editorial Anton, derived ONLY from the preserved original mesh.

Builds an independent working master, web asset and rendered review. The existing
original exporter and all original source/public assets are read-only inputs.
"""
import os, hashlib, re

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
source_script = os.path.join(ROOT, 'scripts', 'export-original-anton.py')
code = open(source_script, encoding='utf8').read()

def replace(old, new):
    global code
    if old not in code:
        raise RuntimeError('Original exporter changed: missing anchor ' + old[:90])
    code = code.replace(old, new, 1)

replace("BASE=os.path.join(ROOT,'assets','anton','original')", "SOURCEBASE=os.path.join(ROOT,'assets','anton','original')\nBASE=os.path.join(ROOT,'assets','anton','editorial')\nos.makedirs(BASE,exist_ok=True)\nos.makedirs(os.path.join(BASE,'renders'),exist_ok=True)")
replace("os.path.join(BASE,'original-prepared.blend')", "os.path.join(SOURCEBASE,'original-prepared.blend')")
replace("os.path.join(BASE,'reports','components.json')", "os.path.join(SOURCEBASE,'reports','components.json')")

replace('# A single subdivision level retains the silhouette at a modest browser cost.', r'''
# Refine the original geometry before subdivision, preserving its UV layout.
# Iris components are tiny separate disks in this mesh; enlarging their visible
# silhouette is more useful at companion size than inventing a new face.
iris_ids=[]
for comp in components:
    zlo,zhi=comp['bounds'][2]
    if comp['count']==13 and zlo>1.18:
        ids=comp['ids']; center=sum((body.data.vertices[i].co for i in ids),Vector())/len(ids)
        for i in ids:
            body.data.vertices[i].co = center+(body.data.vertices[i].co-center)*1.75
        iris_ids.extend(ids)

# Reduce exaggerated normal-map relief, retain the original 2K painted detail.
# Material separation is retained in the PBR atlas; do not replace the costume.
for mat in body.data.materials:
    normal=next((n for n in mat.node_tree.nodes if n.type=='NORMAL_MAP'),None)
    if normal: normal.inputs['Strength'].default_value=.28
    bs=mat.node_tree.nodes.get('Principled BSDF')
    if bs:
        bs.inputs['Specular IOR Level'].default_value=.28
        bs.inputs['Subsurface Weight'].default_value=.035
        for link in list(mat.node_tree.links):
            if link.to_node==bs and link.to_socket.name=='Subsurface Weight':mat.node_tree.links.remove(link)

# Two subdivision levels smooth the original hat, fingers and face silhouette.
''')
replace('sub.levels=1', 'sub.levels=2')
replace("for name,scale in [('Attentive',1.035),('Thoughtful',.90)]:", "for name,scale in [('Attentive',1.075),('Thoughtful',.90),('Blink',.06)]:")

replace('# Add the requested modest sheriff badge to the original vest.', r'''
# Independent relaxed hand shapes keep all fingers attached to the original hand.
# This is not an articulated finger rig: modest curl only, with no lip-sync claim.
for side in ['L','R']:
    key=body.shape_key_add(name='Relax'+side)
    space=rig.data.bones['hand.'+side].matrix_local
    inv=space.inverted();g=body.vertex_groups['hand.'+side]
    for v in body.data.vertices:
        weight=next((w.weight for w in v.groups if w.group==g.index),0)
        if weight>.9:
            local=inv@v.co
            if local.y>.045:
                distance=local.y-.045; angle=min(distance/.11,.70)
                local.y=.045+.11*math.sin(angle)
                local.x+=(1 if side=='L' else -1)*.11*(1-math.cos(angle))
                key.data[v.index].co=space@local

# A quiet smile lifts the original mouth corners without separating the lips.
smile=body.shape_key_add(name='Smile')
for v in body.data.vertices:
    if 1.115<v.co.z<1.17 and v.co.y<-.07:
        influence=min(1,abs(v.co.x)/.10)
        smile.data[v.index].co.z+=.007*influence*influence

# Add the requested modest sheriff badge to the original vest.
''')
replace("clips={'Idle':6,'Greeting':2.8,'Guide':2.6,'Thinking':4,'Acknowledge':2.2,'QuickDraw':4.2}", "clips={'Idle':8,'Greeting':4,'Guide':3.2,'Thinking':5,'Acknowledge':2.8,'QuickDraw':4.2,'LookAround':6,'HatAdjust':4.8,'Settle':5.5}")
replace("t=(frame-1)/(frames-1)*duration;reset();e=envelope(t,duration);grip.value=0", "t=(frame-1)/(frames-1)*duration;reset();e=envelope(t,duration);grip.value=0\n        for k in body.data.shape_keys.key_blocks:\n            if k.name!='Basis':k.value=0\n        body.data.shape_keys.key_blocks['RelaxL'].value=.35\n        body.data.shape_keys.key_blocks['RelaxR'].value=.35")
replace("turn('spine_02',(.35*wave,0,0));turn('head',(.4*wave,0,.5*wave))", "turn('spine_02',(.5*wave,0,.2*wave));turn('head',(.65*wave,0,.6*wave))\n            turn('tail_03',(0,1.6*wave,0));turn('tail_06',(0,-2*wave,0))\n            blink=max(0,1-abs(t-3.4)/.15)\n            body.data.shape_keys.key_blocks['Blink'].value=blink")
replace("gesture_arm('L',(-.30,-.10,1.13),e,(-.43,.03,.88))\n            turn('hand.L',(0,0,8*math.sin(t*8)*e));turn('head',(2*e,0,-3*e))", "gesture_arm('L',(-.235,-.035,1.16),e,(-.40,.02,.99))\n            if e>.01:\n                p=rig.pose.bones['hand.L']; point_bone('hand.L',p.tail.lerp(Vector((-.185,-.055,1.30)),e))\n            turn('head',(1.5*e,0,-2*e))\n            body.data.shape_keys.key_blocks['Smile'].value=.4*e\n            body.data.shape_keys.key_blocks['RelaxL'].value=.35*(1-e)")
replace("gesture_arm('L',(-.40,-.10,.85),e,(-.31,.03,.67))", "gesture_arm('L',(-.38,-.16,.83),e,(-.31,.02,.67))")
replace("elif name=='QuickDraw':", """elif name=='LookAround':
            wave=math.sin(t/duration*math.tau)*e
            turn('head',(-1.5*e,2*wave,9*wave));turn('neck_02',(0,0,2*wave))
            body.data.shape_keys.key_blocks['Attentive'].value=.4*e
        elif name=='HatAdjust':
            gesture_arm('L',(-.235,-.035,1.16),e,(-.40,.02,.99))
            if e>.01:
                p=rig.pose.bones['hand.L']; point_bone('hand.L',p.tail.lerp(Vector((-.185,-.055,1.30)),e))
            turn('head',(2*e,0,-1.5*e))
            body.data.shape_keys.key_blocks['RelaxL'].value=.35*(1-e)
        elif name=='Settle':
            turn('spine_01',(0,1.2*e,0));turn('spine_02',(-.8*e,-1.2*e,1.5*e))
            turn('head',(1.2*e,0,-1.5*e));turn('tail_03',(0,4*e,0));turn('tail_06',(0,-3*e,0))
        elif name=='QuickDraw':""")
replace("grip.keyframe_insert('value',frame=frame)", "for k in body.data.shape_keys.key_blocks:\n            if k.name!='Basis': k.keyframe_insert('value',frame=frame)")
replace("if im.source=='FILE' and max(im.size)>1024:im.scale(1024,1024)", "if im.source=='FILE' and max(im.size)>2048:im.scale(2048,2048)")

# The remainder exports FIRST, then renders distinct review views with muted NLA.
marker='# Keep all tracks muted for a neutral fallback render.'
code=code[:code.index(marker)]+r'''
for track in rig.animation_data.nla_tracks:track.mute=True
for track in body.data.shape_keys.animation_data.nla_tracks:track.mute=True
for k in body.data.shape_keys.key_blocks:
    if k.name!='Basis':k.value=0
reset();scene.frame_set(1)
body.data.shape_keys.key_blocks['RelaxL'].value=.35
body.data.shape_keys.key_blocks['RelaxR'].value=.35

# Soft studio lighting reveals the original surface detail without washed highlights.
for ob in list(scene.objects):
    if ob.type=='LIGHT':bpy.data.objects.remove(ob,do_unlink=True)
def area(name,location,power,size,color):
    data=bpy.data.lights.new(name,'AREA');data.energy=power;data.shape='DISK';data.size=size;data.color=color
    ob=bpy.data.objects.new(name,data);scene.collection.objects.link(ob);ob.location=location
    ob.rotation_euler=(Vector((0,0,.85))-ob.location).to_track_quat('-Z','Y').to_euler()
area('Editorial_Key',(-2.3,-3.4,3.6),380,4,(1,.88,.74))
area('Editorial_Fill',(2,-2,1.5),180,3,(.80,.90,1))
area('Editorial_Rim',(1.8,1.5,2.3),280,2.5,(1,.80,.60))
scene.world.color=(.16,.16,.16)
scene.view_settings.view_transform='AgX'
scene.render.engine='CYCLES';scene.cycles.samples=32
scene.cycles.use_denoising=True
scene.render.film_transparent=True
scene.render.resolution_x=720;scene.render.resolution_y=900
scene.render.resolution_percentage=100
scene.render.image_settings.file_format='PNG'
camera=scene.camera;camera.data.type='ORTHO';camera.data.ortho_scale=1.67
def camera_at(position,target=(0,0,.69),scale=1.67):
    camera.location=position;camera.rotation_euler=(Vector(target)-camera.location).to_track_quat('-Z','Y').to_euler();camera.data.ortho_scale=scale
camera_at((1.6,-4.0,1.60))
for track in rig.animation_data.nla_tracks:track.mute=False
for track in body.data.shape_keys.animation_data.nla_tracks:track.mute=False
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(BASE,'anton-editorial-master.blend'))
bpy.ops.object.select_all(action='DESELECT')
for o in [rig,body,badge,gun]:o.select_set(True)
bpy.context.view_layer.objects.active=rig
bpy.ops.export_scene.gltf(filepath=os.path.join(PUBLIC,'anton-editorial.glb'),export_format='GLB',use_selection=True,export_animations=True,export_animation_mode='NLA_TRACKS',export_nla_strips=True,export_force_sampling=True,export_frame_range=False,export_skins=True,export_morph=True,export_yup=True,export_apply=False,export_tangents=True,export_image_format='JPEG',export_jpeg_quality=94,export_extras=False)

for track in rig.animation_data.nla_tracks:track.mute=True
for track in body.data.shape_keys.animation_data.nla_tracks:track.mute=True
def neutral():
    rig.animation_data.action=None;body.data.shape_keys.animation_data.action=None
    reset()
    for k in body.data.shape_keys.key_blocks:
        if k.name!='Basis':k.value=0
    body.data.shape_keys.key_blocks['RelaxL'].value=.35
    body.data.shape_keys.key_blocks['RelaxR'].value=.35
    scene.frame_set(1)
    rig.animation_data.action=bpy.data.actions['Idle']
    body.data.shape_keys.animation_data.action=bpy.data.actions['Idle_Face']
    scene.frame_set(1);bpy.context.view_layer.update()
neutral()
views=[('threequarter',(1.6,-4.0,1.60),(0,0,.69),1.67),('front',(0,-4,1.15),(0,0,.69),1.67),('side',(4,-.2,1.2),(0,.07,.69),1.67),('face',(.5,-3,1.55),(0,-.02,1.22),.59)]
for name,position,target,scale in views:
    camera_at(position,target,scale)
    scene.render.filepath=os.path.join(BASE,'renders',name+'.png')
    bpy.ops.render.render(write_still=True)
    if name=='threequarter':
        bpy.data.images['Render Result'].save_render(filepath=os.path.join(PUBLIC,'anton-editorial.png'),scene=scene)

camera_at((1.6,-4,1.60))
for name,frame in [('Greeting',58),('Guide',48),('Thinking',70),('LookAround',48),('HatAdjust',70),('Settle',70),('Idle',103)]:
    neutral()
    rig.animation_data.action=bpy.data.actions[name]
    body.data.shape_keys.animation_data.action=bpy.data.actions[name+'_Face']
    scene.frame_set(frame)
    scene.render.filepath=os.path.join(BASE,'renders',name.lower()+'.png')
    bpy.ops.render.render(write_still=True)
neutral()
with open(os.path.join(BASE,'manifest.json'),'w') as f:
    json.dump({'source':'../original/original-prepared.blend','model':'/anton/anton-editorial.glb','portrait':'/anton/anton-editorial.png','clips':clips,'morphs':[k.name for k in body.data.shape_keys.key_blocks],'vertices':len(body.data.vertices),'limitations':['Finger control is a curl morph, not an articulated finger rig.','No walking or lip sync.','Visual quality is subject to review of actual renders.']},f,indent=2)
print('EDITORIAL EXPORT AND REVIEW COMPLETE')
'''

# Verify protected originals byte-for-byte before and after this run.
# Every morph starts from Basis, never the currently evaluated mix. Otherwise
# previously created eyelid/hand deltas leak into later controls.
code=re.sub(r"body\.shape_key_add\(name=([^\)]+)\)",r"body.shape_key_add(name=\1,from_mix=False)",code)
protected=[os.path.join(ROOT,'public','anton',n) for n in ['anton-original.glb','anton-original.png']]
protected += [os.path.join(ROOT,'assets','anton','original','source',n) for n in os.listdir(os.path.join(ROOT,'assets','anton','original','source'))]
hashes={p:hashlib.sha256(open(p,'rb').read()).hexdigest() for p in protected}
exec(compile(code,__file__,'exec'))
assert all(hashlib.sha256(open(p,'rb').read()).hexdigest()==h for p,h in hashes.items()),'Protected input changed'
print('Protected original hashes unchanged')
