const $=s=>document.querySelector(s);
const COL=['--s0','--s1','--s2','--s3','--s4','--s5'];
const cv=i=>'var('+COL[i%COL.length]+')';
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));

/* tabs */
function tab(p){
  $('#paging').hidden=!p;$('#segmentation').hidden=p;
  $('#tp').setAttribute('aria-selected',p);$('#ts').setAttribute('aria-selected',!p);
}
$('#tp').onclick=()=>tab(true);$('#ts').onclick=()=>tab(false);

/* ---------- PAGING ---------- */
let table=[],others=new Set(),F=0,P=0,ok=false;
function allocate(){
  const mem=+$('#mem').value,ps=+$('#ps').value,pr=+$('#pr').value;
  const e=$('#perr');
  if(!(mem>0&&ps>0&&pr>0)){ok=false;e.hidden=false;e.textContent='Enter positive sizes for memory, page and process.';draw();return}
  F=Math.floor(mem/ps);P=Math.ceil(pr/ps);
  if(F>400){ok=false;e.hidden=false;e.textContent='That makes '+F+' frames. Use a larger page size (400 frames max).';draw();return}
  if(P>F){ok=false;e.hidden=false;e.textContent='Process needs '+P+' pages but memory has only '+F+' frames. Increase memory or shrink the process.';draw();return}
  e.hidden=true;ok=true;
  const ids=[...Array(F).keys()];
  for(let i=F-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[ids[i],ids[j]]=[ids[j],ids[i]]}
  table=ids.slice(0,P);
  others=new Set(ids.slice(P).filter(()=>Math.random()<.4));
  draw();
}
function draw(){
  const fr=$('#frames'),tb=$('#ptb'),res=$('#pres');
  if(!ok){fr.innerHTML='';tb.innerHTML='';$('#pstats').innerHTML='';res.className='res bad';res.textContent='Fix the setup to continue.';return}
  const ps=+$('#ps').value,pb=ps*1024,prB=+$('#pr').value*1024,la=$('#la').value===''?NaN:+$('#la').value;
  let hp=-1,hf=-1;
  const valid=Number.isInteger(la)&&la>=0&&la<prB;
  if(valid){hp=Math.floor(la/pb);hf=table[hp]}
  // frames
  const owner={};table.forEach((f,p)=>owner[f]=p);
  let h='';
  for(let f=0;f<F;f++){
    const cls=f===hf?'hit':f in owner?'mine':others.has(f)?'os':'';
    const lab=f in owner?'Page '+owner[f]:others.has(f)?'other':'free';
    h+='<div class="fr '+cls+'">F'+f+'<b>'+lab+'</b></div>';
  }
  fr.innerHTML=h;
  tb.innerHTML=table.map((f,p)=>'<tr class="'+(p===hp?'hit':'')+'"><td class="mono">'+p+'</td><td class="mono">'+f+'</td></tr>').join('');
  const frag=P*pb-prB;
  $('#pstats').innerHTML='<span>Frames: <b>'+F+'</b></span><span>Pages: <b>'+P+'</b></span><span>Internal fragmentation: <b>'+frag+' bytes</b></span>';
  // result
  if(!valid){
    res.className='res bad';
    res.innerHTML='<p><b>Invalid address.</b> A process of '+prB+' bytes has logical addresses 0 to '+(prB-1)+'. This is an addressing error, and the OS would trap it.</p>';
    return;
  }
  const d=la%pb,pa=hf*pb+d;
  const pow=(pb&(pb-1))===0;
  let bits='';
  if(pow){
    const ob=Math.log2(pb),pbits=Math.max(1,Math.ceil(Math.log2(P)));
    bits='<p>Binary: page <span class="mono">'+hp.toString(2).padStart(pbits,'0')+'</span> | offset <span class="mono">'+d.toString(2).padStart(ob,'0')+'</span></p>';
  }
  res.className='res';
  res.innerHTML=
   '<p>1. Page number = ⌊'+la+' ÷ '+pb+'⌋ = <b>'+hp+'</b></p>'+
   '<p>2. Offset = '+la+' mod '+pb+' = <b>'+d+'</b></p>'+bits+
   '<p>3. Page table: page '+hp+' → frame <b>'+hf+'</b></p>'+
   '<p>4. Physical = '+hf+' × '+pb+' + '+d+'</p>'+
   '<p class="big mono">'+pa+'</p>';
}
['mem','ps','pr'].forEach(i=>$('#'+i).oninput=allocate);
$('#la').oninput=draw;$('#shuf').onclick=allocate;

/* ---------- SEGMENTATION ---------- */
let segs=[
  {n:'Code',b:1000,l:1500},
  {n:'Data',b:3000,l:800},
  {n:'Stack',b:5000,l:1200},
  {n:'Heap',b:6500,l:900}
];
let lastSeg=-1;
function segTable(){
  $('#stb').innerHTML=segs.map((s,i)=>
   '<tr><td><span style="display:inline-block;width:12px;height:12px;border-radius:3px;background:'+cv(i)+'"></span></td>'+
   '<td><input data-i="'+i+'" data-k="n" value="'+esc(s.n)+'" aria-label="Segment name"></td>'+
   '<td><input data-i="'+i+'" data-k="b" type="number" min="0" value="'+s.b+'" aria-label="Base"></td>'+
   '<td><input data-i="'+i+'" data-k="l" type="number" min="1" value="'+s.l+'" aria-label="Limit"></td>'+
   '<td><button class="btn ghost" data-del="'+i+'" aria-label="Remove segment">×</button></td></tr>').join('');
  const sel=$('#ssel'),cur=sel.value;
  sel.innerHTML=segs.map((s,i)=>'<option value="'+i+'">'+i+' – '+esc(s.n)+'</option>').join('');
  if(cur&&cur<segs.length)sel.value=cur;
  segView();
}
function segView(){
  const M=Math.max(1,+$('#sm').value||1);
  // overlap + holes
  const ov=new Set();
  segs.forEach((a,i)=>segs.forEach((c,j)=>{if(i<j&&a.b<c.b+c.l&&c.b<a.b+a.l){ov.add(i);ov.add(j)}}));
  const out=segs.map((s,i)=>s.b+s.l>M?i:-1).filter(i=>i>=0);
  const w=$('#sov');
  const msgs=[];
  if(ov.size)msgs.push('Overlapping segments: '+[...ov].map(i=>segs[i].n).join(', ')+'.');
  if(out.length)msgs.push('Beyond physical memory: '+out.map(i=>segs[i].n).join(', ')+'.');
  w.hidden=!msgs.length;w.textContent=msgs.join(' ');
  // bar
  let h='';
  segs.forEach((s,i)=>{
    const L=Math.min(100,s.b/M*100),W=Math.max(0,Math.min(s.l,M-s.b)/M*100);
    h+='<div class="seg'+(ov.has(i)?' ov':'')+(i===lastSeg?' hit':'')+'" style="left:'+L+'%;width:'+W+'%;background:'+cv(i)+'"><b>'+esc(s.n)+'</b>'+s.b+'–'+(s.b+s.l-1)+'</div>';
  });
  if(window._ptr!=null)h+='<div class="ptr" style="left:'+Math.min(99.5,window._ptr/M*100)+'%"></div>';
  $('#sbar').innerHTML=h;
  $('#smax').textContent=M;$('#smid').textContent=Math.round(M/2);
  // holes (merge intervals clipped to memory)
  const iv=segs.map(s=>[Math.max(0,s.b),Math.min(M,s.b+s.l)]).filter(x=>x[1]>x[0]).sort((a,b)=>a[0]-b[0]);
  let cur=0,holes=[];
  iv.forEach(([a,b])=>{if(a>cur)holes.push(a-cur);cur=Math.max(cur,b)});
  if(cur<M)holes.push(M-cur);
  const free=holes.reduce((a,b)=>a+b,0),big=holes.length?Math.max(...holes):0;
  $('#sstats').innerHTML='<span>Free total: <b>'+free+' bytes</b></span><span>Largest hole: <b>'+big+' bytes</b></span><span>Holes: <b>'+holes.length+'</b></span>';
  segTranslate();
}
function segTranslate(){
  const res=$('#sres'),i=+$('#ssel').value,s=segs[i];
  const o=$('#soff').value===''?NaN:+$('#soff').value;
  if(!s||!Number.isInteger(o)||o<0){res.className='res bad';res.textContent='Enter a whole-number offset of 0 or more.';return}
  if(o>=s.l){
    lastSeg=-1;window._ptr=null;
    res.className='res bad';
    res.innerHTML='<p>Offset '+o+' ≥ limit '+s.l+' of <b>'+esc(s.n)+'</b>.</p><p class="big">Segmentation fault (trap to OS)</p>';
  }else{
    const pa=s.b+o;lastSeg=i;window._ptr=pa;
    res.className='res';
    res.innerHTML='<p>1. Segment '+i+' (<b>'+esc(s.n)+'</b>): base '+s.b+', limit '+s.l+'</p>'+
      '<p>2. Check: '+o+' &lt; '+s.l+' ✓</p><p>3. Physical = '+s.b+' + '+o+'</p><p class="big mono">'+pa+'</p>';
  }
  // refresh highlight only
  document.querySelectorAll('#sbar .seg').forEach((el,k)=>el.classList.toggle('hit',k===lastSeg));
  const old=document.querySelector('#sbar .ptr');if(old)old.remove();
  if(window._ptr!=null){const M=Math.max(1,+$('#sm').value||1),p=document.createElement('div');p.className='ptr';p.style.left=Math.min(99.5,window._ptr/M*100)+'%';$('#sbar').appendChild(p)}
}
$('#stb').addEventListener('input',e=>{
  const t=e.target,i=+t.dataset.i,k=t.dataset.k;if(!k)return;
  segs[i][k]=k==='n'?t.value:(+t.value||0);
  if(k==='n'){const o=$('#ssel').options[i];if(o)o.textContent=i+' – '+t.value}
  segView();
});
$('#stb').addEventListener('click',e=>{
  const d=e.target.dataset.del;if(d==null)return;
  segs.splice(+d,1);lastSeg=-1;window._ptr=null;segTable();
});
$('#addseg').onclick=()=>{if(segs.length<6){segs.push({n:'Seg'+segs.length,b:0,l:200});segTable()}};
$('#sm').oninput=segView;
$('#ssel').onchange=()=>{segTranslate()};$('#soff').oninput=segTranslate;

allocate();segTable();
