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
    doc.querySelector('meta[name="theme-color"]').content = dark() ? '#0d1012' : '#f5f3ed';
  }
  describeTheme();
  themeButton.addEventListener('click', () => {
    html.dataset.theme = dark() ? 'light' : 'dark';
    try { localStorage.setItem('jiho.portfolio.theme', html.dataset.theme); } catch {}
    describeTheme();
  });
  function modified(event) { return event.ctrlKey || event.shiftKey || event.altKey || event.metaKey || event.button > 0; }
  function setHash(value) {
    if (location.hash.slice(1) === value) return;
    try { history.pushState(null, '', value ? '#' + value : location.pathname + location.search); }
    catch { location.hash = value; }
  }

  const map = doc.querySelector('[data-work-map]');
  if (map) {
    const nodes = JSON.parse(doc.getElementById('network-topology').textContent);
    const lens = map.querySelector('[data-neighborhood]');
    const overviewPlot = map.querySelector('.kg-network');
    const inspector = map.querySelector('.graph-inspector');
    const body = inspector.querySelector('[data-inspector-body]');
    const featured = doc.createDocumentFragment();
    featured.append(...Array.from(body.childNodes, n => n.cloneNode(true)));
    const reset = map.querySelector('[data-map-reset]');
    const hint = map.querySelector('.graph-hint');
    const originalHint = hint.textContent;
    const status = map.querySelector('[data-map-status]');
    const mapTitle = doc.getElementById('map-title');
    const finder = map.querySelector('[data-graph-finder]');
    const query = finder.querySelector('input');
    const results = finder.querySelector('ul');
    const phone = matchMedia('(max-width: 760px)');
    const kinds = ['field','project','skill','method','topic'];
    const selectors = kinds.map(type => `a[data-net-${type}]`).join(',');
    const pageSize = 8;
    let selected = '';
    let slice = 0;
    let origin;
    const element = (tag, className, text) => {
      const e = doc.createElement(tag);
      if (className) e.className = className;
      if (text !== undefined) e.textContent = text;
      return e;
    };
    function graphLink(key, className) {
      const [kind,id] = key.split('=');
      const link = element('a',className);
      link.setAttribute('data-net-'+kind,id);
      link.href = '#'+key;
      return link;
    }
    function button(label, action) {
      const b = element('button','lens-button',label);
      b.type = 'button';
      b.setAttribute('data-'+ action,'');
      return b;
    }
    function svgElement(tag, attributes) {
      const e = doc.createElementNS('http://www.w3.org/2000/svg',tag);
      for (const [name,value] of Object.entries(attributes)) e.setAttribute(name,value);
      return e;
    }
    function drawBranches(targets) {
      const height = targets.length * 68;
      const svg = svgElement('svg',{class:'lens-branches', viewBox:`0 0 100 ${height}`, preserveAspectRatio:'none','aria-hidden':'true'});
      targets.forEach((link,i) => {
        const to = i*68 + 34;
        const field = nodes[link.key].field;
        svg.append(svgElement('path',{d:`M0 ${height/2} C35 ${height/2} 56 ${to} 100 ${to}`,class:'lens-edge tint-'+(field || 'general')}));
      });
      return svg;
    }
    function labelForKey(key) { return nodes[key].label; }
    function prioritized(key, links) {
      if (key !== 'skill=instruments') return links;
      const instruments = ['method=lc-ms-qc','method=prep-hplc','method=tandem-ms','topic=akta','topic=lsm-880','topic=lsm-980'];
      return [...links].sort((a,b) => (instruments.includes(a.key) ? instruments.indexOf(a.key) : 99) - (instruments.includes(b.key) ? instruments.indexOf(b.key) : 99));
    }
    function renderLens(key) {
      const node = nodes[key];
      const links = prioritized(key,node.links);
      const targets = links.slice(slice*pageSize,(slice+1)*pageSize);
      const top = element('header','lens-top');
      const full = button('← Full map','lens-reset');
      top.append(full);
      const details = button('Read detail ↓','lens-detail');
      top.append(details);
      const diagram = element('section','lens-diagram');
      diagram.setAttribute('aria-label','Connections for '+node.label);
      diagram.style.setProperty('--branches',String(targets.length));
      const root = element('header','lens-origin tint-'+(node.field || 'general'));
      root.append(element('span','micro-label',node.kind),element('h3','lens-title',node.label));
      if (key.startsWith('project=')) {
        const a = element('a','lens-case','Read project');a.href = 'work/'+key.slice(8)+'/index.html';root.append(a);
      }
      const neighbours = element('ul','lens-neighbours');
      targets.forEach(link => {
        const n = nodes[link.key];
        const item = element('li','lens-neighbour tint-'+(n.field || 'general'));
        const a = graphLink(link.key,'lens-link');
        a.setAttribute('aria-label',node.label+' — '+link.verb+' — '+n.label);
        a.append(element('small','lens-verb',link.verb),element('span','lens-node-label',n.label));
        item.append(a);neighbours.append(item);
      });
      diagram.append(root,drawBranches(targets),neighbours);
      const footer = element('footer','lens-footer');
      const count = links.length;
      footer.append(element('span','micro-label',count > pageSize ? `${slice*pageSize+1}–${Math.min((slice+1)*pageSize,count)} of ${count} connections` : `${count} ${count === 1 ? 'connection' : 'connections'}`));
      if (count > pageSize) {
        const controls = element('nav','lens-paging');controls.setAttribute('aria-label','More connections');
        const previous = button('Previous','previous-neighbours');previous.disabled = slice === 0;
        const next = button('Next','next-neighbours');next.disabled = (slice+1)*pageSize >= count;
        controls.append(previous,next);footer.append(controls);
      }
      lens.replaceChildren(top,diagram,footer);
    }
    function renderPanel(key) {
      if (!key) {body.replaceChildren(featured.cloneNode(true));return;}
      const [kind,id] = key.split('=');
      const tpl = doc.getElementById('panel-'+kind+'-'+id);
      if (tpl) {body.replaceChildren(tpl.content.cloneNode(true));return;}
      const n = nodes[key];
      body.replaceChildren(element('p','micro-label',n.kind),element('h3','',n.label),element('p','panel-description',n.summary));
      const projects = n.links.filter(link => link.key.startsWith('project='));
      if (!projects.length) return;
      const related = element('section','relation-section');
      related.append(element('p','micro-label','Project notes'));
      const list = element('ul','node-list');
      for (const project of projects) {
        const li = element('li');const anchor = element('a','',labelForKey(project.key));
        anchor.href = 'work/'+project.key.slice(8)+'/index.html';li.append(anchor);list.append(li);
      }
      related.append(list);body.append(related);
    }
    function update(fromAction = false) {
      const value = location.hash.slice(1);
      const key = Object.hasOwn(nodes,value) ? value : '';
      const changed = key !== selected;
      selected = key;
      if (changed) {
        slice = 0;
        overviewPlot.hidden = !!key;
        lens.hidden = !key;
        reset.hidden = !key;
        if (key) renderLens(key);
        inspector.toggleAttribute('data-active',!!key);
        inspector.querySelector('[data-inspector-heading]').textContent = key ? 'Node detail' : 'Featured connection';
        hint.textContent = key ? 'Follow a labelled connection to explore the next node.' : originalHint;
        renderPanel(key);
        for (const link of map.querySelectorAll(selectors)) {
          const type = kinds.find(k => link.hasAttribute('data-net-'+k));
          if (key && key === type+'='+link.getAttribute('data-net-'+type)) link.setAttribute('aria-current','true');
          else link.removeAttribute('aria-current');
        }
        status.textContent = key ? `${nodes[key].label}, ${nodes[key].links.length} connections.` : 'Full map shown.';
      }
      if (key && fromAction) {
        lens.focus({preventScroll:true});
        if (phone.matches || lens.getBoundingClientRect().top < -60) mapTitle.scrollIntoView({block:'start'});
      }
    }
    function clearSelection() {
      setHash('');update();
      const previous = origin?.isConnected && origin.getClientRects().length ? origin : mapTitle;
      previous.focus({preventScroll:true});
      if (phone.matches || mapTitle.getBoundingClientRect().top < 0) mapTitle.scrollIntoView({block:'start'});
    }
    const normalize = value => value.toLowerCase().replace(/ä/g,'a').replace(/[^a-z0-9]/g,'');
    const searchable = Object.entries(nodes).map(([key,value]) => ({key,...value,words:[value.label,key.split('=')[1],value.kind].map(normalize)}));
    function showResults() {
      const term = normalize(query.value);
      const shortlist = ['method=tandem-ms','method=prep-hplc','method=lc-ms-qc','project=c1qbp','method=identity-design','skill=coding-languages'];
      const matches = term ? searchable.filter(n => n.words.some(word => word.includes(term))).sort((a,b) => Number(b.words[0].startsWith(term))-Number(a.words[0].startsWith(term))) : shortlist.map(key => ({key,...nodes[key]}));
      results.replaceChildren();
      if (!matches.length) {results.append(element('li','finder-empty','No matching nodes.'));return;}
      matches.forEach(n => {
        const item = element('li');const a = graphLink(n.key,'finder-result');
        a.append(element('span','',n.label),element('small','',n.kind));item.append(a);results.append(item);
      });
    }
    finder.addEventListener('toggle',() => {if (finder.open) {query.value = '';showResults();query.focus();}});
    query.addEventListener('input',showResults);
    query.addEventListener('keydown',e => {
      if (e.key === 'ArrowDown') {e.preventDefault();results.querySelector('a')?.focus();}
      if (e.key === 'Enter') {e.preventDefault();results.querySelector('a')?.click();}
    });
    finder.addEventListener('keydown',e => {if (e.key === 'Escape') {finder.open = false;finder.querySelector('summary').focus();}});
    doc.addEventListener('pointerdown',e => {if (finder.open && !finder.contains(e.target)) finder.open = false;});
    map.addEventListener('click',event => {
      if (modified(event)) return;
      const a = event.target.closest(selectors);
      if (a) {
        const type = kinds.find(k => a.hasAttribute('data-net-'+k));
        const key = type+'='+a.getAttribute('data-net-'+type);
        if (!Object.hasOwn(nodes,key)) return;
        event.preventDefault();
        if (!selected && !finder.contains(a)) origin = a;
        finder.open = false;
        setHash(key);update(true);
      } else if (event.target.closest('[data-map-reset],[data-return-map],[data-lens-reset]')) {
        event.preventDefault();clearSelection();
      } else if (event.target.closest('[data-lens-detail]')) {
        inspector.focus({preventScroll:true});inspector.scrollIntoView({block:'start'});
      } else if (event.target.closest('[data-previous-neighbours],[data-next-neighbours]')) {
        slice += event.target.closest('[data-next-neighbours]') ? 1 : -1;
        renderLens(selected);lens.focus({preventScroll:true});
        status.textContent = lens.querySelector('.lens-footer span').textContent;
      }
    });
    window.addEventListener('hashchange',() => update());
    window.addEventListener('popstate',() => update());
    update(false);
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
