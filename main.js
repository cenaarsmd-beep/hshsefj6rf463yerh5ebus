
(function(){
  var reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
  var lenis=null;
  // Smooth, inertial scrolling (falls back to normal scrolling if the library can't load)
  if(window.Lenis&&!reduce){
    lenis=new Lenis({duration:1.25,easing:function(t){return Math.min(1,1.001-Math.pow(2,-10*t))},smoothWheel:true});
    (function raf(t){lenis.raf(t);requestAnimationFrame(raf)})(0);
    document.querySelectorAll('a[href^="#"]').forEach(function(a){
      a.addEventListener('click',function(e){
        var id=a.getAttribute('href'),t=id==='#home'?0:document.querySelector(id);
        if(t!==null){e.preventDefault();lenis.scrollTo(t,{offset:-72,duration:1.6})}
      });
    });
  }
  // Header: solid after a little scroll, hides going down, returns going up. Lamp drifts slower than the page.
  var hd=document.querySelector('header'),last=0,root=document.documentElement;
  function onScroll(){
    var y=window.scrollY;
    hd.classList.toggle('solid',y>40);
    
    last=y;
    if(!tick){tick=true;requestAnimationFrame(function(){tick=false;if(lamp&&last<900)lamp.style.transform='translate3d(0,'+(last*.25).toFixed(1)+'px,0)'})}
  }
  var lamp=document.querySelector('.lamp'),tick=false;
  addEventListener('scroll',onScroll,{passive:true});onScroll();
  // Reveal on scroll, staggered inside each group
  var els=document.querySelectorAll('.about>div,.rules>div,.head,.game,.card,.box,details,.contact,.stat,.band');
  els.forEach(function(el){
    el.setAttribute('data-r','');
    var sibs=Array.prototype.filter.call(el.parentNode.children,function(c){return c.hasAttribute('data-r')});
    el.style.setProperty('--d',(sibs.indexOf(el)*0.12)+'s');
  });
  if('IntersectionObserver' in window){
    var io=new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting){e.target.classList.add('in');io.unobserve(e.target)}})},{threshold:.15});
    els.forEach(function(el){io.observe(el)});
  }else{els.forEach(function(el){el.classList.add('in')})}
})();

// Contact form -> /api/contact (server forwards to Discord)
(function(){
  var f=document.getElementById('cf');if(!f)return;
  var note=document.getElementById('cf-note'),btn=f.querySelector('.send'),label=btn.querySelector('span'),t0=Date.now();
  function say(m,c){note.textContent=m;note.className='note '+(c||'')}
  f.addEventListener('submit',function(e){
    e.preventDefault();
    var d={name:f.name.value.trim(),contact:f.contact.value.trim(),message:f.message.value.trim(),website:f.website.value,t:t0};
    var bad=false;
    ['name','contact','message'].forEach(function(k){var ok=d[k].length>=(k==='message'?5:1);f[k].classList.toggle('invalid',!ok);if(!ok)bad=true});
    if(bad){say('Please fill in every field.','err');return}
    btn.disabled=true;label.textContent='Sending...';say('');
    fetch('/api/contact',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(d)})
      .then(function(r){return r.json().catch(function(){return{}}).then(function(j){return{ok:r.ok&&j.ok,j:j}})})
      .then(function(x){
        if(x.ok){f.reset();t0=Date.now();say('Message sent. We will get back to you soon.','ok');label.textContent='Sent'}
        else{say((x.j&&x.j.error)||'Something went wrong. Please DM us on Discord.','err');label.textContent='Send message';btn.disabled=false}
      })
      .catch(function(){say('Network error. Please DM us on Discord.','err');label.textContent='Send message';btn.disabled=false});
  });
  f.addEventListener('input',function(){if(btn.disabled&&label.textContent==='Sent'){btn.disabled=false;label.textContent='Send message'}});
})();

// Mobile menu
(function(){
  var b=document.querySelector('.menu'),n=document.getElementById('nav');if(!b||!n)return;
  function set(o){n.classList.toggle('open',o);b.setAttribute('aria-expanded',o);b.setAttribute('aria-label',o?'Close menu':'Open menu');document.documentElement.classList.toggle('menu-open',o)}
  b.addEventListener('click',function(){set(!n.classList.contains('open'))});
  n.addEventListener('click',function(e){if(e.target.closest('a'))set(false)});
  addEventListener('keydown',function(e){if(e.key==='Escape')set(false)});
  matchMedia('(min-width:48.01rem)').addEventListener('change',function(){set(false)});
})();
// Cursor flashlight on the hero (desktop, motion allowed)
(function(){
  var h=document.querySelector('.hero'),bm=document.querySelector('.beam');
  if(!h||!bm||!matchMedia('(hover:hover) and (pointer:fine)').matches||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  var x=0,y=0,q=false;
  h.addEventListener('pointermove',function(e){x=e.clientX;y=e.clientY-h.getBoundingClientRect().top;bm.classList.add('on');
    if(!q){q=true;requestAnimationFrame(function(){q=false;bm.style.setProperty('--mx',x+'px');bm.style.setProperty('--my',y+'px')})}},{passive:true});
  h.addEventListener('pointerleave',function(){bm.classList.remove('on')});
})();
// Instant navigation: prefetch internal pages on hover/touch
(function(){
  var done={};
  function pf(e){var a=e.target.closest&&e.target.closest('a[href^="/"]');if(!a)return;var u=a.getAttribute('href');
    if(done[u]||u.indexOf('/api')===0||u==='/'||u===location.pathname)return;done[u]=1;
    var l=document.createElement('link');l.rel='prefetch';l.href=u;document.head.appendChild(l)}
  addEventListener('pointerover',pf,{passive:true});addEventListener('touchstart',pf,{passive:true});
})();

(function(){
  var box=document.getElementById('hstats'); if(!box) return;
  var reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
  function abbr(n){ if(n>=1e9) return (n/1e9).toFixed(1)+'B+'; if(n>=1e6) return (n/1e6).toFixed(1)+'M+'; if(n>=1e4) return (n/1e3).toFixed(1)+'K+'; return n.toLocaleString('en-US'); }
  function count(el,target,fmt){
    if(reduce){ el.textContent=fmt(target); return; }
    var t0=null,dur=1600;
    function step(t){ if(t0===null) t0=t; var p=Math.min(1,(t-t0)/dur), e=1-Math.pow(1-p,4); el.textContent=fmt(Math.round(target*e)); if(p<1) requestAnimationFrame(step); else el.textContent=fmt(target); }
    requestAnimationFrame(step);
  }
  function run(){ box.querySelectorAll('[data-count]').forEach(function(el){ var n=+el.getAttribute('data-count'); el.textContent=el.getAttribute('data-fmt')==='abbr'?abbr(0):'0'; count(el,n,el.getAttribute('data-fmt')==='abbr'?abbr:function(v){return v.toLocaleString('en-US')}); }); }
  var started=false; function go(){ if(started) return; started=true; run(); }
  // Live Roblox numbers (only when UNIVERSE_IDS is set on the server); otherwise the studio facts stay.
  fetch('/api/stats').then(function(r){return r.json()}).then(function(d){
    if(d&&d.ok){
      box.innerHTML='<div class="hstat"><b data-count="'+d.playing+'">0</b><span>Total CCU</span></div><div class="hstat"><b data-count="'+d.visits+'" data-fmt="abbr">0</b><span>Total Visits</span></div><div class="hstat"><b data-count="'+d.games+'">0</b><span>Experiences</span></div>';
    }
  }).catch(function(){}).then(function(){ setTimeout(go, reduce?0:900); });
})();


// Snowfall (skipped when the visitor prefers reduced motion)
(function(){
  if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  var c=document.createElement('canvas');c.id='snow';c.setAttribute('aria-hidden','true');document.body.appendChild(c);
  var x=c.getContext('2d'),W,H,D=Math.min(window.devicePixelRatio||1,2),F=[],N,run=true;
  function mk(init){return{x:Math.random()*W,y:init?Math.random()*H:-10,r:Math.random()*2.6+.8,v:Math.random()*.7+.35,s:Math.random()*6.283,w:Math.random()*.015+.004}}
  function size(){W=innerWidth;H=innerHeight;c.width=W*D;c.height=H*D;x.setTransform(D,0,0,D,0,0);N=Math.round(Math.min(110,W/12));while(F.length<N)F.push(mk(true));F.length=N}
  function tick(){
    if(!run)return;x.clearRect(0,0,W,H);x.fillStyle='#fff';
    for(var i=0;i<F.length;i++){var f=F[i];f.y+=f.v;f.s+=f.w;f.x+=Math.sin(f.s)*.4;
      if(f.y>H+5){F[i]=mk(false);continue}
      x.globalAlpha=Math.min(1,f.r/2.4)*.85;x.beginPath();x.arc(f.x,f.y,f.r,0,6.283);x.fill()}
    requestAnimationFrame(tick)}
  document.addEventListener('visibilitychange',function(){run=!document.hidden;if(run)requestAnimationFrame(tick)});
  addEventListener('resize',size);size();tick();
})();

// Live full-body avatars: ask RoProxy for each person's current render.
// If it fails, the saved picture stays.
(function(){
  var figs={};
  document.querySelectorAll('.mem').forEach(function(m){
    var a=m.querySelector('a[href*="roblox.com/users/"]'),id=a&&a.href.match(/users\/(\d+)/);
    if(id)figs[id[1]]={box:m.querySelector('.fig'),name:m.querySelector('.nm').textContent};
  });
  function load(ids,tries){
    if(!ids.length)return;
    fetch('https://thumbnails.roproxy.com/v1/users/avatar?userIds='+ids.join(',')+'&size=420x420&format=Png&isCircular=false')
      .then(function(r){return r.json()})
      .then(function(j){
        var waiting=[];
        (j.data||[]).forEach(function(d){
          var f=figs[d.targetId];if(!f)return;
          if(d.state==='Pending'){waiting.push(d.targetId);return}
          if(d.state!=='Completed'||!d.imageUrl)return;
          var img=new Image();img.alt=f.name+' avatar';
          img.onload=function(){f.box.textContent='';f.box.appendChild(img)};
          img.src=d.imageUrl;
        });
        if(waiting.length&&tries<3)setTimeout(function(){load(waiting,tries+1)},1500);
      })
      .catch(function(e){console.warn('Live avatars failed:',e.message)});
  }
  load(Object.keys(figs),0);
})();
