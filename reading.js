(() => {
  const page = document.querySelector('.reading-page');
  if (!page) return;
  const print = page.querySelector('[data-rd-print]');
  if (print) {
    print.hidden = false;
    print.addEventListener('click', () => window.print());
  }
  const figures = [...page.querySelectorAll('[data-rd-figure]')];
  if (!figures.length) return;

  const dialog = page.querySelector('.rd-dialog');
  if (dialog && typeof dialog.showModal === 'function') {
    const title = dialog.querySelector('h2'), image = dialog.querySelector('img');
    const caption = dialog.querySelector('figcaption'), original = dialog.querySelector('[data-rd-original]');
    const previous = dialog.querySelector('[data-rd-previous]'), next = dialog.querySelector('[data-rd-next]');
    let active = 0, opener;
    function show(index) {
      const source = figures[index];
      if (!source) return;
      active = index;
      title.textContent = source.querySelector('[data-rd-label]').textContent;
      caption.textContent = source.querySelector('[data-rd-caption]').textContent;
      image.alt = source.querySelector('img').alt;
      image.src = source.querySelector('[data-rd-open]').href;
      original.href = image.src;
      previous.disabled = index === 0;
      next.disabled = index === figures.length - 1;
    }
    dialog.querySelector('nav').hidden = figures.length < 2;
    page.addEventListener('click', event => {
      const link = event.target.closest('[data-rd-open]');
      if (!link || event.button !== 0 || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
      event.preventDefault();
      show(Number(link.dataset.rdOpen));
      opener = link;
      dialog.showModal();
      dialog.querySelector('form button').focus();
    });
    previous.addEventListener('click', () => show(active - 1));
    next.addEventListener('click', () => show(active + 1));
    dialog.addEventListener('keydown', event => {
      if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
        event.preventDefault();
        show(active + (event.key === 'ArrowRight' ? 1 : -1));
      }
    });
    dialog.addEventListener('click', event => { if (event.target === dialog) dialog.close(); });
    dialog.addEventListener('close', () => opener?.focus({preventScroll:true}));
  }

  // Earlier links selected images with ?plate=; the new reader gives each a native anchor.
  const requested = new URLSearchParams(location.search).get('plate');
  if (!location.hash && requested !== null && /^\d+$/.test(requested) && figures[Number(requested)]) {
    const target = figures[Number(requested)];
    requestAnimationFrame(() => target.scrollIntoView({block:'start'}));
  }

  const turntable = page.querySelector('[data-rd-atlas]');
  if (!turntable) return;
  function loadTrimer() {
    const atlas = new Image(), surface = turntable.querySelector('[data-rd-turn-surface]');
    const sprite = surface.querySelector('i'), label = turntable.querySelector('label');
    const input = label.querySelector('input'), output = label.querySelector('output');
    let drag;
    function draw(value) {
      const frame = (value % 24 + 24) % 24;
      input.value = frame;
      input.setAttribute('aria-valuetext', frame * 15 + ' degrees');
      output.textContent = frame * 15 + '°';
      sprite.hidden = frame === 0;
      sprite.style.backgroundPosition = (frame % 6) * 20 + '% ' + Math.floor(frame / 6) * (100 / 3) + '%';
    }
    atlas.onload = () => {
      sprite.style.backgroundImage = 'url("' + atlas.src + '")';
      turntable.dataset.ready = '';
      label.hidden = false;
      input.addEventListener('input', () => draw(Number(input.value)));
      surface.addEventListener('pointerdown', event => {
        if (!event.isPrimary || event.button !== 0) return;
        drag = {id:event.pointerId, start:event.clientX, frame:Number(input.value)};
        surface.setPointerCapture(event.pointerId);
        turntable.dataset.dragging = '';
      });
      surface.addEventListener('pointermove', event => {
        if (drag?.id === event.pointerId) draw(drag.frame + Math.round((event.clientX - drag.start) * 24 / surface.clientWidth));
      });
      function release(event) {
        if (drag?.id !== event.pointerId) return;
        drag = null;
        delete turntable.dataset.dragging;
      }
      surface.addEventListener('pointerup', release);
      surface.addEventListener('pointercancel', release);
      surface.addEventListener('lostpointercapture', release);
    };
    atlas.src = turntable.dataset.rdAtlas;
  }
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) { observer.disconnect(); loadTrimer(); }
    }, {rootMargin:'350px'});
    observer.observe(turntable);
  } else loadTrimer();
})();
