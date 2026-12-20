// Local glTF hygiene only; leaves geometry, materials, skin and animations intact.
import fs from 'node:fs/promises';
import { createRequire } from 'node:module';
const require=createRequire(import.meta.url);
const validator=require('../.anton-tools/validation/node_modules/gltf-validator');
const file=new URL('../public/anton/anton-original.glb',import.meta.url);
const bytes=await fs.readFile(file),length=bytes.readUInt32LE(12);
const doc=JSON.parse(bytes.subarray(20,20+length));
const rig=doc.nodes.find(n=>n.name==='Rango_Rig');
if(!rig || rig.matrix || rig.translation || rig.rotation || rig.scale) throw new Error('Unexpected source rig transform; reparenting requires review.');
const meshes=rig.children.filter(i=>doc.nodes[i].mesh!==undefined);
rig.children=rig.children.filter(i=>!meshes.includes(i));
for(const scene of doc.scenes) if(scene.nodes.includes(doc.nodes.indexOf(rig))) scene.nodes.push(...meshes);
for(const mesh of doc.meshes) for(const p of mesh.primitives) {
  if(doc.materials[p.material].name==='M_Revolver_PBR') delete p.attributes.TEXCOORD_0;
}
let json=Buffer.from(JSON.stringify(doc));json=Buffer.concat([json,Buffer.alloc((4-json.length%4)%4,32)]);
const binary=bytes.subarray(20+length),header=Buffer.alloc(20);
header.writeUInt32LE(0x46546c67);header.writeUInt32LE(2,4);header.writeUInt32LE(20+json.length+binary.length,8);header.writeUInt32LE(json.length,12);header.writeUInt32LE(0x4e4f534a,16);
const output=Buffer.concat([header,json,binary]);
const report=await validator.validateBytes(new Uint8Array(output),{uri:'anton-original.glb',maxIssues:100});
await fs.writeFile(new URL('../assets/anton/original/reports/web-validation.json',import.meta.url),JSON.stringify(report,null,2));
if(report.issues.numErrors || report.issues.numWarnings) throw new Error(JSON.stringify(report.issues));
await fs.writeFile(file,output);
console.log(JSON.stringify({bytes:output.length,errors:report.issues.numErrors,warnings:report.issues.numWarnings,clips:doc.animations.map(a=>a.name),triangles:doc.meshes.reduce((sum,m)=>sum+m.primitives.reduce((s,p)=>s+doc.accessors[p.indices].count/3,0),0)}));
