/* Numeracy Lab • 21 / 11 / 23. Right handed, +Z up. One rig for Blender and WebGL. */
(function(api){
const {sin,cos,PI,sqrt,atan2}=Math,rad=PI/180
const plus=(a,b)=>a.map((v,i)=>v+b[i]),mul=(a,s)=>a.map(v=>v*s),dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0)
const identity=[[1,0,0],[0,1,0],[0,0,1],[0,0,0]]
function rot(m,p){return plus(plus(mul(m[0],p[0]),mul(m[1],p[1])),mul(m[2],p[2]))}
function xf(m,p){return plus(rot(m,p),m[3])}
function frame(x,y,z,a=0,b=0){
 return [[cos(a),sin(a),0],[-sin(a)*cos(b),cos(a)*cos(b),sin(b)],[sin(a)*sin(b),-cos(a)*sin(b),cos(b)],[x,y,z]]
}
function camera(a,b,x,y,z,w){return {basis:frame(x,y,z,a*rad,(90-b)*rad),w}}
function ease(t,a,b){let s=Math.max(0,Math.min(1,(t-a)/(b-a)));return s*s*(3-2*s)}
const period={monkey:18,hexapawn:20,mirror:24}
function scene(id,time){
 let t=time%period[id],objects=[],parent=identity,cam
 function world(local){return local.map((p,i)=>i===3?xf(parent,p):rot(parent,p))}
 function group(x,y,z,a,b,fn){let prev=parent;parent=world(frame(x,y,z,a,b));fn();parent=prev}
 function item(type,mat,x,y,z,w,h,d,a=0,b=0,gloss=0){
  let m=world(frame(x,y,z,a,b));objects.push({type,mat,m,size:[w,h,d],gloss})
 }
 function print(k,x,y,z,w,h,a=0,b=0){item('plane',k,x,y,z,w,h,1,a,b)}
 function box(k,x,y,z,w,h,d,a=0,b=0){item('box',k,x,y,z,w,h,d,a,b)}
 function disk(k,x,y,z,r,h,n=48){item('c'+n,k,x,y,z,r*2,r*2,h)}
 function ball(k,x,y,z,r,h=r*2){item('ball',k,x,y,z,r*2,r*2,h,0,0,1)}
 if(id==='monkey'){
  // Two equal right-angle pieces. The elbow bisects the hypotenuse rotated by 45°.
  const q=(a,b)=>ease(t,a,b)
  let left=3+3*(q(5.55,8.3)-q(14.55,17.3)),right=8+3*(q(1.45,3.8)-q(10.05,12.8))
  let X=255+38.88*(left-1),Y=255+38.88*(right-1),cx=(X+Y)/2
  let dx=(Y-X)/2,dy=sqrt(2*298**2-dx**2),A=704-dy,H=704-dx
  cam=camera(-3+2*sin(2*PI*t/18),83,489,-425,24,1120)
  // A card is layered 3 times for its printed face and cut edge.
  function card(k,x,y,z,w,h,a=0){for(let j=2;j>=0;j--)item('plane',k,x,-y,z-j*2,w,h,1,a,0,j?-1:0)}
  function pin(x,y,z){
   disk('#473629',x,-y,z,18,6);disk('#18181b',x,-y,z+4,15.5,5)
   ball('#211f20',x,-y,z+7,15,11)
  }
  card('shop',489,425,-1,898,768)
  card('gripL',X-96.5,704,7,236,139)
  card('gripR',Y+97,704,7,236,137)
  function link(k,b,o,e,start,end,z){
   let a=atan2(e[1]-o[1],e[0]-o[0])-atan2(end[1]-start[1],end[0]-start[0])
   let u=(b[0]+b[2])/2-o[0],v=(b[1]+b[3])/2-o[1]
   card(k,start[0]+u*cos(a)+v*sin(a),start[1]+v*cos(a)-u*sin(a),z,b[2]-b[0],b[3]-b[1],a)
  }
  let L=[cx-(dx+dy)/2,A+(dy-dx)/2],R=[2*cx-L[0],L[1]]
  link('legL',[775,355,1104,813],[977,385],[1080,794],[cx,A],[X,704],15)
  link('legR',[915,108,1246,613],[946,182],[1060,587],[cx,A],[Y,704],22)
  // Square aperture between the tips shows the result. Adjust for printed row pitch.
  let number=626-(right-left-1)*18.62
  card('guide',cx,number-180,29,79,490)
  card('face',cx,A-115,37,305,295)
  link('armL',[100,430,247,781],[197,472],[120,760],L,[cx,H],45)
  link('armR',[194,476,369,818],[326,519],[217,796],R,[cx,H],52)
  for(let [x,y,z] of [[X-89,704,8],[Y+89,704,8],[X,704,16],[Y,704,23],[cx,A,38],[cx,A-84,38],[...L,46],[...R,53],[cx,H,54]])pin(x,y,z)
  // A narrow brass edge around the read-out and the two active indices.
  
  let gold='#ffce54'
  for(let s of [-1,1]){
   box(gold,cx+s*20,-number,32,6,32,2)
   box(gold,cx,-number+s*13,32,46,6,2)
  }
  for(let x of [X,Y])box(gold,x,-783,3,29,5,3)
 }else if(id==='hexapawn'){
  // Board coordinates in units of the production proof. Six pawns, NumNum moves first.
  let a=ease(t,1.25,3.25),b=ease(t,6.45,8.45),c=ease(t,9.65,11.85)
  let reset=ease(t,17.4,19.75),capture=ease(t,10.25,11.25)
  cam=camera(13+2*sin(t*PI/10),33,0,20,188,1280)
  let navy='#282455',honey='#ffb622',red='#c63d32'
  function pawn(k,x,y,s,w,h,z=0){
   group(x,y,z,0,0,()=>{
    if(s){disk('#da427b',0,0,2,68,5,6);disk('#f872ad',0,0,6,67,4,6)}
    else{box(navy,0,0,3,112,104,6);box('#36368c',0,0,7,110,102,3)}
    box('#1d1b40',0,0,9,w*.51,5,2)
    item('plane',k,0,2,h/2+9,w,h,1,0,PI/2,-1)
    print(k,0,-2,h/2+9,w,h,0,PI/2)
   })
  }
  group(-120,-159,1,.045,0,()=>{
   box('#b7a3a0',0,0,0,538,833,6);print('board',0,0,4,542,839)
   pawn('g',-160,112,false,143,117,5)
   pawn('p',-329*capture*(1-reset),112-120*capture*(1-reset),false,143,117,5+66*sin(PI*capture)+45*sin(PI*reset))
   pawn('u',160,112-160*b*(1-reset),false,143,117,5+49*sin(PI*b)+45*sin(PI*reset))
   pawn('small',-160+160*c*(1-reset),-208+160*(a+c)*(1-reset),true,82,81,5+59*sin(PI*a)+105*sin(PI*c)+135*sin(PI*reset))
   pawn('big',0,-208,true,124,144,5)
   pawn('tiny',160,-208,true,82,81,5)
   // The last losing bead goes beside the board. The next loop is a fresh demonstration.
   let u=ease(t,4.4,6.1),v=ease(t,13,15.35)
   let x=-84+4*u+506*v,y=396-153*u-374*v,z=191-167*u-4*v
   let pos=[x,y,z+65*sin(PI*u)+147*sin(PI*v)]
   let shrink=ease(t,3.6,4.2)-ease(t,17.3,17.9)
   ball('#168150',...pos,20*Math.max(.002,shrink))
   for(let j=0;j<5;j++)ball(['#feb030','#eb5432','#6154ba','#6c398b','#2987bc'][j],355+39*(j%2),-320+38*j,17,16)
  })
  // R2 has the two blue matchboxes and R6 has a two-storey hexagonal carousel.
  function label(k,x,y,z,w,h,color,a=0){
   group(x,y,z,a,0,()=>{
    box(color,0,0,0,w,74,h)
    print(k,0,-38,0,w*.86,h*.83,0,PI/2)
    item('c24',color,w/2,-31,0,31,31,6,0,PI/2)
   })
  }
  group(-335,384,0,.11,0,()=>{
   box('#dc821f',0,24,125,245,111,241)
   print('r2',-4,-32,196,606,386,0,PI/2)
   label('2B',0,-72,65,203,115,navy)
   label('2A',0,-72,187,203,115,'#322e77')
   box(navy,0,-73,248,217,81,7)
  })
  group(302,215,0,-.27,0,()=>{
   for(let i=0;i<3;i++)disk(navy,0,0,10+132*i,222,12,6)
   for(let j=0;j<2;j++){
    disk('#bd6718',0,0,76+j*132,183,119,6)
    for(let i=0;i<6;i++){
     let angle=i*PI/3
     if(i===0||i===1)label((j?['6A','6B']:['6G','6H'])[i],146*sin(angle),-146*cos(angle),76+j*132,201,117,honey,angle)
    }
   }
   disk('#333276',0,0,296,145,24,10)
   print('r6',0,0,463,467,309,0,PI/2)
   box('#e9e5e3',-14,-5,390,72,6,63);box(navy,-14,-9,393,54,3,42)
   for(let i=0;i<4;i++)box('#d2ecfc',-14,-12,380+i*8,41-i*2,1,2)
  })
 }else if(id==='mirror'){
  const u=t%8,swing=ease(u,2,5)-ease(u,5,8)
  cam=camera([16,-19,29][Math.floor(t/8)]*swing,36-2*swing,0,0,91,1500+157*swing)
  box('#594038',0,0,-148,1284,837,19)
  box('#b98155',0,0,-78,1248,803,134)
  for(let s of [-1,1]){
   print('paper',0,s*403,-79,1239,122,0,PI/2)
   print('paper',s*625,0,-79,797,122,PI/2,PI/2)
   for(let u of [-1,1])box('#a7784d',s*623,u*401,-79,20,19,135)
   item('c32','#b28158',s*610,345,1,75,75,24,0,PI/2)
   item('c32','#573c38',s*610,330,1,45,45,7,0,PI/2)
  }
  box('#704737',0,0,-9,1284,837,17);print('cloth',0,0,0,1284,837)
  box('#deb274',0,-400,10,91,14,21)
  box('#953f37',300,-406,-101,44,4,68)
  print('fan',0,5,5,1039,565)
  const y=242
  disk('#2a2845',0,y,9,122,16,96)
  item('tube','silver',0,y,176,233,233,338)
  disk('#bf8456',0,y,334,114,12,96)
  item('tube','tower',0,y,379,242,242,99)
  disk('#784623',0,y,338,110,12,96)
 }else throw Error(id)
 return {cam,objects}
}
// Geometry stores XYZ / UV / normal. Same vertex order is used in the packed Blender scenes.
function shape(type){
 let V=[]
 function tri(a,b,c){V.push(...a,...b,...c)}
 function quad(a,b,c,d){tri(a,b,c);tri(a,c,d)}
 function side(u,v,n){
  const point=(a,b)=>[...mul(plus(plus(mul(u,a),mul(v,b)),n),.5),.5+.5*a,.5-.5*b,...n]
  quad(point(-1,-1),point(1,-1),point(1,1),point(-1,1))
 }
 let [x,y,z]=identity
 if(type==='plane')return [-.5,-.5,0,0,1,0,0,1,.5,-.5,0,1,1,0,0,1,.5,.5,0,1,0,0,0,1,-.5,-.5,0,0,1,0,0,1,.5,.5,0,1,0,0,0,1,-.5,.5,0,0,0,0,0,1]
 if(type==='box'){
  for(let [a,b,c] of [[x,y,z],[y,z,x],[z,x,y]]){side(a,b,c);side(a,mul(b,-1),mul(c,-1))}
 }else{
  let sphere=type==='ball',N=type==='tube'?160:sphere?20:Number(type.slice(1)),M=sphere?12:1
  function vertex(i,j){
   let a=(i/N)*PI*2,b=sphere?(j/M-.5)*PI:0
   let n=[cos(a)*cos(b),sin(a)*cos(b),sin(b)]
   let p=mul(n,.5);if(!sphere)p[2]=j-.5
   if(N<=10)n=[cos(a+PI/N),sin(a+PI/N),0]
   return [...p,i/N,1-j/M,...n]
  }
  for(let i=0;i<N;i++){
   for(let j=0;j<M;j++)quad(vertex(i,j),vertex(i+1,j),vertex(i+1,j+1),vertex(i,j+1))
   if(type.startsWith('c'))for(let s of [-1,1]){
    let pt=k=>[.5*cos(2*PI*k/N),.5*sin(2*PI*k/N),s*.5,0,0,0,0,s]
    tri([0,0,.5*s,0,0,0,0,s],pt(i),pt(i+s))
   }
  }
 }
 return V
}
api.NLExplore={scene,shape,period}
api.paintExplore=function(canvas,id){
 const gl=canvas.getContext('webgl2',{antialias:true,alpha:true,premultipliedAlpha:true,powerPreference:'low-power'})
 if(!gl||!api.NLPrints)return
 const vs=`layout(location=0)in vec3 p;layout(location=1)in vec2 uv;layout(location=2)in vec3 n;
 uniform mat4 model,view;uniform vec3 dim;uniform int pass;
 out vec2 U;out vec3 N,P,S;
 void main(){
 P=(model*vec4(p*dim,1.)).xyz;N=mat3(model)*(n/dim);U=uv;
 S=vec3((P.xy+vec2(.52,.48)*P.z)/1050.,-P.z/850.);
 gl_Position=pass==1?vec4(S,1.):view*vec4(P,1.);
 }`
 const fs=`in vec2 U;in vec3 N,P,S;
 uniform sampler2D tex,depthMap,card,nextCard;
 uniform float wipe;
 vec4 fanAt(vec2 uv){
  vec4 a=texture(card,uv,-.8);
  vec4 b=texture(nextCard,uv,-.8);
  return mix(a,b,clamp((wipe-uv.x)*8.,0.,1.));
 }
 uniform int pass,kind;uniform vec3 ink,eye;uniform float gloss;
 out vec4 color;
 void main(){
 vec4 surface=kind==3?fanAt(U):kind==1?texture(tex,U):vec4(ink,1.);
 if(surface.a<.46)discard;
 if(pass==1){color=vec4(1.);return;}
 vec3 n=normalize(N);float f=dot(n,eye);
 vec3 L=normalize(vec3(-.52,-.48,1.));
 float d=dot(n,L);
 vec3 lm=S*.5+.5;
 float ao=0.;
 for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){
  float z=texture(depthMap,lm.xy+vec2(i,j)*.00112).r;
  ao+=smoothstep(.0008,.005,lm.z-z);
 }
 ao/=9.;
 vec3 rgb=surface.rgb;
 if(kind==2){
  vec3 ray=reflect(-eye,n);
  vec2 hit=P.xy+ray.xy*((5.-P.z)/ray.z);
  vec2 coord=vec2(hit.x/1039.+.5,.5-(hit.y-5.)/565.);
  vec4 ref=fanAt(coord);
  vec3 metal=mix(vec3(.22,.22,.34),vec3(.83,.88,.97),.5+.5*sin(7.*ray.x+2.*ray.y));
  float edge=smoothstep(.13,.9,f);
  rgb=mix(metal,mix(vec3(.23,.22,.36),ref.rgb,ref.a),edge*.97);
  rgb+=vec3(.31,.34,.4)*(pow(max(0.,dot(ray,normalize(vec3(-.87,-.1,-.68)))),60.)+.38*pow(1.-abs(f),2.));
  if(f<0.)rgb=vec3(.58,.41,.25)*(.53+.48*abs(n.x));
 }else{
  float lighting=.735+.29*max(0.,d)+.069*max(0.,f)-.32*ao;
  if(gloss<0.)lighting*=.56;
  if((kind==1||kind==3)&&f<0.)rgb=vec3(.61,.42,.25);
  rgb*=lighting;
  rgb+=max(gloss,0.)*vec3(.91,.93,1.)*(.92*pow(max(0.,dot(normalize(L+eye),n)),47.)+.16*pow(1.-abs(f),3.));
 }
 color=vec4(rgb,1.);
 }`
 let prog=gl.createProgram()
 for(let [stage,source] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]){
  let s=gl.createShader(stage);gl.shaderSource(s,'#version 300 es\nprecision highp float;precision highp int;\n'+source)
  gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s))
  gl.attachShader(prog,s)
 }
 gl.linkProgram(prog);if(!gl.getProgramParameter(prog,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(prog))
 gl.useProgram(prog);gl.enable(gl.DEPTH_TEST)
 let uniforms={},mesh={},pics={},ready=false
 const u=k=>uniforms[k]??=gl.getUniformLocation(prog,k)
 function bind(unit,v){gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(gl.TEXTURE_2D,v)}
 function texture(){
  let h=gl.createTexture();bind(0,h)
  for(let i of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,i,gl.CLAMP_TO_EDGE)
  for(let i of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,i,gl.NEAREST)
  return h
 }
 let white=texture();gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([255,255,255,255]))
 let shadow=texture(),res=1536
 gl.texImage2D(gl.TEXTURE_2D,0,gl.DEPTH_COMPONENT24,res,res,0,gl.DEPTH_COMPONENT,gl.UNSIGNED_INT,null)
 let fb=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,fb)
 gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,shadow,0)
 gl.drawBuffers([gl.NONE]);gl.readBuffer(gl.NONE)
 if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)return
 gl.bindFramebuffer(gl.FRAMEBUFFER,null)
 gl.uniform1i(u('tex'),0);gl.uniform1i(u('depthMap'),1);gl.uniform1i(u('card'),2);gl.uniform1i(u('nextCard'),3)
 const cards=['tabby','prince','fan']
 const keys=[...new Set(scene(id,0).objects.map(o=>o.mat).filter(k=>k[0]!=='#'&&k!=='silver'))]
 if(id==='mirror')keys.push('tabby','prince','blank')
 const loaded=Promise.all(keys.map(async k=>{
  const img=new Image();img.src=api.NLPrints[k];await img.decode()
  if(gl.isContextLost())return
  pics[k]=texture()
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,img);gl.generateMipmap(gl.TEXTURE_2D)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR)
 })).then(()=>{ready=true})
 function draw(t){
  if(!ready||gl.isContextLost())return false
  let {cam,objects}=scene(id,t),[a,b,c,at]=cam.basis
  let rows=[mul(a,2/cam.w),mul(b,32/15/cam.w),mul(c,-1/1600)]
  gl.uniformMatrix4fv(u('view'),false,[0,1,2,3].flatMap(i=>[...rows.map(r=>i===3?-dot(at,r):r[i]),+(i===3)]))
  gl.uniform3fv(u('eye'),c)
  const i=Math.floor(t/8)%3,phase=t%8,remove=phase<6.5
  bind(2,pics[remove?cards[i]:'blank']||white)
  bind(3,pics[remove?'blank':cards[(i+1)%3]]||white)
  gl.uniform1f(u('wipe'),1.125*(remove?ease(phase,5.25,6.5):ease(phase,6.625,8)))
  for(let pass of [1,0]){
   gl.bindFramebuffer(gl.FRAMEBUFFER,pass?fb:null);bind(1,pass?white:shadow)
   gl.viewport(0,0,pass?res:canvas.width,pass?res:canvas.height)
   gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.uniform1i(u('pass'),pass)
   for(let {type,mat,m,size,gloss} of objects){
    if(!mesh[type]){
     let v=shape(type),buf=gl.createBuffer(),vao=gl.createVertexArray()
     gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(v),gl.STATIC_DRAW)
     for(let i=0;i<3;i++){gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,[3,2,3][i],gl.FLOAT,false,32,[0,12,20][i])}
     mesh[type]=[vao,v.length/8]
    }
    let [vao,count]=mesh[type];gl.bindVertexArray(vao)
    gl.uniformMatrix4fv(u('model'),false,m.flatMap((r,i)=>[...r,+(i===3)]))
    gl.uniform3fv(u('dim'),size);gl.uniform1f(u('gloss'),gloss)
    gl.uniform1i(u('kind'),mat==='silver'?2:mat==='fan'?3:pics[mat]?1:0)
    if(mat[0]==='#')gl.uniform3fv(u('ink'),mat.slice(1).match(/../g).map(s=>parseInt(s,16)/255))
    bind(0,pics[mat]||white);gl.drawArrays(gl.TRIANGLES,0,count)
   }
  }
  return true
 }
 draw.loaded=loaded
 return draw
}
})(typeof window==='undefined'?module.exports:window)
