
// Home page: photo strip, events, partners, scroll reveal and the chapter map.
const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text)n.textContent=text;return n};
const link=(href,text,cls)=>{const a=el('a',cls,text);a.href=href;a.target='_blank';a.rel='noreferrer';return a};

// Photos at the top (the list is STRIP in photos.js)
window.KAMSA_STRIP.forEach(p=>{const i=el('img');i.src='photos/'+p.file;i.alt=p.alt;document.querySelector('[data-strip]').append(i)});

// Events (from events.js)
function eventCard(ev,when){
  const card=el('article','ev'),box=el('div','fly'),img=el('img'),body=el('div','evb');
  const src=ev.flyer||(ev.video?'https://i.ytimg.com/vi/'+ev.video+'/hqdefault.jpg':'');
  if(src){img.src=src;img.alt='Flyer for '+ev.title;box.style.setProperty('--bg','url("'+new URL(src,location.href).href+'")');box.append(img);card.append(box)}
  body.append(el('time','',when),el('h3','',ev.title));
  if(ev.time)body.append(el('p','',ev.time));
  if(ev.detail&&!ev.video&&!ev.date.includes(','))body.append(el('p','',ev.detail));
  if(ev.video)body.append(link('https://youtu.be/'+ev.video,'Watch the recording','rec'));
  if(ev.url)body.append(link(ev.url,ev.cta||'Details & registration','rec'));
  card.append(body);return card;
}
window.KAMSA_PAST_EVENTS.forEach(ev=>document.querySelector('[data-events]').append(eventCard(ev,ev.date)));
const today=new Date(),key=[today.getFullYear(),String(today.getMonth()+1).padStart(2,'0'),String(today.getDate()).padStart(2,'0')].join('-');
const next=window.KAMSA_UPCOMING_EVENTS.filter(e=>(e.endDate||e.date)>=key).sort((a,b)=>a.date.localeCompare(b.date));
if(next.length){const box=el('div','upcoming');next.forEach(e=>box.append(eventCard(e,e.when)));document.querySelector('[data-upcoming]').append(box);document.querySelector('[data-none]').textContent='Coming up above. Here is what we have hosted.'}

// Looping rows: a second copy makes the loop seamless
document.querySelectorAll('[data-loop]').forEach(t=>[...t.children].forEach(n=>{const c=n.cloneNode(true);c.setAttribute('aria-hidden','true');[c,...c.querySelectorAll('a,img')].forEach(x=>{if(x.tagName==='A')x.tabIndex=-1;if(x.tagName==='IMG')x.alt=''});t.append(c)}));
const ph=document.querySelector('.photos .track'),speed=()=>ph.style.setProperty('--dur',(ph.scrollWidth/2/60)+'s');addEventListener('load',speed);addEventListener('resize',speed);
// The events row drifts on its own until the visitor takes over with the arrows, the list, a swipe or the wheel.
const evStage=document.querySelector('.events .stage'),evTrack=document.querySelector('[data-events]'),jump=document.getElementById('evJump'),total=window.KAMSA_PAST_EVENTS.length,cards=[...evTrack.children];
window.KAMSA_PAST_EVENTS.forEach((ev,i)=>jump.append(new Option(ev.date+' · '+ev.title,i)));
let taken=matchMedia('(prefers-reduced-motion: reduce)').matches,over=false,pos=0,last=0;
const half=()=>evTrack.scrollWidth/2,centre=c=>c.offsetLeft-(evStage.clientWidth-c.offsetWidth)/2;
function goTo(i){taken=true;i=(i+total)%total;cards.forEach(c=>c.classList.remove('picked'));let c=cards[i];if(centre(c)<0)c=cards[i+total];
if(Math.abs(centre(c)-evStage.scrollLeft)>half())evStage.scrollLeft+=centre(c)>evStage.scrollLeft?half():-half();
c.classList.add('picked');evStage.scrollTo({left:centre(c),behavior:'smooth'});jump.value=i}
document.querySelectorAll('.ev-nav button').forEach(b=>b.addEventListener('click',()=>{const step=+b.dataset.step;
if(jump.value===''){const mid=evStage.scrollLeft+evStage.clientWidth/2;let near=0;cards.forEach((c,i)=>{if(Math.abs(c.offsetLeft+c.offsetWidth/2-mid)<Math.abs(cards[near].offsetLeft+cards[near].offsetWidth/2-mid))near=i});goTo(near%total+step)}else goTo(+jump.value+step)}));
jump.addEventListener('change',()=>{if(jump.value!=='')goTo(+jump.value)});
['pointerdown','wheel','touchstart'].forEach(t=>evStage.addEventListener(t,()=>{taken=true},{passive:true}));
['mouseenter','focusin'].forEach(t=>evStage.addEventListener(t,()=>over=true));
['mouseleave','focusout'].forEach(t=>evStage.addEventListener(t,()=>over=false));
requestAnimationFrame(function drift(now){const dt=Math.min(now-last,60);last=now;
if(!taken&&!over){if(Math.abs(pos-evStage.scrollLeft)>2)pos=evStage.scrollLeft;pos=(pos+dt*.04)%half();evStage.scrollLeft=pos}requestAnimationFrame(drift)});
// reveal one after another
const io=new IntersectionObserver(es=>{es.filter(e=>e.isIntersecting).forEach((e,i)=>{e.target.style.setProperty('--w',i*.16+'s');e.target.classList.add('in');io.unobserve(e.target)})},{rootMargin:'0px 0px -10% 0px'});
document.querySelectorAll('[data-rv]').forEach(n=>io.observe(n));
// chapter map
const STATES_FOR={'ny-nj':['36','34'],'new-england':['25','33','23','09','44','50'],'pennsylvania':['42'],'dmv':['11','24','51'],'north-carolina':['37'],'georgia':['13'],'ohio':['39'],'michigan':['26'],'chicago':['17'],'texas':['48'],'southern-california':['06']};
const SHORT={'ny-nj':'NY / NJ','southern-california':'SoCal'};
Promise.resolve(window.__CHAPTERS).then(data=>{
const C=data.CHAPTERS.map(c=>({n:c.name,s:c.slug,f:STATES_FOR[c.slug]||[],ll:[c.lon,c.lat],k:(c.schools||[]).map(x=>x.name)}));
const map=document.querySelector('.map'),NSVG='http://www.w3.org/2000/svg',svgEl=(t,a)=>{const n=document.createElementNS(NSVG,t);for(const k in a)n.setAttribute(k,a[k]);return n};
const arcsG=map.querySelector('.arcs'),pinsG=arcsG.nextElementSibling,chips=map.querySelector('.chips');
C.forEach((c,i)=>{const g=svgEl('g',{class:'pin','data-i':i,transform:'translate(-99 -99)'});g.style.setProperty('--d',(1.2+i*.12)+'s');g.append(svgEl('circle',{class:'halo',r:10}),svgEl('circle',{class:'core',r:7}));pinsG.append(g);
if(i){const p=svgEl('path',{pathLength:1});p.style.setProperty('--d',(1+i*.12)+'s');arcsG.append(p)}
const b=el('button','',SHORT[c.s]||c.n);b.type='button';b.dataset.i=i;b.setAttribute('aria-pressed','false');chips.append(b)});
const pins=[...map.querySelectorAll('.pin')],btns=[...chips.children];let cur=0,held=false;
function pick(i){cur=i;const c=C[i];map.querySelectorAll('.states path').forEach(p=>p.classList.toggle('sel',p.dataset.i==i));pins.forEach((p,n)=>p.classList.toggle('on',n===i));btns.forEach((b,n)=>b.setAttribute('aria-pressed',n===i));
document.getElementById('cn').textContent=c.n;document.getElementById('cc').textContent=c.k.length+' member school'+(c.k.length===1?'':'s');
document.getElementById('cs').replaceChildren(...c.k.map(k=>{const l=document.createElement('li');l.textContent=k;return l}));document.getElementById('cl').href='chapter.html#'+c.s}
[...pins,...btns].forEach(el=>{const f=()=>{held=true;pick(+el.dataset.i)};el.addEventListener('click',f);el.addEventListener('mouseenter',f)});
map.addEventListener('focusin',()=>held=true);pick(0);
// state borders: same d3, topojson and us-atlas files the current live site's map uses
const lib=(src,h)=>new Promise((ok,no)=>{const s=document.createElement('script');s.src=src;s.integrity=h;s.crossOrigin='anonymous';s.onload=ok;s.onerror=no;document.head.append(s)});
Promise.all([lib('https://unpkg.com/d3@7.9.0/dist/d3.min.js','sha384-CjloA8y00+1SDAUkjs099PVfnY2KmDC2BZnws9kh8D/lX1s46w6EPhpXdqMfjK6i'),lib('https://unpkg.com/topojson-client@3.1.0/dist/topojson-client.min.js','sha384-Ukv1p/xTma6P4/2bY5KzWBw+ydSpXmhCMtyciIQVDJ1RmOxtCYNMF1uXT9T63H67')])
.then(()=>d3.json('https://cdn.jsdelivr.net/npm/us-atlas@3.0.1/states-10m.json')).then(topo=>{
const all=topojson.feature(topo,topo.objects.states),proj=d3.geoAlbersUsa().fitExtent([[10,10],[950,530]],all),path=d3.geoPath(proj),NS='http://www.w3.org/2000/svg';
all.features.forEach(f=>{const d=path(f);if(!d)return;const p=document.createElementNS(NS,'path');p.setAttribute('d',d);const i=C.findIndex(c=>c.f.includes(f.id));
if(i>-1){p.classList.add('ch');p.dataset.i=i;const f2=()=>{held=true;pick(i)};p.addEventListener('click',f2);p.addEventListener('mouseenter',f2)}map.querySelector('.states').append(p)});
map.querySelector('.borders').setAttribute('d',path(topojson.mesh(topo,topo.objects.states)));
const at=C.map(c=>proj(c.ll));pins.forEach((p,i)=>p.setAttribute('transform','translate('+at[i]+')'));
const order=at.map((_,i)=>i).sort((a,b)=>at[a][0]-at[b][0]);map.querySelectorAll('.arcs path').forEach((el,n)=>{const [x1,y1]=at[order[n]],[x2,y2]=at[order[n+1]],lift=Math.min(90,Math.hypot(x2-x1,y2-y1)*.35);el.setAttribute('d',`M${x1} ${y1}Q${(x1+x2)/2} ${(y1+y2)/2-lift} ${x2} ${y2}`)});
pick(cur);start()}).catch(()=>map.querySelector('svg').remove());
function start(){new IntersectionObserver((es,o)=>{if(es[0].isIntersecting){map.classList.add('go');o.disconnect()}},{threshold:.25}).observe(map)}
if(!matchMedia('(prefers-reduced-motion: reduce)').matches)setInterval(()=>{if(!held&&map.classList.contains('go'))pick((cur+1)%C.length)},3000);
});
