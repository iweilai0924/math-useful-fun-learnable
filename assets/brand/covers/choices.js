(()=>{
const slide=document.querySelector('.deck>.slide[data-nl-cover]'),bar=document.getElementById('edit-bar')
const host=slide?.querySelector('.coverP__art')
if(!host)return
// Cloned decks and saved HTML use the printed poster until the renderer starts.
host.replaceChildren()
const label=document.createElement('label'),sel=document.createElement('select')
label.className='nl-cover-picker';label.append('封面',sel)
const options={math:'MATH 積木',kite:'正四面體風箏',kepler:'克卜勒行星模型',monkey:'九九猿',hexapawn:'AI 火柴盒機器人',mirror:'變形畫'}
for(let [k,v] of Object.entries(options))sel.add(new Option(v,k))
bar?.querySelector('[data-act=save]')?.before(label)
const pref='nl-cover:'+location.pathname+':'+(document.querySelector('meta[name=deck-build]')?.content||'')
let initial=slide.dataset.nlCover
try{initial=localStorage.getItem(pref)||initial}catch{}
const reduced=matchMedia('(prefers-reduced-motion: reduce)'),printing=matchMedia('print'),overview=document.getElementById('overview')
let canvas,paint,frame,sec=0,last=0,ready=false
function visible(){
 return slide.classList.contains('active')&&!document.hidden&&!document.body.classList.contains('overview-on')&&
 (!overview||getComputedStyle(overview).display==='none')&&!reduced.matches&&!printing.matches
}
function size(){
 if(!canvas||!paint||!ready||!visible())return
 const w=host.getBoundingClientRect().width
 if(!w)return
 const width=Math.min(2160,Math.round(w*.60*Math.max(1.35,devicePixelRatio)))
 if(width!==canvas.width){canvas.width=width;canvas.height=Math.round(width*15/16);canvas.getContext('webgl2')?.viewport(0,0,width,canvas.height)}
 if(paint(sec)!==false)canvas.dataset.playing=''
}
function tick(now){
 if(!paint||!ready)return
 if(!last||now-last>=32||!paint.loaded){
  sec+=last?Math.min(.15,(now-last)/1000):0;last=now;paint(sec)
 }
 frame=requestAnimationFrame(tick)
}
function sync(){
 cancelAnimationFrame(frame);last=0
 if(paint&&ready&&visible()){
  size();frame=requestAnimationFrame(tick)
 }else if(canvas)delete canvas.dataset.playing
}
function change(id){
 if(!Object.hasOwn(options,id))id='math'
 sel.value=id;slide.dataset.nlCover=id
 cancelAnimationFrame(frame)
 const prev=canvas
 if(prev&&prev.dataset.kind!=='kepler')prev.getContext('webgl2')?.getExtension('WEBGL_lose_context')?.loseContext()
 host.replaceChildren();canvas=null;paint=null;ready=false;sec=0
 if(id==='math')return
 const el=document.createElement('canvas');el.dataset.kind=id
 try{paint=(id==='kite'?window.paintKite:id==='kepler'?window.paintKepler:window.paintExplore)?.(el,id)}catch(err){console.warn(err)}
 if(!paint)return
 el.addEventListener('webglcontextlost',e=>{e.preventDefault();if(canvas===el){paint=null;sync();el.remove()}})
 canvas=el;host.append(el)
 if(paint.loaded)paint.loaded.then(()=>{if(canvas===el){ready=true;sync()}}).catch(()=>{if(canvas===el)el.remove()})
 else{ready=true;sync()}
}
if(overview)new MutationObserver(sync).observe(overview,{attributes:true,attributeFilter:['style','class']})
printing.addEventListener('change',sync)
sel.addEventListener('keydown',e=>{if(e.key!=='e'&&e.key!=='E')e.stopPropagation()})
sel.onchange=()=>{change(sel.value);sel.blur();try{localStorage.setItem(pref,sel.value)}catch{}}
bar?.querySelector('[data-act=reset]')?.addEventListener('click',e=>{
 if(e.target.textContent.includes('再按一次'))try{localStorage.removeItem(pref)}catch{}
})
new ResizeObserver(size).observe(host)
for(const target of [slide,document.body])new MutationObserver(sync).observe(target,{attributes:true,attributeFilter:['class']})
reduced.addEventListener('change',sync);document.addEventListener('visibilitychange',sync)
change(initial)
})()
