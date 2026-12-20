import bpy,json,os
bpy.ops.wm.open_mainfile(filepath=r'C:\Users\arsal\Desktop\portfolio\assets\anton\original\original-prepared.blend')
o=bpy.data.objects['Rango_Sheriff_HD']
r={'mats':[],'objects':[],'bones':[]}
for m in o.data.materials:
 r['mats'].append({'name':m.name,'nodes':[{'name':n.name,'type':n.type,'image':n.image.name if n.type=='TEX_IMAGE' and n.image else None} for n in m.node_tree.nodes],'links':[(x.from_node.name,x.from_socket.name,x.to_node.name,x.to_socket.name) for x in m.node_tree.links]})
for ob in bpy.data.objects:
 r['objects'].append({'name':ob.name,'type':ob.type,'location':list(ob.location)})
for b in bpy.data.objects['Rango_Rig'].data.bones:
 r['bones'].append({'name':b.name,'head':list(b.head_local),'tail':list(b.tail_local)})
print(json.dumps(r,indent=2))
