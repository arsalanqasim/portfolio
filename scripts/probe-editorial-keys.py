import bpy,os,json
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
bpy.ops.wm.open_mainfile(filepath=os.path.join(ROOT,'assets','anton','editorial','anton-editorial-master.blend'))
o=bpy.data.objects['Rango_Sheriff_HD'];basis=o.data.shape_keys.key_blocks['Basis'];report={}
for name in ['eye_L','eye_R','hand.L','hand.R']:
 g=o.vertex_groups[name];ids=[v.index for v in o.data.vertices if any(w.group==g.index and w.weight>.9 for w in v.groups)]
 report[name]={'count':len(ids),'keys':{k.name:max(((k.data[i].co-basis.data[i].co).length for i in ids),default=0) for k in o.data.shape_keys.key_blocks}}
print('KEY_DIFFS',json.dumps(report))
for eye in ['eye_L','eye_R']:
 for key in ['Grip','RelaxL','RelaxR','Smile']:
  assert report[eye]['keys'][key]<1e-6,(eye,key,report[eye]['keys'][key])
for hand in ['hand.L','hand.R']:
 for key in ['Attentive','Thoughtful','Blink','Smile']:
  assert report[hand]['keys'][key]<1e-6,(hand,key,report[hand]['keys'][key])
open(os.path.join(ROOT,'assets','anton','editorial','morph-validation.json'),'w').write(json.dumps({'passed':True,'groups':report},indent=2))
print('PASS: facial and hand morphs are independent')
