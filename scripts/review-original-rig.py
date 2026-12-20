import bpy, os, json
from mathutils import Vector
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BASE=os.path.join(ROOT,'assets','anton','original')
bpy.ops.wm.open_mainfile(filepath=os.path.join(BASE,'original-prepared.blend'))
o=bpy.data.objects['Rango_Sheriff_HD']
adj={v.index:set() for v in o.data.vertices}
for e in o.data.edges:
    a,b=e.vertices; adj[a].add(b);adj[b].add(a)
remaining=set(adj); comps=[]
while remaining:
    todo=[remaining.pop()]; ids=[]
    while todo:
        i=todo.pop();ids.append(i)
        for n in adj[i]:
            if n in remaining:remaining.remove(n);todo.append(n)
    vs=[o.data.vertices[i] for i in ids]
    weights={g.name:round(sum(w.weight for v in vs for w in v.groups if w.group==g.index),2) for g in o.vertex_groups}
    comps.append({'count':len(ids),'ids':ids,'bounds':[[min(v.co[i] for v in vs),max(v.co[i] for v in vs)] for i in range(3)],'weights':{k:v for k,v in weights.items() if v}})
with open(os.path.join(BASE,'reports','components.json'),'w') as f:json.dump(comps,f,indent=2)
bpy.ops.wm.open_mainfile(filepath=os.path.join(BASE,'source','rango_sheriff_master.blend1'))
rig=bpy.data.objects['Rango_Rig']
out={'animation':{},'constraints':{},'actions':{}}
for o in bpy.data.objects:
    if o.animation_data:
        out['animation'][o.name]={'active':o.animation_data.action.name if o.animation_data.action else None,'nla':[{ 'name':t.name,'strips':[{ 'name':s.name,'action':s.action.name} for s in t.strips]} for t in o.animation_data.nla_tracks]}
for p in rig.pose.bones:
    if p.constraints:out['constraints'][p.name]=[c.type for c in p.constraints]
for a in bpy.data.actions:
    curves=[]
    for layer in a.layers:
        for strip in layer.strips:
            for slot in a.slots:
                bag=strip.channelbag(slot)
                if bag:
                    for fc in bag.fcurves:
                        curves.append({'path':fc.data_path,'index':fc.array_index,'keys':[[k.co[0],round(k.co[1],4)] for k in fc.keyframe_points]})
    out['actions'][a.name]=curves
with open(os.path.join(BASE,'reports','legacy-actions.json'),'w') as f:json.dump(out,f,indent=2)
print('RIG REVIEW COMPLETE')
