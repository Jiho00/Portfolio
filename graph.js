(() => {
  'use strict';
  const doc = document;
  const html = doc.documentElement;
  html.classList.add('has-js');
  const themeButton = doc.querySelector('[data-theme-toggle]');
  const dark = () => html.dataset.theme !== 'light';
  function describeTheme() {
    const label = `Switch to ${dark() ? 'light' : 'dark'} theme`;
    themeButton.setAttribute('aria-label', label);
    themeButton.title = label;
    const meta = doc.querySelector('meta[name="theme-color"]');
    meta.content = meta.dataset[html.dataset.theme];
  }
  describeTheme();
  themeButton.addEventListener('click', () => {
    html.removeAttribute('data-system-appearance');
    html.dataset.theme = dark() ? 'light' : 'dark';
    try { localStorage.setItem('jiho.portfolio.theme', html.dataset.theme); } catch {}
    describeTheme();
  });
  window.matchMedia('(prefers-color-scheme: light)').addEventListener('change',event => {
    if (!html.hasAttribute('data-system-appearance')) return;
    html.dataset.theme = event.matches ? 'light' : 'dark';
    describeTheme();
  });
  function modified(event) { return event.ctrlKey || event.shiftKey || event.altKey || event.metaKey || event.button > 0; }
  function setHash(value) {
    if (location.hash.slice(1) === value) return;
    try { history.pushState(null, '', value ? '#' + value : location.pathname + location.search); }
    catch { location.hash = value; }
  }
  const sourceNames = {thesis:'Doctoral thesis', review:'Published review'};
  const sourceKeys = {thesis:'publication=thesis', review:'project=histone-review'};
  const greek = {'α':'alpha','β':'beta','γ':'gamma','δ':'delta','ε':'epsilon','η':'eta','κ':'kappa'};
  function searchText(value) {
    return String(value ?? '').normalize('NFKD').toLowerCase().replace(/\p{Mark}/gu,'')
      .replace(/[αβγδεηκ]/g, letter => greek[letter]).replace(/[^\p{Letter}\p{Number}]+/gu,' ').trim();
  }

  const map = doc.querySelector('[data-work-map]');
  if (map) {
    const nodes = JSON.parse(doc.getElementById('network-topology').textContent);
    const cloud = map.querySelector('.kg-network');
    const points = Array.from(cloud.querySelectorAll('[data-cloud-key]'));
    const edges = Array.from(cloud.querySelectorAll('[data-cloud-from][data-cloud-to]'));
    const inspector = map.querySelector('#graph-inspector');
    const body = inspector.querySelector('[data-inspector-body]');
    const relations = inspector.querySelector('[data-neighborhood]');
    const index = doc.createDocumentFragment();
    index.append(...Array.from(body.childNodes, child => child.cloneNode(true)));
    const panelHeading = inspector.querySelector('[data-inspector-heading]');
    const indexHeading = panelHeading.textContent;
    const reset = map.querySelector('[data-map-reset]');
    const status = map.querySelector('[data-map-status]');
    const readout = map.querySelector('[data-cloud-readout]');
    const readoutName = readout.querySelector('[data-cloud-readout-name]');
    const readoutKind = readout.querySelector('[data-cloud-readout-kind]');
    const readoutCluster = readout.querySelector('[data-cloud-readout-cluster]');
    const readoutDetails = readout.querySelector('[data-lens-detail]');
    const idleLabel = readoutName.textContent;
    const mapTitle = doc.getElementById('map-title');
    const finder = map.querySelector('[data-graph-finder]');
    const query = finder.querySelector('input');
    const results = finder.querySelector('ul');
    const literature = map.querySelector('[data-literature-toggle]');
    const clusterGlow = map.querySelector('[data-cloud-glow]');
    const visibleCount = map.querySelector('[data-cloud-visible-count]');
    const clusterLabels = new Map(Array.from(map.querySelectorAll('[data-cluster-key] [data-cluster]'), item =>
      [item.dataset.cluster, item.querySelector('[data-cluster-label]').textContent]));
    clusterLabels.set('literature',doc.getElementById('cloud-cluster-name-literature').textContent);
    const kinds = ['field','project','skill','method','topic','protein','publication','reference'];
    const selectors = kinds.map(type => `a[data-net-${type}]`).join(',');
    let selected = '';
    let preview = '';
    let origin = null;
    let entryKey = 'project=c1qbp';
    let positions;
    let pointerGrid;
    const pointsFor = new Map(), edgesFor = new Map();
    const appendTo = (index, key, value) => {
      if (!index.has(key)) index.set(key, []);
      index.get(key).push(value);
    };
    for (const point of points) {
      appendTo(pointsFor,point.dataset.cloudKey,point);
      point.setAttribute('tabindex','-1');
      if (clusterLabels.has(point.dataset.cluster)) point.setAttribute('aria-describedby','cloud-cluster-name-'+point.dataset.cluster);
    }
    const coreCount = Array.from(pointsFor.values()).filter(([point]) => !point.hasAttribute('data-cloud-literature')).length;
    for (const edge of edges) {
      appendTo(edgesFor,edge.dataset.cloudFrom,edge);
      appendTo(edgesFor,edge.dataset.cloudTo,edge);
    }
    const neighborsFor = new Map(Object.entries(nodes).map(([key,node]) => [key,new Set(node.links.map(l => l.key))]));
    const none = new Set();
    let painted = {selected:'',preview:'',center:'',entry:''};
    let panelLinks = new Map();

    function element(tag, className, text) {
      const item = doc.createElement(tag);
      if (className) item.className = className;
      if (text !== undefined) item.textContent = text;
      return item;
    }
    function keyOf(link) {
      if (!link) return '';
      if (link.dataset.cloudKey) return link.dataset.cloudKey;
      const type = kinds.find(k => link.hasAttribute('data-net-'+k));
      return type ? type+'='+link.getAttribute('data-net-'+type) : '';
    }
    function graphLink(key,className) {
      const [kind,id] = key.split('=');
      const link = element('a',className);
      link.setAttribute('data-net-'+kind,id);
      link.href = '#'+key;
      return link;
    }
    function relationRow(node, relation) {
      const target = nodes[relation.key];
      const item = element('li','tint-'+(target.field || 'general'));
      const link = graphLink(relation.key,'lens-link');
      link.setAttribute('aria-label',`${node.label} — ${relation.verb} — ${target.label}`);
      link.append(element('small','map-relation-verb lens-verb',relation.verb),element('span','map-relation-label lens-node-label',target.label));
      item.append(link);
      for (const evidence of relation.evidence || []) {
        if (!evidence.text) continue;
        const note = element('p','map-evidence');
        if (evidence.key && nodes[evidence.key]) {
          const source = graphLink(evidence.key,'evidence-link');
          source.textContent = evidence.text;
          source.setAttribute('aria-label',evidence.text+' — '+nodes[evidence.key].label);
          note.append(source);
        } else note.textContent = evidence.text;
        item.append(note);
      }
      return item;
    }
    function renderRelations(node) {
      relations.hidden = !node;
      relations.replaceChildren();
      if (!node) return;
      const heading = element('h4','','Connections');
      heading.append(' ',element('span','',String(node.links.length)));
      const list = element('ul'), works = [];
      const originName = Object.keys(sourceKeys).find(origin => sourceKeys[origin] === selected);
      for (const relation of node.links) {
        const paper = nodes[relation.key].citation;
        if (relation.key.startsWith('reference=') || (paper && (/^cites\b/i.test(relation.verb) || paper.sources?.some(s=>s.origin === originName)))) works.push(relation);
        else list.append(relationRow(node,relation));
      }
      relations.append(heading);
      if (list.childElementCount) relations.append(list);
      if (works.length) {
        const citations = element('details','cited-works');
        citations.setAttribute('data-cited-works','');
        citations.append(element('summary','',`Cited works (${works.length})`));
        if (originName) {
          const position = key => nodes[key].citation?.sources?.find(s => s.origin === originName)?.number ?? Infinity;
          works.sort((a,b) => position(a.key) - position(b.key));
        }
        citations.addEventListener('toggle', () => {
          if (!citations.open || citations.querySelector('ul')) return;
          const rows = element('ul');
          rows.append(...works.map(relation => relationRow(node,relation)));
          citations.append(rows);
        });
        relations.append(citations);
      }
    }
    function originalLink(url, label) {
      if (!url) return null;
      let target;
      try { target = new URL(url); } catch { return null; }
      if (!['https:','http:'].includes(target.protocol)) return null;
      const a = element('a','case-link',label);
      a.href = target.href;
      a.rel = 'external';
      return a;
    }
    function citationDetails(paper, includeTitle) {
      const content = doc.createDocumentFragment();
      if (includeTitle) content.append(element('h3','',paper.title));
      if (paper.reading) {
        const reading = paper.reading;
        content.append(element('p','panel-description',reading.note));
        const provenance = element('p','citation-meta');
        provenance.append(reading.level+' · ');
        const source = originalLink(reading.url,reading.locator);
        if (source) provenance.append(source);
        content.append(provenance);
        if (reading.edition) content.append(element('p','citation-meta',reading.edition));
        for (const item of reading.related || []) {
          const link = originalLink(item.url,item.label);
          if (link) content.append(link);
        }
      }
      if (paper.authors) content.append(element('p','citation-meta',paper.authors));
      const journal = [paper.journal,paper.year,paper.volume && 'vol. '+paper.volume,paper.pages].filter(Boolean);
      if (journal.length) content.append(element('p','citation-meta',journal.join(' · ')));
      if (paper.doi) content.append(element('p','citation-meta','DOI '+paper.doi));
      for (const notice of paper.notices || []) {
        const p = element('p','citation-notice');
        const link = notice.pmid && originalLink('https://pubmed.ncbi.nlm.nih.gov/'+encodeURIComponent(notice.pmid)+'/',notice.citation || 'PubMed notice');
        p.append(notice.kind || 'Publication notice');
        if (link) p.append(' · ',link);
        else if (notice.citation) p.append(' · ',notice.citation);
        content.append(p);
      }
      if (paper.sources?.length) {
        const section = element('section','relation-section'), list = element('ul','node-list');
        section.append(element('h4','micro-label','Cited in'));
        for (const source of paper.sources) {
          const item = element('li'), key = sourceKeys[source.origin];
          const label = (sourceNames[source.origin] || source.origin)+' #'+source.number;
          if (nodes[key]) {
            const a = graphLink(key,'');
            a.textContent = label;
            item.append(a);
          } else item.append(label);
          if (source.sections?.length) item.append(element('small','citation-meta',' · '+source.sections.join(', ')));
          list.append(item);
        }
        section.append(list);content.append(section);
      }
      const original = originalLink(paper.url || (paper.doi && 'https://doi.org/'+paper.doi),'Read original publication');
      if (original) content.append(original);
      const bibliography = element('a','case-link','Bibliography entry');
      bibliography.href = 'literature/index.html#ref-'+encodeURIComponent(paper.id);
      content.append(bibliography);
      return content;
    }
    function renderPanel() {
      const node = nodes[selected];
      inspector.toggleAttribute('data-active',!!node);
      map.toggleAttribute('data-node-open',!!node);
      inspector.scrollTop = 0;
      panelHeading.textContent = node ? node.kind : indexHeading;
      if (node) {
        const template = doc.getElementById('panel-'+selected.replace('=','-'));
        if (template) {
          body.replaceChildren(template.content.cloneNode(true));
          if (node.citation) {
            const extra = element('details','citation-details');
            extra.append(element('summary','','Publication and citation details'),citationDetails(node.citation,false));
            body.append(extra);
          } else if (node.bibliographyId) {
            const entry = element('a','case-link','Bibliography entry');
            entry.href = 'literature/index.html#ref-'+encodeURIComponent(node.bibliographyId);
            body.append(entry);
          }
        }
        else if (node.citation) body.replaceChildren(citationDetails(node.citation,true));
        else {
          body.replaceChildren(element('h3','',node.label),element('p','panel-description',node.summary));
          if (selected === 'publication=thesis') {
            const link = element('a','case-link','Browse thesis references');
            link.href = 'literature/index.html#thesis';body.append(link);
          }
        }
        for (const item of node.resources || []) {
          const source = originalLink(item.url,item.label);
          if (source && !Array.from(body.querySelectorAll('a[href]')).some(a => a.href === source.href)) body.append(source);
        }
        if (node.aliases?.length) {
          const aliases = element('p','citation-meta','Also known as '+[].concat(node.aliases).join(', '));
          const title = body.querySelector('h3');
          if (title) title.after(aliases);
          else body.append(aliases);
        }
      } else body.replaceChildren(index.cloneNode(true));
      renderRelations(node);
      panelLinks = new Map();
      for (const a of body.querySelectorAll('[data-net-project]')) appendTo(panelLinks,keyOf(a),a);
    }
    function paint() {
      const shownKey = preview || selected;
      const current = nodes[shownKey];
      const cluster = pointsFor.get(shownKey)?.[0].dataset.cluster;
      readoutName.textContent = current?.label || idleLabel;
      readoutKind.textContent = current ? current.kind : '';
      readoutCluster.textContent = clusterLabels.get(cluster) || '';
      readoutCluster.hidden = !readoutCluster.textContent;
      if (cluster) readout.dataset.cluster = cluster;
      else delete readout.dataset.cluster;
      readout.dataset.field = current?.field || '';
      readout.toggleAttribute('data-named',!!current);
      readoutDetails.hidden = !selected || (!!preview && selected !== preview);
      const center = selected || preview, focused = !!selected;
      const neighbours = neighborsFor.get(center) || none;
      const modeChanged = focused !== !!painted.selected, centerChanged = center !== painted.center;
      cloud.toggleAttribute('data-cloud-focused',focused);
      let keys = new Set([selected,preview,painted.selected,painted.preview]);
      if (modeChanged) keys = pointsFor.keys();
      else if (centerChanged) {
        for (const key of neighborsFor.get(painted.center) || none) keys.add(key);
        for (const key of neighbours) keys.add(key);
      }
      for (const key of keys) for (const point of pointsFor.get(key) || []) {
        point.toggleAttribute('data-cloud-active',key === selected);
        point.toggleAttribute('data-cloud-preview',key === preview);
        point.toggleAttribute('data-cloud-neighbor',neighbours.has(key));
        point.toggleAttribute('data-cloud-muted',focused && key !== selected && key !== preview && !neighbours.has(key));
      }
      if (modeChanged || centerChanged) {
        const changedEdges = modeChanged ? edges : new Set([...(edgesFor.get(painted.center) || []),...(edgesFor.get(center) || [])]);
        for (const edge of changedEdges) {
          const connected = !!center && (edge.dataset.cloudFrom === center || edge.dataset.cloudTo === center);
          edge.toggleAttribute('data-cloud-active',connected);
          edge.toggleAttribute('data-cloud-muted',focused && !connected);
        }
      }
      if (painted.entry !== entryKey) {
        for (const p of pointsFor.get(painted.entry) || []) p.setAttribute('tabindex','-1');
        for (const p of pointsFor.get(entryKey) || []) p.setAttribute('tabindex','0');
      }
      for (const key of new Set([painted.preview,preview])) {
        for (const a of panelLinks.get(key) || []) a.toggleAttribute('data-cloud-preview',key === preview);
      }
      painted = {selected,preview,center,entry:entryKey};
    }
    function previewNode(key) {
      if (key === preview) return;
      preview = key;
      paint();
    }
    function update() {
      const requested = location.hash.slice(1);
      const key = Object.hasOwn(nodes,requested) ? requested : '';
      const changed = key !== selected;
      selected = key;
      preview = '';
      if (key.startsWith('reference=') && cloud.hasAttribute('data-hide-literature')) showLiterature(true);
      if (key) entryKey = key;
      if (changed) {
        renderPanel();
        reset.hidden = !key;
        for (const a of map.querySelectorAll('a[aria-current="true"]')) a.removeAttribute('aria-current');
        if (key) {
          const [kind,id] = key.split('=');
          for (const a of map.querySelectorAll('a[data-net-'+kind+'="'+CSS.escape(id)+'"]')) a.setAttribute('aria-current','true');
        }
        status.textContent = key ? `${nodes[key].label}, ${nodes[key].links.length} connections. Details in the side panel.` : 'Full map shown.';
      }
      paint();
    }
    function showLiterature(shown) {
      if (literature) literature.checked = shown;
      cloud.toggleAttribute('data-hide-literature',!shown);
      const label = (shown ? pointsFor.size : coreCount)+' nodes shown';
      if (visibleCount.value !== label) visibleCount.value = label;
      positions = null;
    }
    function setClusterGlow() { cloud.toggleAttribute('data-hide-glow',!clusterGlow.checked); }
    clusterGlow.addEventListener('change',setClusterGlow);
    literature?.addEventListener('change',() => {
      const shown = literature.checked;
      showLiterature(shown);
      if (!shown && entryKey.startsWith('reference=')) entryKey = 'project=c1qbp';
      if (!shown && selected.startsWith('reference=')) { setHash('');update(); }
      else { if (!shown && preview.startsWith('reference=')) preview = '';paint(); }
    });
    function clearSelection() {
      setHash('');
      update();
      const previous = origin?.isConnected && origin.getClientRects().length ? origin : mapTitle;
      previous.focus({preventScroll:true});
      if (mapTitle.getBoundingClientRect().bottom < 0) mapTitle.scrollIntoView({block:'start'});
    }
    function activate(key, from) {
      if (!Object.hasOwn(nodes,key)) return;
      if (!selected && from && !finder.contains(from)) origin = from;
      const fromPanel = from && inspector.contains(from);
      const fromFinder = from && finder.contains(from);
      finder.open = false;
      setHash(key);
      update();
      if (fromPanel) {
        inspector.focus({preventScroll:true});
        if (inspector.getBoundingClientRect().top < 0) inspector.scrollIntoView({block:'start'});
      } else if (fromFinder) {
        const target = (pointsFor.get(key) || []).find(point => point.getClientRects().length);
        target?.focus({preventScroll:true});
      }
    }
    // Keep the entire graphic to one tab stop. Arrow keys move in screen space
    // using the visible layout, including after a phone rotates.
    function visiblePoints() {
      if (positions) return positions;
      const bounds = cloud.getBoundingClientRect();
      const svg = Array.from(cloud.querySelectorAll('.kg-network-svg')).find(item => item.getBoundingClientRect().width);
      const matrix = svg?.getScreenCTM();
      positions = [];
      pointerGrid = new Map();
      if (!matrix) return positions;
      const hide = cloud.hasAttribute('data-hide-literature');
      for (const point of svg.querySelectorAll('[data-cloud-key]')) {
        if (hide && point.hasAttribute('data-cloud-literature')) continue;
        const local = point.transform.baseVal.getItem(0).matrix;
        const x = matrix.a*local.e + matrix.c*local.f + matrix.e - bounds.x;
        const y = matrix.b*local.e + matrix.d*local.f + matrix.f - bounds.y;
        const at = {point,x,y};
        positions.push(at);
        appendTo(pointerGrid,Math.floor(x/28)+','+Math.floor(y/28),at);
      }
      return positions;
    }
    if ('ResizeObserver' in window) new ResizeObserver(() => {positions = null;}).observe(cloud);
    window.addEventListener('resize',() => {positions = null;});
    function nearestAt(clientX,clientY,radius) {
      const b = cloud.getBoundingClientRect();
      const x = clientX-b.x, y = clientY-b.y;
      if (x < 0 || y < 0 || x > b.width || y > b.height) return null;
      let best = radius;
      let nearest = null;
      visiblePoints();
      const col = Math.floor(x/28), row = Math.floor(y/28);
      for (let i = col-1; i <= col+1; i++) for (let j = row-1; j <= row+1; j++) {
        for (const at of pointerGrid.get(i+','+j) || []) {
          const distance = Math.hypot(at.x-x,at.y-y);
          if (distance <= best) {best = distance;nearest = at.point;}
        }
      }
      return nearest;
    }
    function closestPoint(event) {
      return event.target.closest('[data-cloud-key]') || nearestAt(event.clientX,event.clientY,16);
    }
    // Touch browsers can move a compatibility click onto a nearby link. Keep
    // the original contact position, and use it only if the browser emits a
    // click after a stationary single-finger gesture. Scrolling remains native.
    let contact = null, completedTouch = null;
    const passiveCapture = {passive:true,capture:true};
    doc.addEventListener('touchstart',event => {
      completedTouch = null;
      if (event.touches.length !== 1) {
        if (contact) contact.moved = true;
        return;
      }
      const touch = event.changedTouches[0];
      contact = cloud.contains(event.target) ? {id:touch.identifier,x:touch.clientX,y:touch.clientY,moved:false} : null;
    },passiveCapture);
    function trackedTouch(event) {
      return contact && Array.from(event.changedTouches).find(touch=>touch.identifier === contact.id);
    }
    doc.addEventListener('touchmove',event => {
      const touch = trackedTouch(event);
      if (touch && Math.hypot(touch.clientX-contact.x,touch.clientY-contact.y) > 8) contact.moved = true;
    },passiveCapture);
    doc.addEventListener('touchend',event => {
      const touch = trackedTouch(event);
      if (!touch) return;
      const tap = !contact.moved && !event.touches.length && Math.hypot(touch.clientX-contact.x,touch.clientY-contact.y) <= 8;
      completedTouch = {point:tap ? nearestAt(contact.x,contact.y,24) : null,ended:event.timeStamp};
      contact = null;
    },passiveCapture);
    doc.addEventListener('touchcancel',() => {contact = null;completedTouch = null;},passiveCapture);
    doc.addEventListener('pointerdown',event => {if (event.pointerType !== 'touch') completedTouch = null;},passiveCapture);
    cloud.addEventListener('keydown',event => {
      const directions = {ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]};
      const direction = directions[event.key];
      if (!direction) return;
      const visible = visiblePoints();
      const here = visible.find(p => p.point === event.target.closest('[data-cloud-key]'));
      if (!here) return;
      event.preventDefault();
      const [dx,dy] = direction;
      let best = Infinity, destination = null;
      for (const p of visible) {
        const x = p.x-here.x, y = p.y-here.y;
        const forward = x*dx + y*dy;
        if (forward <= 1) continue;
        const cost = Math.hypot(x,y) + Math.abs(x*dy-y*dx)*2;
        if (cost < best) {best = cost; destination = p.point;}
      }
      destination?.focus({preventScroll:true});
    });
    map.addEventListener('focusin',event => {
      const link = event.target.closest(selectors);
      const key = keyOf(link);
      if (key && cloud.contains(link)) {
        entryKey = key;
        if (key === preview) {paint();return;}
      }
      previewNode(key);
    });
    map.addEventListener('focusout',event => {
      if (!event.relatedTarget || !map.contains(event.relatedTarget)) previewNode('');
    });
    map.addEventListener('pointermove',event => {
      if (event.pointerType === 'touch') return;
      const a = cloud.contains(event.target) ? closestPoint(event) : event.target.closest(selectors);
      previewNode(keyOf(a));
    });
    map.addEventListener('pointerleave',() => previewNode(''));
    const searchable = Object.entries(nodes).map(([key,value]) => {
      const c = value.citation || {};
      const names = [value.label].concat(value.aliases || [],value.searchTerms || []).map(searchText);
      const words = [key.split('=')[1],value.kind,...names,c.title,c.authors,c.firstAuthor,c.year,c.journal,c.doi,c.pmid].map(searchText).join(' ');
      return {key,label:value.label,kind:value.kind,names:names.map(n=>n.replaceAll(' ','')),words,compact:words.replaceAll(' ','')};
    });
    function showResults() {
      const term = searchText(query.value), compact = term.replaceAll(' ',''), parts = term.split(' ');
      const shortlist = ['method=tandem-ms','method=prep-hplc','method=lc-ms-qc','project=c1qbp','method=identity-design','skill=coding-languages'];
      const score = n => n.names.includes(compact) ? 3 : n.names.some(name=>name.startsWith(compact)) ? 2 : n.names.some(name=>name.includes(compact)) ? 1 : 0;
      const matches = term ? searchable.filter(n => n.compact.includes(compact) || parts.every(word => n.words.includes(word))).sort((a,b) => score(b)-score(a)) : shortlist.filter(key=>nodes[key]).map(key => ({key,...nodes[key]}));
      results.replaceChildren();
      if (!matches.length) {results.append(element('li','finder-empty','No matching nodes.'));return;}
      const batch = doc.createDocumentFragment();
      for (const n of matches) {
        const item = element('li');
        const link = graphLink(n.key,'finder-result');
        link.append(element('span','',n.label),element('small','',n.kind));
        item.append(link);
        batch.append(item);
      }
      results.append(batch);
    }
    finder.addEventListener('toggle',() => {
      if (finder.open) {showResults();query.focus();}
      else query.value = '';
    });
    query.addEventListener('input',showResults);
    query.addEventListener('keydown',e => {
      if (e.key === 'ArrowDown') {e.preventDefault();results.querySelector('a')?.focus();}
      if (e.key === 'Enter') {e.preventDefault();results.querySelector('a')?.click();}
    });
    map.addEventListener('keydown',e => {
      if (e.key !== 'Escape') return;
      if (finder.open) {finder.open = false;finder.querySelector('summary').focus();}
      else if (selected) clearSelection();
    });
    doc.addEventListener('pointerdown',e => {if (finder.open && !finder.contains(e.target)) finder.open = false;});
    map.addEventListener('click',event => {
      if (modified(event)) return;
      if (completedTouch && event.detail > 0 && event.timeStamp-completedTouch.ended < 850) {
        const point = completedTouch.point;
        completedTouch = null;
        event.preventDefault();
        if (point) activate(keyOf(point),point);
        return;
      }
      const a = event.target.closest(selectors) || (cloud.contains(event.target) && closestPoint(event));
      if (a && nodes[keyOf(a)]) {
        event.preventDefault();
        activate(keyOf(a),a);
      } else if (event.target.closest('[data-map-reset],[data-return-map]')) {
        event.preventDefault();clearSelection();
      } else if (event.target.closest('[data-lens-detail]')) {
        inspector.focus({preventScroll:true});inspector.scrollIntoView({block:'start'});
      }
    });
    window.addEventListener('hashchange',update);
    window.addEventListener('popstate',update);
    setClusterGlow();
    showLiterature(literature.checked);
    update();
  }

  const bibliography = doc.querySelector('[data-bibliography]');
  if (bibliography) {
    const search = bibliography.querySelector('[data-bib-search]');
    const origin = bibliography.querySelector('[data-bib-origin]');
    const count = bibliography.querySelector('[data-bib-count]');
    const rows = Array.from(bibliography.querySelectorAll('[data-bib-entries]'),row => {
      const searchable = row.querySelector('.bib-citation');
      const words = searchText([searchable.textContent,row.dataset.doi].join(' '));
      return {row,origins:new Set(row.dataset.bibEntries.split(' ')),words,compact:words.replaceAll(' ','')};
    });
    const initialSource = new URLSearchParams(location.search).get('source');
    if (['thesis','review','shared'].includes(initialSource)) origin.value = initialSource;
    function filterLibrary() {
      const term = searchText(search.value), compact = term.replaceAll(' ',''), parts = term.split(' ');
      let shown = 0;
      for (const p of rows) {
        const matchesSource = !origin.value || (origin.value === 'shared' ? p.origins.has('thesis') && p.origins.has('review') : p.origins.has(origin.value));
        const matchesText = !term || p.compact.includes(compact) || parts.every(word => p.words.includes(word));
        p.row.hidden = !matchesSource || !matchesText;
        if (!p.row.hidden) shown++;
      }
      count.textContent = shown+' '+(shown === 1 ? 'work' : 'works');
    }
    function revealTarget() {
      if (!location.hash.startsWith('#ref-')) return;
      let id;
      try { id = decodeURIComponent(location.hash.slice(1)); } catch { return; }
      const target = doc.getElementById(id);
      if (!target?.hidden) return;
      search.value = '';origin.value = '';filterLibrary();
      target.scrollIntoView({block:'start'});
    }
    search.addEventListener('input',filterLibrary);
    origin.addEventListener('change',filterLibrary);
    window.addEventListener('hashchange',revealTarget);
    filterLibrary();revealTarget();
  }

  const index = doc.querySelector('[data-project-index]');
  if (index) {
    const search = index.querySelector('[data-project-search]');
    const controls = Array.from(index.querySelectorAll('[data-index-filter]'));
    const rows = Array.from(index.querySelectorAll('[data-index-row]'));
    const counter = index.querySelector('[data-index-count]');
    const empty = index.querySelector('[data-index-empty]');
    function filter() {
      const hash = location.hash.match(/^#field=([a-z]+)$/)?.[1];
      const field = controls.some(control => control.dataset.indexFilter === hash) ? hash : 'all';
      const words = search.value.toLowerCase().trim().split(/\s+/).filter(Boolean);
      let shown = 0;
      rows.forEach(row => {
        row.hidden = (field !== 'all' && !row.dataset.fields.split(' ').includes(field)) || words.some(word => !row.dataset.search.includes(word));
        if (!row.hidden) shown++;
      });
      controls.forEach(control => {
        if (control.dataset.indexFilter === field) control.setAttribute('aria-current','true');
        else control.removeAttribute('aria-current');
      });
      counter.textContent = `${shown} ${shown === 1 ? 'work' : 'works'}`;
      empty.hidden = shown > 0;
    }
    index.addEventListener('click', event => {
      if (modified(event)) return;
      const control = event.target.closest('[data-index-filter]');
      if (control) {
        event.preventDefault();
        setHash(control.dataset.indexFilter === 'all' ? '' : 'field='+control.dataset.indexFilter);
        filter();
      } else if (event.target.closest('[data-clear-search]')) {
        search.value = '';setHash('');filter();search.focus();
      }
    });
    window.addEventListener('hashchange',filter);
    window.addEventListener('popstate',filter);
    search.addEventListener('input',filter);
    filter();
  }
})();
