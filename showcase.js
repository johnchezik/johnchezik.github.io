/* One active film. All navigation also works in the self-contained review copy. */
(() => {
  'use strict';
  const $ = (q, root=document) => root.querySelector(q);
  const all = (q, root=document) => Array.from(root.querySelectorAll(q));
  const html = document.documentElement;
  const dark = matchMedia('(prefers-color-scheme: dark)');
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const useDataSaver = () => !!navigator.connection?.saveData;
  const small = () => innerWidth <= 860 || (innerWidth <= 960 && innerHeight <= 505) || useDataSaver() || /^(slow-)?2g$|^3g$/.test(navigator.connection?.effectiveType || '');
  const local = p => window.showcaseAsset ? window.showcaseAsset(p) : p;
  const frames=$('#slides'), viewer=$('#showcase'), dock=$('#dock'), tabs=all('.switch a');
  const filmSet=all('.stage').map((stage,i) => {
    const box=$('.media',stage), v=$('video',stage);
    return {stage,box,v,i,name:stage.dataset.name,device:stage.dataset.device,key:stage.id,family:stage.dataset.family,group:stage.dataset.group,link:all('a',dock)[i],
      play:$('.toggle',box),big:$('.expand',box),seek:$('input',box),clock:$('time',box),length:Number(v.dataset.len),
      story:document.getElementById(stage.id+'-story'),hold:false,started:false,finished:false,shown:false,token:0};
  });
  const tour=$('#tour'),zoom=$('#zoom');
  const androidDevice=navigator.userAgentData?.platform==='Android'||/Android/i.test(navigator.userAgent);
  const entry=filmSet.find(f=>f.key===(html.dataset.start||(androidDevice?'mailman-android':'mailman')))||filmSet[0];
  const starts=Object.fromEntries(tabs.map(t=>[t.dataset.group,filmSet.find(f=>f.group===t.dataset.group).i]));
  // For a product with two editions, the platform links follow that product.
  // Products available on only one platform use the destination's first film.
  function tabTarget(f,group){
    return filmSet.find(item=>item.group===group&&item.family===f.family)||filmSet[starts[group]];
  }
  let lastInTour=filmSet.length-1;
  $('.brand').href='#'+entry.key;
  let active=null,details=false,playingAll=false,autoTimer=0,expanded=null;
  const textButton=(b,name)=>{b.setAttribute('aria-label',name);b.title=name;};
  const clock=t=>'0:'+String(Math.floor(t)).padStart(2,'0');
  function theme(){
    const preference=html.dataset.theme;
    const night=preference?preference==='dark':dark.matches;
    html.dataset.tone=night?'dark':'light';
    $('#mode').setAttribute('aria-pressed',String(night));
    all('.art source[data-auto]').forEach(s=>s.media=night?s.dataset.shape||'all':'not all');
    if(details) shot(active);
  }
  $('#mode').onclick=()=>{
    html.dataset.theme=html.dataset.tone==='dark'?'light':'dark';
    try{localStorage.setItem('mode',html.dataset.theme);}catch(_){}
    theme();
  };
  dark.addEventListener('change',theme);
  function reflect(f){
    const status=f.finished?'replay':f.v.paused?'play':'pause';
    f.play.dataset.view=status;
    textButton(f.play,({replay:'Replay video',play:'Play video',pause:'Pause video'})[status]);
    const art=(f.finished || (!f.started && f.hold)) && expanded!==f;
    f.stage.classList.toggle('restored',art);f.box.classList.toggle('at-end',art);
    f.seek.style.setProperty('--played',(100*f.v.currentTime/f.length)+'%');
  }
  function time(f){
    const t=Math.max(0,Math.min(f.length,f.v.currentTime||0));
    f.seek.value=String(t); f.clock.textContent=clock(t);
    f.seek.setAttribute('aria-valuetext',clock(t)+' of '+clock(f.length));
    f.seek.style.setProperty('--played',(100*t/f.length)+'%');
  }
  function sequence(on){
    clearTimeout(autoTimer);playingAll=on;
    tour.setAttribute('aria-pressed',String(on));
    textButton(tour,on?'Stop the tour':'Play all eight films');
    $('span',tour).textContent=on?'Stop tour':'Play all';
  }
  function hold(f,manual=false){
    if(manual)f.hold=true;
    f.token++;f.v.pause();reflect(f);
  }
  function start(f,user=false){
    if(f!==active||details||document.hidden||(!user&&(f.hold||f.finished||(!f.shown&&expanded!==f))))return;
    if(user)f.hold=false;
    const v=f.v;
    if(!v.hasAttribute('src')||v.error){
      v.src=local(small()?v.dataset.small:v.dataset.wide);
    }
    if(f.finished||v.ended){v.currentTime=0;f.finished=false;}
    $('.msg',f.box).textContent='';
    v.muted=true;v.defaultMuted=true;f.started=true;
    const req=++f.token;
    const play=v.play();reflect(f);
    if(play)play.catch(err=>{
      if(req!==f.token||err.name==='AbortError')return;
      f.hold=true;f.started=v.currentTime>.001;
      if(v.error)$('.msg',f.box).textContent='Video unavailable. Press play to retry.';
      reflect(f);
    });
  }
  function toggle(f){
    if(f.v.paused||f.finished)start(f,true);
    else hold(f,true);
  }
  function queue(f){
    clearTimeout(autoTimer);
    if(!playingAll||active!==f||details||document.hidden||(!f.shown&&expanded!==f)||!f.finished)return;
    if(f.i===lastInTour){sequence(false);return;}
    autoTimer=setTimeout(()=>{
      if(active===f&&playingAll&&f.finished&&!details&&!document.hidden&&(f.shown||expanded===f))select(f.i+1,true);
    },expanded?650:1250);
  }
  function see(f){
    if(f!==active)return;
    if(details||document.hidden||(!f.shown&&expanded!==f)){
      if(!f.v.paused)hold(f);
    }else if(f.finished)queue(f);
    else if(!f.hold&&f.v.paused)start(f);
  }
  const watched='IntersectionObserver' in window ? new IntersectionObserver(records=>{
    records.forEach(r=>{
      const f=filmSet.find(item=>item.v===r.target);
      f.shown=r.isIntersecting&&r.intersectionRatio>.31;
      see(f);
    });
  },{threshold:[0,.31,.32,.6]}):null;
  document.addEventListener('visibilitychange',()=>see(active));
  still.addEventListener('change',()=>{if(still.matches){sequence(false);hold(active,true);}});
  function focusMode(f,on,changing=false){
    expanded=on?f:null;html.classList.toggle('focus',on);
    f.box.classList.toggle('wide',on);textButton(f.big,on?'Exit full screen':'Full screen');
    for(const n of [$('header'),$('.rail'),$('.copy',f.stage),$('.skip')])n.inert=on;
    reflect(f);
    if(!on&&!changing){
      const target=f.finished?f.play:f.big;
      target.focus({preventScroll:true});if(f.finished)queue(f);
    }
  }
  function restore(){
    if(!expanded)return;
    const f=expanded;
    if(document.fullscreenElement)document.exitFullscreen().catch(()=>{});
    else if(document.webkitFullscreenElement)document.webkitExitFullscreen();
    focusMode(f,false);
  }
  function enlarge(f){
    if(expanded){restore();return;}
    focusMode(f,true);
    f.big.focus({preventScroll:true});
    try{
      const req=frames.requestFullscreen?.({navigationUI:'hide'});
      if(req)req.catch(()=>{});
      else if(frames.webkitRequestFullscreen)frames.webkitRequestFullscreen();
    }catch(_){/* The in-window player stays open where full screen is unavailable. */}
  }
  for(const event of ['fullscreenchange','webkitfullscreenchange']){
    document.addEventListener(event,()=>{
      if(expanded&&!document.fullscreenElement&&!document.webkitFullscreenElement)focusMode(expanded,false);
    });
  }
  function release(f){
    watched?.unobserve(f.v);hold(f);f.shown=false;
    if(f.v.hasAttribute('src')){
      f.v.removeAttribute('src');f.v.load();
    }
    f.stage.classList.remove('ready','restored');
    f.box.classList.remove('at-end');f.started=false;f.finished=false;
    f.v.removeAttribute('poster');
  }
  function configure(f){
    const {v,seek}=f;
    f.play.onclick=()=>toggle(f);v.onclick=()=>toggle(f);
    f.big.onclick=()=>enlarge(f);
    v.addEventListener('play',()=>{
      if(active!==f||details){hold(f);return;}
      f.finished=false;f.started=true;reflect(f);
    });
    v.addEventListener('pause',()=>reflect(f));
    v.addEventListener('ended',()=>{
      if(active!==f||!v.ended)return;
      f.finished=true;time(f);reflect(f);queue(f);
    });
    v.addEventListener('error',()=>{
      if(active!==f||!v.hasAttribute('src'))return;
      f.hold=true;f.started=false;reflect(f);
      $('.msg',f.box).textContent='Video unavailable. Press play to retry.';
    });
    v.addEventListener('timeupdate',()=>time(f));
    seek.addEventListener('input',()=>{
      if(!Number.isFinite(v.duration))return;
      f.finished=false;v.currentTime=Number(seek.value);reflect(f);time(f);
    });
    f.link.onclick=e=>{if(plain(e)){e.preventDefault();select(f.i);}};
    $('.more',f.stage).onclick=e=>{
      if(!plain(e))return;
      e.preventDefault();sequence(false);
      history.pushState({opened:true},'','#'+f.story.id);render(f,true,true);
    };
    $('.back',f.story).onclick=e=>{
      if(!plain(e))return;
      e.preventDefault();
      if(history.state?.opened)history.back();
      else select(f.i);
    };
    const sel=$('select',f.story);
    sel.onchange=()=>shot(f,true);
    $('.pick .prev',f.story).onclick=()=>turn(-1);
    $('.pick .next',f.story).onclick=()=>turn(1);
    $('.shot',f.story).onclick=()=>{zoom.showModal();shot(f);};
    swipe($('.shot',f.story),turn);
  }
  // Animate only the layers that change. The header, scroll container and arrows
  // stay live, even when someone clicks again before a transition has finished.
  let finishSwap=null,photoRequest=0,filmOffset=0;
  const motion=()=>!still.matches&&!document.hidden&&typeof viewer.animate==='function';
  const appear=(el,ms)=>el.animate([{opacity:0},{opacity:1}],{duration:ms,easing:'ease-out'});
  // Keep the outgoing layer transparent until both animations finish.
  const vanish=(el,ms)=>el.animate([{opacity:1},{opacity:0}],{duration:ms,easing:'ease-in-out',fill:'forwards'});
  function dissolve(from,to,rect,cleanup){
    from.classList.add('departing');
    from.inert=true;
    if(rect){
      // A scrolled gallery retains its on-screen position while the film returns.
      from.style.top=rect.top+'px';
      from.style.left=rect.left+'px';
      from.style.width=rect.width+'px';
      from.hidden=false;
    }
    const incoming=rect?appear(to,285):null;
    const outgoing=vanish(from,rect?230:285);
    const finish=()=>{
      if(finishSwap!==finish)return;
      finishSwap=null;
      outgoing.cancel();
      incoming?.cancel();
      if(rect){
        from.hidden=true;
        from.style.top=from.style.left=from.style.width='';
      }
      from.classList.remove('departing');
      from.inert=false;
      cleanup?.();
    };
    finishSwap=finish;
    (incoming||outgoing).onfinish=finish;
  }
  function turn(delta){
    const sel=$('select',active.story);
    sel.selectedIndex=(sel.selectedIndex+delta+sel.length)%sel.length;shot(active,true);
  }
  function shot(f,animate=false){
    const root=f.story,sel=$('select',root),it=sel.selectedOptions[0].dataset,night=html.dataset.tone==='dark';
    const alt=it.label+' · '+it.kind;
    const index=sel.selectedIndex,tag=(index+1)+' / '+sel.length;
    const im=$('.shot img',root),large=$('img',zoom),caption=$('.caption',root);
    const id=++photoRequest,full=night?it.fullDark:it.full;
    const src=local(innerWidth<540&&devicePixelRatio<2.8?(night?it.dim:it.thumb):full);
    const largeSrc=zoom.open?local(full):null;
    const current=()=>id===photoRequest&&details&&active===f;
    const picture=(img,path)=>{
      const change=img.getAttribute('src')!==path;
      if(change&&animate&&motion()&&img.complete&&img.naturalWidth){
        // Reuse the decoded bitmap. Keep one old frame at most, including in zoom.
        $('.outgoing',img.parentElement)?.remove();
        const prev=img.cloneNode(false);
        prev.classList.add('outgoing');
        prev.setAttribute('aria-hidden','true');
        img.after(prev);
        const leave=vanish(prev,195);
        leave.onfinish=leave.oncancel=()=>prev.remove();
        appear(img,215);
      }
      img.alt=alt;
      img.classList.toggle('email-example',it.shot==='ma-template-preview');
      if(change)img.src=path;
    };
    const show=()=>{
      if(!current())return;
      picture(im,src);
      all(':scope > div',caption).forEach((el,i)=>el.setAttribute('aria-hidden',String(i!==index)));
      $('.chooser span',root).textContent=tag;
      if(zoom.open&&largeSrc){
        picture(large,largeSrc);
        $('span',zoom).textContent=it.label+' · '+tag;
        if(animate&&motion())appear($('span',zoom),195);
      }
    };
    if(!animate){show();return;}
    // Keep the previous image and its caption together until the next image is ready.
    // A slow response must never override a newer selection.
    const next=new Image();
    if(next.decode){
      next.src=largeSrc||src;
      next.decode().then(show,show);
    }else{
      next.onload=next.onerror=show;
      next.src=largeSrc||src;
    }
  }
  $('.prev',zoom).onclick=()=>turn(-1);$('.next',zoom).onclick=()=>turn(1);
  $('.close',zoom).onclick=()=>zoom.close();
  function plain(e){return !e.metaKey&&!e.ctrlKey&&!e.shiftKey&&!e.altKey&&e.button===0;}
  function render(f,story=false,user=false){
    finishSwap?.();
    ++photoRequest;
    const old=active,returning=details&&!story;
    const nextWide=!!expanded&&playingAll&&!story&&old!==f;
    const animate=old&&!expanded&&!zoom.open&&motion();
    const pageChange=animate&&(details!==story||(details&&old!==f));
    const filmChange=animate&&!details&&!story&&old!==f;
    const from=pageChange?(details?old.story:viewer):null;
    const rect=from?.getBoundingClientRect();
    if(nextWide)focusMode(expanded,false,true);
    else if(expanded)restore();
    if(zoom.open)zoom.close();
    if(old&&old!==f){
      old.story.hidden=true;
      if(filmChange){
        watched?.unobserve(old.v);
        hold(old);
        old.shown=false;
      }else release(old);
    }
    // WebKit can pin a short page to its bottom when content grows.
    const offset=returning?filmOffset:window.scrollY;
    if(story&&!details)filmOffset=offset;
    details=story;active=f;
    viewer.hidden=story;f.story.hidden=!story;
    dock.dataset.view=f.group;
    for(const a of tabs){
      a.setAttribute('href','#'+tabTarget(f,a.dataset.group).key);
      if(a.dataset.group===f.group)a.setAttribute('aria-current','true');else a.removeAttribute('aria-current');
    }
    for(const item of filmSet){
      item.link.hidden=item.group!==f.group;
      if(item===f)item.link.setAttribute('aria-current','page');
      else item.link.removeAttribute('aria-current');
      item.stage.classList.toggle('ready',item===f);
    }
    document.title=f.name+' for '+f.device+(story?' · Learn more':'')+' · chezik.com';
    if(story){
      hold(f);shot(f);
      if(user)$('h2',f.story).focus({preventScroll:true});
    }else{
      if(old!==f||!f.v.hasAttribute('poster')){
        f.v.poster=local(f.v.dataset.posterWide);
        f.hold=(still.matches||useDataSaver())&&!playingAll;
        f.shown=!watched;
        watched?.observe(f.v);
      }
      reflect(f);
      if(nextWide){
        focusMode(f,true);
        f.big.focus({preventScroll:true});
      }
      if(returning&&user)$('.more',f.box).focus({preventScroll:true});
      if(user&&!returning&&!f.hold){start(f,true);}
      else if(f.shown)see(f);
      $('#announce').textContent=f.name+' for '+f.device+', '+(f.i+1)+' of '+filmSet.length+'.';
    }
    if(pageChange)dissolve(from,story?f.story:viewer,rect);
    if(old&&(returning||story||offset)&&window.scrollY!==offset){
      document.scrollingElement.scrollTop=offset;
    }
    if(filmChange){
      dissolve(old.stage,f.stage,null,()=>release(old));
      if(old.group!==f.group)appear(dock,235);
    }
  }
  function select(index,automatic=false){
    const f=filmSet[(index+filmSet.length)%filmSet.length];
    if(!automatic)sequence(false);
    if(location.hash!=='#'+f.key)history[automatic?'replaceState':'pushState']({},'','#'+f.key);
    if(f===active&&!details){
      if(f.finished||f.v.paused)start(f,true);
      return;
    }
    render(f,false,true);
  }
  // Preserve old bookmarks, including both earlier names of the Mac games.
  const legacy=new Map([
    ['promail','mailman'],['barrack','barrack-nova'],['jezzball','corral'],
    ['classic-jazz-ball','corral-classic'],['collection','mailman'],['apps','mailman']
  ]);
  function route(){
    const hash=location.hash.slice(1);
    if(hash==='main'&&active)return;
    const id=legacy.get(hash)||hash;
    if(hash!==id)history.replaceState(history.state,'','#'+id);
    sequence(false);
    const item=filmSet.find(x=>x.key===id||x.story.id===id)||entry;
    render(item,item.story.id===id,!!active);
  }
  function swipe(el,action){
    let pt=null,block=false;
    el.addEventListener('touchstart',ev=>{
      block=false;
      pt=!expanded&&ev.touches.length===1&&!ev.target.closest('.controls')?ev.touches[0]:null;
    },{passive:true});
    el.addEventListener('touchend',ev=>{
      if(!pt||ev.touches.length)return;
      const t=ev.changedTouches[0],x=t.clientX-pt.clientX,y=t.clientY-pt.clientY;pt=null;
      if(Math.abs(x)>46&&Math.abs(x)>1.5*Math.abs(y)){block=true;action(x<0?1:-1);}
    },{passive:true});
    el.addEventListener('click',ev=>{if(block&&ev.detail){ev.preventDefault();ev.stopPropagation();block=false;}},true);
  }
  const step=delta=>select(active.i+delta);
  swipe($('#slides'),step);swipe($('img',zoom),turn);
  // A card in the overview opens that product's film, in the visitor's own edition when there are two.
  for(const card of all('#everything .tile'))card.onclick=e=>{
    if(!plain(e))return;
    e.preventDefault();
    const family=filmSet.filter(f=>f.family===card.dataset.family);
    const f=(androidDevice&&family.find(item=>item.group==='android'))||family[0];
    // After select(): rendering a film keeps the current scroll position, which would stop the scroll.
    select(f.i);
    scrollTo({top:0,behavior:still.matches?'auto':'smooth'});
  };
  $('#prev').onclick=()=>step(-1);
  $('#next').onclick=()=>step(1);
  for(const t of tabs)t.onclick=e=>{
    if(!plain(e))return;
    e.preventDefault();select(tabTarget(active,t.dataset.group).i);
  };
  $('.brand').onclick=e=>{if(plain(e)){e.preventDefault();select(entry.i);}};
  tour.onclick=()=>{
    if(playingAll){sequence(false);hold(active,true);return;}
    sequence(true);
    const first=starts[active.group];
    lastInTour=(first+filmSet.length-1)%filmSet.length;
    if(active.i!==first||details)select(first,true);
    else{if(active.v.readyState)active.v.currentTime=0;start(active,true);}
  };
  document.addEventListener('keydown',e=>{
    if(e.ctrlKey||e.altKey||e.metaKey||(e.target.matches('input,select,textarea')&&!(e.key==='Escape'&&expanded)))return;
    if(e.key==='Escape'){
      if(zoom.open)return;
      if(expanded)restore();else if(details)$('.back',active.story).click();else if(playingAll)sequence(false);
      return;
    }
    if(e.key==='ArrowRight'||e.key==='ArrowLeft'){
      const d=e.key==='ArrowRight'?1:-1;
      if(details)turn(d);
      else if(expanded&&Number.isFinite(active.v.duration))active.v.currentTime=Math.max(0,Math.min(active.v.duration,active.v.currentTime+5*d));
      else step(d);
      e.preventDefault();
    }
    if(e.code==='Space'&&!details&&!e.target.closest('button,a')){e.preventDefault();toggle(active);}
  });
  filmSet.forEach(configure);
  if('scrollRestoration' in history)history.scrollRestoration='manual';
  window.addEventListener('hashchange',route);
  theme();route();
})();
