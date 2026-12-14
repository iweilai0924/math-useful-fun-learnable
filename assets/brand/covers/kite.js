window.paintKite=function(canvas){
const D=window.NLKite;
const gl=canvas.getContext('webgl2',{antialias:true,alpha:true,premultipliedAlpha:true,powerPreference:'low-power'});
if(!gl)return;
let prog=gl.createProgram();
function shader(type,src){
 const S=gl.createShader(type);gl.shaderSource(S,'#version 300 es\nprecision highp float;\n'+src);gl.compileShader(S);
 if(!gl.getShaderParameter(S,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(S));
 gl.attachShader(prog,S);
}
shader(gl.VERTEX_SHADER,`
layout(location=0) in vec3 p;layout(location=1) in vec3 n;layout(location=2) in vec3 uvw;
uniform mat3 R;uniform vec3 center,off;uniform float scale;
out vec3 N,UV,P;
void main(){
 P=off+p;vec3 w=center+scale*(R*P);
 gl_Position=vec4((w.x-3.2)/4.8,w.z/4.5,w.y/6.,1.);
 N=R*n;UV=uvw;
}`);
shader(gl.FRAGMENT_SHADER,`
in vec3 N,UV,P;uniform int kind;uniform mat3 R;
uniform vec3 V[4];uniform vec3 O[16];uniform int self;
out vec4 color;
const vec3 L=vec3(-.642,-.41,.649);
float clothShadow(vec3 h,vec3 d,vec3 a,vec3 b,vec3 c){
 vec3 e=b-a, f=c-a, n=cross(e,f);
 float t=-dot(h-a,n)/(dot(n,d)+.00001);
 vec3 q=h+d*t-a;
 float u=(dot(q,e)-.5*dot(q,f))*1.333333;
 float v=dot(q,f)-u*.5;
 float r=.042+.205*t;
 return smoothstep(-r,r,min(min(u,v),1.-u-v))*smoothstep(.0,.12,t)/(1.+t*.3);
}
void main(){
 vec3 n=normalize(N);if(n.y>0.)n=-n;
 if(kind>1)n*=smoothstep(0.,.12,abs(n.y));
 vec3 view=vec3(0,-1,0);vec3 H=normalize(L+view);
 float spec=max(0.,dot(n,H)),nl=dot(n,L);
 float back=pow(1.-max(-n.y,0.),3.);
 float z=clamp(.5+(R*P).y*.208,0.,1.);
 if(kind<2){
  float shade=.46+.39*max(nl,0.)+.13*n.z;
  vec3 col=mix(vec3(.17,.32,.36),vec3(1.15,1.10,1.01),shade)+.29*pow(spec,24.);
  if(kind==1)col=vec3(.91,.59,.19)*(.59+.52*nl)+vec3(.68,.8,.72)*pow(spec,8.)+back*.4;
  else col*=.84+.16*smoothstep(.04,.15,min(UV.x,1.-UV.x));
  color=vec4(mix(col,vec3(.76,.92,.98),.13*z),1.);return;
 }
 float shadow=0.;vec3 d=transpose(R)*L;
 for(int i=0;i<16;i++){
  if(i==self)continue;
  vec3 h=P-O[i];float a=dot(h,d);
  if(a>.63||dot(h,h)-a*a>.86)continue;
  shadow+=clothShadow(h,d,V[0],V[1],V[2])+clothShadow(h,d,V[0],V[1],V[3]);
 }
 float edge=min(min(UV.x,UV.y),UV.z),tip=1.-max(max(UV.x,UV.y),UV.z);
 float rim=1.-smoothstep(.017,.03,edge);
 float seam=(1.-smoothstep(.001,.004+fwidth(edge)*.65,abs(edge-.033)));
 float crease=.046*sin(62.*UV.x+4.*sin(UV.z*5.))*exp(-9.*tip);
 float weave=.011*(sin(580.*UV.y)+sin(580.*UV.z))*(1.-smoothstep(.001,.006,fwidth(UV.y)));
 float light=.34+.39*nl+.13*n.z+.14*UV.x+.17*abs(nl)+crease+weave;
 light=clamp(light-.39*(1.-exp(-1.6*shadow))-.11*rim-.12*exp(-7.*tip),0.,1.);
 vec3 lo=kind==2?vec3(.002,.20,.49):vec3(.93,.35,.018);
 vec3 mid=kind==2?vec3(.002,.58,.82):vec3(1.,.73,.022);
 vec3 hi=kind==2?vec3(.21,.851,.98):vec3(1.,.933,.36);
 vec3 col=mix(mix(lo,mid,2.*min(.5,light)),hi,2.*max(0.,light-.5));
 col+=.16*pow(spec,10.)+.085*back+.2*seam;
 col=mix(col,vec3(.74,.96,1.),.12*z*z);
 color=vec4(col,.82+.085*rim+.04*back);
}`);
gl.linkProgram(prog);if(!gl.getProgramParameter(prog,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(prog));gl.useProgram(prog);
const u={};for(const k of ['center','R','off','scale','kind','self','V[0]','O[0]'])u[k]=gl.getUniformLocation(prog,k);
let bytes=Uint8Array.from(atob(D.mesh),v=>v.charCodeAt(0));
gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,bytes,gl.STATIC_DRAW);
for(let i=0;i<3;i++){gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,3,gl.FLOAT,false,40,i*12)}
gl.enable(gl.DEPTH_TEST);gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
gl.uniform3fv(u['V[0]'],D.verts.flat());

const {cos,sin}=Math, V=D.verts;
const add=(p,q,f=1)=>p.map((v,i)=>v+f*q[i]);
function draw(seconds){
 const t=seconds%42*30,k=Math.floor(t),part=t-k;
 let [x,y,z,a,b,c,s,g,l]=D.anim[k].map((v,i)=>v+part*(D.anim[k+1][i]-v));
 const rot=([X,Y,Z])=>{
  let A=cos(c)*X-sin(c)*Y,B=sin(c)*X+cos(c)*Y,C=sin(a)*B+cos(a)*Z;
  return [cos(b)*A+sin(b)*C,cos(a)*B-sin(a)*Z,-sin(b)*A+cos(b)*C];
 };
 const O=D.colors.map((_,i)=>add(V[i>>2].map(v=>v*g),V[i%4],l));
 const center=[x,y,z];
 gl.uniform3fv(u.center,center);gl.uniform1f(u.scale,s);gl.uniform3fv(u['O[0]'],O.flat());
 gl.uniformMatrix3fv(u.R,false,[[1,0,0],[0,1,0],[0,0,1]].flatMap(rot));
 gl.depthMask(true);gl.disable(gl.BLEND);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
 const sails=[];
 function mesh(i,j){
  gl.uniform3fv(u.off,O[i]);gl.uniform1i(u.self,i);gl.uniform1i(u.kind,j<2?D.colors[i]:j-2);
  gl.drawArrays(gl.TRIANGLES,...D.ranges[j]);
 }
 for(let i=0;i<16;i++){
  mesh(i,2);mesh(i,3);
  for(let j=0;j<2;j++)sails.push([rot(add(O[i],V[3-j],-1/3))[1],i,j]);
 }
 gl.enable(gl.BLEND);gl.depthMask(false);sails.sort((p,q)=>q[0]-p[0]);
 for(const [,i,j] of sails)mesh(i,j);
 canvas.kiteTime=seconds;
}
return draw;
}
