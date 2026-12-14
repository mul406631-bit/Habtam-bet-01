// WebGL2 renderer: moonlit night sky, wet ground, soft shadows, animated figures,
// fire-lit lamps, glowing effects, bloom, and a separate layer for the weapon in the hand.
// Colours are kept as square roots (and halved) in the picture buffers, which
// leaves room for lights brighter than white without needing special textures.
const LAMPS=8;
const unit=v=>{const l=Math.hypot(...v);return v.map(x=>x/l)};
const SUN=unit([.38,.62,.69]);                        // the key light: cool moonlight from the front
const MOON=unit(View.local(592,176,1));               // where the moon is seen in the sky

const NOISE=`
float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
float fbm(vec2 p){float a=0.,s=.5;for(int i=0;i<4;i++){a+=noise(p)*s;p=p*2.07+13.1;s*=.5;}return a;}
float hash3(vec3 p){p=fract(p*.3183099+vec3(.1,.17,.23));p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float noise3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
  return mix(mix(mix(hash3(i),hash3(i+vec3(1,0,0)),f.x),mix(hash3(i+vec3(0,1,0)),hash3(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(hash3(i+vec3(0,0,1)),hash3(i+vec3(1,0,1)),f.x),mix(hash3(i+vec3(0,1,1)),hash3(i+1.),f.x),f.y),f.z);}
`;
// colours of the air: used by the sky, by reflections and by the haze in the distance
const SKY=`
vec3 skyBase(vec3 d){
  float h=clamp(d.y,0.,1.);
  vec3 c=mix(vec3(.30,.15,.34),vec3(.115,.12,.36),smoothstep(.0,.13,h));
  c=mix(c,vec3(.022,.034,.17),smoothstep(.12,.55,h));
  float m=max(dot(d,MOONDIR),0.);
  c+=vec3(.20,.34,.78)*pow(m,34.)*.55+vec3(.12,.18,.46)*pow(m,6.)*.34;
  // fires beyond the walls light the horizon
  float az=atan(d.x,-d.z);
  float fire=exp(-pow((az-.62)*2.6,2.))+.7*exp(-pow((az+.78)*3.,2.))+.28;
  c+=vec3(.82,.20,.03)*fire*exp(-max(d.y,0.)*15.);
  return c;
}
`;
const OUT=`vec4 pack(vec3 c){return vec4(sqrt(max(c,0.))*.5,1.);}`;

const MAIN_VS=`#version 300 es
precision highp float;
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNrm; layout(location=2) in vec2 aUv;
layout(location=3) in vec3 aCol; layout(location=4) in vec4 aMat;
#ifdef SKINNED
layout(location=5) in vec3 aSkin; uniform mat4 uBones[18];
#endif
uniform mat4 uVP,uModel,uLightVP;
out vec3 vW,vN,vCol,vL; out vec2 vUv; out vec4 vMat,vShadow; flat out float vType;
void main(){
  vType=aMat.x;
  vec4 p=vec4(aPos,1.); vec3 n=aNrm;
#ifdef SKINNED
  mat4 s=uBones[int(aSkin.x)]*aSkin.z+uBones[int(aSkin.y)]*(1.-aSkin.z);
  p=s*p; n=mat3(s)*n;
#endif
  vec4 w=uModel*p;
  vW=w.xyz; vL=aPos; vN=normalize(mat3(uModel)*n); vUv=aUv; vCol=aCol; vMat=aMat;
  vShadow=uLightVP*(w+vec4(vN*.03,0.));
  gl_Position=uVP*w;
}`;

const MAIN_FS=`#version 300 es
precision highp float; precision highp sampler2DShadow;
in vec3 vW,vN,vCol,vL; in vec2 vUv; in vec4 vMat,vShadow; flat in float vType;
uniform vec3 uEye; uniform float uTime,uGlow,uShadowTexel,uHit,uDither,uNear; uniform vec3 uTint;
uniform sampler2D uAtlas; uniform sampler2DShadow uShadow;
uniform vec4 uLampPos[${LAMPS}]; uniform vec3 uLampCol[${LAMPS}];
out vec4 o;
${NOISE}${SKY}${OUT}
float shadow(){
  vec3 s=vShadow.xyz/vShadow.w*.5+.5;
  if(any(lessThan(s,vec3(0.)))||any(greaterThan(s,vec3(1.)))) return 1.;
  s.z-=.0016; float t=uShadowTexel,a=0.;
  a+=texture(uShadow,s+vec3(-t,-t*.5,0.)); a+=texture(uShadow,s+vec3(t*.5,-t,0.));
  a+=texture(uShadow,s+vec3(t,t*.5,0.)); a+=texture(uShadow,s+vec3(-t*.5,t,0.));
  return a*.25;
}
// distance to the border between neighbouring slabs
float cracks(vec2 p){
  vec2 i=floor(p),f=fract(p); float a=8.,b=8.;
  for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
    vec2 g=vec2(x,y), c=g+vec2(hash(i+g),hash(i+g+37.2))*.85+.07-f; float d=dot(c,c);
    if(d<a){b=a;a=d;} else b=min(b,d);
  }
  return sqrt(b)-sqrt(a);
}
void main(){
  int kind=int(vMat.w+.5);
  vec3 N=normalize(vN), E=normalize(uEye-vW);
  vec3 base=vCol; float shine=vMat.x, gloss=vMat.y, emit=vMat.z*uGlow, alpha=1.;
  float dist=length(vW-uEye);
  float fogAmount=clamp(1.-exp(-max(dist-9.,0.)*.021),0.,.88);
  vec3 air=mix(vec3(.105,.085,.26),vec3(.05,.06,.19),smoothstep(.5,10.,vW.y));
  if(kind==5){ o=pack(mix(base*base*emit,air,fogAmount*.45)); return; }
  float ao=1., wet=0.;
  if(kind==8){
    // dead flesh, cloth and bone: vMat = type, blood, shading in the creases
    int type=int(vType+.5); float blood=vMat.y; ao=vMat.z;
    vec3 q=vL*uTint.r;
    float big=noise3(vL*11.+uTint*7.), mid=noise3(vL*34.), tiny=noise3(vL*110.);
    shine=.10; gloss=14.;
    if(type==0){
      // blotchy grey skin with dark veins and sores
      base*=.74+.34*big+.22*mid;
      base=mix(base,base*vec3(.72,.58,.80),smoothstep(.55,.8,noise3(vL*19.+3.)));
      float vein=(1.-smoothstep(.0,.035,abs(noise3(vL*31.+9.)-.5)))*smoothstep(.48,.72,noise3(vL*9.+2.));
      base=mix(base,base*vec3(.58,.48,.66),vein*.45);
      base*=.9+.2*tiny; shine=.13; gloss=18.;
    } else if(type==1){
      base*=uTint*(.66+.46*big+.22*mid);
      base*=.88+.24*noise3(vec3(vL.x*190.,vL.y*60.,vL.z*190.));
      base=mix(base,vec3(.10,.075,.055),smoothstep(.56,.82,noise3(vL*6.5+11.))*.75);
      shine=.035; gloss=9.;
    } else if(type==2){
      base=mix(base*.45,base*1.25,smoothstep(.35,.75,noise3(vL*62.)));
      base=mix(base,vec3(.50,.24,.20),smoothstep(.72,.86,noise3(vL*29.+5.))*.5);
      shine=.75; gloss=48.; wet=.5;
    } else if(type==3){ base*=.72+.4*mid; shine=.35; gloss=40.; }
    else if(type==4){ base*=.5+noise3(vec3(vL.x*240.,vL.y*30.,vL.z*240.)); shine=.10; gloss=12.; }
    else { base*=.7+.6*mid; shine=.4; gloss=36.; }
    // blood: splashes with wet edges, running downwards
    float run=noise3(vec3(vL.x*46.,vL.y*9.,vL.z*46.))*.5+noise3(vL*23.+uTint*13.)*.35+tiny*.15;
    float red=smoothstep(.06,-.05,(1.-blood)*.60+.245-run)*step(.02,blood);
    if(red>0.){ base=mix(base,mix(vec3(.13,.006,.012),vec3(.37,.020,.016),smoothstep(.3,.75,mid*.6+tiny*.4)),red*.9); shine=mix(shine,.42,red); gloss=mix(gloss,48.,red); }
    // fine bumps
    N=normalize(N+(vec3(noise3(vL*75.),noise3(vL*75.+17.),noise3(vL*75.+31.))-.5)*(type==1?.45:.6)*clamp(1.6-dist*.16,0.,1.));
  } else if(kind==6){
    vec4 t=texture(uAtlas,vUv); if(t.a<.45) discard; base*=t.rgb;
  } else if(kind==10){
    // a chain-link fence: only the wires are solid
    vec2 p=vUv*9.; vec2 d=abs(fract(vec2(p.x+p.y,p.x-p.y))-.5);
    float w=max(fwidth(p.x+p.y),fwidth(p.x-p.y));
    float wire=min(1.,(smoothstep(.43-w,.43+w,d.x)+smoothstep(.43-w,.43+w,d.y)));
    wire=mix(wire,.24,clamp(w*1.7-.25,0.,1.));
    float torn=smoothstep(.70,.76,noise(vUv*vec2(.55,.8)+4.));
    alpha=wire*(1.-torn);
    if(alpha<.03||(uDither>.5&&alpha<hash(gl_FragCoord.xy))) discard;
    base*=.7+.6*noise(vUv*5.); shine=.5; gloss=30.;
  }
  if(kind!=8&&dot(N,E)<0.) N=-N;
  vec3 extra=vec3(0.);
  if(kind==3){
    float s=(vUv.x+vUv.y)*5., w=fwidth(s)*1.2;
    float yellow=smoothstep(.5-w,.5+w,abs(fract(s)-.5)*2.);
    float wear=noise(vUv*7.)*.6+noise(vUv*23.)*.4;
    base=mix(vec3(.07,.065,.075),vCol*(.8+.35*wear),yellow);
  } else if(kind==4){
    // war-torn walls: stains, bricks and windows, a few still lit
    float n=noise(vUv*1.7)*.5+noise(vUv*6.)*.3+noise(vUv*21.)*.2;
    base=vCol*(.55+.9*n);
    base*=1.-.28*smoothstep(.55,.8,noise(vUv*vec2(2.3,.35)));
    vec2 brick=vUv*vec2(2.4,5.5); brick.x+=step(1.,mod(brick.y,2.))*.5;
    float mortar=max(smoothstep(.44,.5,abs(fract(brick.x)-.5)),smoothstep(.40,.5,abs(fract(brick.y)-.5)));
    base*=1.-mortar*.22*step(.52,noise(vUv*.45+vCol.rg*9.));
    if(gloss>.5){
      vec2 cell=vUv/vec2(1.25,1.55), f=fract(cell), id=floor(cell)+vec2(shine*31.,0.);
      float inside=step(.24,f.x)*step(f.x,.76)*step(.26,f.y)*step(f.y,.78);
      float frame=step(.19,f.x)*step(f.x,.81)*step(.21,f.y)*step(f.y,.83)-inside;
      float pick=hash(id), lit=step(.80,pick);
      float bars=1.-.6*max(step(abs(f.x-.5),.018),step(abs(f.y-.52),.018));
      vec3 glow=mix(vec3(1.5,.55,.10),vec3(1.7,.85,.28),hash(id+7.))*(.35+.65*noise(vUv*7.))*bars;
      glow=mix(glow,vec3(.18,.42,.85)*bars,step(.95,pick));
      base=mix(base,vec3(.025,.025,.045),inside); base=mix(base,base*1.5+.03,frame);
      extra=glow*inside*lit;
    }
    shine=.02; gloss=8.;
    N=normalize(N+(vec3(noise(vUv*9.),noise(vUv*9.+5.),noise(vUv*9.+9.))-.5)*.35);
  } else if(kind==7){
    // the yard: broken slabs, grit, dark puddles and old blood
    vec2 p=vW.xz;
    float n=fbm(p*.9), g=noise(p*14.)*.6+noise(p*41.)*.4;
    float c=cracks(p*.75+vec2(fbm(p*1.3),fbm(p*1.3+9.))*.8);
    base=mix(vec3(.135,.105,.105),vec3(.225,.185,.165),smoothstep(.3,.75,n))*(.62+.76*g);
    base*=1.-(1.-smoothstep(.0,.07,c))*.62*smoothstep(.25,.5,fbm(p*.4+2.));
    float pud=smoothstep(.575,.625,fbm(p*.33+vec2(7.,1.)));
    float blood=smoothstep(.62,.69,fbm(p*.75+vec2(3.,11.)))*(1.-pud);
    base=mix(base,vec3(.22,.018,.02),blood*.8);
    base=mix(base,base*.35,pud);
    shine=mix(.08+blood*.5,1.,pud); gloss=mix(12.+blood*30.,140.,pud); wet=pud;
    vec3 bump=vec3(noise(p*9.)-.5,0.,noise(p*9.+5.)-.5)*.7+vec3(noise(p*31.)-.5,0.,noise(p*31.+8.)-.5)*.5;
    N=normalize(vec3(0.,1.,0.)+mix(bump,vec3(noise(p*3.+uTime*.2)-.5,0.,noise(p*3.-uTime*.2)-.5)*.045,pud));
  } else if(kind==2){
    float wear=noise(vL.xy*38.+vL.z*23.)*.55+noise(vL.zy*110.+vL.x*47.)*.45;
    base*=.7+.6*wear;
    float scratch=smoothstep(.78,.9,noise(vec2(vL.z*14.+vL.y*90.,vL.x*160.+vL.y*40.)));
    base+=scratch*.16;
  } else if(kind==0&&uNear>.5){
    base*=.82+.36*(noise(vL.xz*90.+vL.y*60.)*.6+noise(vL.zy*220.)*.4);
  }
  vec3 albedo=base*base;
  float raw=dot(N,SUNDIR), ndl=max(raw,0.), sh=shadow();
  vec3 amb=mix(vec3(.085,.050,.095),vec3(.20,.26,.62),N.y*.5+.5);
  vec3 col=albedo*(amb*ao+vec3(.78,.84,1.12)*ndl*sh*mix(1.,ao,.5));
  // blue light from the moon and red light from the fires catch the edges
  float facing=clamp(dot(N,E),0.,1.), rim=pow(1.-facing,3.);
  vec3 back=normalize(vec3(MOONDIR.x*1.4,.35,-.55));
  col+=(albedo*.9+.018)*vec3(.28,.55,1.5)*rim*max(dot(N,back)+.35,0.)*(kind==7?.0:1.)*ao;
  col+=(albedo*.9+.012)*vec3(1.5,.32,.06)*rim*max(N.x*.8+.1,0.)*(kind==7?.0:.75)*ao;
  vec3 H=normalize(SUNDIR+E);
  col+=vec3(.7,.8,1.)*pow(max(dot(N,H),0.),gloss)*shine*sh*ao*(kind==7?.35:.8);
  vec3 R=reflect(-E,N);
  if(kind==2||kind==9){
    vec3 env=R.y>0.?skyBase(R)*2.+.03:vec3(.07,.045,.05);
    col=col*(kind==9?.3:.75)+env*(base*1.5+.06)*(.25+.9*pow(1.-facing,3.))*(kind==9?2.:1.)*shine;
    col+=vec3(.75,.85,1.)*pow(max(dot(N,H),0.),120.)*shine*sh;
  }
  if(wet>0.&&kind==7){
    vec3 env=skyBase(normalize(vec3(R.x,abs(R.y),R.z)))*1.5;
    col=mix(col,env*(.13+.9*pow(1.-facing,4.))+col*.45,wet*.82);
  }
  for(int i=0;i<${LAMPS};i++){
    vec3 d=uLampPos[i].xyz-vW; float r=uLampPos[i].w; if(r<=0.) continue;
    float l=length(d), f=clamp(1.-l/r,0.,1.); if(f<=0.) continue; d/=l;
    col+=uLampCol[i]*f*f*((albedo+.008)*max(dot(N,d)*.75+.25,0.)*mix(1.,ao,.6)+pow(max(dot(R,d),0.),kind==7?60.:18.)*shine*.35*ao);
  }
  col+=albedo*(kind==8?0.:emit)+extra*(kind==4?1.:0.);
  if(uHit>0.) col+=vec3(.55,.05,.02)*uHit*(.12+rim*.9);
  // haze that grows with distance, thicker near the ground
  float mist=exp(-max(vW.y,0.)*1.1)*clamp((dist-7.)*.035,0.,.5);
  col=mix(col,air,fogAmount);
  col=mix(col,vec3(.13,.11,.27),mist*.6);
  o=pack(col); o.a=alpha;
}`;

const DEPTH_VS=`#version 300 es
precision highp float; layout(location=0) in vec3 aPos; uniform mat4 uVP,uModel;
#ifdef SKINNED
layout(location=5) in vec3 aSkin; uniform mat4 uBones[18];
#endif
void main(){vec4 p=vec4(aPos,1.);
#ifdef SKINNED
  p=(uBones[int(aSkin.x)]*aSkin.z+uBones[int(aSkin.y)]*(1.-aSkin.z))*p;
#endif
  gl_Position=uVP*(uModel*p);}`;
const DEPTH_FS=`#version 300 es
precision highp float; out vec4 o; void main(){o=vec4(1.);}`;

const QUAD_VS=`#version 300 es
out vec2 vUv; void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);vUv=p;gl_Position=vec4(p*2.-1.,0.,1.);}`;

const SKY_FS=`#version 300 es
precision highp float; in vec2 vUv; uniform mat4 uInv; uniform float uTime; out vec4 o;
${NOISE}${SKY}${OUT}
// a far city standing against the sky, with a few windows still lit
void city(inout vec3 c,vec3 d,float az,float scale,float seed,float top,vec3 tone){
  float x=az*scale+seed, i=floor(x), f=fract(x);
  float h=top*(.35+hash(vec2(i,seed))*.75);
  h+=step(.55,hash(vec2(i,seed+2.)))*step(abs(f-.5),.2)*top*.22;
  h-=hash(vec2(floor(x*7.),seed+5.))*top*.16*step(.6,hash(vec2(i,seed+8.)));
  if(d.y<h){
    c=tone*(.8+.4*hash(vec2(i,seed+11.)));
    vec2 w=vec2(x*7.,d.y*scale*11.), g=fract(w);
    float lit=step(.93,hash(floor(w)+seed))*step(.3,g.x)*step(g.x,.7)*step(.3,g.y)*step(g.y,.72)*step(.006,h-d.y);
    c+=vec3(1.15,.50,.11)*lit*.8;
    c+=vec3(.5,.12,.03)*exp(-max(d.y,0.)*26.)*.6;
  }
}
void main(){
  vec4 a=uInv*vec4(vUv*2.-1.,-1.,1.), b=uInv*vec4(vUv*2.-1.,1.,1.);
  vec3 d=normalize(b.xyz/b.w-a.xyz/a.w);
  vec3 c=skyBase(d);
  // stars
  vec2 s=vec2(atan(d.x,-d.z),d.y)*260.;
  c+=vec3(.7,.8,1.)*step(.9965,hash(floor(s)))*smoothstep(.5,.0,length(fract(s)-.5))*smoothstep(.1,.3,d.y)*.8;
  // the moon with its seas and craters
  vec3 mx=normalize(cross(MOONDIR,vec3(0.,1.,0.))), my=cross(mx,MOONDIR);
  vec2 q=vec2(dot(d,mx),dot(d,my))/.058;
  float r=length(q);
  if(dot(d,MOONDIR)>0.&&r<1.05){
    float seas=smoothstep(.40,.68,fbm(q*2.2+4.)), pits=noise(q*9.)*.5+noise(q*23.)*.5;
    vec3 m=mix(vec3(1.22,1.36,1.55),vec3(.55,.66,.98),seas)*(.84+.3*pits)*(1.-.22*r*r);
    c=mix(c,m,smoothstep(1.01,.975,r));
  }
  c+=vec3(.32,.50,1.0)*exp(-max(r-1.,0.)*2.4)*.34*step(0.,dot(d,MOONDIR));
  // torn clouds, silver where the moon is behind them
  vec2 p=vec2(atan(d.x,-d.z)*3.1+uTime*.006,d.y*9.);
  float f=fbm(p)+.30*fbm(p*3.3+uTime*.01)-.13, f2=fbm(p+vec2(-.06,.2))+.30*fbm((p+vec2(-.06,.2))*3.3+uTime*.01)-.13;
  float cl=smoothstep(.50,.66,f)*smoothstep(.02,.10,d.y);
  float near=pow(max(dot(d,MOONDIR),0.),14.);
  vec3 dark=mix(vec3(.030,.028,.095),vec3(.10,.06,.17),smoothstep(.25,.03,d.y));
  vec3 lit=mix(vec3(.18,.20,.46),vec3(.75,.92,1.35),near);
  vec3 cloud=mix(dark,lit,clamp((f-f2)*3.6+.12+near*.25,0.,1.));
  c=mix(c,cloud,cl*(.93-.45*smoothstep(.075,.03,length(d-MOONDIR))));
  float az=atan(d.x,-d.z);
  city(c,d,az,17.,3.,.125*(.55+smoothstep(.05,.7,abs(az+.2))),vec3(.095,.080,.215));
  city(c,d,az,10.,27.,.095*(.45+smoothstep(.08,.6,abs(az+.18))*1.2),vec3(.050,.042,.125));
  c=mix(c,vec3(.13,.095,.25),smoothstep(.035,-.005,d.y)*.8);
  o=pack(c);
}`;

// glows (0), light beams (1), flames (2), rotor blur (4), smoke (5), thick fire (6), blood (7), muzzle flash (8)
const FX_VS=`#version 300 es
precision highp float;
layout(location=0) in vec3 aPos; layout(location=1) in vec2 aUv; layout(location=2) in vec4 aCol; layout(location=3) in float aKind;
uniform mat4 uVP; out vec2 vUv; out vec4 vCol; out float vKind;
void main(){vUv=aUv;vCol=aCol;vKind=aKind;gl_Position=uVP*vec4(aPos,1.);}`;
const FX_FS=`#version 300 es
precision highp float; in vec2 vUv; in vec4 vCol; in float vKind; uniform float uTime; out vec4 o;
${NOISE}
void main(){
  int k=int(vKind+.5); vec3 c=vec3(0.);
  float seed=vCol.a;
  if(k==0){ float r=length(vUv*2.-1.); float a=max(1.-r,0.); c=vCol.rgb*(a*a*.85+pow(a,7.)*.8); }
  else if(k==1){
    // a searchlight: soft across, fading along
    float y=abs(vUv.y*2.-1.);
    c=vCol.rgb*exp(-y*y*3.6)*(1.-smoothstep(.75,1.,y))*smoothstep(0.,.04,vUv.x)*(1.-vUv.x*.85)*(.8+.35*noise(vec2(vUv.x*9.-uTime*.6,vUv.y*3.)));
  } else if(k==2){
    float u=vUv.x, v=vUv.y*2.-1.;
    float n=noise(vec2(u*5.-uTime*7.+seed*13.,v*2.2+seed))*.65+noise(vec2(u*13.-uTime*13.,v*5.-seed))*.35;
    float width=(1.-u*.82)*smoothstep(0.,.12,u+.04);
    float body=smoothstep(width,width*.25,abs(v+(n-.5)*.75*u));
    float fade=pow(max(1.-u,0.),.85)*smoothstep(.22,.55,n+(1.-u)*.55);
    c=vCol.rgb*body*fade*1.15+mix(vec3(1.),vCol.rgb,.25)*pow(max(1.-abs(v)/max(width*.55,.01),0.),2.)*pow(max(1.-u*1.35,0.),2.);
  } else if(k==4){
    vec2 p=vUv*2.-1.; float r=length(p); if(r>1.) discard;
    float blade=pow(abs(cos(atan(p.y,p.x)-uTime*31.+seed*6.)),18.);
    c=vCol.rgb*(.1+blade*.55+smoothstep(.9,.97,r)*.18)*smoothstep(1.,.9,r)*smoothstep(.06,.14,r);
  } else if(k==5){
    float r=length(vUv*2.-1.), n=noise(vUv*3.5+seed*9.)*.65+noise(vUv*9.-seed*4.)*.35;
    float a=smoothstep(1.,.15,r+(n-.5)*.8)*vCol.g;
    vec3 s=mix(vec3(.022,.020,.045),vec3(.42,.15,.07),vCol.r)*(.7+.6*n);
    o=vec4(sqrt(s)*.5*a,a); return;
  } else if(k==6){
    float u=vUv.x, v=vUv.y*2.-1.;
    float n=noise(vec2(u*6.-uTime*6.+seed*13.,v*2.5+seed))*.6+noise(vec2(u*14.-uTime*11.,v*6.-seed))*.4;
    float width=(1.-u*.75)*smoothstep(0.,.15,u+.05);
    float body=smoothstep(width,width*.35,abs(v+(n-.5)*1.25*u));
    float a=body*smoothstep(.32,.66,n+(1.-u)*.66)*(1.-smoothstep(.75,1.,u))*.92;
    float heat=clamp((1.-u)*1.15-abs(v)*.55+(n-.5)*.7,0.,1.);
    vec3 f=mix(vec3(.45,.02,.0),vec3(1.45,.28,.0),smoothstep(.05,.5,heat));
    f=mix(f,vec3(2.0,1.35,.22),smoothstep(.55,.95,heat));
    o=vec4(f*vCol.rgb*.5*a,a*.8); return;
  } else if(k==7){
    // a spray of drops
    vec2 p=vUv*2.-1.; float r=length(p);
    float n=noise(p*4.+seed*17.)*.6+noise(p*9.-seed*7.)*.4;
    float a=smoothstep(.56,.70,n+(1.-r)*.34-.12)*smoothstep(1.,.7,r)*vCol.g;
    vec3 s=mix(vec3(.10,.0,.004),vec3(.46,.012,.012),noise(p*6.+seed));
    o=vec4(sqrt(s)*.5*a,a); return;
  } else if(k==8){
    vec2 p=vUv*2.-1.; float r=length(p), th=atan(p.y,p.x)+seed*6.;
    float spikes=pow(abs(cos(th*3.)),9.)*.75+pow(abs(cos(th*5.+1.7)),24.)*.5;
    float body=max(0.,1.-r/(.28+spikes*(.5+.25*noise(vec2(th*3.,seed*9.)))));
    c=vCol.rgb*(body*1.5+pow(max(1.-r,0.),3.)*.35)+vec3(1.4,1.3,.9)*pow(max(1.-r*2.6,0.),1.5);
  }
  o=vec4(c*.5,0.);
}`;

const BLUR_FS=`#version 300 es
precision highp float; in vec2 vUv; uniform sampler2D uTex; uniform vec2 uStep; uniform float uCut; out vec4 o;
vec3 s(vec2 u){vec3 c=texture(uTex,u).rgb*2.; if(uCut>0.){float l=max(c.r,max(c.g,c.b)); c*=max(l-uCut,0.)/max(l,.001);} return c;}
void main(){
  vec3 c=s(vUv)*.227;
  c+=(s(vUv+uStep*1.385)+s(vUv-uStep*1.385))*.316;
  c+=(s(vUv+uStep*3.23)+s(vUv-uStep*3.23))*.070;
  o=vec4(c*.5,1.);
}`;

const POST_FS=`#version 300 es
precision highp float; in vec2 vUv; uniform sampler2D uTex,uB1,uB2; uniform float uBloom,uHurt; out vec4 o;
void main(){
  vec3 c=texture(uTex,vUv).rgb*2.;
  c+=(texture(uB1,vUv).rgb*2.*.50+texture(uB2,vUv).rgb*2.*.62)*uBloom;
  // roll off the brightest parts instead of clipping them
  c=mix(c,vec3(.76)+(1.-exp(-max(c-.76,0.)/.30))*.24,step(.76,c));
  float l=dot(c,vec3(.299,.587,.114));
  c=mix(vec3(l),c,1.13);
  c=mix(c,c*c*(3.-2.*c),.22);
  c+=vec3(.006,.004,.022)*(1.-l);
  vec2 q=vUv-.5; c*=1.-dot(q,q)*.55;
  c=mix(c,vec3(.55,0.,0.),uHurt*smoothstep(.05,.45,dot(q,q)));
  o=vec4(c,1.);
}`;

const TIERS=[
  {dpr:2,pixels:2100000,msaa:4,shadow:2048,bloom:true},
  {dpr:1.5,pixels:1300000,msaa:4,shadow:1024,bloom:true},
  {dpr:1.15,pixels:850000,msaa:2,shadow:1024,bloom:true},
  {dpr:.85,pixels:480000,msaa:0,shadow:512,bloom:false}];

class Renderer{
  constructor(canvas){
    this.canvas=canvas;
    const gl=this.gl=canvas.getContext('webgl2',{antialias:false,alpha:false,powerPreference:'high-performance'});
    if(!gl) throw new Error('WebGL2');
    const prog=(vs,fs,skinned)=>{const p=gl.createProgram();
      for(const [type,src] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]){const s=gl.createShader(type);
        const dir=v=>`vec3(${v.map(x=>x.toFixed(5)).join(',')})`;
        let text=src.replace(/SUNDIR/g,dir(SUN)).replace(/MOONDIR/g,dir(MOON));
        if(skinned)text=text.replace('#version 300 es','#version 300 es\n#define SKINNED');
        gl.shaderSource(s,text);gl.compileShader(s);
        if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));gl.attachShader(p,s);}
      gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
      const u={};for(let i=0;i<gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);i++){const n=gl.getActiveUniform(p,i).name;u[n.replace('[0]','')]=gl.getUniformLocation(p,n);}
      return {p,u};};
    this.main=prog(MAIN_VS,MAIN_FS);this.mainS=prog(MAIN_VS,MAIN_FS,true);
    this.depth=prog(DEPTH_VS,DEPTH_FS);this.depthS=prog(DEPTH_VS,DEPTH_FS,true);
    this.sky=prog(QUAD_VS,SKY_FS);this.fxp=prog(FX_VS,FX_FS);this.blur=prog(QUAD_VS,BLUR_FS);this.post=prog(QUAD_VS,POST_FS);
    this.empty=gl.createVertexArray();
    // moving effects, rebuilt every frame
    this.fxVao=gl.createVertexArray();this.fxBuf=gl.createBuffer();gl.bindVertexArray(this.fxVao);gl.bindBuffer(gl.ARRAY_BUFFER,this.fxBuf);
    for(const [loc,size,off] of [[0,3,0],[1,2,3],[2,4,5],[3,1,9]]){gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,size,gl.FLOAT,false,40,off*4);}
    gl.bindVertexArray(null);
    this.noLamps=new Float32Array(LAMPS*4);this.noCols=new Float32Array(LAMPS*3);this.identity=M.id();
    this.stats={draws:0,triangles:0,width:0,height:0};this.hurt=0;
    const phone=Math.min(screen.width,screen.height)<700;
    this.startTier=phone?1:0;this.tier=-1;this.setTier(this.startTier);
  }
  // copy a mesh to the graphics card; b.skin makes it an animated one
  mesh(b){
    const gl=this.gl,vao=gl.createVertexArray();gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(b.v),gl.STATIC_DRAW);
    for(const [loc,size,off] of [[0,3,0],[1,3,3],[2,2,6],[3,3,8],[4,4,11]]){gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,size,gl.FLOAT,false,60,off*4);}
    if(b.skin){gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(b.skin),gl.STATIC_DRAW);
      gl.enableVertexAttribArray(5);gl.vertexAttribPointer(5,3,gl.FLOAT,false,12,0);}
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint32Array(b.i),gl.STATIC_DRAW);
    gl.bindVertexArray(null);
    return {vao,count:b.i.length,model:M.id(),glow:1,cast:true,hidden:false};
  }
  texture(canvas){
    const gl=this.gl,t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,canvas);gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    const a=gl.getExtension('EXT_texture_filter_anisotropic');if(a)gl.texParameterf(gl.TEXTURE_2D,a.TEXTURE_MAX_ANISOTROPY_EXT,4);
    this.atlas=t;return t;
  }
  setTier(n){
    n=Math.max(0,Math.min(TIERS.length-1,n));if(n===this.tier) return;
    this.tier=n;this.q=TIERS[n];if(this.targets){this.free(this.targets);this.targets=null;}
    const gl=this.gl,s=this.q.shadow;
    if(this.shadowTex){gl.deleteTexture(this.shadowTex);gl.deleteFramebuffer(this.shadowFb);}
    this.shadowTex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,this.shadowTex);gl.texStorage2D(gl.TEXTURE_2D,1,gl.DEPTH_COMPONENT24,s,s);
    for(const [k,v] of [[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE],[gl.TEXTURE_COMPARE_MODE,gl.COMPARE_REF_TO_TEXTURE]])gl.texParameteri(gl.TEXTURE_2D,k,v);
    this.shadowFb=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,this.shadowFb);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,this.shadowTex,0);
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);
  }
  resize(){
    const gl=this.gl,c=this.canvas,cw=Math.max(1,c.clientWidth),ch=Math.max(1,c.clientHeight);
    let s=Math.min(window.devicePixelRatio||1,this.q.dpr);s=Math.min(s,Math.sqrt(this.q.pixels/(cw*ch)));
    const w=Math.max(2,Math.round(cw*s)),h=Math.max(2,Math.round(ch*s));
    if(this.targets&&this.targets.w===w&&this.targets.h===h) return;
    if(this.targets) this.free(this.targets);
    c.width=w;c.height=h;
    const target=(w,h)=>{const tex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,tex);gl.texStorage2D(gl.TEXTURE_2D,1,gl.RGBA8,w,h);
      for(const [k,v] of [[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,k,v);
      const fb=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,tex,0);return {tex,fb,w,h};};
    const t={w,h,scene:target(w,h),buffers:[]};
    const samples=t.samples=Math.min(this.q.msaa,gl.getParameter(gl.MAX_SAMPLES));
    t.ms=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,t.ms);
    for(const [attach,format] of [[gl.COLOR_ATTACHMENT0,gl.RGBA8],[gl.DEPTH_ATTACHMENT,gl.DEPTH_COMPONENT24]]){
      const rb=gl.createRenderbuffer();gl.bindRenderbuffer(gl.RENDERBUFFER,rb);gl.renderbufferStorageMultisample(gl.RENDERBUFFER,samples,format,w,h);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER,attach,gl.RENDERBUFFER,rb);t.buffers.push(rb);}
    const half=(d)=>[target(Math.max(1,w>>d),Math.max(1,h>>d)),target(Math.max(1,w>>d),Math.max(1,h>>d))];
    t.b1=half(2);t.b2=half(3);
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);
    this.targets=t;this.stats.width=w;this.stats.height=h;
  }
  free(t){const gl=this.gl;for(const x of [t.scene,...t.b1,...t.b2]){gl.deleteTexture(x.tex);gl.deleteFramebuffer(x.fb);}t.buffers.forEach(r=>gl.deleteRenderbuffer(r));gl.deleteFramebuffer(t.ms);}
  // the camera, kept framed like the reference picture on screens of any shape
  matrices(cam){
    const aspect=this.canvas.width/this.canvas.height,k=Math.min(1,aspect/View.ASPECT);
    const fov=2*Math.atan(Math.tan(cam.fov/2)/k);
    const view=this.view=M.lookAt(cam.eye,cam.at),proj=M.perspective(fov,aspect,.06,400,cam.shift*k);
    return M.mul(proj,view);
  }
  effects(quads,vp,time){
    if(!quads||!(quads.count||quads.smokeCount))return;
    const gl=this.gl,n=quads.count,m=quads.smokeCount;
    gl.enable(gl.BLEND);gl.depthMask(false);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
    gl.useProgram(this.fxp.p);gl.uniformMatrix4fv(this.fxp.u.uVP,false,vp);gl.uniform1f(this.fxp.u.uTime,time);
    gl.bindVertexArray(this.fxVao);gl.bindBuffer(gl.ARRAY_BUFFER,this.fxBuf);
    gl.bufferData(gl.ARRAY_BUFFER,quads.data.subarray(0,(n+m)*60),gl.DYNAMIC_DRAW);
    if(m){gl.drawArrays(gl.TRIANGLES,n*6,m*6);this.stats.draws++;}
    if(n){gl.drawArrays(gl.TRIANGLES,0,n*6);this.stats.draws++;}
    gl.disable(gl.BLEND);gl.depthMask(true);
  }
  render(items,cam,time,fx){
    this.resize();
    const gl=this.gl,t=this.targets,st=this.stats;st.draws=0;st.triangles=0;
    const vp=this.viewProj=this.matrices(cam);
    const draw=(it,p)=>{const u=p.u;gl.uniformMatrix4fv(u.uModel,false,it.model);
      if(it.bones)gl.uniformMatrix4fv(u.uBones,false,it.bones);
      if(u.uGlow)gl.uniform1f(u.uGlow,it.glow);if(u.uHit)gl.uniform1f(u.uHit,it.hit||0);if(u.uTint)gl.uniform3fv(u.uTint,it.tint||[1,1,1]);if(u.uNear)gl.uniform1f(u.uNear,it.view?1:0);
      gl.bindVertexArray(it.vao);gl.drawElements(gl.TRIANGLES,it.count,gl.UNSIGNED_INT,0);st.draws++;st.triangles+=it.count/3;};
    // shadows
    const mid=cam.focus||[0,1,-9];
    const light=M.mul(M.ortho(-13,13,-13,13,1,70),M.lookAt(V.add(mid,V.mul(SUN,30)),mid));
    gl.bindFramebuffer(gl.FRAMEBUFFER,this.shadowFb);gl.viewport(0,0,this.q.shadow,this.q.shadow);
    gl.enable(gl.DEPTH_TEST);gl.depthMask(true);gl.disable(gl.BLEND);gl.clear(gl.DEPTH_BUFFER_BIT);
    for(const [p,skinned] of [[this.depth,false],[this.depthS,true]]){
      gl.useProgram(p.p);gl.uniformMatrix4fv(p.u.uVP,false,light);
      for(const it of items) if(!it.hidden&&it.cast&&!it.view&&!!it.bones===skinned) draw(it,p);}
    // scene
    gl.bindFramebuffer(gl.FRAMEBUFFER,t.ms);gl.viewport(0,0,t.w,t.h);gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.disable(gl.DEPTH_TEST);gl.depthMask(false);
    gl.useProgram(this.sky.p);gl.uniformMatrix4fv(this.sky.u.uInv,false,invert(vp));gl.uniform1f(this.sky.u.uTime,time);
    gl.bindVertexArray(this.empty);gl.drawArrays(gl.TRIANGLES,0,3);
    gl.enable(gl.DEPTH_TEST);gl.depthMask(true);
    gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,this.atlas);
    gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,this.shadowTex);
    const solids=(view)=>{
      for(const [p,skinned] of [[this.mainS,true],[this.main,false]]){
        gl.useProgram(p.p);const u=p.u;
        gl.uniformMatrix4fv(u.uVP,false,vp);gl.uniformMatrix4fv(u.uLightVP,false,view?this.identity:light);gl.uniform3fv(u.uEye,cam.eye);gl.uniform1f(u.uTime,time);
        gl.uniform1f(u.uShadowTexel,1.1/this.q.shadow);gl.uniform1i(u.uAtlas,0);gl.uniform1i(u.uShadow,1);gl.uniform1f(u.uDither,t.samples>1?0:1);
        gl.uniform4fv(u.uLampPos,fx.lamps||this.noLamps);gl.uniform3fv(u.uLampCol,fx.lampColors||this.noCols);
        // nearest figures first, so hidden ones cost little
        for(const it of items) if(!it.hidden&&!!it.view===view&&!!it.bones===skinned) draw(it,p);
      }
    };
    gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE);solids(false);gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE);
    this.effects(fx.quads,vp,time);
    // the weapon is drawn on top of the world
    if(items.some(it=>it.view&&!it.hidden)){gl.clear(gl.DEPTH_BUFFER_BIT);solids(true);this.effects(fx.front,vp,time);}
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER,t.ms);gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,t.scene.fb);
    gl.blitFramebuffer(0,0,t.w,t.h,0,0,t.w,t.h,gl.COLOR_BUFFER_BIT,gl.NEAREST);
    // bloom: a soft halo around everything bright
    gl.disable(gl.DEPTH_TEST);gl.bindVertexArray(this.empty);
    if(this.q.bloom){
      gl.useProgram(this.blur.p);gl.activeTexture(gl.TEXTURE0);gl.uniform1i(this.blur.u.uTex,0);
      const pass=(src,dst,dx,dy,cut)=>{gl.bindFramebuffer(gl.FRAMEBUFFER,dst.fb);gl.viewport(0,0,dst.w,dst.h);gl.bindTexture(gl.TEXTURE_2D,src.tex);
        gl.uniform2f(this.blur.u.uStep,dx/dst.w,dy/dst.h);gl.uniform1f(this.blur.u.uCut,cut);gl.drawArrays(gl.TRIANGLES,0,3);};
      pass(t.scene,t.b1[0],1,0,.92);pass(t.b1[0],t.b1[1],0,1,0);pass(t.b1[1],t.b1[0],1.6,0,0);pass(t.b1[0],t.b1[1],0,1.6,0);
      pass(t.b1[1],t.b2[0],1.5,0,0);pass(t.b2[0],t.b2[1],0,2,0);pass(t.b2[1],t.b2[0],2.5,0,0);pass(t.b2[0],t.b2[1],0,2.5,0);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,t.w,t.h);gl.useProgram(this.post.p);
    [t.scene,t.b1[1],t.b2[1]].forEach((x,i)=>{gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,x.tex);});
    gl.uniform1i(this.post.u.uTex,0);gl.uniform1i(this.post.u.uB1,1);gl.uniform1i(this.post.u.uB2,2);gl.uniform1f(this.post.u.uBloom,this.q.bloom?1:0);gl.uniform1f(this.post.u.uHurt,this.hurt);
    gl.drawArrays(gl.TRIANGLES,0,3);
    // free the shadow texture unit so it is never read while being drawn
    gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,null);gl.bindVertexArray(null);
  }
}
function invert(m){
  const [a00,a01,a02,a03,a10,a11,a12,a13,a20,a21,a22,a23,a30,a31,a32,a33]=m;
  const b00=a00*a11-a01*a10,b01=a00*a12-a02*a10,b02=a00*a13-a03*a10,b03=a01*a12-a02*a11,b04=a01*a13-a03*a11,b05=a02*a13-a03*a12,
    b06=a20*a31-a21*a30,b07=a20*a32-a22*a30,b08=a20*a33-a23*a30,b09=a21*a32-a22*a31,b10=a21*a33-a23*a31,b11=a22*a33-a23*a32;
  const d=1/(b00*b11-b01*b10+b02*b09+b03*b08-b04*b07+b05*b06);
  return new Float32Array([
    (a11*b11-a12*b10+a13*b09)*d,(a02*b10-a01*b11-a03*b09)*d,(a31*b05-a32*b04+a33*b03)*d,(a22*b04-a21*b05-a23*b03)*d,
    (a12*b08-a10*b11-a13*b07)*d,(a00*b11-a02*b08+a03*b07)*d,(a32*b02-a30*b05-a33*b01)*d,(a20*b05-a22*b02+a23*b01)*d,
    (a10*b10-a11*b08+a13*b06)*d,(a01*b08-a00*b10-a03*b06)*d,(a30*b04-a31*b02+a33*b00)*d,(a21*b02-a20*b04-a23*b00)*d,
    (a11*b07-a10*b09-a12*b06)*d,(a00*b09-a01*b07+a02*b06)*d,(a31*b01-a30*b03-a32*b00)*d,(a20*b03-a21*b01+a22*b00)*d]);
}
