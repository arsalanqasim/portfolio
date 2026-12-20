"""Non-destructive web preparation of the ORIGINAL Rango sheriff backup.

Uses only portfolio-local copies and their original textures. No replacement assets.
Run prepare-original-anton.py first, then this script through Blender.
"""
import bpy, os, math, json, tempfile
from mathutils import Vector, Matrix

ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BASE=os.path.join(ROOT,'assets','anton','original')
PUBLIC=os.path.join(ROOT,'public','anton')
tempfile.tempdir=os.path.join(BASE,'export-temp')
os.makedirs(tempfile.tempdir,exist_ok=True)
bpy.ops.wm.open_mainfile(filepath=os.path.join(BASE,'original-prepared.blend'))
scene=bpy.context.scene
rig=bpy.data.objects['Rango_Rig']
body=bpy.data.objects['Rango_Sheriff_HD']
components=json.load(open(os.path.join(BASE,'reports','components.json')))

# Remove eye influence from skull/neck; keep the original pupil and eye shells
# rigid together. The hat components are already rigidly weighted to head.
for comp in components:
    xlo,xhi=comp['bounds'][0];zlo,zhi=comp['bounds'][2]
    # The original nearest-bone weights let loose belt rounds follow the hand.
    # Keep waist hardware and the leather holster rigid with the pelvis.
    waist=zlo>.43 and zhi<.62
    holster=zlo>.28 and zhi<.62 and xlo>.14 and xhi<.27 and comp['count']<100
    if waist or holster:
        for g in body.vertex_groups:g.remove(comp['ids'])
        body.vertex_groups['pelvis'].add(comp['ids'],1,'REPLACE')
        continue
    eye = next((n for n in ['eye_L','eye_R'] if comp['weights'].get(n,0)>comp['count']*.95),None)
    if eye:
        for g in body.vertex_groups:
            g.remove(comp['ids'])
        body.vertex_groups[eye].add(comp['ids'],1,'REPLACE')
    elif zlo>1.105:
        # Mouth plates, lips and hat must travel with the skull as one unit.
        for g in body.vertex_groups:g.remove(comp['ids'])
        body.vertex_groups['head'].add(comp['ids'],1,'REPLACE')
    elif comp['count']==497:
        for name in ['eye_L','eye_R']:
            body.vertex_groups[name].remove(comp['ids'])
        skull=[i for i in comp['ids'] if body.data.vertices[i].co.z>1.105]
        for g in body.vertex_groups:g.remove(skull)
        body.vertex_groups['head'].add(skull,1,'REPLACE')
# Normalize valid influences, remapping the unused root group to pelvis.
valid=set(rig.data.bones.keys())
for v in body.data.vertices:
    weights={body.vertex_groups[w.group].name:w.weight for w in v.groups}
    usable={n:w for n,w in weights.items() if n in valid}
    usable['pelvis']=usable.get('pelvis',0)+weights.get('root',0)
    total=sum(usable.values())
    if not total: usable={'pelvis':1};total=1
    for g in body.vertex_groups:g.remove([v.index])
    for n,w in usable.items():
        if w:body.vertex_groups[n].add([v.index],w/total,'REPLACE')

# A single subdivision level retains the silhouette at a modest browser cost.
bpy.context.view_layer.objects.active=body
sub=next(m for m in body.modifiers if m.type=='SUBSURF')
sub.levels=1
bpy.ops.object.modifier_apply(modifier=sub.name)
for p in body.data.polygons:p.use_smooth=True
body.shape_key_add(name='Basis')
grip=body.shape_key_add(name='Grip')
hand_space=rig.data.bones['hand.R'].matrix_local
for v in body.data.vertices:
    group=body.vertex_groups['hand.R']
    weight=next((w.weight for w in v.groups if w.group==group.index),0)
    if weight>.95:
        local=hand_space.inverted()@v.co
        if local.y>.045:
            length=local.y-.045;radius=.05;angle=min(length/radius,1.5)
            local.y=.045+radius*math.sin(angle)
            local.x-=radius*(1-math.cos(angle))
            grip.data[v.index].co=hand_space@local
for name,scale in [('Attentive',1.035),('Thoughtful',.90)]:
    key=body.shape_key_add(name=name)
    for v in body.data.vertices:
        for eye in ['eye_L','eye_R']:
            group=body.vertex_groups[eye]
            weight=next((w.weight for w in v.groups if w.group==group.index),0)
            if weight>.99:
                center=rig.data.bones[eye].head_local
                key.data[v.index].co.z=center.z+(v.co.z-center.z)*scale

# Add the requested modest sheriff badge to the original vest.
verts=[]
for depth in [0,.003]:
    for i in range(10):
        a=math.pi/2+i*math.pi/5;r=.027 if i%2==0 else .0125
        verts.append((.068+r*math.cos(a),-.177-depth,.865+r*math.sin(a)))
faces=[tuple(range(9,-1,-1)),tuple(range(10,20))]+[(i,(i+1)%10,(i+1)%10+10,i+10) for i in range(10)]
data=bpy.data.meshes.new('SheriffBadge');data.from_pydata(verts,[],faces);data.update()
badge=bpy.data.objects.new('Sheriff_Badge',data);scene.collection.objects.link(badge)
mat=bpy.data.materials.new('Original_Brass_Badge');mat.use_nodes=True
bsdf=mat.node_tree.nodes.get('Principled BSDF');bsdf.inputs['Base Color'].default_value=(.42,.26,.07,1);bsdf.inputs['Metallic'].default_value=.75;bsdf.inputs['Roughness'].default_value=.38
badge.data.materials.append(mat)
badge.parent=rig
badge.vertex_groups.new(name='spine_02').add(list(range(20)),1,'REPLACE')
badge.modifiers.new('Badge follows vest','ARMATURE').object=rig

# Replace the hidden duplicate with one continuous, rigidly skinned original gun.
hidden=bpy.data.objects.get('Master_Hand_Revolver')
if hidden:bpy.data.objects.remove(hidden,do_unlink=True)
gun=bpy.data.objects['Master_Holster_Revolver']
bpy.context.view_layer.update()
gun_world=gun.matrix_world.copy()
for v in gun.data.vertices:v.co=gun_world@v.co
gun.parent=None;gun.matrix_world=Matrix.Identity(4);gun.name='Original_Revolver'
bpy.context.view_layer.objects.active=rig
bpy.ops.object.mode_set(mode='EDIT')
b=rig.data.edit_bones.new('revolver_control');b.head=(0,0,0);b.tail=(0,0,.1);b.parent=rig.data.edit_bones['pelvis']
bpy.ops.object.mode_set(mode='OBJECT')
gun.parent=rig;gun.vertex_groups.clear();gun.vertex_groups.new(name='revolver_control').add(list(range(len(gun.data.vertices))),1,'REPLACE');gun.modifiers.new('Prop follows control','ARMATURE').object=rig

for p in rig.pose.bones:p.rotation_mode='XYZ'
def reset():
    for p in rig.pose.bones:
        p.location=(0,0,0);p.rotation_euler=(0,0,0);p.scale=(1,1,1)
    bpy.context.view_layer.update()
def turn(name,degrees):
    rig.pose.bones[name].rotation_euler=tuple(math.radians(x) for x in degrees)
    bpy.context.view_layer.update()
def point_bone(name,target):
    p=rig.pose.bones[name]
    current=p.matrix.to_quaternion()
    direction=(p.tail-p.head).normalized()
    desired=(Vector(target)-p.head).normalized()
    q=direction.rotation_difference(desired)@current
    p.matrix=Matrix.Translation(p.head)@q.to_matrix().to_4x4()
    bpy.context.view_layer.update()
def arm(side,wrist,pole):
    upper=rig.pose.bones['upper_arm.'+side];lower=rig.pose.bones['forearm.'+side]
    origin=upper.head.copy();target=Vector(wrist)
    a=upper.length;b=lower.length;d=min((target-origin).length,a+b-.001)
    axis=(target-origin).normalized();x=(a*a-b*b+d*d)/(2*d)
    pole=Vector(pole)-origin;normal=(pole-axis*pole.dot(axis)).normalized()
    elbow=origin+axis*x+normal*math.sqrt(max(0,a*a-x*x))
    point_bone(upper.name,elbow);point_bone(lower.name,target)
def smooth(t):return t*t*(3-2*t)
def envelope(t,duration):return smooth(min(1,t/.65))*smooth(min(1,(duration-t)/.7))

# All clips start/end at the same rest pose. No gait or gun drawing in idle.
clips={'Idle':6,'Greeting':2.8,'Guide':2.6,'Thinking':4,'Acknowledge':2.2,'QuickDraw':4.2}
rest_wrist={s:rig.data.bones['hand.'+s].head_local.copy() for s in ['L','R']}
def gesture_arm(side,target,amount,pole):
    arm(side,rest_wrist[side].lerp(Vector(target),amount),pole)

# Calibrate the prop once at the holster-reach pose, without a visibility swap.
reach=Vector((.235,.035,.565));ready=Vector((.40,-.12,.78));pole=(.32,.18,.66)
grip_local=Vector((.005,.065,0));handle=Vector((.234,.028,.494))
for _ in range(12):
    reset();gesture_arm('R',reach,1,pole)
    reach+=handle-rig.pose.bones['hand.R'].matrix@grip_local
reset();gesture_arm('R',reach,1,pole);reach_matrix=rig.pose.bones['hand.R'].matrix.copy();reset()
for name,duration in clips.items():
    rig.animation_data_create();rig.animation_data.action=None
    body.data.shape_keys.animation_data_create();body.data.shape_keys.animation_data.action=None
    frames=round(duration*30)
    for frame in list(range(1,frames+1,3))+([frames] if frames%3!=1 else []):
        t=(frame-1)/(frames-1)*duration;reset();e=envelope(t,duration);grip.value=0
        if name=='Idle':
            wave=math.sin(t/duration*math.tau)
            turn('spine_02',(.35*wave,0,0));turn('head',(.4*wave,0,.5*wave))
        elif name=='Greeting':
            gesture_arm('L',(-.30,-.10,1.13),e,(-.43,.03,.88))
            turn('hand.L',(0,0,8*math.sin(t*8)*e));turn('head',(2*e,0,-3*e))
        elif name=='Guide':
            gesture_arm('L',(-.40,-.10,.85),e,(-.31,.03,.67))
            turn('hand.L',(0,0,-8*e));turn('head',(0,0,5*e))
        elif name=='Thinking':
            gesture_arm('L',(-.12,-.20,.83),e,(-.37,-.04,.69))
            turn('head',(-3*e,3*e,-4*e))
        elif name=='Acknowledge':
            turn('head',(4*math.sin(t/duration*math.tau)*e,0,0))
        elif name=='QuickDraw':
            if t<.75:target=rest_wrist['R'].lerp(reach,smooth(t/.75))
            elif t<1.45:target=reach.lerp(ready,smooth((t-.75)/.7))
            elif t<2.35:target=ready
            elif t<3.25:target=ready.lerp(reach,smooth((t-2.35)/.9))
            else:target=reach.lerp(rest_wrist['R'],smooth(min(1,(t-3.25)/.95)))
            arm('R',target,pole)
            grip.value=smooth(min(1,t/.7))*smooth(min(1,(duration-t)/.8))
            if .75<t<3.25:
                delta=rig.pose.bones['hand.R'].matrix@reach_matrix.inverted()
                rig.pose.bones['revolver_control'].matrix=delta@rig.data.bones['revolver_control'].matrix_local
            turn('head',(0,0,-3*e))
        for p in rig.pose.bones:
            p.keyframe_insert('rotation_euler',frame=frame,group=p.name)
            if p.name=='revolver_control':p.keyframe_insert('location',frame=frame,group=p.name)
        grip.keyframe_insert('value',frame=frame)
    action=rig.animation_data.action;action.name=name
    track=rig.animation_data.nla_tracks.new();track.name=name
    strip=track.strips.new(name,1,action);strip.name=name
    strip.extrapolation='NOTHING'
    track.mute=True
    keys=body.data.shape_keys
    action=keys.animation_data.action;action.name=name+'_Face'
    track=keys.animation_data.nla_tracks.new();track.name=name
    strip=track.strips.new(name,1,action);strip.name=name;strip.extrapolation='NOTHING';track.mute=True
rig.animation_data.action=None
body.data.shape_keys.animation_data.action=None
reset()
# NLA export uses matching track names as separate glTF clips.
for track in rig.animation_data.nla_tracks:track.mute=False
for track in body.data.shape_keys.animation_data.nla_tracks:track.mute=False

# Browser textures: original images, capped at 1024; retain packed originals above.
for im in bpy.data.images:
    if im.source=='FILE' and max(im.size)>1024:im.scale(1024,1024)
scene.frame_start=1;scene.frame_end=180;scene.render.fps=30
# Keep all tracks muted for a neutral fallback render.
for track in rig.animation_data.nla_tracks:track.mute=True
for track in body.data.shape_keys.animation_data.nla_tracks:track.mute=True
grip.value=0
reset();scene.frame_set(1)
scene.render.resolution_x=480;scene.render.resolution_y=600
scene.render.filepath=os.path.join(PUBLIC,'anton-original.png')
scene.cycles.samples=32
bpy.ops.render.render(write_still=True)
for track in rig.animation_data.nla_tracks:track.mute=False
for track in body.data.shape_keys.animation_data.nla_tracks:track.mute=False
# Save a self-contained working copy. Never save over source/ or Desktop/Anton.
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(BASE,'anton-original-web.blend'))
bpy.ops.object.select_all(action='DESELECT')
for o in [rig,body,badge,gun]:o.select_set(True)
bpy.context.view_layer.objects.active=rig
bpy.ops.export_scene.gltf(filepath=os.path.join(PUBLIC,'anton-original.glb'),export_format='GLB',use_selection=True,export_animations=True,export_animation_mode='NLA_TRACKS',export_nla_strips=True,export_force_sampling=True,export_frame_range=False,export_skins=True,export_morph=True,export_yup=True,export_apply=False,export_tangents=True,export_image_format='JPEG',export_jpeg_quality=86,export_extras=False)
print('EXPORTED ORIGINAL',os.path.join(PUBLIC,'anton-original.glb'))
