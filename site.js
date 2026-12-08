(() => {
  const body = document.body;
  const base = new URL(body.dataset.siteRoot,location.href);
  const bench = document.querySelector('.bench');
  const viewport = bench.querySelector('.bench-window');
  const scenes = [...bench.querySelectorAll('[data-scene-view]')];
  const pane=document.getElementById('info-pane'),paneScroll=pane.querySelector('.pane-scroll');
  const rail=pane.querySelector('.bench-rail'),cv=document.querySelector('#cv-sheet');
  const rails=[...rail.querySelectorAll('[data-rail-view]')];
  const hidePane=pane.querySelector('[data-hide-pane]'),showPane=document.querySelector('[data-show-pane]'),expand=pane.querySelector('[data-expand]');
  let paneShown=true,fullPane=false,lastPaneKey='';
  const stationKeys = rails.map(section=>section.dataset.railView);
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const reader = document.getElementById('reader');
  const content = reader.querySelector('.reader-body');
  const zoom = document.querySelector('.zoom');
  const work = document.getElementById('work-sheet');
  const filters = [...work.querySelectorAll('[data-filter]')];
  const rows = [...work.querySelectorAll('[data-fields]')];
  const themeSwitch = document.querySelector('[data-theme-toggle]');
  const windowControls = themeSwitch.parentElement;
  const themeDock = document.querySelector('[data-theme-dock]');
  const currentTheme = () => document.documentElement.dataset.theme || 'light';
  const drawing=bench.querySelector('[data-scene-view="drawing"]');
  const bookTools=bench.querySelector('[data-book-controls]');
  const pages=JSON.parse(bookTools.dataset.pages);

  let displayedStation = bench.dataset.view;
  let travelImage;
  let mounted = body.dataset.start;
  let activeFigure = 0;
  let opener;
  let state;

  function readState() {
    const url = new URL(location.href);
    const hash = url.hash.slice(1);
    const p = hash.includes('=') ? new URLSearchParams(hash) : url.searchParams;
    const entry = p.get('entry');
    const station = p.get('station');
    const leaf=pages.findIndex(page=>page.slug===p.get('leaf'));
    const anchor = p.get('section') || (hash==='cv-sheet'?'cv':hash==='work-sheet'?'work':'');
    return {
      entry:entry && document.getElementById('view-'+entry) ? entry : body.dataset.start,
      open:p.has('open')?p.get('open')==='1':body.dataset.entryPage==='true',
      plate:Number(p.get('plate'))||0,
      bookPage:leaf<0?Number(body.dataset.startBook)||0:leaf,
      station:stationKeys.includes(station)?station:body.dataset.startStation,
      field:filters.some(a=>a.dataset.filter===p.get('field'))?p.get('field'):'all',
      section:['cv','work'].includes(anchor)?anchor:anchor==='bench'?'':body.dataset.entryPage!=='true'&&['cv','work'].includes(body.dataset.startTab)?body.dataset.startTab:'',
    };
  }

  function current(a,value,kind='true'){
    if(value) a.setAttribute('aria-current',kind);
    else a.removeAttribute('aria-current');
  }

  function alignSection(section,focus){
    const target = document.getElementById(section+'-sheet');
    if(!target) return;
    if(focus) target.querySelector('h2').focus({preventScroll:true});
    paneScroll.scrollTop=0;
  }

  function render(){
    const scene=state.open?state.station:state.section==='cv'?'cv':state.section==='work'?'computer':state.station;
    displayStation(scene);
    updateBook();
    for(const a of filters) current(a,a.dataset.filter===state.field);
    work.dataset.field=state.field;
    for(const row of rows) row.hidden=state.field!=='all' && !row.dataset.fields.split(' ').includes(state.field);
    if(mounted!==state.entry){
      const template=document.getElementById('view-'+state.entry);
      content.replaceChildren(template.content.cloneNode(true));
      mounted=state.entry;activeFigure=0;
    }
    const mode=state.open?'record':state.section||'intro';
    const key=mode+':'+state.station+(state.open?':'+state.entry:'');
    if(lastPaneKey!==key){paneScroll.scrollTop=0;fullPane=false;markObject(null);}
    lastPaneKey=key;
    pane.hidden=!paneShown;showPane.hidden=paneShown;
    const controls=paneShown?windowControls:themeDock;
    if(themeSwitch.parentElement!==controls)controls.prepend(themeSwitch);
    cv.hidden=mode!=='cv';work.hidden=mode!=='work';reader.hidden=mode!=='record';rail.hidden=mode!=='intro';
    pane.querySelector('[data-reader-close]').hidden=mode!=='record';
    for(const link of pane.querySelectorAll('.pane-navigation a')){
      const here=link.hasAttribute('data-desk-home') ? mode==='intro' && state.station==='overview' : link.dataset.jump===mode;
      current(link,here,'page');
      if(link.hasAttribute('data-desk-home'))link.textContent=here?'Bench':'Whole bench';
    }
    body.dataset.pane=mode;body.dataset.paneShown=String(paneShown);body.dataset.expanded=String(fullPane);
    expand.setAttribute('aria-pressed',String(fullPane));expand.setAttribute('aria-label',fullPane?'Reduce information panel':'Expand information panel');
    body.dataset.reading=String(state.open);
    if(state.open&&content.querySelector('.orbit')&&!content.querySelector('.orbit').dataset.bound)bindOrbit();
    if(state.open&&activeFigure!==state.plate)chooseFigure(state.plate);
    if(state.station==='computer')projectScreen();
    let heading;
    if(state.open) heading=content.querySelector('.record-title');
    else if(state.section) heading=document.getElementById(state.section+'-title');
    else if(state.station!=='overview') heading=rail.querySelector('[data-rail-view="'+state.station+'"] h2');
    document.title=(heading?heading.textContent+' — ':'')+body.dataset.name+' · '+body.dataset.portfolio;

  }

  function navigate(change,{replace=false,fromCatalog=false,keepPane=false}={}){
    const next={...state,...change}, url=new URL(location.href), hash=new URLSearchParams();
    for(const key of ['view','entry','open','section','plate','field','station','leaf']) url.searchParams.delete(key);
    hash.set('section',next.section||'bench');
    if(next.station!=='overview'||body.dataset.startStation!=='overview') hash.set('station',next.station);
    if(next.field!=='all') hash.set('field',next.field);
    if(next.bookPage||Number(body.dataset.startBook))hash.set('leaf',pages[next.bookPage].slug);
    if(next.open){hash.set('entry',next.entry);hash.set('open','1');if(next.plate)hash.set('plate',String(next.plate));}
    else if(body.dataset.entryPage==='true') hash.set('open','0');
    url.hash=hash.toString();
    const session={fromCatalog};
    // Keeping the pathname fixed also preserves navigation in a downloaded folder.
    try{
      if(replace) history.replaceState(session,'',url);
      else if(url.href!==location.href) history.pushState(session,'',url);
    }catch{
      const fallback=new URL(location.href);fallback.hash=hash.toString();
      if(replace) location.replace(fallback);else location.assign(fallback);
    }
    if(!keepPane)paneShown=true;
    state=next;render();
  }

  function openEntry(a){
    const wasOpen=state.open;
    if(!wasOpen) opener=a;
    const id=a.dataset.entry;
    const station=a.hasAttribute('data-drawer-entry')?'overview':a.closest('[data-scene-view]')?.dataset.sceneView || a.closest('[data-rail-view]')?.dataset.railView || (['c1qbp','elongin-docking','histone-review'].includes(id)?'science':id==='kapoor-identity'?'drawing':'computer');
    const plate=a.hasAttribute('data-logo-plate')&&state.field==='art'?a.dataset.logoPlate:a.dataset.figure;
    navigate({entry:id,station,plate:Number(plate)||0,open:true},{replace:wasOpen,fromCatalog:wasOpen?Boolean(history.state?.fromCatalog):true});
    paneScroll.scrollTop=0;
    content.querySelector('.record-title').focus({preventScroll:true});
  }
  function restoreFocus(){
    if(opener?.isConnected && !opener.closest('[hidden]')) opener.focus({preventScroll:true});
    else if(state.section) alignSection(state.section,true);
    else pane.querySelector('[data-desk-home]').focus({preventScroll:true});
  }
  function closeReader(){
    if(history.state?.fromCatalog){history.back();return;}
    navigate({open:false},{replace:true});restoreFocus();
  }
  function projectScreen(){
    const desktop=bench.querySelector('[data-screen]');
    const frame=desktop.closest('figure'),width=frame.clientWidth,height=frame.clientHeight;
    if(!width||!height) return;
    const [[x0,y0],[x1,y1],[x2,y2],[x3,y3]]=JSON.parse(desktop.dataset.corners).map(([x,y])=>[x*width,y*height]);
    // Perspective mapping of a flat desktop onto the four photographed screen corners.
    const dx1=x1-x2,dx2=x3-x2,dy1=y1-y2,dy2=y3-y2;
    const crossX=x0-x1+x2-x3,crossY=y0-y1+y2-y3,den=dx1*dy2-dx2*dy1;
    if(Math.abs(den)<1e-5)return;
    const g=(crossX*dy2-dx2*crossY)/den,h=(dx1*crossY-crossX*dy1)/den;
    const w=desktop.offsetWidth,k=desktop.offsetHeight;
    const matrix=[(x1-x0+g*x1)/w,(y1-y0+g*y1)/w,0,g/w,(x3-x0+h*x3)/k,(y3-y0+h*y3)/k,0,h/k,0,0,1,0,x0,y0,0,1];
    desktop.style.transform='matrix3d('+matrix.join(',')+')';desktop.dataset.projected='true';
  }

  function displayStation(next){
    const previous=scenes.find(f=>f.dataset.sceneView===displayedStation);
    const incoming=scenes.find(f=>f.dataset.sceneView===next);
    const moving=displayedStation!==next && !modelAPI && !reduced.matches && !document.hidden;
    if(moving && previous){
      travelImage?.remove();
      const im=previous.querySelector('.scene-image');
      if(im.complete && im.naturalWidth){
        const ghost=new Image();ghost.alt='';ghost.className='scene-travel';ghost.src=im.currentSrc||im.src;
        const ref=previous.querySelector('.pin[data-station="'+next+'"]');
        if(ref)ghost.style.transformOrigin=getComputedStyle(ref).left+' '+getComputedStyle(ref).top;
        viewport.append(ghost);travelImage=ghost;
        const motion=ghost.animate([{opacity:1,transform:'scale(1)'},{opacity:0,transform:next==='overview'?'scale(.93)':'scale(1.25)'}],{duration:380,easing:'cubic-bezier(.23,.62,.34,1)',fill:'both'});
        motion.finished.then(()=>ghost.remove(),()=>ghost.remove());
      }
    }
    displayedStation=next;bench.dataset.view=next;
    for(const frame of scenes)frame.hidden=frame!==incoming;
    for(const rail of rails)rail.hidden=rail.dataset.railView!==next;
    const caption=bench.querySelector('[data-bench-caption]');
    caption.textContent=next==='overview'?caption.dataset.home:next==='cv'?'CV folder':rail.querySelector('[data-rail-view="'+next+'"] h2').textContent;
    if(next==='computer')projectScreen();
    placeLiveCanvas(next,incoming);
    orbitButton.hidden=next!=='overview'||!body.dataset.hasModel||!modelBox.hidden;
    if(next==='drawing'&&!state.open&&body.dataset.hasModel&&!navigator.connection?.saveData)loadModelCode().catch(()=>{});
  }
  const desktopBounds=()=>{if(displayedStation==='computer')projectScreen()};
  if(window.ResizeObserver)new ResizeObserver(desktopBounds).observe(viewport);
  else window.addEventListener('resize',desktopBounds);
  for(const frame of scenes)frame.querySelector('.scene-image').addEventListener('load',desktopBounds);

  function goStation(a){
    const next=a.dataset.station;
    if(!stationKeys.includes(next))return;
    const homeTrigger=a.hasAttribute('data-desk-home');
    navigate({station:next,section:'',open:false});
    if(homeTrigger)paneScroll.scrollTop=0;
    const heading=rail.querySelector('[data-rail-view="'+next+'"] h2');
    heading.tabIndex=-1;heading.focus({preventScroll:true});

    const status=document.querySelector('[data-announcement]');status.textContent=heading.textContent;
  }

  const modelBox=bench.querySelector('[data-model]'),orbitButton=bench.querySelector('[data-orbit]');
  const modelControls=bench.querySelector('[data-model-controls]');
  const modelStatus=modelControls.querySelector('[data-model-status]');
  const modelButtons=[...modelControls.querySelectorAll('[data-model-action]')];
  const physicalPaths=[...bench.querySelectorAll('[data-bench-action]')];
  const contentsNav=modelControls.querySelector('[data-drawer-pieces]');
  const drawerLinks=[...contentsNav.querySelectorAll('[data-drawer-entry]')];
  const canvas=modelBox.querySelector('canvas');
  const overview=scenes.find(frame=>frame.dataset.sceneView==='overview');
  const portrait=matchMedia('(max-width:47.99rem) and (max-aspect-ratio:7/5)');
  const originalObjects=()=>({lamp:true,drawer:false,drawers:[false,false,false],centrifuge:false});
  let objectState=originalObjects(),modelSession=0,modelAPI,modelLoading,paneBeforeOrbit=true;
  let bootBookPage=null,liveBookPage=0,bookUnavailable=false;
  let pendingActions=[],turnX=0,turnY=0,dragStart=null,suppressClick=false,returnFocus=null;
  function updateBook(){
    const index=state.bookPage,page=pages[index];
    const poster=pages[bootBookPage??index];
    const pic=drawing.querySelector('picture');
    if(pic.dataset.poster!==poster.slug){
      const src=body.dataset.siteRoot+'media/bench-'+poster.poster;
      pic.querySelector('source').srcset=src+'-dark.webp';
      const img=pic.querySelector('img');img.src=src+'.webp';img.alt=poster.alt;
      pic.dataset.poster=poster.slug;
    }
    if(modelAPI&&liveBookPage!==index){modelAPI.setBookPage(index);liveBookPage=index;}
    if(bookTools.dataset.page===String(index))return;
    bookTools.dataset.page=String(index);
    bookTools.querySelector('b').textContent=page.name;
    bookTools.querySelector('small').textContent=(index+1)+' / '+pages.length;
    for(const link of bench.querySelectorAll('[data-book-step]')){
      const target=pages[index+Number(link.dataset.bookStep)];
      if(target)link.setAttribute('href',target.url);else link.removeAttribute('href');
      link.setAttribute('aria-disabled',String(!target));
    }
    const pin=drawing.querySelector('[data-book-entry]');
    pin.dataset.entry=page.art;pin.dataset.figure=String(page.plate);
    pin.setAttribute('href',page.project);pin.querySelector('.pin-name').textContent=page.name;
  }
  function turnPage(delta){
    const index=state.bookPage+delta;
    if(displayedStation!=='drawing'||!pages[index])return;
    if(!bookUnavailable)startModel('book');
    navigate({bookPage:index},{replace:true,keepPane:true,fromCatalog:Boolean(history.state?.fromCatalog)});
  }
  const pageEdges=drawing.querySelector('.paper-edges');
  let touchLeaf=null,lastSwipe=0;
  pageEdges.addEventListener('pointerdown',e=>{
    if(e.isPrimary&&e.button===0)touchLeaf={id:e.pointerId,x:e.clientX,y:e.clientY};
  });
  pageEdges.addEventListener('pointercancel',()=>{touchLeaf=null;});
  window.addEventListener('pointerup',e=>{
    if(!touchLeaf||touchLeaf.id!==e.pointerId)return;
    const dx=e.clientX-touchLeaf.x,dy=e.clientY-touchLeaf.y;
    touchLeaf=null;
    if(Math.abs(dx)<30||Math.abs(dx)<Math.abs(dy)*1.25)return;
    lastSwipe=performance.now();turnPage(dx<0?1:-1);
  });
  function showTheme(){
    const dark=currentTheme()==='dark';
    for(const source of bench.querySelectorAll('[data-dark-poster]')){
      source.media=dark?source.dataset.darkPoster:'not all';
    }
    travelImage?.remove();
    themeSwitch.setAttribute('aria-pressed',String(dark));
    themeSwitch.title=dark?'Switch to light mode':'Switch to dark mode';
    modelAPI?.setTheme(currentTheme());
  }
  if(window.workbenchAppearance){
    showTheme();
    themeSwitch.hidden=false;
    themeSwitch.addEventListener('click',()=>window.workbenchAppearance.toggle());
    window.addEventListener('studio-theme-change',showTheme);
  }
  function currentModelView(){
    if(displayedStation!=='overview')return displayedStation;
    if(modelBox.dataset.presentation==='full')return 'full';
    return portrait.matches?'mobile':'wide';
  }

  function script(name){
    return new Promise((ok,no)=>{
      const tag=document.createElement('script');
      tag.src=new URL(name,base);tag.onload=ok;tag.onerror=()=>{tag.remove();no(new Error(name))};document.head.append(tag);
    });
  }
  function loadModelCode(){
    if(!modelLoading) modelLoading=Promise.all([window.workbenchBytes||script('bench-shape.js'),window.createBenchOrbit||script('bench-orbit.js')]).catch(error=>{modelLoading=null;throw error;});
    return modelLoading;
  }
  function objectChange(next){
    objectState={...next};
    for(const button of modelButtons)button.setAttribute('aria-pressed',String(next[button.dataset.modelAction]));
    const drawers=next.drawers||[next.drawer,false,false];
    for(const [i,link] of drawerLinks.entries())link.hidden=!drawers[i];
    contentsNav.hidden=!drawers.some(Boolean);
    const pressed={...next,'drawer-middle':drawers[1],'drawer-bottom':drawers[2]};
    for(const path of physicalPaths)path.setAttribute('aria-pressed',String(pressed[path.dataset.benchAction]));
    const messages={lamp:next.lamp?'Desk lamp on.':'Desk lamp off.',
      drawer:drawers[0]?'Top drawer open.':'Top drawer closed.',
      'drawer-middle':drawers[1]?'Middle drawer open.':'Middle drawer closed.',
      'drawer-bottom':drawers[2]?'Bottom drawer open.':'Bottom drawer closed.',
      centrifuge:next.centrifuge?'Centrifuge lid open.':'Centrifuge lid closed.'};
    modelStatus.textContent=messages[next.target]||modelStatus.dataset.drag;
  }
  function queueTurn(dx,dy){
    if(modelAPI)modelAPI.orbitByDrag(dx,dy);
    else{turnX+=dx;turnY+=dy;}
  }
  // Once the visitor uses the bench, its close-ups share the very same scene.
  // The station's links stay above the canvas and its picture supplies the layout.
  function placeLiveCanvas(view,frame){
    const home=view==='overview';
    if(!modelAPI&&bootBookPage===null)return;
    const parent=home?modelBox:frame;
    const moved=canvas.parentElement!==parent;
    canvas.classList.toggle('station-model',!home);
    canvas.toggleAttribute('data-starting',!modelAPI);
    canvas.tabIndex=home?0:-1;
    if(home){
      if(moved)modelBox.append(canvas);
      canvas.removeAttribute('aria-hidden');
      if(!modelBox.dataset.presentation)modelBox.dataset.presentation='inline';
      if(modelAPI)modelBox.dataset.ready='true';
      bench.dataset.manipulating=modelBox.dataset.presentation;
      if(moved&&modelAPI)modelStatus.textContent=modelStatus.dataset.drag;
    }else{
      if(moved)frame.querySelector('picture').after(canvas);
      canvas.setAttribute('aria-hidden','true');
      delete modelBox.dataset.presentation;
      delete modelBox.dataset.ready;
      delete bench.dataset.manipulating;
    }
    modelBox.hidden=!home;
    modelControls.hidden=!home;
    overview.inert=home&&Boolean(modelAPI);
    if(moved)modelAPI?.resetView();
  }
  function closeModel({reset=false}={}){
    modelSession++;modelAPI?.close();modelAPI=null;bootBookPage=null;
    modelBox.append(canvas);canvas.classList.remove('station-model');canvas.removeAttribute('data-starting');
    if(reset)objectChange(originalObjects());
    modelBox.hidden=true;modelControls.hidden=true;delete modelBox.dataset.ready;delete modelBox.dataset.presentation;
    delete bench.dataset.manipulating;
    for(const button of modelButtons)button.disabled=true;
    pendingActions=[];turnX=0;turnY=0;dragStart=null;
    overview.inert=false;
  }
  function finishModel(){
    const focus=returnFocus;
    if(modelBox.dataset.presentation==='full')paneShown=paneBeforeOrbit;
    closeModel({reset:true});render();
    (focus?.isConnected && focus.getClientRects().length?focus:orbitButton).focus({preventScroll:true});
  }
  async function startModel(presentation='full',action=null,trigger=null){
    const book=presentation==='book';
    if(!body.dataset.hasModel||bench.dataset.view!==(book?'drawing':'overview'))return;
    if(action){if(modelAPI)modelAPI.toggle(action);else pendingActions.push(action);}
    if(modelAPI||bootBookPage!==null)return;
    const session=++modelSession;
    const initialPage=state.bookPage;
    bootBookPage=initialPage;
    paneBeforeOrbit=paneShown;
    returnFocus=trigger||orbitButton;
    if(!book)modelBox.dataset.presentation=presentation;
    if(presentation==='full')paneShown=false;
    modelStatus.textContent=modelStatus.dataset.loading;
    if(book)placeLiveCanvas('drawing',drawing);else render();
    try{
      await loadModelCode();
      if(session!==modelSession)return;
      const options={theme:currentTheme(),state:objectState,bookPage:initialPage,getFraming:currentModelView,onEntry:id=>{
        const link=drawerLinks.find(link=>link.dataset.entry===id&&!link.hidden);
        if(link)openEntry(link);
      }};
      const api=await window.createBenchOrbit(canvas,window.workbenchBytes,station=>{
        if(station==='cv'){navigate({open:false,section:'cv'});alignSection('cv',true);}
        else{
          const link=rail.querySelector('[data-rail-view="overview"] [data-station="'+station+'"]');
          if(link)goStation(link);
        }
      },next=>{if(session===modelSession)objectChange(next);},options);
      if(session!==modelSession){api.close();return;}
      modelAPI=api;liveBookPage=initialPage;bootBookPage=null;
      if(options.theme!==currentTheme())api.setTheme(currentTheme());
      if(turnX||turnY)api.orbitByDrag(turnX,turnY);
      turnX=0;turnY=0;modelStatus.textContent=modelStatus.dataset.drag;
      for(const name of pendingActions)api.toggle(name);
      pendingActions=[];
      placeLiveCanvas(displayedStation,scenes.find(frame=>frame.dataset.sceneView===displayedStation));
      updateBook();
      for(const button of modelButtons)button.disabled=false;
      if(!book&&displayedStation==='overview'&&!dragStart&&!modelControls.contains(document.activeElement))canvas.focus({preventScroll:true});
    }catch{
      if(session!==modelSession)return;
      if(book){bookUnavailable=true;closeModel();render();return;}
      finishModel();
      const caption=bench.querySelector('[data-bench-caption]');caption.textContent=orbitButton.dataset.error;
      document.querySelector('[data-announcement]').textContent=caption.textContent;
    }
  }
  function useObject(target){
    startModel('inline',target.dataset.benchAction,target);
  }
  for(const path of physicalPaths){
    path.addEventListener('click',()=>useObject(path));
    path.addEventListener('keydown',event=>{
      if(event.key==='Enter'||event.key===' '){event.preventDefault();if(!event.repeat)useObject(path);}
    });
  }
  const benchKeys={l:'lamp','1':'drawer','2':'drawer-middle','3':'drawer-bottom',c:'centrifuge'};
  canvas.addEventListener('keydown',event=>{
    if(event.repeat||event.altKey||event.shiftKey||event.ctrlKey||event.metaKey)return;
    const action=benchKeys[event.key.toLowerCase()];
    if(action&&modelAPI){event.preventDefault();modelAPI.toggle(action);}
  });
  for(const button of modelButtons)button.addEventListener('click',()=>modelAPI?.toggle(button.dataset.modelAction));
  orbitButton.addEventListener('click',()=>startModel('full',null,orbitButton));
  modelControls.querySelector('[data-end-model]').addEventListener('click',finishModel);

  // Retain the initial drag even if the model starts after the finger has lifted.
  viewport.addEventListener('pointerdown',event=>{
    suppressClick=false;
    if(!body.dataset.hasModel||!modelBox.hidden||displayedStation!=='overview'||!event.isPrimary||event.button!==0)return;
    dragStart={id:event.pointerId,x:event.clientX,y:event.clientY,startX:event.clientX,startY:event.clientY,active:false};
  });
  viewport.addEventListener('pointermove',event=>{
    const drag=dragStart;
    if(!drag||drag.id!==event.pointerId)return;
    if(!drag.active){
      if(Math.hypot(event.clientX-drag.startX,event.clientY-drag.startY)<6)return;
      drag.active=true;suppressClick=true;
      viewport.setPointerCapture(event.pointerId);
      startModel('inline');
    }
    queueTurn(event.clientX-drag.x,event.clientY-drag.y);
    drag.x=event.clientX;drag.y=event.clientY;
  });
  function stopDrag(event){if(dragStart?.id===event.pointerId)dragStart=null;}
  window.addEventListener('pointerup',stopDrag);window.addEventListener('pointercancel',stopDrag);
  viewport.addEventListener('lostpointercapture',event=>{if(event.target===viewport)stopDrag(event);});
  viewport.addEventListener('pointerleave',()=>{if(!dragStart?.active)dragStart=null;});
  viewport.addEventListener('dragstart',event=>event.preventDefault());
  viewport.addEventListener('click',event=>{
    if(suppressClick){event.preventDefault();event.stopImmediatePropagation();suppressClick=false;}
  },true);
  if(body.dataset.hasModel&&!navigator.connection?.saveData){
    const warm=()=>{loadModelCode().catch(()=>{});};
    overview.addEventListener('pointerenter',warm,{once:true});overview.addEventListener('focusin',warm,{once:true});
  }
  function chooseFigure(index){
    const plates=content.querySelectorAll('[data-plate]');
    if(!plates.length)return;
    if(!Number.isInteger(index)||index<0||index>=plates.length)index=0;
    state.plate=index;
    activeFigure=index;
    for(const p of content.querySelectorAll('[data-plate]')) p.hidden=Number(p.dataset.plate)!==index;
    for(const p of content.querySelectorAll('[data-caption]')) p.hidden=Number(p.dataset.caption)!==index;
    for(const a of content.querySelectorAll('[data-slide]')) current(a,Number(a.dataset.slide)===index);
    const displayed=content.querySelector('[data-plate]:not([hidden])');
    const im=displayed.querySelector('img');
    content.querySelector('[data-enlarge]').href=im.currentSrc||im.src;
    const rotation=content.querySelector('.rotation');
    if(rotation) rotation.hidden=!displayed.querySelector('.orbit.ready');
  }
  function bindOrbit(){
    const orbit=content.querySelector('.orbit');
    orbit.dataset.bound='true';
    const control=content.querySelector('.rotation'), slider=control.querySelector('input');
    const sprite=orbit.querySelector('.orbit-sprite'), output=control.querySelector('output');
    const atlas=new Image();
    let drag;
    function rotate(val){
      const n=(val%24+24)%24;
      sprite.style.backgroundPosition=(n%6)*100/5+'% '+Math.floor(n/6)*100/3+'%';
      orbit.classList.toggle('has-frame',n!==0);slider.value=n;output.textContent=n*15+'°';slider.setAttribute('aria-valuetext',output.textContent);
    }
    atlas.onload=()=>{
      if(!orbit.isConnected)return;
      sprite.style.backgroundImage='url("'+atlas.src+'")';
      orbit.classList.add('ready');rotate(0);control.hidden=orbit.closest('[data-plate]').hidden;
      slider.addEventListener('input',()=>rotate(Number(slider.value)));
      orbit.addEventListener('pointerdown',e=>{
        if(e.button!==0||!e.isPrimary)return;
        drag={id:e.pointerId,x:e.clientX,frame:Number(slider.value)};
        orbit.setPointerCapture(e.pointerId);orbit.classList.add('dragging');
      });
      orbit.addEventListener('pointermove',e=>{
        if(drag&&drag.id===e.pointerId)rotate(drag.frame+Math.round((e.clientX-drag.x)*24/Math.max(1,orbit.clientWidth)));
      });
      const end=e=>{if(drag?.id===e.pointerId){drag=null;orbit.classList.remove('dragging')}};
      for(const event of ['pointerup','pointercancel','lostpointercapture'])orbit.addEventListener(event,end);
    };
    atlas.src=orbit.dataset.turntable;
  }
  function zoomFigure(){
    const plate=content.querySelector('[data-plate]:not([hidden])'),im=plate.querySelector('img');
    const large=zoom.querySelector('img'),model=zoom.querySelector('.zoom-frame');
    large.src=im.currentSrc||im.src;large.alt=im.alt;
    zoom.querySelector('figcaption').textContent=content.querySelector('[data-caption]:not([hidden])').textContent;
    const orbit=plate.querySelector('.orbit.has-frame');
    large.hidden=Boolean(orbit);model.hidden=!orbit;
    if(orbit){
      const sprite=orbit.querySelector('.orbit-sprite'),n=Number(content.querySelector('.rotation input').value);
      model.style.backgroundImage=sprite.style.backgroundImage;model.style.backgroundPosition=sprite.style.backgroundPosition;
      model.setAttribute('aria-label',im.alt+' '+n*15+'°');
    }
    if(!zoom.open) zoom.showModal();
  }

  // Point out the corresponding object when a directory entry is inspected.
  const pins=[...bench.querySelectorAll('.pin')];
  function markObject(link){
    for(const pin of pins)pin.classList.toggle('is-linked',Boolean(link)&&pin.href===link.href);
  }
  for(const list of rail.querySelectorAll('.bench-directory')){
    list.addEventListener('pointerover',e=>{if(e.pointerType==='mouse')markObject(e.target.closest('a'));});
    list.addEventListener('pointerleave',()=>markObject(list.querySelector('a:focus-visible')));
    list.addEventListener('focusin',e=>markObject(e.target.closest('a')));
    list.addEventListener('focusout',()=>markObject(null));
  }

  document.addEventListener('click',e=>{
    if(e.defaultPrevented||e.button||e.metaKey||e.ctrlKey||e.altKey||e.shiftKey)return;
    const a=e.target.closest('a');
    if(!a)return;
    if(a.hasAttribute('data-whole-bench')){
      e.preventDefault();
      if(modelBox.dataset.presentation==='full')modelBox.dataset.presentation='inline';
      navigate({station:'overview',section:'',open:false});
      modelAPI?.resetView();
      pane.querySelector('.rail-name').focus({preventScroll:true});
    }else if(a.hasAttribute('data-book-step')){
      e.preventDefault();
      if(a.closest('.paper-edges')&&lastSwipe&&performance.now()-lastSwipe<400)return;
      if(a.getAttribute('aria-disabled')!=='true')turnPage(Number(a.dataset.bookStep));
    }else if(a.hasAttribute('data-station')){e.preventDefault();goStation(a);}
    else if(a.hasAttribute('data-entry')){e.preventDefault();openEntry(a);}
    else if(a.hasAttribute('data-jump')){
      e.preventDefault();navigate({section:a.dataset.jump,open:false});alignSection(a.dataset.jump,true);
    }else if(a.hasAttribute('data-filter')){
      e.preventDefault();navigate({field:a.dataset.filter,section:'work'},{replace:true});
      const status=work.querySelector('[data-count]');status.textContent=status.dataset.count+' · '+rows.filter(row=>!row.hidden).length;
    }else if(a.hasAttribute('data-part')){
      e.preventDefault();const target=content.querySelector('.'+a.dataset.part);
      target.tabIndex=-1;target.focus({preventScroll:true});paneScroll.scrollBy({top:target.getBoundingClientRect().top-paneScroll.getBoundingClientRect().top-12,behavior:'instant'});

    }else if(a.hasAttribute('data-reader-close')){e.preventDefault();closeReader();}
    else if(a.hasAttribute('data-slide')){e.preventDefault();navigate({plate:Number(a.dataset.slide)},{replace:true,fromCatalog:Boolean(history.state?.fromCatalog)});}
    else if(a.hasAttribute('data-enlarge')){e.preventDefault();zoomFigure();}
  });
  hidePane.hidden=false;expand.hidden=false;
  function hideInformation(){paneShown=false;render();showPane.focus({preventScroll:true});}
  hidePane.addEventListener('click',hideInformation);
  showPane.addEventListener('click',()=>{paneShown=true;render();hidePane.focus({preventScroll:true});});
  expand.addEventListener('click',()=>{fullPane=!fullPane;render();});
  zoom.addEventListener('close',()=>{
    const im=zoom.querySelector('img');im.hidden=false;im.removeAttribute('src');
    const frame=zoom.querySelector('.zoom-frame');frame.hidden=true;frame.removeAttribute('style');
  });
  document.addEventListener('keydown',e=>{
    if(displayedStation==='drawing'&&!state.open&&!zoom.open&&!e.defaultPrevented&&!e.altKey&&!e.ctrlKey&&!e.metaKey&&['ArrowLeft','ArrowRight'].includes(e.key)&&!e.target.closest('input,textarea,select,[contenteditable=true]')){
      e.preventDefault();turnPage(e.key==='ArrowRight'?1:-1);return;
    }
    if(e.key==='Escape'&&!zoom.open){
      if(state.open&&paneShown){e.preventDefault();closeReader();return;}
      if(!modelBox.hidden){e.preventDefault();finishModel();return;}
      if(paneShown){e.preventDefault();hideInformation();return;}
    }
    if(zoom.open&&['ArrowLeft','ArrowRight'].includes(e.key)){
      e.preventDefault();const length=content.querySelectorAll('[data-slide]').length;
      chooseFigure((activeFigure+(e.key==='ArrowLeft'?-1:1)+length)%length);zoomFigure();
    }
  });
  window.addEventListener('popstate',()=>{
    const wasOpen=state.open;paneShown=true;state=readState();render();
    if(wasOpen&&!state.open)restoreFocus();
    else if(!state.open&&state.section)alignSection(state.section,false);
  });
  work.querySelector('.filters').hidden=false;
  const print=document.querySelector('[data-print]'); print.hidden=false;print.addEventListener('click',()=>window.print());
  const press=e=>{if(e.pointerType==='mouse'&&e.button===0)document.documentElement.dataset.press='true'};
  const release=()=>delete document.documentElement.dataset.press;
  document.addEventListener('pointerdown',press,{passive:true});
  document.addEventListener('pointerup',release,{passive:true});document.addEventListener('pointercancel',release,{passive:true});window.addEventListener('blur',release);
  state=readState();render();
  if(state.open){content.querySelector('.record-title').focus({preventScroll:true});}
  else if(state.section)alignSection(state.section,false);
  body.dataset.ready='true';
})();
