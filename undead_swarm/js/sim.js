// The rules of the yard: where every zombie is, what a shot hits and what a blow costs.
// Nothing here draws anything, so a server can run this same file (see README).
// Every number it uses comes from the rules in api.js.
const Yard=(()=>{
  const A=Anim,C=A.clamp;
  const HP=[2,2,7,2,3];                 // walker, nurse, brute, worker, coat
  let serial=0;

  function make(kind,rnd){
    const span=(a,b)=>a+rnd()*(b-a),v=()=>span(.72,1.22);
    return {id:++serial,kind,x:0,y:0,z:-20,heading:0,fall:0,tip:0,scale:span(.94,1.05)*(kind===2?1.08:1),angles:new Float32Array(BONES*3),
      world:new Float32Array(BONES*16),bones:new Float32Array(BONES*16),shift:[0,0,0],walking:1,attack:0,running:0,step:span(0,6.3),flinch:0,flinchSide:1,
      style:A.style(rnd),state:'walk',slot:null,hp:HP[kind],roar:0,deadAt:0,age:0,fallDir:-1,tipDir:0,stop:-12,clock:span(0,50),lunge:span(2,7),speed:.5,
      hit:0,tint:[v(),v(),v()],items:{},hold:null,headShot:false};
  }
  // bend the body into its present shape
  function pose(z){ if(z.state==='dead')A.die(z,z.clock,z.age);else A.move(z,z.clock);A.pose(z); }

  // ---------- shooting ----------
  const PARTS=[[BONE.head,[0,1.69,.02],BONE.head,[0,1.72,.0],.135,'head'],
    [BONE.hips,[0,.98,0],BONE.spine,[0,1.2,0],.17,'body'],[BONE.chest,[0,1.2,0],BONE.chest,[0,1.43,0],.20,'body'],
    ...[[BONE.armL,BONE.foreL,BONE.handL],[BONE.armR,BONE.foreR,BONE.handR]].flatMap(([u,f,h])=>[[u,JOINT[u],f,JOINT[f],.085,'limb'],[f,JOINT[f],h,JOINT[h],.07,'limb']]),
    ...[[BONE.thighL,BONE.shinL,BONE.footL],[BONE.thighR,BONE.shinR,BONE.footR]].flatMap(([u,f,h])=>[[u,JOINT[u],f,JOINT[f],.11,'limb'],[f,JOINT[f],h,JOINT[h],.09,'limb']])];
  // the first zombie on the line from `o` in direction `d` (length 1); `can` says which may be hit
  function cast(list,o,d,can){
    let best=null;
    for(const z of list){
      if(z.state==='dead'||(can&&!can(z)))continue;
      for(const [ba,pa,bb,pb,r,part] of PARTS){
        const a=A.point(z,ba,pa),b=A.point(z,bb,pb),u=V.sub(b,a),w=V.sub(o,a);
        // closest points of the ray and the piece
        const uu=V.dot(u,u),ud=V.dot(u,d),uw=V.dot(u,w),dw=V.dot(d,w),den=uu-ud*ud;
        let s=den>1e-8?C((uw-ud*dw)/den):0;const t=Math.max(0,ud*s-dw);if(uu>1e-8)s=C((uw+ud*t)/uu);
        const p=V.add(o,V.mul(d,t)),q=V.add(a,V.mul(u,s)),dist=V.len(V.sub(p,q)),reach=r*z.scale*(part==='head'?1.08:1.12);
        if(dist<reach){const at=t-Math.sqrt(reach*reach-dist*dist)-(part==='head'?.09:0);if(!best||at<best.at)best={z,part,at,point:V.add(o,V.mul(d,t-.05))};}
      }
    }
    return best;
  }
  // take health away; true when this shot killed
  function wound(z,hit,rnd){
    const head=hit.part==='head';
    z.hp-=head?(z.kind===2?2.4:10):hit.part==='body'?1:.6;z.hit=.55;
    if(z.hp<=0){z.state='dead';z.age=0;z.deadAt=z.clock;z.headShot=head;
      z.fallDir=z.z>-6||rnd()<(head?.85:.65)?-1:1;z.tipDir=(rnd()<.5?-1:1)*(.45+rnd()*.55);return true;}
    z.flinch=1;z.flinchSide=hit.point[0]>z.x?-1:1;
    return false;
  }

  // ---------- one round ----------
  // the places in front of the player from which a zombie can strike
  const SPOTS=[[-.12,-2.35],[-1.12,-2.75],[.86,-2.7],[-1.75,-3.7],[1.65,-3.75]];

  function createRound(rules,seed){
    const rnd=seeded(seed),span=(a,b)=>a+rnd()*(b-a);
    const r={time:0,status:'running',lives:rules.lives,score:0,kills:0,headshots:0,shots:0,hits:0,ammo:rules.magazine,reloadEnds:0,lastShot:-9,
      graceEnds:0,wave:0,list:[],events:[],spots:SPOTS.map(()=>null),queue:[],endedAt:0};
    const emit=(type,more={})=>r.events.push({type,time:r.time,...more});
    const MIX=[0,3,4,0,3,1,4,0,3,4,1,0];let mixed=0;

    // the horde waiting at the back of the yard: too far away to be shot
    function waiting(kind,near){
      const z=make(kind,rnd);z.state='idle';z.z=near?span(-26,-23):span(-31,-24);
      let best=0,room=-1;for(let i=0;i<8;i++){const x=span(-1,1)*(Math.abs(z.z)*.4);let d=99;
        for(const o of r.list)if(o.state==='idle')d=Math.min(d,Math.hypot(o.x-x,(o.z-z.z)*.6));if(d>room){room=d;best=x;}}
      z.x=best;z.walking=.15;z.speed=0;z.heading=Math.atan2(-z.x,-z.z)*.8;r.list.push(z);return z;
    }
    for(let i=0;i<rules.waiting;i++)waiting(MIX[mixed++%MIX.length],false);

    // send one of them forward
    function send(kind,runner,at){
      const n=Math.max(1,r.wave);
      let z=at?null:r.list.filter(o=>o.state==='idle'&&o.kind===kind).sort((a,b)=>b.z-a.z)[0];
      if(!z){z=waiting(kind,true);}
      z.state='walk';z.spot=null;z.runner=runner;
      z.speed=rules.walkSpeed*(1+rules.speedGrowth*(n-1))*span(.85,1.18)*(kind===2?.78:1)*(runner?rules.runnerSpeed:1);
      z.aim=span(-1.5,1.3);
      if(at){z.x=at[0];z.z=at[1];}
      else waiting(MIX[mixed++%MIX.length],false);
      if(kind===2)emit('brute',{id:z.id});
      return z;
    }
    // the first few are already on their way
    rules.opening.forEach(([x,z],i)=>send([0,3,4,1][i%4],false,[x,z]));

    function startWave(n){
      r.wave=n;
      const count=rules.waveSize(n),gap=rules.waveSeconds/count,brutes=rules.brutes(n);
      for(let i=0;i<count;i++){
        const brute=brutes>0&&(i+1)%Math.max(1,Math.floor(count/brutes))===0&&Math.floor((i+1)/Math.max(1,Math.floor(count/brutes)))<=brutes;
        let kind=brute?2:MIX[(mixed+i*5)%MIX.length];if(!brute&&n<2&&kind===1)kind=0;
        r.queue.push({at:(n-1)*rules.waveSeconds+gap*(i+span(.15,.85)),kind,runner:!brute&&rnd()<rules.runners(n)});
      }
      emit('wave',{n});
    }

    function walk(z,dt){
      // take a free place in front once near enough
      if(z.spot===null&&z.z>-8.5){
        let best=null,d=1e9;r.spots.forEach((o,i)=>{if(o!==null)return;const s=SPOTS[i],k=Math.abs(s[0]-z.x)+(i>2?2.5:0);if(k<d){d=k;best=i;}});
        if(best!==null){z.spot=best;r.spots[best]=z.id;}
      }
      const goal=z.spot!==null?SPOTS[z.spot]:[z.aim*1.5,-4.9];
      const dx=goal[0]-z.x,dz=goal[1]-z.z,d=Math.hypot(dx,dz);
      // far away they hurry, to join the fight
      const far=z.z<-15?2.6:1,v=Math.min(d,dt*z.speed*far);
      if(d>1e-4){z.x+=dx/d*v;z.z+=dz/d*v;}
      // keep a little room between bodies
      for(const o of r.list){if(o===z||o.state==='idle'||o.state==='dead')continue;
        const ox=z.x-o.x,oz=z.z-o.z;if(Math.abs(oz)<.7&&Math.abs(ox)<.55)z.x+=(ox>=0?1:-1)*(.55-Math.abs(ox))*dt*(o.state==='attack'?2.2:.9);}
      const moving=C(d*3);
      z.walking+=(Math.max(.15,moving)-z.walking)*Math.min(1,dt*5);
      z.running+=((z.runner&&d>.8?1:0)-z.running)*Math.min(1,dt*4);
      z.step+=dt*(1.6+z.speed*far*6.2*moving+z.running*2)*(.85+z.style.tempo*.15);
      z.heading=Math.atan2(dx,dz)*C(d/2)+Math.atan2(-z.x,-z.z)*.8*(1-C(d/2));
      if(z.spot!==null&&d<.1){z.state='attack';z.windup=rules.windup;z.running=0;z.lungeAge=9;emit('windup',{id:z.id,kind:z.kind,x:z.x,z:z.z});}
    }
    function fight(z,dt){
      const s=SPOTS[z.spot];z.lungeAge+=dt;
      // a shot delays the blow
      z.windup-=dt*(z.flinch>.2?.15:1);
      const ready=C(1-z.windup/rules.windup),lunge=z.lungeAge<.45?Math.sin(z.lungeAge/.45*Math.PI):0;
      z.attack+=(Math.max(ready*ready,lunge)-z.attack)*Math.min(1,dt*12);
      z.z=s[1]+ready*.12+lunge*.5;z.x+=(s[0]-z.x)*Math.min(1,dt*3);
      z.walking+=(.15+lunge*.5-z.walking)*Math.min(1,dt*6);z.step+=dt*(1.8+lunge*9);
      z.heading=Math.atan2(-z.x,-z.z)*.85;
      if(z.windup<=0&&r.status==='running'){
        if(r.time<r.graceEnds){z.windup=.12;return;}       // one blow at a time
        r.lives--;r.graceEnds=r.time+rules.grace;z.windup=rules.windup+rules.recover;z.lungeAge=0;
        emit('touch',{id:z.id,kind:z.kind,x:z.x,z:z.z,lives:r.lives});
        if(r.lives<=0)finish('overrun');
      } else if(z.windup<=0){z.windup=rules.windup*span(.6,1.2);z.lungeAge=0;}
      if(z.windup<=rules.windup&&z.windup+dt>rules.windup&&z.lungeAge>.3)emit('windup',{id:z.id,kind:z.kind,x:z.x,z:z.z});
    }
    function finish(status){
      if(r.status!=='running')return;
      r.status=status;r.endedAt=r.time;r.reloadEnds=0;emit('over',{status});
    }

    function step(dt){
      r.time+=dt;
      if(r.status==='running'){
        while(r.time>=r.wave*rules.waveSeconds)startWave(r.wave+1);
        r.queue.sort((a,b)=>a.at-b.at);
        while(r.queue.length&&r.queue[0].at<=r.time){const q=r.queue.shift();send(q.kind,q.runner);}
        if(r.reloadEnds&&r.time>=r.reloadEnds){r.reloadEnds=0;r.ammo=rules.magazine;emit('reloaded');}
      }
      for(let i=r.list.length-1;i>=0;i--){
        const z=r.list[i];z.clock+=dt;z.flinch=Math.max(0,z.flinch-dt*3.2);z.hit=Math.max(0,z.hit-dt*7);
        if(z.state==='dead'){z.age+=dt;if(z.age>4.2)r.list.splice(i,1);}
        else if(z.state==='walk')walk(z,dt);
        else if(z.state==='attack')fight(z,dt);
        else z.step+=dt*1.4;
      }
    }

    const targetable=z=>z.state!=='idle'&&z.z>-rules.range;
    function reload(){
      if(r.status!=='running'||r.reloadEnds||r.ammo>=rules.magazine)return false;
      r.reloadEnds=r.time+rules.reloadSeconds;emit('reload');return true;
    }
    // one shot from the player's eye; the zombies must be posed
    function shoot(o,d){
      if(r.status!=='running')return {accepted:false,reason:'over'};
      if(r.time-r.lastShot<rules.fireInterval-1e-4)return {accepted:false,reason:'tooFast'};
      if(r.reloadEnds)return {accepted:false,reason:'reloading'};
      if(r.ammo<=0){reload();return {accepted:false,reason:'empty'};}
      r.lastShot=r.time;r.ammo--;r.shots++;
      const found=cast(r.list,o,d,targetable);let hit=null;
      if(found){
        const z=found.z,killed=wound(z,found,rnd);r.hits++;
        let points=0;
        if(killed){
          if(z.spot!==null&&z.spot!==undefined){r.spots[z.spot]=null;}z.spot=null;
          points=z.kind===2?rules.brutePoints:1;r.score+=points;r.kills++;if(found.part==='head')r.headshots++;
        }
        hit={id:z.id,kind:z.kind,part:found.part,point:found.point,killed,points};
        if(rules.multiplier(r.score)>=rules.cap)finish('survived');
      }
      if(r.ammo<=0)reload();
      return {accepted:true,hit};
    }
    // the horde breaks through: every free place in front of the player gets a runner that arrives within a second or two,
    // and the zombies already standing there strike soon (show.js calls this when the server says "overrun")
    function rush(){
      if(r.status!=='running')return;
      SPOTS.forEach((s,i)=>{
        if(r.spots[i]!==null)return;
        const kind=MIX[(mixed+i*3)%MIX.length];
        send(kind===1?0:kind,true,[s[0]+span(-.5,.5),s[1]-span(2.2,3.2)]);
      });
      for(const z of r.list)if(z.state==='attack')z.windup=Math.min(z.windup,.3+span(0,.45));
    }
    return {data:r,step,shoot,reload,rush,targetable,finish,pose(){for(const z of r.list)pose(z);}};
  }
  return {make,pose,cast,wound,createRound,SPOTS};
})();
