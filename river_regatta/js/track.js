// The course: a closed loop through the FINISH gate, down the river, back past the
// grandstand and round again. Distances are in metres, measured from the finish line.
const Track=(()=>{
  const POINTS=[[145,29],[162,27.5],[175,19],[180,6],[175,-8],[161,-16],[125,-18],[80,-18],[35,-18],[-10,-18],[-45,-17],[-63,-9],
    [-69,4],[-62,17],[-47,22.5],[-28,19],[-8,8],[10,0],[30,-1.5],[55,5.5],[80,15],[105,23.5],[126,28.5]];
  const table=[];let L=0;
  const n=POINTS.length,SUB=48;
  for(let i=0;i<n;i++){
    const p=[-1,0,1,2].map(k=>POINTS[(i+k+n)%n]);
    for(let j=0;j<SUB;j++){
      const t=j/SUB,x=catmull(p[0][0],p[1][0],p[2][0],p[3][0],t),z=catmull(p[0][1],p[1][1],p[2][1],p[3][1],t);
      const prev=table[table.length-1];
      if(prev) L+=Math.hypot(x-prev.x,z-prev.z);
      table.push({s:L,x,z});
    }
  }
  const first=table[0],last=table[table.length-1];L+=Math.hypot(first.x-last.x,first.z-last.z);
  table.push({s:L,x:first.x,z:first.z});
  const wrap=s=>((s%L)+L)%L;
  function point(s){
    s=wrap(s);let a=0,b=table.length-1;
    while(b-a>1){const m=(a+b)>>1;if(table[m].s<=s)a=m;else b=m;}
    const p=table[a],q=table[b],t=(s-p.s)/(q.s-p.s||1);
    return [p.x+(q.x-p.x)*t,p.z+(q.z-p.z)*t];
  }
  // direction and bend, averaged over a few metres so that nothing jerks
  const STEP=1,N=Math.ceil(L/STEP),heading=new Float64Array(N+1),bend=new Float64Array(N);
  for(let i=0;i<=N;i++){const s=i*L/N,a=point(s-3.5),b=point(s+3.5);let h=Math.atan2(b[1]-a[1],b[0]-a[0]);
    if(i){while(h-heading[i-1]>Math.PI)h-=2*Math.PI;while(h-heading[i-1]<-Math.PI)h+=2*Math.PI;}heading[i]=h;}
  const raw=new Float64Array(N);for(let i=0;i<N;i++) raw[i]=(heading[i+1]-heading[i])/(L/N);
  for(let i=0;i<N;i++){let sum=0;for(let k=-7;k<=7;k++) sum+=raw[(i+k+N)%N];bend[i]=sum/15;}
  const lerp=(arr,s,period)=>{const u=wrap(s)/L*N,i=Math.floor(u),f=u-i;return arr[i%period]+(arr[(i+1)%period]-arr[i%period])*f;};
  // position, direction and bend at distance s, `side` metres to the right of the middle
  function at(s,side=0){
    const u=wrap(s)/L*N,i=Math.floor(u),h=heading[i]+(heading[Math.min(i+1,N)]-heading[i])*(u-i),p=point(s);
    return {x:p[0]-Math.sin(h)*side,z:p[1]+Math.cos(h)*side,h,bend:lerp(bend,s,N),fx:Math.cos(h),fz:Math.sin(h)};
  }
  // Boats slow down in the bends. "Effort" is the distance a boat would have covered on
  // straight water in the same time; the same table serves all four boats.
  const effortTable=new Float64Array(N+1),pace=i=>{let k=0;for(let j=-12;j<=12;j++)k+=Math.abs(bend[(i+j+N)%N]);return Math.max(.70,1-k/25*6.5);};
  for(let i=0;i<N;i++) effortTable[i+1]=effortTable[i]+(L/N)/pace(i);
  const lapEffort=effortTable[N];
  const effortOf=s=>{const laps=Math.floor(s/L),u=wrap(s)/L*N,i=Math.floor(u);return laps*lapEffort+effortTable[i]+(effortTable[i+1]-effortTable[i])*(u-i);};
  function distanceOf(e){
    if(e<0) return e;
    const laps=Math.floor(e/lapEffort),r=e-laps*lapEffort;let a=0,b=N;
    while(b-a>1){const m=(a+b)>>1;if(effortTable[m]<=r)a=m;else b=m;}
    return laps*L+(a+(r-effortTable[a])/(effortTable[b]-effortTable[a]||1))*L/N;
  }
  return {L,at,effortOf,distanceOf,lapEffort};
})();
