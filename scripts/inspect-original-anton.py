import bpy, json, os, sys
from mathutils import Vector

root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
base = os.path.join(root, 'assets', 'anton', 'original')
for filename in ['rango_sheriff_master.blend', 'rango_sheriff_hd_backup.blend', 'rango_sheriff_master.blend1']:
    bpy.ops.wm.open_mainfile(filepath=os.path.join(base, 'source', filename))
    report = {'source': filename, 'objects': [], 'materials': [], 'actions': []}
    for o in bpy.data.objects:
        d = {'name': o.name, 'type': o.type, 'parent': o.parent.name if o.parent else None,
             'location': list(o.location), 'rotation': list(o.rotation_euler), 'dimensions': list(o.dimensions)}
        if o.type == 'MESH':
            corners = [o.matrix_world @ Vector(c) for c in o.bound_box]
            d.update(vertices=len(o.data.vertices), polygons=len(o.data.polygons),
                     bounds=[[min(v[i] for v in corners), max(v[i] for v in corners)] for i in range(3)],
                     materials=[m.name for m in o.data.materials if m],
                     groups=[g.name for g in o.vertex_groups],
                     shape_keys=[k.name for k in o.data.shape_keys.key_blocks] if o.data.shape_keys else [],
                     modifiers=[{'type':m.type, 'name':m.name} for m in o.modifiers])
        if o.type == 'ARMATURE':
            d['bones'] = [{'name': b.name, 'parent': b.parent.name if b.parent else None, 'head':list(b.head_local), 'tail':list(b.tail_local)} for b in o.data.bones]
        report['objects'].append(d)
    for m in bpy.data.materials:
        report['materials'].append({'name':m.name, 'color':list(m.diffuse_color), 'nodes': [{'name':n.name, 'type':n.type, 'image':n.image.filepath if n.type=='TEX_IMAGE' and n.image else None} for n in m.node_tree.nodes] if m.use_nodes else []})
    for a in bpy.data.actions:
        report['actions'].append({'name':a.name, 'frames':list(a.frame_range)})
    out = os.path.join(base,'reports',filename+'.json')
    with open(out,'w') as f: json.dump(report,f,indent=2)
    print('INSPECTED', filename, 'objects',len(report['objects']), 'actions', report['actions'])
