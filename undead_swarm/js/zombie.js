// The zombies: five original figures sculpted in code, each at two levels of detail.
// All stand 1.8 m tall in their rest shape, feet at height 0, facing +z.
const BONE={hips:0,spine:1,chest:2,neck:3,head:4,jaw:5,armL:6,foreL:7,handL:8,armR:9,foreR:10,handR:11,thighL:12,shinL:13,footL:14,thighR:15,shinR:16,footR:17};
const BONES=18;
const PARENT=[-1,0,1,2,3,4, 2,6,7, 2,9,10, 0,12,13, 0,15,16];
const JOINT=[[0,.98,0],[0,1.08,0],[0,1.27,-.01],[0,1.50,-.015],[0,1.61,0],[0,1.665,0],
  [.195,1.42,-.01],[.345,1.17,-.025],[.455,.945,.005],  [-.195,1.42,-.01],[-.345,1.17,-.025],[-.455,.945,.005],
  [.095,.95,0],[.112,.52,.012],[.122,.095,-.015],  [-.095,.95,0],[-.112,.52,.012],[-.122,.095,-.015]];

const Zombies=(()=>{
  const SKIN=1,GORE=2,TOOTH=3,HAIR=4,CLAW=5;
  const KINDS=[
    // the one in the middle: torn open shirt over a bloody chest
    {name:'walker', skin:[.58,.52,.45], shirt:[.33,.33,.30], pants:[.15,.16,.21], shoes:[.09,.065,.05], hair:[.14,.11,.09], sleeve:'long', open:true, bulk:1.02, hairStyle:'thin', gore:.75},
    {name:'nurse',  skin:[.50,.50,.40], shirt:[.25,.42,.56], pants:[.50,.50,.40], shoes:[.60,.58,.56], hair:[.13,.07,.045], sleeve:'short', female:true, bulk:.86, hairStyle:'long', gore:.3, dress:true, cap:true},
    {name:'brute',  skin:[.47,.47,.43], shirt:null, pants:[.22,.17,.12], shoes:[.10,.07,.05], hair:[.05,.04,.04], sleeve:'none', bulk:1.34, hairStyle:'none', gore:.65, burning:true},
    {name:'worker', skin:[.47,.52,.40], shirt:[.17,.25,.39], pants:[.23,.21,.17], shoes:[.12,.09,.06], hair:[.09,.07,.05], sleeve:'short', bulk:1.0, hairStyle:'short', gore:.45},
    {name:'coat',   skin:[.54,.46,.47], shirt:[.19,.14,.13], pants:[.11,.11,.14], shoes:[.07,.055,.05], hair:[.2,.18,.17], sleeve:'long', bulk:.96, hairStyle:'thin', gore:.4}];

  const J=JOINT, mid=(a,b,t=.5)=>a.map((v,i)=>v+(b[i]-v)*t), add=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]];

  function body(k){
    const s=new Sculpt(),b=k.bulk,f=k.female,B=BONE;
    s.blob([0,.97,0],[f?.145:.142*b,.105,.105*b],{bone:B.hips,k:.05});
    s.limb([0,1.02,0],[0,1.19,.005],(f?.094:.106)*b,(f?.102:.115)*b,{bone:B.spine,k:.07});
    s.blob([0,1.31,-.008],[(f?.135:.165)*b,.165,(f?.095:.112)*b],{bone:B.chest,k:.07});
    s.limb([-.115,1.395,-.015],[.115,1.395,-.015],.082*(f?.8:b),.082*(f?.8:b),{bone:B.chest,k:.05});
    for(const x of [-1,1]){
      if(!f) s.blob([x*.07,1.335,.062*b],[.083*b,.062,.045*b],{bone:B.chest,k:.03});
      s.limb([x*.15*(f?.85:b),1.44,-.025],[0,1.525,-.025],.038,.05,{bone:B.chest,k:.04});
    }
    s.limb([0,1.45,-.02],[0,1.625,-.005],(f?.045:.058)*(b>1.2?1.3:1),(f?.04:.05)*(b>1.2?1.2:1),{bone:B.neck,k:.03});
    for(const [A,F,H,x] of [[B.armL,B.foreL,B.handL,1],[B.armR,B.foreR,B.handR,-1]]){
      const sh=J[A],el=J[F],wr=J[H],m=f?.76:b;
      s.blob(add(sh,[x*.008,-.012,0]),[.07*m,.078*m,.068*m],{bone:A,k:.04});
      s.limb(sh,el,.058*m,.04*m,{bone:A,k:.025});
      s.blob(mid(sh,el,.55).map((v,i)=>i===2?v+.014:v),[.044*m,.068*m,.044*m],{bone:A,k:.03});
      s.limb(el,mid(el,wr,.35),.043*m,.047*m,{bone:F,k:.025});
      s.limb(mid(el,wr,.35),wr,.047*m,.025*(f?.85:1),{bone:F,k:.02});
    }
    for(const [T,S,F,x] of [[B.thighL,B.shinL,B.footL,1],[B.thighR,B.shinR,B.footR,-1]]){
      const hp=J[T],kn=J[S],an=J[F],m=f?.85:Math.min(1.15,b);
      s.limb(hp,kn,.09*m,.052*m,{bone:T,k:.03});
      s.limb(kn,an,.056*m,.036*m,{bone:S,k:.02});
      s.blob(add(mid(kn,an,.3),[0,0,-.022]),[.045*m,.095,.045*m],{bone:S,k:.03});
      s.blob([x*.127,.048,.045],[f?.043:.058,.048,f?.095:.125],{bone:F,k:.012});
    }
    if(k.open){ // the chest torn open: ribs showing
      s.blob([0,1.27,.13*b],[.062,.15,.04],{cut:true,k:.02,tag:GORE});
      for(let i=0;i<5;i++)for(const x of [-1,1]) s.limb([x*.006,1.35-i*.043,.088*b-i*.002],[x*.075,1.325-i*.043,.072*b],.0075,.006,{bone:B.chest,k:.006,tag:TOOTH});
      s.limb([0,1.37,.086*b],[0,1.17,.08*b],.01,.008,{bone:B.chest,k:.006,tag:TOOTH});
    }
    return s;
  }
  function head(k){
    const s=new Sculpt(),B=BONE,f=k.female,o=(c,r,more={})=>s.blob(c,r,{bone:B.head,k:.018,...more});
    o([0,1.718,-.008],[.088,.108,.103]);
    o([0,1.70,.025],[.078,.075,.075]);
    s.limb([-.048,1.734,.072],[.048,1.734,.072],f?.015:.021,f?.015:.021,{bone:B.head,k:.016});
    for(const x of [-1,1]){
      o([x*.052,1.668,.058],[.033,.026,.034],{k:.014});
      o([x*.09,1.688,-.012],[.011,.027,.018],{k:.008});
    }
    o([0,1.652,.052],[.047,.034,.048]);
    s.limb([0,1.718,.088],[0,1.675,f?.10:.108],.0095,.0135,{bone:B.head,k:.01});
    for(const x of [-1,1]){
      o([x*.036,1.706,.097],[.027,.0215,.032],{cut:true,k:.012});               // eye sockets
      o([x*.064,1.636,.072],[.022,.026,.026],{cut:true,k:.014,tag:k.gore>.6&&x>0?GORE:0});
      o([x*.009,1.668,.116],[.0065,.006,.012],{cut:true,k:.004,tag:GORE});      // nostrils
    }
    o([0,1.622,.082],[.04,.019,.052],{cut:true,k:.008,tag:GORE});               // the mouth
    o([0,1.632,.028],[.034,.024,.026],{k:.006,tag:GORE});
    if(k.hairStyle!=='none'){
      const thin=k.hairStyle==='thin';
      o([0,1.768,-.022],[thin?.083:.096,thin?.062:.072,thin?.095:.108],{k:.006,tag:HAIR});
      o([0,1.725,-.058],[.088,.08,.062],{k:.008,tag:HAIR});
      if(k.hairStyle==='long'){
        for(const x of [-1,1]){s.limb([x*.075,1.755,-.02],[x*.108,1.56,-.025],.036,.026,{bone:B.head,k:.02,tag:HAIR});
          s.limb([x*.058,1.79,.035],[x*.095,1.65,.035],.024,.012,{bone:B.head,k:.015,tag:HAIR});}
        s.limb([0,1.74,-.07],[0,1.50,-.092],.082,.042,{bone:B.head,k:.025,tag:HAIR});
      }
    }
    return s;
  }
  function jaw(k){
    const s=new Sculpt(),B=BONE.jaw,t=k.female?.88:1;
    for(const x of [-1,1]){
      s.limb([x*.064*t,1.658,.008],[x*.049*t,1.601,.043],.016,.016*t,{bone:B,k:.012});
      s.limb([x*.049*t,1.601,.043],[x*.01,1.583,.082],.016*t,.018*t,{bone:B,k:.012});
    }
    s.blob([0,1.583,.08],[.026*t,.017,.019],{bone:B,k:.012});
    s.blob([0,1.598,.042],[.043*t,.012,.038],{bone:B,k:.01,tag:GORE});
    return s;
  }
  // where the hand's bones lie: used for the sculpt and for the claws
  function handShape(side){
    const x=side, w=J[x>0?BONE.handL:BONE.handR];
    const d=[x*.44,-.89,.11], q=Math.hypot(...d); d.forEach((v,i)=>d[i]=v/q);
    const across=[x>0?d[1]:-d[1], x>0?-d[0]:d[0], 0];         // towards the thumb
    const at=(f,s,z=0)=>[w[0]+d[0]*f+across[0]*s,w[1]+d[1]*f+across[1]*s,w[2]+d[2]*f+z];
    const fingers=[[-.028,.8],[-.0095,1],[.0095,1.05],[.028,.92]].map(([s,len])=>[at(.083,s),at(.083+.047*len,s*1.55,-.012),at(.083+.076*len,s*1.95,-.04)]);
    fingers.push([at(.032,.028),at(.06,.062,-.008),at(.086,.073,-.033)]);
    return {w,at,fingers};
  }
  function hand(k,side){
    const s=new Sculpt(),B=side>0?BONE.handL:BONE.handR,{w,at,fingers}=handShape(side),t=k.female?.82:k.bulk>1.2?1.25:1;
    s.limb(at(-.02,0),at(.025,0),.026*t,.027*t,{bone:B,k:.012});
    fingers.forEach((f,i)=>{
      if(i<4) s.limb(at(.012,[-.012,-.004,.004,.012][i]),f[0],.021*t,.0135*t,{bone:B,k:.012});
      s.limb(f[0],f[1],.0118*t,.0092*t,{bone:B,k:.005});
      s.limb(f[1],f[2],.0095*t,.0058*t,{bone:B,k:.004});
      const tip=f[2],dir=V.norm(V.sub(f[2],f[1]));
      s.limb(tip,V.add(tip,V.add(V.mul(dir,.019),[0,0,-.004])),.0052*t,.0014,{bone:B,k:.002,tag:CLAW});
    });
    return s;
  }

  // ---------- colours ----------
  function painter(k,seed){
    const N=Noise.value,blot=(p,s,o=0)=>N(p[0]*s+seed+o,p[1]*s,p[2]*s-o);
    const skin=(p,blood)=>{const m=blot(p,13),c=k.skin.map((v,i)=>v*(.86+.3*m)+(i===0?.05:i===2?.06:0)*(blot(p,24,9)>.6?1:0));
      if(blot(p,17,4)>.735) return [[.36,.07,.07],GORE,.5];
      return [c,0,blood];};
    const cloth=(c,p,blood)=>[c.map(v=>v*(.8+.4*blot(p,8,2))),1,blood];
    return {
      body(p,bone,tag){
        const [x,y,z]=p, spray=Math.max(0,blot(p,6.5,7)-.56)*2.6*k.gore+Math.max(0,blot(p,19,3)-.68)*2*k.gore;
        const front=z>.0?1:0;
        if(tag===GORE) return [[.40,.045,.04],GORE,.85];
        if(tag===TOOTH) return [[.66,.55,.40],TOOTH,.45];
        const arm=bone>=6&&bone<=11, leg=bone>=12;
        if(bone===BONE.neck||(bone===BONE.chest&&y>1.485)) return skin(p,spray+.35*front);
        if(arm){
          const reach=k.sleeve==='long'?1.02:k.sleeve==='short'?1.22:9;
          if(k.shirt&&y>reach+(blot(p,21,1)-.5)*.11&&!(blot(p,12,8)>.75)) return cloth(k.shirt,p,spray);
          return skin(p,spray+(y<1.1?.2:0));
        }
        if(leg||y<1.02){
          if((bone===BONE.footL||bone===BONE.footR)&&y<.13) return [k.shoes.map(v=>v*(.8+.4*blot(p,18))),1,spray*.5];
          if(k.dress&&y>.64) return cloth(k.shirt,p,spray*.8);
          if(k.dress) return y<.62&&blot(p,10,5)>.56?skin(p,spray+.3):[[.34,.28,.28].map(v=>v*(.8+.4*blot(p,30))),1,spray+(blot(p,5,2)>.55?.3:0)];
          if(y>.955&&y<.995&&!leg) return [[.07,.05,.04],1,0];                                      // belt
          if((y<.28||Math.abs(y-.52)<.09)&&blot(p,13,6)>.66) return skin(p,spray+.4);               // torn
          return cloth(k.pants,p,spray*.8);
        }
        if(!k.shirt) return skin(p,spray+(front&&Math.abs(x)<.1&&blot(p,9)>.5?.45:0));
        if(k.dress){
          // a nurse's uniform: V neck, collar, buttons and a belt
          const v=1.41+Math.abs(x)*1.5;
          if(front&&y>v) return skin(p,spray);
          if(front&&y>v-.026&&Math.abs(x)<.12) return cloth([.68,.70,.72],p,spray*.5);
          if(front&&Math.abs(x)<.008&&y<v&&y>1.04) return cloth(Math.abs((y*16)%1-.5)<.2?[.75,.76,.78]:[.17,.30,.42],p,0);
          if(y>1.02&&y<1.07) return cloth([.10,.11,.15],p,spray*.4);
          return cloth(k.shirt,p,spray*.9+(front&&x>.02&&blot(p,8,1)>.6?.4:0));
        }
        if(k.open&&front&&Math.abs(x)<.062+(y-1.05)*.17+(blot(p,17,2)-.5)*.075&&y>1.05) return skin(p,.62+(blot(p,15)-.5)*.9);
        if(blot(p,9,13)>.74) return skin(p,spray+.5);
        return cloth(k.shirt,p,spray+(front&&Math.abs(x)<.12&&blot(p,7,1)>.5?.45:0));
      },
      head(p,tag){
        if(tag===HAIR) return [k.hair.map(v=>v*(.6+.8*blot(p,70))),HAIR,blot(p,12,3)>.72?.4:0];
        if(tag===GORE) return [[.30,.03,.035],GORE,.8];
        const m=Math.hypot(p[0]*1.1,p[1]-1.622,(p[2]-.09)*.8), socket=Math.min(Math.hypot(p[0]-.036,p[1]-1.706),Math.hypot(p[0]+.036,p[1]-1.706));
        const c=skin(p,Math.max(0,1-m/.062)*1.1+Math.max(0,blot(p,19,5)-.66)*2);
        if(socket<.033&&p[2]>.05) c[0]=c[0].map((v,i)=>v*(i===0?.45:.3));                          // dark rings
        if(k.burning&&p[1]>1.72) c[0]=c[0].map(v=>v*.35);
        return c;
      },
      hand(p,tag){ if(tag===CLAW) return [[.13,.08,.055],CLAW,.3];
        return skin(p,Math.max(0,blot(p,14,2)-.46)*1.7); }
    };
  }

  // ---------- putting one figure together ----------
  function* build(index,fine){
    const k=KINDS[index],paint=painter(k,index*17.3),out=new Builder(),skin=[];
    const bind=(from,b0,b1=b0,w=1)=>{for(let i=from;i<out.n;i++)skin.push(b0,b1,w);};
    const pour=function*(sc,cell,rough,color){
      const m=yield* sc.mesh(cell,rough),base=out.n;
      for(let v=0;v<m.count;v++){
        if(!(v&1023))yield;
        const p=[m.pos[v*3],m.pos[v*3+1],m.pos[v*3+2]],o=m.owner(v);
        let b0=o.part.cut?o.bone:o.part.bone,b1=b0,best=0;
        for(const [b,w] of o.pull) if(b!==b0&&(PARENT[b]===b0||PARENT[b0]===b)&&w>best){best=w;b1=b;}
        const w0=o.pull.get(b0)||1,w=b1===b0?1:w0/(w0+best);
        const [c,type,blood]=color(p,b0,o.part.tag);
        out.color=c;out.m=[type,Math.min(1,blood),m.ao[v],KIND.FLESH];
        out.vert(p,[m.nrm[v*3],m.nrm[v*3+1],m.nrm[v*3+2]]);skin.push(b0,b1,w);
      }
      for(const t of m.tri) out.i.push(base+t);
    };
    yield* pour(body(k),fine?.0165:.042,[[.016,27],[.012,10,k.shirt?2.4:1]],(p,b,t)=>paint.body(p,b,t));
    yield* pour(head(k),fine?.0072:.021,[[.0055,55],[k.hairStyle==='none'?0:.004,120]],(p,b,t)=>paint.head(p,t));
    yield* pour(jaw(k),fine?.0068:.019,[[.004,60]],(p,b,t)=>t===GORE?[[.30,.03,.035],GORE,.85]:paint.head(p,t));
    for(const side of [1,-1]) yield* pour(hand(k,side),fine?.0058:.0125,[[.002,90]],(p,b,t)=>paint.hand(p,t));

    let from;
    // eyes that burn red in the dark
    for(const x of [-1,1]){
      from=out.n;out.style([1,.10,.035],[0,1,1.7,KIND.GLOW]).ball([x*.034,1.706,.0765],[.0125,.0115,.0125],fine?10:6,fine?7:4);
      out.style([1,.82,.35],[0,1,2.2,KIND.GLOW]).ball([x*.034,1.706,.0875],[.0048,.0048,.0042],6,4);bind(from,BONE.head);
    }
    // teeth
    const teeth=fine?11:7;
    for(let up=0;up<2;up++){
      from=out.n;out.style([.74,.64,.42],[TOOTH,.3,1,KIND.FLESH]);
      for(let i=0;i<teeth;i++){
        const a=(i/(teeth-1)-.5)*2.3,x=Math.sin(a)*.033,z=(up?.053:.05)+Math.cos(a)*(up?.04:.035),fang=Math.abs(Math.abs(a)-.55)<.14;
        const len=(.0105+((i*7+index)%4)*.0022+(fang?.007:0))*(up?1:.85),y=up?1.6375:1.602;
        out.cyl([x,y,z],[x*(1+((i%3)-1)*.05),y+(up?-len:len),z+.002],fine?.0052:.0065,.0008,fine?6:4,false);
      }
      bind(from,up?BONE.head:BONE.jaw);
    }
    if(k.dress){
      // a torn skirt that follows the legs
      from=out.n;const seg=fine?56:20,rows=fine?12:5,R=[];
      for(let r=0;r<=rows;r++){const u=r/rows;R.push(Array.from({length:seg},(_,i)=>{const a=i/seg*Math.PI*2,fold=1+Math.sin(a*9+u*3)*.07*u+Math.sin(a*4+1)*.05*u;
        const ragged=r===rows?(Noise.value(i*.55,3.3,7.7)-.5)*.13:0;
        return [Math.sin(a)*(.127+.075*u)*fold,1.035-u*.47+ragged,Math.cos(a)*(.108+.06*u)*fold+.004];}));}
      out.m=[1,.12,1,KIND.FLESH];
      out.grid(R,(r,c)=>{const blood=Noise.value(c*.4,r*.55,2.1);out.color=k.shirt.map(v=>v*(.66+.34*Noise.value(c*.9,r*.9,5))*(1-.2*r/rows));out.m=[1,Math.max(0,blood-.4)*1.9,1,KIND.FLESH];},true);
      for(let i=from;i<out.n;i++){const x=out.v[i*15],y=out.v[i*15+1],u=Math.max(0,Math.min(1,(1.0-y)/.4)),side=Math.max(0,Math.min(1,Math.abs(x)/.1));
        skin.push(BONE.hips,x>0?BONE.thighL:BONE.thighR,1-u*(.35+.45*side));}
    }
    if(k.cap){
      from=out.n;out.style([.86,.84,.82],[1,.1,1,KIND.FLESH]);
      out.box(0,1.852,.012,.115,.052,.075,.016);
      out.style([.72,.04,.05],[1,0,1,KIND.FLESH]);out.box(0,1.853,.052,.034,.011,.004);out.box(0,1.853,.052,.011,.034,.004);
      bind(from,BONE.head);
    }
    return {v:out.v,i:out.i,skin};
  }
  // build one figure all at once
  const now=(index,fine)=>{const g=build(index,fine);let r;while(!(r=g.next()).done);return r.value;};
  return {KINDS,build,now,handShape};
})();
