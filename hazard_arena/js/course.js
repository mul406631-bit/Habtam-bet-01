// The run: a long road over the lava with ten hazards, one every four seconds.
// carAt() says exactly where the car is at any moment, and how it gets past each hazard.
// The result of the run never comes from here; this only shows it.
const Course=(()=>{
  const DECK=4.35, RIDE=.75, HALF=2.8;
  const smooth=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);};
  // 1 within `flat` of c, easing to 0 over the next `ease`
  const bump=(s,c,flat,ease)=>1-smooth(flat,flat+ease,Math.abs(s-c));

  // distance driven after t seconds: pulls away, then keeps getting faster; brakes after the finish
  const END=40, BRAKE=3.2;
  const drive=t=>9*(t-1+Math.exp(-t))+.125*t*t;
  function distance(t){
    if(t<=0) return 0;
    if(t<=END) return drive(t);
    const v=(drive(END)-drive(END-.01))/.01,u=Math.min(BRAKE,t-END);
    return drive(END)+v*(u-u*u/(2*BRAKE));
  }
  // when each wave is reached, and where
  const waveTime=i=>4*i;
  const S=Array.from({length:11},(_,i)=>distance(waveTime(i)));

  // the loop: the road turns one full circle, sliding sideways so entry and exit pass each other
  const LOOP_IN=4.8, LOOP_R=LOOP_IN-RIDE, LOOP_LEN=2*Math.PI*LOOP_R, LOOP_SIDE=1.65;
  const LOOP_A=S[5]-LOOP_LEN/2;
  // distance along the road -> position along x (the loop itself uses up distance but no ground)
  const X=s=>s<LOOP_A?s:s<LOOP_A+LOOP_LEN?LOOP_A:s-LOOP_LEN;

  // jumps: from, to, height, trick
  const JUMPS=[
    {a:S[1]-9,b:S[1]+9,h:3.4},
    {a:S[2]-8.5,b:S[2]+8.5,h:3.5},
    {a:S[4]-8,b:S[4]+8,h:3.1},
    {a:S[6]-10,b:S[6]+10,h:4.3,roll:1},
    {a:S[8]-12,b:S[8]+12,h:4.8,spin:1},
    {a:S[10]-7,b:S[10]+13,h:4.2,from:2.4}];
  // the road climbs before the last jump
  const rise=s=>2.4*smooth(S[10]-24,S[10]-7,s);

  function side(s){
    let z=0;
    z+=-1.5*bump(s,S[3],4.5,10);                                  // pass the swinging ball
    // the loop slides from one side to the other
    if(s<LOOP_A) z+=-LOOP_SIDE*smooth(LOOP_A-16,LOOP_A,s);
    else if(s<LOOP_A+LOOP_LEN) z+=-LOOP_SIDE+2*LOOP_SIDE*(s-LOOP_A)/LOOP_LEN;
    else z+=LOOP_SIDE*(1-smooth(LOOP_A+LOOP_LEN,LOOP_A+LOOP_LEN+14,s));
    z+=-1.5*bump(s,S[7]-9,3,9)*(s<S[7]?1:1)+1.5*bump(s,S[7]+9,3,9);  // weave between two balls
    // zig-zag between the explosive barrels
    const w=S[9]-13; z+=-1.45*Math.cos(Math.PI*(Math.max(w,Math.min(w+26,s))-w)/13)*smooth(w-12,w,s)*(1-smooth(w+26,w+38,s));
    return z;
  }
  // where the car's middle is at a distance s
  function place(s){
    if(s>=LOOP_A&&s<LOOP_A+LOOP_LEN){
      const a=(s-LOOP_A)/LOOP_LEN*Math.PI*2;
      // the car is long for the curve, so its middle rides a little inside while going round
      const u=a/(Math.PI*2),r=LOOP_R-.5*smooth(0,.1,u)*smooth(1,.9,u);
      return {p:[LOOP_A+Math.sin(a)*r,DECK+LOOP_IN-Math.cos(a)*r,side(s)],loop:a,jump:null,w:0};
    }
    let y=DECK+RIDE+(s<=S[10]-7?rise(s):0),jump=null,w=0;
    for(const j of JUMPS) if(s>j.a&&s<j.b){w=(s-j.a)/(j.b-j.a);jump=j;y=DECK+RIDE+(j.from||0)*(1-w)+j.h*4*w*(1-w);}
    return {p:[X(s),y,side(s)],loop:null,jump,w};
  }
  // position and turning of the car after t seconds
  function carAt(t){
    const s=distance(t),here=place(s);let yaw,pitch,roll=0;
    if(here.loop!==null){pitch=here.loop;yaw=-Math.atan2(2*LOOP_SIDE,LOOP_LEN)*.7;}
    else{
      // look a little ahead and behind to find the slope and the turn
      const a=place(s-.7).p,b=place(s+.7).p,dx=Math.max(.05,b[0]-a[0]);
      // in the air the nose follows the arc, and levels out just before landing
      pitch=here.jump?Math.atan2(b[1]-a[1],dx)*.7*smooth(0,.12,here.w)*(1-smooth(.68,.92,here.w)):s<S[10]-7?Math.atan2(rise(s+.7)-rise(s-.7),1.4):0;
      yaw=-Math.atan2(b[2]-a[2],dx)*.9;
      if(Math.abs(b[0]-a[0])<.5){pitch=0;yaw=0;}
      roll=-(place(s+2.5).p[2]-2*here.p[2]+place(s-2.5).p[2])*.22;
      const j=here.jump;
      if(j&&j.roll) roll+=Math.PI*2*smooth(.12,.88,here.w);
      if(j&&j.spin) yaw+=Math.PI*2*smooth(.1,.9,here.w);
    }
    return {pos:here.p,yaw,pitch,roll,spin:s/.47,s,loop:here.loop,air:!!here.jump};
  }

  // ---------- the hazards, as places that move with the time of the run ----------
  // swinging balls: where they hang, which side they swing to and when the car goes past
  const timeAt=s=>{let lo=0,hi=END;for(let i=0;i<40;i++){const m=(lo+hi)/2;if(distance(m)<s)lo=m;else hi=m;}return lo;};
  const BALLS=[{s:S[3],side:1},{s:S[7]-9,side:1},{s:S[7]+9,side:-1}].map(b=>({...b,x:X(b.s),at:timeAt(b.s)}));
  const PIVOT=DECK+8.4, CHAIN=6.4;
  function ballAt(i,t){const b=BALLS[i],a=b.side*.36*Math.cos((t-b.at)*2.1);return {x:b.x,y:PIVOT-Math.cos(a)*CHAIN,z:Math.sin(a)*CHAIN,a};}
  const ROLLERS=[X(S[2]),X(S[8]-4.5),X(S[8]+4.5)], ROLLER_Y=DECK+.80;
  const LASER_X=X(S[4]), LASER_Y=[DECK+.55,DECK+1.25];
  const BARRELS=[[S[9]-13,1.55],[S[9],-1.55],[S[9]+13,1.55]].map(([s,z])=>[X(s),z]);
  const GAPS=[[S[1]-6.5,S[1]+6.5],[S[6]-7,S[6]+7],[S[10]-7,S[10]+9]].map(([a,b])=>[X(a),X(b)]);
  const FINISH_X=X(S[10]);
  const NAMES=[null,'LAVA GAP','SPIKE ROLLER','SWINGING BALL','LASER GATE','THE LOOP','FIRE PIT','TWIN BALLS','DOUBLE ROLLERS','BLAST BARRELS','FINAL JUMP'];
  // the point a wave's danger comes from, used when the car is destroyed there
  function danger(i,t){
    const x=X(S[i]);
    if(i===3) {const b=ballAt(0,t);return [b.x,b.y,b.z];}
    if(i===7) {const b=ballAt(1,t);return [b.x,b.y,b.z];}
    if(i===2||i===8) return [x,ROLLER_Y,0];
    if(i===4) return [x,LASER_Y[1],-3.2];
    if(i===1||i===6) return [x,.2,0];
    if(i===9) return [BARRELS[1][0],DECK+1,BARRELS[1][1]];
    return [x+4,DECK+11,-12];
  }
  // the moments the car meets something, for sound and sparks
  const when=s=>{let lo=0,hi=END+BRAKE;for(let i=0;i<40;i++){const m=(lo+hi)/2;if(distance(m)<s)lo=m;else hi=m;}return lo;};
  const LANDINGS=JUMPS.map(j=>({t:when(j.b),s:j.b}));
  const CUES=[...JUMPS.map(j=>({t:when(j.a),kind:'jump'})),...LANDINGS.map(l=>({t:l.t,kind:'land'})),
    {t:when(LOOP_A),kind:'loop'},...[S[2],S[3],S[7]-9,S[7]+9,S[8]-4.5,S[8]+4.5].map(s=>({t:when(s-1.5),kind:'pass'})),
    {t:when(S[4]-1),kind:'laser'},...[S[9]-13,S[9],S[9]+13].map(s=>({t:when(s-1),kind:'barrel'}))].sort((a,b)=>a.t-b.t);

  return {CUES,LANDINGS,DECK,RIDE,HALF,END,BRAKE,S,X,distance,timeAt,waveTime,place,carAt,ballAt,BALLS,PIVOT,CHAIN,ROLLERS,ROLLER_Y,LASER_X,LASER_Y,BARRELS,GAPS,
    FINISH_X,LOOP_A,LOOP_IN,LOOP_LEN,LOOP_SIDE,NAMES,danger,smooth};
})();
