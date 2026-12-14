// Optional: replace the built-in cars with your own .glb models (see assets/models.js).
// Supports uncompressed glTF binary: positions, normals, UVs, base colour (factor and texture).
// Not supported: Draco / meshopt compression, skinning, animation.
const GLB=(()=>{
  const SIZES={SCALAR:1,VEC2:2,VEC3:3,VEC4:4};
  const TYPES={5120:Int8Array,5121:Uint8Array,5122:Int16Array,5123:Uint16Array,5125:Uint32Array,5126:Float32Array};
  function parse(buf){
    const dv=new DataView(buf);
    if(dv.getUint32(0,true)!==0x46546C67) throw new Error('not a .glb file');
    let off=12,json,bin;
    while(off<buf.byteLength){const len=dv.getUint32(off,true),type=dv.getUint32(off+4,true),part=buf.slice(off+8,off+8+len);
      if(type===0x4E4F534A) json=JSON.parse(new TextDecoder().decode(part)); else if(type===0x004E4942) bin=part; off+=8+len;}
    const need=(json.extensionsRequired||[]).filter(e=>/draco|meshopt|quantization/i.test(e));
    if(need.length) throw new Error('compressed model is not supported: '+need.join(', '));
    return {json,bin};
  }
  function read({json,bin},index){
    const a=json.accessors[index],view=json.bufferViews[a.bufferView],T=TYPES[a.componentType],n=SIZES[a.type];
    const start=(view.byteOffset||0)+(a.byteOffset||0),stride=view.byteStride||n*T.BYTES_PER_ELEMENT,dv=new DataView(bin),out=new Array(a.count*n);
    const get={5120:'getInt8',5121:'getUint8',5122:'getInt16',5123:'getUint16',5125:'getUint32',5126:'getFloat32'}[a.componentType];
    const norm=a.normalized?{5120:127,5121:255,5122:32767,5123:65535}[a.componentType]:1;
    for(let i=0;i<a.count;i++)for(let k=0;k<n;k++)out[i*n+k]=dv[get](start+i*stride+k*T.BYTES_PER_ELEMENT,true)/norm;
    return {data:out,n,count:a.count};
  }
  function nodeMatrix(node){
    if(node.matrix) return new Float32Array(node.matrix);
    const [x,y,z,w]=node.rotation||[0,0,0,1],[sx,sy,sz]=node.scale||[1,1,1],[tx,ty,tz]=node.translation||[0,0,0];
    return new Float32Array([(1-2*(y*y+z*z))*sx,2*(x*y+z*w)*sx,2*(x*z-y*w)*sx,0, 2*(x*y-z*w)*sy,(1-2*(x*x+z*z))*sy,2*(y*z+x*w)*sy,0,
      2*(x*z+y*w)*sz,2*(y*z-x*w)*sz,(1-2*(x*x+y*y))*sz,0, tx,ty,tz,1]);
  }
  // flatten the scene into triangle lists; nodes with "wheel" in the name stay separate so they can spin
  function extract(file){
    const {json}=file,prims=[];
    const walk=(id,parent,wheel)=>{
      const node=json.nodes[id],m=M.mul(parent,nodeMatrix(node));
      const group=wheel!==null?wheel:(/wheel/i.test(node.name||'')?id:null);
      if(node.mesh!==undefined) for(const p of json.meshes[node.mesh].primitives){
        if(p.mode!==undefined&&p.mode!==4) continue;
        const pos=read(file,p.attributes.POSITION),nrm=p.attributes.NORMAL!==undefined?read(file,p.attributes.NORMAL):null,
          uv=p.attributes.TEXCOORD_0!==undefined?read(file,p.attributes.TEXCOORD_0):null,
          idx=p.indices!==undefined?read(file,p.indices).data:Array.from({length:pos.count},(_,i)=>i);
        const P=[],N=[],U=[];
        for(let i=0;i<pos.count;i++){P.push(M.point(m,pos.data.slice(i*3,i*3+3)));N.push(nrm?V.norm(M.dir(m,nrm.data.slice(i*3,i*3+3))):[0,0,0]);U.push(uv?[uv.data[i*2],1-uv.data[i*2+1]]:[0,0]);}
        if(!nrm) for(let t=0;t<idx.length;t+=3){const [a,b,c]=idx.slice(t,t+3),f=V.cross(V.sub(P[b],P[a]),V.sub(P[c],P[a]));for(const i of [a,b,c])N[i]=V.add(N[i],f);}
        prims.push({P,N:N.map(V.norm),U,idx,material:p.material,wheel:group});
      }
      (node.children||[]).forEach(c=>walk(c,m,group));
    };
    json.scenes[json.scene||0].nodes.forEach(n=>walk(n,M.id(),null));
    return prims;
  }
  function bounds(points){const lo=[1e9,1e9,1e9],hi=[-1e9,-1e9,-1e9];for(const p of points)for(let k=0;k<3;k++){lo[k]=Math.min(lo[k],p[k]);hi[k]=Math.max(hi[k],p[k]);}return {lo,hi,mid:lo.map((v,k)=>(v+hi[k])/2)};}

  async function loadCar(R,{url,rotateY=180,length=4.6}){
    const res=await fetch(url);if(!res.ok) throw new Error(`${url}: ${res.status}`);
    const file=parse(await res.arrayBuffer()),prims=extract(file);
    if(!prims.length) throw new Error('model has no triangles');
    // turn, scale to car length, centre, and stand it on the road
    const turn=M.rotY(rotateY*Math.PI/180);
    prims.forEach(p=>{p.P=p.P.map(v=>M.point(turn,v));p.N=p.N.map(v=>M.dir(turn,v));});
    let b=bounds(prims.flatMap(p=>p.P));
    if(b.hi[0]-b.lo[0]>(b.hi[2]-b.lo[2])*1.15){const q=M.rotY(Math.PI/2);prims.forEach(p=>{p.P=p.P.map(v=>M.point(q,v));p.N=p.N.map(v=>M.dir(q,v));});b=bounds(prims.flatMap(p=>p.P));}
    const k=length/(b.hi[2]-b.lo[2]);
    prims.forEach(p=>p.P=p.P.map(v=>[(v[0]-b.mid[0])*k,(v[1]-b.lo[1])*k,(v[2]-b.mid[2])*k]));
    const textures={};
    async function texture(i){
      if(textures[i]!==undefined) return textures[i];
      const img=file.json.images[file.json.textures[i].source];
      const blob=img.bufferView!==undefined?(()=>{const v=file.json.bufferViews[img.bufferView];return new Blob([file.bin.slice(v.byteOffset||0,(v.byteOffset||0)+v.byteLength)],{type:img.mimeType});})():await (await fetch(new URL(img.uri,new URL(url,location.href)))).blob();
      return textures[i]=R.texture(await createImageBitmap(blob,{imageOrientation:'flipY'}),true);
    }
    const groups=new Map();
    for(const p of prims){
      const m=(file.json.materials||[])[p.material]||{},pbr=m.pbrMetallicRoughness||{};
      const colour=(pbr.baseColorFactor||[1,1,1,1]).slice(0,3).map(Math.sqrt),metal=pbr.metallicFactor??1,rough=pbr.roughnessFactor??1;
      const paint=/paint|body/i.test(m.name||''),glow=Math.max(...(m.emissiveFactor||[0,0,0]))*2;
      const ti=pbr.baseColorTexture?pbr.baseColorTexture.index:-1,key=`${p.wheel}|${ti}`;
      if(!groups.has(key)) groups.set(key,{b:new Builder(),wheel:p.wheel,tex:ti<0?null:await texture(ti),pts:[]});
      const g=groups.get(key);
      g.b.style(colour,mat(Math.max(.05,(.25+.7*metal)*(1-.7*rough)),10+(1-rough)**2*150,glow,paint?KIND.PAINT:KIND.SOLID));
      const base=g.b.n;p.P.forEach((v,i)=>{g.b.vert(v,p.N[i],p.U[i]);g.pts.push(v);});
      for(let t=0;t<p.idx.length;t+=3) g.b.tri(base+p.idx[t],base+p.idx[t+1],base+p.idx[t+2]);
    }
    const parts=[],wheels=[],all=bounds(prims.flatMap(p=>p.P)),pivots=new Map();
    for(const g of groups.values()) if(g.wheel!==null) pivots.set(g.wheel,(pivots.get(g.wheel)||[]).concat(g.pts));
    for(const g of groups.values()){
      if(g.wheel===null){parts.push({mesh:R.mesh(g.b),tex:g.tex,cast:true});continue;}
      const c=bounds(pivots.get(g.wheel)).mid;
      for(let i=0;i<g.b.v.length;i+=15){g.b.v[i]-=c[0];g.b.v[i+1]-=c[1];g.b.v[i+2]-=c[2];}
      wheels.push({pos:c,item:{mesh:R.mesh(g.b),tex:g.tex,cast:true}});
    }
    return {parts,wheels,rear:all.hi[2]};
  }
  return {loadCar,parse};
})();
