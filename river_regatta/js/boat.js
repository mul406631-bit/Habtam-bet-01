// The four race boats and their drivers, built in code.
// Boat space: +X is the bow, +Y up, +Z starboard (right). The water line is y = 0.
const TEAMS=[
  {number:1,name:'ቀይ',  color:0xd90f1c,dark:0x7c050e,suit:0xd0101e,ink:'#ffffff',edge:'#3a0208'},
  {number:2,name:'ሰማያዊ',color:0x0b4fe0,dark:0x05247a,suit:0x0c3bb0,ink:'#ffffff',edge:'#02103c'},
  {number:3,name:'ቢጫ',  color:0xffbd00,dark:0xa56600,suit:0xffc40a,ink:'#141008',edge:'#fff2b0'},
  {number:4,name:'አረንጓዴ',color:0x12a528,dark:0x055a12,suit:0x10972a,ink:'#ffffff',edge:'#032e0a'}
];
const BoatFactory=(()=>{
  const LEN=5.3, BACK=-2.55, SCALE=1.03;
  // smooth curve through [position, value] keys
  const curve=keys=>s=>{
    let i=0;while(i<keys.length-2&&s>keys[i+1][0]) i++;
    const a=keys[i],b=keys[i+1],t=Math.max(0,Math.min(1,(s-a[0])/(b[0]-a[0])));
    return catmull((keys[i-1]||a)[1],a[1],b[1],(keys[i+2]||b)[1],t);
  };
  const width=curve([[0,.94],[.15,1.06],[.38,1.12],[.58,1.02],[.74,.82],[.88,.50],[1,.05]]);
  const keel =curve([[0,-.22],[.3,-.24],[.55,-.2],[.74,-.02],[.88,.36],[1,1.08]]);
  const edge =curve([[0,.62],[.07,.76],[.2,.88],[.45,.98],[.7,1.14],[.86,1.28],[1,1.40]]);
  const smooth=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);};
  const cockpit=s=>smooth(.31,.37,s)*(1-smooth(.59,.64,s));
  // one cross-section, from the keel up the right side to the middle of the deck
  function section(s){
    const x=BACK+s*LEN,w=width(s),k=keel(s),e=edge(s),c=Math.min(k+.30,e-.16),pit=cockpit(s),mid=e+.15-pit*.30;
    const aft=1-smooth(0,.14,s), rake=y=>[x+aft*Math.max(0,y-k)*.55];   // the stern leans forward
    return [[k,0],[c,w*.76],[c+.13,w*.97],[c+(e-c)*.58,w*1.015],[e-.08,w*.975],[e,w*.86],[e+.09-pit*.22,w*.50],[mid,w*.20],[mid+.015,0]].map(([y,z])=>[+rake(y),y,z]);
  }
  // point on the outer side at height y
  function sidePoint(s,y){
    const p=section(s);
    for(let i=1;i<5;i++) if(y<=p[i+1][1]||i===4){const a=p[i],b=p[i+1],t=Math.max(0,Math.min(1,(y-a[1])/(b[1]-a[1]||1)));return V.lerp(a,b,t);}
  }
  // a rounded block: superellipse sections from x0 to x1
  function pod(b,x0,x1,cy,cz,hw,hh,round=.5,taper=x=>1){
    const rows=[];
    for(let i=0;i<=10;i++){
      const u=i/10,x=x0+(x1-x0)*u,cap=Math.pow(Math.max(.02,1-Math.pow(Math.abs(u*2-1),4)),.35),k=cap*taper(u);
      rows.push(Array.from({length:20},(_,j)=>{const a=j/20*6.2832,c=Math.cos(a),s=Math.sin(a);
        return [x,cy+Math.sign(s)*Math.pow(Math.abs(s),round)*hh*k,cz+Math.sign(c)*Math.pow(Math.abs(c),round)*hw*k];}));
    }
    b.grid(rows,null,true,true);
    for(const [row,dir] of [[rows[0],-1],[rows[10],1]]){const mid=[row[0][0],cy,cz];
      for(let j=0;j<20;j++){const p=row[j],q=row[(j+1)%20];b.quad(mid,p,q,q,undefined,[dir,0,0]);}}
  }

  function hull(team){
    const b=new Builder(),N=44;
    const paint=(c,r=.12,g=60)=>b.style(c,mat(r,g,.03,KIND.PAINT));
    const rubber=c=>b.style(c,mat(.12,24,0));
    const sections=Array.from({length:N+1},(_,i)=>section(i/N));
    for(const side of [1,-1]){
      const rows=sections.map(p=>p.map(q=>[q[0],q[1],q[2]*side]));
      const flip=side>0;
      // separate pieces keep the edges between bottom, side and deck crisp
      b.grid(rows.map(p=>p.slice(0,3)),()=>paint(team.dark),false,flip);
      b.grid(rows.map(p=>p.slice(2,6)),()=>paint(team.color),false,flip);
      b.grid(rows.map(p=>p.slice(5,9)),(r,c)=>{
        const s=(r+.5)/N;
        if(cockpit(s)>.45&&c>0) rubber(0x0c0b10);
        else if(c===2&&(s<.25||s>.74&&s<.95)) paint(0xf4f6fb);
        else paint(team.color);
      },false,flip);
      // white speed stripe and dark lower trim along the side
      const ribbon=(s0,s1,lo,hi,col,out)=>{
        paint(col);
        const row=f=>Array.from({length:17},(_,i)=>{const s=s0+(s1-s0)*i/16,p=sidePoint(s,edge(s)-f(i/16));return [p[0],p[1],(p[2]+out)*side];});
        b.grid([row(lo),row(hi)],null,false,side<0);
      };
      ribbon(.02,.52,u=>.26+u*.20,u=>.20+u*.15,0xf4f6fb,.014);
      ribbon(.04,.50,u=>.35+u*.22,u=>.31+u*.20,0xf4f6fb,.015);
      ribbon(.66,.93,u=>.30-u*.05,u=>.12-u*.04,0x0d0c14,.012);
      // rubbing strip on the deck edge
      rubber(0x15141c);
      for(let i=0;i<N;i++){const p=sections[i][5],q=sections[i+1][5];b.beam([p[0],p[1]+.005,p[2]*side],[q[0],q[1]+.005,q[2]*side],.032);}
      // side float at the back
      paint(team.color);
      pod(b,BACK+.05,BACK+2.35,.20,side*1.10,.27,.27,.6,u=>1-.45*u*u);
      rubber(0x0a090d);
      pod(b,BACK-.03,BACK+.30,.22,side*1.10,.17,.16,.7);
      // dark air intake on the rear deck
      pod(b,BACK+.35,BACK+1.15,edge(.14)+.085,side*.62,.17,.055,.55);
    }
    // stern wall with two jets
    const end=sections[0];
    for(const side of [1,-1])for(let i=0;i<8;i++){
      const p=end[i],q=end[i+1];if(i<2) paint(0x0d0c14); else paint(0x1b1a24,.2,50);
      b.quad([p[0],p[1],p[2]*side],[q[0],q[1],q[2]*side],[q[0],q[1],0],[p[0],p[1],0],undefined,[-.88,.47,0]);
    }
    rubber(0x08070b);for(const z of [-.45,.45]) pod(b,BACK-.04,BACK+.24,.24,z,.27,.17,.7);
    b.style(0xcfd6e4,mat(.8,60,.05));
    for(const z of [-.45,.45]){const ring=a=>[BACK-.075,.24+Math.cos(a)*.11,z+Math.sin(a)*.13];for(let i=0;i<10;i++) b.beam(ring(i/10*6.2832),ring((i+1)/10*6.2832),.022);}
    // engine cover behind the driver
    const deck=edge(.27);
    b.style(0x14131a,mat(.22,50,0,KIND.PAINT));
    pod(b,-1.55,-.72,deck+.27,0,.56,.23,.55,u=>.86+.14*u);
    b.style(0x35333f,mat(.4,40,0));
    for(let i=0;i<4;i++) b.box(-1.34+i*.13,deck+.50,0,.05,.025,.66);
    paint(team.color);b.box(-1.15,deck+.17,0,.9,.07,1.18);
    // dashboard, windscreen and steering wheel
    const front=edge(.62);
    rubber(0x0d0c12);pod(b,.55,.92,front+.07,0,.40,.13,.5);
    b.style(0x16243e,mat(.6,90,.02,KIND.PAINT));
    const glass=h=>Array.from({length:13},(_,i)=>{const a=-1.25+i/12*2.5;return [.72+Math.cos(a)*.42-h*.55,front+.10+h*(.9-.25*Math.abs(a)/1.25),Math.sin(a)*.62*(1-h*.2)];});
    b.grid([glass(0),glass(.14),glass(.27)],null,false,true);
    const hub=[.50,front+.30,0];
    b.style(0x101015,mat(.2,30)).beam(hub,[.68,front+.08,0],.04);
    for(let i=0;i<14;i++){const p=a=>[hub[0]+Math.sin(a)*.08,hub[1]+Math.cos(a)*.19,hub[2]+Math.sin(a)*.21];b.beam(p(i/14*6.2832),p((i+1)/14*6.2832),.027);}
    // grab handle and tail light
    b.style(0xd9dee8,mat(.8,60,.05));
    b.beam([1.35,edge(.74)+.12,-.2],[1.75,edge(.8)+.2,0],.022);b.beam([1.75,edge(.8)+.2,0],[1.35,edge(.74)+.12,.2],.022);
    return b;
  }

  function numbers(){
    const b=new Builder().style(0xffffff,mat(.05,24,.10));
    for(const side of [1,-1]){
      const rows=[0,1,2,3,4,5].map(j=>Array.from({length:9},(_,i)=>{
        const u=i/8,v=j/5,s=.485+u*.205,lo=keel(s)+.34,hi=edge(s)-.07,p=sidePoint(s,lo+(hi-lo)*v);
        return [p[0],p[1],(p[2]+.022)*side];
      }));
      // texture reads left to right from outside on both sides
      for(let j=0;j<5;j++)for(let i=0;i<8;i++){
        const q=[[i,j],[i+1,j],[i+1,j+1],[i,j+1]];
        const uv=([a,c])=>[side>0?a/8:1-a/8,c/5];
        b.quad(...q.map(([a,c])=>rows[c][a]),q.map(uv),[0,.1,side]);
      }
    }
    return b;
  }

  function driver(team){
    const b=new Builder(),{cone,ball}=Sculpt,col=h=>hex(h);
    const suit=col(team.suit),dark=col(team.dark),skin=col(0x9a5c38),black=col(0x14131a),white=col(0xf2f3f8);
    b.m=mat(.04,14,.02);
    // jacket, hips and shoulders, leaning towards the wheel
    Sculpt.add(b,[
      ball('b',[-.52,.98,0],[.28,.25,.30],black),
      cone('b',[-.50,1.02,0],[-.28,1.56,0],.25,.29,suit),
      ball('b',[-.27,1.55,0],[.27,.26,.43],suit,{k:.12}),
      cone('b',[-.24,1.72,0],[-.17,1.90,0],.11,.10,skin,{k:.04})
    ],.046);
    b.style(white,mat(.05,16,.08));
    for(const z of [-1,1]){b.beam([-.40,1.80,z*.22],[-.17,1.74,z*.40],.022);b.beam([-.56,1.30,z*.255],[-.44,1.62,z*.30],.02);}
    // thighs
    Sculpt.add(b,[cone('b',[-.5,.96,.17],[.12,.86,.22],.17,.13,black),cone('b',[-.5,.96,-.17],[.12,.86,-.22],.17,.13,black)],.062);
    // helmet with visor and stripe
    b.m=mat(.14,60,.03,KIND.PAINT);
    b.style(team.suit);b.ellipsoid(-.11,2.10,0,.31,.30,.29,22,14);
    b.style(0x0c0e18,mat(.5,100,0,KIND.PAINT));
    const visor=(lat)=>Array.from({length:15},(_,i)=>{const a=-1.2+i/14*2.4,c=Math.cos(lat);return [-.11+Math.cos(a)*c*.322,2.08+Math.sin(lat)*.31,Math.sin(a)*c*.302];});
    b.grid([visor(-.30),visor(-.12),visor(.08),visor(.25)],null,false,true);
    b.style(0xf4f6fb,mat(.1,40,.05,KIND.PAINT));
    const stripe=z=>Array.from({length:15},(_,i)=>{const a=.75+i/14*2.35,k=Math.sqrt(1-(z/.296)**2);return [-.11+Math.cos(a)*.318*k,2.10+Math.sin(a)*.308*k,z];});
    b.grid([stripe(-.045),stripe(.045)],null,false,false);
    b.style(black,mat(.2,30));pod(b,-.05,.19,1.89,0,.17,.06,.7);
    // seat back
    b.style(0x17161e,mat(.1,20));pod(b,-.84,-.66,1.17,0,.34,.30,.5);
    return b;
  }

  // pose "wheel": both hands steering. pose "cheer": the right arm raised.
  function arms(team,pose){
    const b=new Builder(),{cone,ball}=Sculpt,suit=hex(team.suit),skin=hex(0x9a5c38),black=hex(0x14131a);
    b.m=mat(.04,14,.02);
    for(const side of [1,-1]){
      const up=pose==='cheer'&&side===1;
      const shoulder=[-.25,1.64,.31*side],elbow=up?[-.22,1.98,.62]:[.10,1.38,.42*side],wrist=up?[-.08,2.34,.67]:[.40,1.42,.24*side],hand=up?[-.04,2.45,.68]:[.48,1.43,.21*side];
      Sculpt.add(b,[cone('b',shoulder,elbow,.15,.11,suit),cone('b',elbow,wrist,.105,.075,skin,{k:.03})],.046);
      Sculpt.add(b,[ball('b',hand,[.11,.095,.095],black)],.034);
    }
    return b;
  }

  function createBoat(R,index){
    const team=TEAMS[index];
    const body={mesh:R.mesh(hull(team)),cast:true};
    const decal={mesh:R.mesh(numbers()),tex:R.texture(Textures.number(team.number,team.ink,team.edge))};
    const rider={mesh:R.mesh(driver(team)),cast:true};
    const steering={mesh:R.mesh(arms(team,'wheel')),cast:true};
    const waving={mesh:R.mesh(arms(team,'cheer')),cast:true,hidden:true};
    const boat={
      team,items:[body,decal,rider,steering,waving],pos:[0,0,0],heading:0,cheer:false,
      setCheer(on){this.cheer=on;steering.hidden=on;waving.hidden=!on;},
      // ride the waves: height and tilt follow the water under the hull;
      // lean (radians) tips the boat into a bend
      update(t,flow,power,lean=0){
        const [x,,z]=this.pos,h=this.heading,c=Math.cos(h),s=Math.sin(h),p=index*1.9;
        const at=(f,r)=>waterHeight(x+c*f-s*r,z+s*f+c*r,t,flow);
        const front=at(1.9,0),back=at(-1.9,0),right=at(0,1),left=at(0,-1);
        this.pos[1]=(front+back+right+left)/4*.8+Math.sin(t*3.1+p)*.025*(.4+power)-.02+.05*power;
        const pitch=Math.atan2(front-back,3.8)*.8+.045*power+Math.sin(t*2.3+p)*.012*power;
        const roll=Math.atan2(left-right,2)*.45+Math.sin(t*1.7+p*2)*.02*(.4+power)+lean;
        const m=M.chain(M.translate(x,this.pos[1],z),M.rotY(-h),M.rotZ(pitch),M.rotX(roll),M.scale(SCALE,SCALE,SCALE));
        for(const it of this.items) it.model=m;
        this.model=m;
      }
    };
    return boat;
  }
  return {createBoat,SCALE,BACK};
})();
