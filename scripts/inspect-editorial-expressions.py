import bpy,os,json
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
bpy.ops.wm.open_mainfile(filepath=os.path.join(ROOT,'assets','anton','editorial','anton-editorial-master.blend'))
body=bpy.data.objects['Rango_Sheriff_HD'];rig=bpy.data.objects['Rango_Rig'];scene=bpy.context.scene
for obj in [rig,body.data.shape_keys]:
    for track in obj.animation_data.nla_tracks:track.mute=True
report=[]
for name,frame in [('Idle',1),('Greeting',58),('Idle',100),('Idle',1)]:
    rig.animation_data.action=bpy.data.actions[name]
    body.data.shape_keys.animation_data.action=bpy.data.actions[name+'_Face']
    scene.frame_set(frame);bpy.context.view_layer.update()
    report.append({'action':name,'frame':frame,'morphs':{k.name:k.value for k in body.data.shape_keys.key_blocks},'bones':{n:{'rotation':list(rig.pose.bones[n].rotation_euler),'matrix':[list(row) for row in rig.pose.bones[n].matrix]} for n in ['head','eye_L','eye_R']}})
print('EXPRESSION_REPORT',json.dumps(report))
open(os.path.join(ROOT,'assets','anton','editorial','expressions-inspection.json'),'w').write(json.dumps(report,indent=2))
