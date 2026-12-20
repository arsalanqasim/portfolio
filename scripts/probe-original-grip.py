import bpy,os,json
from mathutils import Vector
root=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
bpy.ops.wm.open_mainfile(filepath=os.path.join(root,'assets/anton/original/anton-original-web.blend'))
rig=bpy.data.objects['Rango_Rig'];body=bpy.data.objects['Rango_Sheriff_HD'];gun=bpy.data.objects['Original_Revolver']
inverse=rig.data.bones['hand.R'].matrix_local.inverted()
vs=[]
group=body.vertex_groups['hand.R'].index
for v in body.data.vertices:
    if any(w.group==group and w.weight>.95 for w in v.groups):vs.append(inverse@v.co)
print('HAND LOCAL BOUNDS',[[min(v[i] for v in vs),max(v[i] for v in vs)] for i in range(3)])
for lo,hi in [(-.05,0),(0,.025),(.025,.05),(.05,.075),(.075,.2)]:
    points=[v for v in vs if lo<v.y<hi]
    if points:print('PALM BAND',lo,hi,len(points),list(sum(points,Vector())/len(points)))
for z in [.49,.50,.51,.52]:
    points=[v.co for v in gun.data.vertices if z<v.co.z<z+.01]
    if points:print('GUN BAND',z,len(points),list(sum(points,Vector())/len(points)))
