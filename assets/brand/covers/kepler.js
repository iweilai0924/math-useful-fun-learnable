// Kepler, Mysterium Cosmographicum (1596). Outer and inner tangent spheres.
// Planet sizes, common viewing plane, speeds and colors are illustrative.
window.paintKepler=function(canvas){
const ctx=canvas.getContext('2d'),{PI,sin,cos,sqrt,hypot,pow}=Math,T=2*PI,F=(1+sqrt(5))/2;
const cube=[],tet=[],oct=[],dod=[],ico=[];
for(let i of [-1,1])for(let j of [-1,1])for(let k of [-1,1]){
 cube.push([i,j,k]);if(i*j*k===1)tet.push([i,j,k])
}
dod.push(...cube)
for(let k=0;k<3;k++){
 const perm=a=>a.slice(k).concat(a.slice(0,k))
 for(let i of [-1,1]){
  oct.push(perm([i,0,0]))
  for(let j of [-1,1]){
   dod.push(perm([0,i/F,j*F]));ico.push(perm([0,i*F,j]))
  }
 }
}
const solids=[cube,tet,dod,ico,oct].map((points,k)=>{
 let dist=(a,b)=>hypot(...a.map((q,i)=>q-b[i]))
 const side=Math.min(...points.slice(1).map(a=>dist(points[0],a)))
 const edges=[]
 points.forEach((p,i)=>points.slice(i+1).forEach((q,j)=>{if(Math.abs(dist(p,q)-side)<1e-6)edges.push([i,i+1+j])}))
 if(edges.length!==[12,6,30,30,12][k])throw Error('Invalid solid')
 return {p:points.map(v=>v.map(x=>x/hypot(...v))),edges}
})
const h=sqrt((5+2*sqrt(5))/15), R=[1];
for(const ratio of [1/sqrt(3),1/3,h,h,1/sqrt(3)])R.push(R.at(-1)*ratio)
const hex=['#ffcd67','#67eeee','#ff937d','#9ddff9','#ffe680']
const grad=(x,y,r,colors,offset=.33)=>{
 const g=ctx.createRadialGradient(x-offset*r,y-offset*r,0,x,y,r)
 colors.forEach((c,i)=>g.addColorStop(i/(colors.length-1),c));return g
}
function disc(x,y,r,fill){ctx.beginPath();ctx.arc(x,y,r,0,T);ctx.fillStyle=fill;ctx.fill()}
function path(points,w,c){
 ctx.beginPath();points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y))
 ctx.strokeStyle=c;ctx.lineWidth=w;ctx.stroke()
}
function orb(x,y,r,c,i){
 const sat=a=>{ctx.beginPath();ctx.ellipse(x,y,r*1.83,r*.46,-.34,a,a+PI);ctx.lineWidth=r*.18;ctx.strokeStyle='#ffd389';ctx.stroke();ctx.strokeStyle='#fff6ce';ctx.lineWidth=r*.055;ctx.stroke()}
 if(i===0)sat(PI)
 disc(x,y,r,grad(x,y,r,['#fffbe5',c,c,'#344951']))
 if(i===1||i===3){
  ctx.save();ctx.translate(x,y);ctx.rotate(-.26);ctx.beginPath();ctx.arc(0,0,r,0,T);ctx.clip()
  for(let d of [-.49,-.19,.3,.51]){
   ctx.beginPath();ctx.moveTo(-r,d*r);ctx.quadraticCurveTo(0,(d+.25)*r,r,d*r);ctx.strokeStyle=i===1?'#90391e88':'#8cfa8cbd';ctx.lineWidth=r*.13;ctx.stroke()
  }ctx.restore()
 }
 if(i===0)sat(0)
}
function rot([x,y,z],a,b,c){
 let p=x*cos(a)+z*sin(a),q=z*cos(a)-x*sin(a),r=y*cos(b)-q*sin(b)
 return [p*cos(c)-r*sin(c),r*cos(c)+p*sin(c),y*sin(b)+q*cos(b)]
}
const smooth=x=>.5-.5*cos(PI*Math.max(0,Math.min(x,1)))
return function(t){
 let u=t%48/48,tau=T*u
 ctx.setTransform(canvas.width/960,0,0,canvas.height/900,canvas.width/2,canvas.height/2)
 ctx.clearRect(-480,-450,960,900);ctx.lineCap='round'
 // A fine fixed meridian gives the moving geometry a steady visual reference.
 disc(0,0,419,grad(0,0,419,['#042d36ee','#043d48cd','#00414382','#05354100'],0))
 for(let i=0;i<120;i++){
  const a=T*i/120+.07*sin(tau),length=i%10===0?16:i%5===0?10:4
  path([[406*cos(a),406*sin(a)],[(406-length)*cos(a),(406-length)*sin(a)]],i%10===0?2.6:1.35,i%10===0?'#ffefa9da':'#fff4c48a')
 }
 const phase=smooth((u-.225)/.15)-smooth((u-.785)/.17)
 const zoom=Math.pow(1/R[2],phase), items=[]
 const queue=(z,alpha,draw)=>{if(alpha>.003)items.push({z,draw,alpha})}
 for(let k=0;k<6;k++){
  let r=368*R[k]*zoom, alpha=1-smooth((r-368)/75)
  if(alpha<=0)continue
  const plane=a=>rot([r*cos(a),r*sin(a),0],0,1.12+.11*sin(tau),-.32)
  for(let j=0;j<2;j++){
   const pts=Array.from({length:65},(_,i)=>plane(PI*(j+i/64)))
   queue((j?-1:1)*r*.46,alpha*(j?.36:.83),()=>path(pts,k?1.35:2.35,'#fff3bb'))
  }
  let angle=[.43,3.36,1.88,4,5.62,2.36][k]+tau*[1,2,3,4,5,6][k]
  let [x,y,z]=plane(angle),size=[24,28,14,15,12,9][k]*Math.min(1,r/126+.28)
  queue(z,alpha,()=>orb(x,y,size,['#ffce7c','#efa468','#fb7548','#56cbef','#ffbd5a','#ccd0c3'][k],k))
  if(k===5)break
  const {p,edges}=solids[k]
  const pts=p.map(v=>rot(v,tau+.54+.29*k,.42+.19*sin(tau+k),-.19+.25*k).map(x=>x*r))
  let focus=k===0||k===1?1:k===2?.97-.69*smooth((u-.47)/.10):k===3?.30+.68*smooth((u-.47)/.10)-.7*smooth((u-.65)/.09):.72+.28*smooth((u-.65)/.09)
  let weight=[8.3,7,5.4,5.2,5.6][k]*Math.min(1,r/230+.2)
  for(const [i,j] of edges){
   const a=pts[i],b=pts[j],z=(a[2]+b[2])/2
   const opacity=alpha*focus*(.48+.52*smooth(z/r+.59))
   queue(z,opacity,()=>{
    path([a,b],weight*1.47,'#042d3d99')
    const g=ctx.createLinearGradient(...a.slice(0,2),...b.slice(0,2))
    g.addColorStop(0,hex[k]);g.addColorStop(.34,'#fff8dc');g.addColorStop(.68,hex[k]);g.addColorStop(1,hex[k])
    path([a,b],weight,g);path([a,b],weight*.21,'#fffde8ba')
   })
  }
  for(const [x,y,z] of pts)queue(z+weight,alpha*focus*(.68+.32*smooth(z/r+.5)),()=>orb(x,y,weight*1.66,hex[k]))
 }
 queue(0,1,()=>{
  let r=10+21*phase
  disc(0,0,r*3.2,grad(0,0,r*3.2,['#ffe878cf','#ffae414a','#ffbd4700'],0))
  disc(0,0,r,grad(0,0,r,['#ffffff','#fffbbd','#ffcc42','#f68c27']))
 })
 items.sort((a,b)=>a.z-b.z)
 for(const o of items){ctx.globalAlpha=o.alpha;o.draw()}
 ctx.globalAlpha=1
}
}
