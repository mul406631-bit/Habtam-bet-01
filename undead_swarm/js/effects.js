// Everything soft or glowing: lights, beams, fire, smoke, blood spray, muzzle flash and rotor blur.
// They are flat shapes turned to face the camera and rebuilt every frame.
function createEffects(max=1600){
  const data=new Float32Array((max+200)*60);let count=0,right=[1,0,0],up=[0,1,0],eye=[0,0,0],puffs=[],smoke=0;
  function put(p,u,v,c,seed,kind){const i=data;let o=put.o;
    i[o]=p[0];i[o+1]=p[1];i[o+2]=p[2];i[o+3]=u;i[o+4]=v;i[o+5]=c[0];i[o+6]=c[1];i[o+7]=c[2];i[o+8]=seed;i[o+9]=kind;put.o=o+10;}
  // four corners in order: (u0,v0) (u1,v0) (u1,v1) (u0,v1)
  function quad(a,b,c,d,col,seed,kind){
    if(count>=max) return;put.o=count*60;
    put(a,0,0,col,seed,kind);put(b,1,0,col,seed,kind);put(c,1,1,col,seed,kind);put(a,0,0,col,seed,kind);put(c,1,1,col,seed,kind);put(d,0,1,col,seed,kind);count++;
  }
  const at=(p,i,j,w,h,r=right,u=up)=>[p[0]+r[0]*i*w+u[0]*j*h,p[1]+r[1]*i*w+u[1]*j*h,p[2]+r[2]*i*w+u[2]*j*h];
  return {data,
    get count(){return count;},
    get smokeCount(){return smoke;},
    // a puff of smoke: shade 0 (black) to 1, and how solid it is
    smoke(p,r,shade,solid,seed=0){if(puffs.length<200&&solid>.01)puffs.push([p,r,shade,solid,seed,5]);},
    // a splash of blood
    blood(p,r,solid,seed=0){if(puffs.length<200&&solid>.01)puffs.push([p,r,1,solid,seed,7]);},
    // call after everything is added: the smoke goes behind the glows in the list
    end(){const glows=count;smoke=0;
      for(const [p,r,shade,solid,seed,kind] of puffs){put.o=(glows+smoke)*60;const q=[at(p,-1,-1,r,r),at(p,1,-1,r,r),at(p,1,1,r,r),at(p,-1,1,r,r)],col=[shade,solid,0];
        for(const [k,u,v] of [[0,0,0],[1,1,0],[2,1,1],[0,0,0],[2,1,1],[3,0,1]])put(q[k],u,v,col,seed,kind);smoke++;}},
    begin(cam){count=0;smoke=0;puffs=[];eye=cam.eye;const f=V.norm(V.sub(cam.at,cam.eye));right=V.norm(V.cross(f,[0,1,0]));up=V.cross(right,f);},
    // a round glow of radius r
    glow(p,r,col,r2=r){quad(at(p,-1,-1,r,r2),at(p,1,-1,r,r2),at(p,1,1,r,r2),at(p,-1,1,r,r2),col,0,0);},
    // a strip from a to b that always shows its broad side: beams (1), flames (2), lava (3)
    ribbon(a,b,width,col,kind,seed=0,width2=width){
      const d=V.sub(b,a),side=V.norm(V.cross(d,V.sub(eye,V.lerp(a,b,.5))));
      const s=V.mul(side,width/2),e=V.mul(side,width2/2);
      quad(V.sub(a,s),V.sub(b,e),V.add(b,e),V.add(a,s),col,seed,kind);
    },
    // the burst at the mouth of the gun
    flash(p,r,col,seed){quad(at(p,-1,-1,r,r),at(p,1,-1,r,r),at(p,1,1,r,r),at(p,-1,1,r,r),col,seed,8);},
    // a spinning disc lying across the two directions x and z
    disc(p,x,z,col,seed){quad(at(p,-1,-1,1,1,x,z),at(p,1,-1,1,1,x,z),at(p,1,1,1,1,x,z),at(p,-1,1,1,1,x,z),col,seed,4);}
  };
}
