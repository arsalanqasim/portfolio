"""Render the saved editorial working copy with an explicitly evaluated rest action."""
import bpy, os, json
from mathutils import Vector
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BASE=os.path.join(ROOT,'assets','anton','editorial')
bpy.ops.wm.open_mainfile(filepath=os.path.join(BASE,'anton-editorial-master.blend'))
scene=bpy.context.scene; rig=bpy.data.objects['Rango_Rig'];body=bpy.data.objects['Rango_Sheriff_HD']
for target in [rig,body.data.shape_keys]:
    for track in target.animation_data.nla_tracks: track.mute=True
rig.animation_data.action=bpy.data.actions['Idle']
body.data.shape_keys.animation_data.action=bpy.data.actions['Idle_Face']
scene.frame_set(1);bpy.context.view_layer.update()
print('REST_MORPHS',json.dumps({k.name:k.value for k in body.data.shape_keys.key_blocks}))
camera=scene.camera
for name,position,target,scale in [('threequarter',(1.6,-4,1.6),(0,0,.69),1.67),('front',(0,-4,1.15),(0,0,.69),1.67),('side',(4,-.2,1.2),(0,.07,.69),1.67),('face',(.5,-3,1.55),(0,-.02,1.22),.59)]:
    camera.location=position;camera.rotation_euler=(Vector(target)-camera.location).to_track_quat('-Z','Y').to_euler();camera.data.ortho_scale=scale
    scene.render.filepath=os.path.join(BASE,'renders',name+'.png')
    bpy.ops.render.render(write_still=True)
    if name=='threequarter':bpy.data.images['Render Result'].save_render(filepath=os.path.join(ROOT,'public','anton','anton-editorial.png'),scene=scene)
