/* Una piccola regia di costruzione, ispirata ai cursori di un editor collaborativo.
   Nessuna dipendenza. La pagina e le demo restano sempre navigabili. */
(() => {
  'use strict';
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  if (motion.matches || !('IntersectionObserver' in window)) return;
  const layer = document.createElement('div');
  layer.className = 'build-layer'; layer.setAttribute('aria-hidden', 'true');
  const controls = document.createElement('div');
  controls.className = 'build-controls';
  controls.innerHTML = '<span class="build-control-status"><i></i><span>LIVE BUILD</span></span><button type="button" aria-label="Salta la costruzione animata">Salta <span>↗</span></button>';
  document.body.append(layer, controls);
  const action = controls.querySelector('button');
  const status = controls.querySelector('.build-control-status > span');
  let generation = 0, observer, agents = [], tasks = [], pendingTimers = new Set();
  let inProgress = 0, initialBuild = true, initialTimer;
  const ease = t => 1 - Math.pow(1 - t, 3);
  const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
  const viewport = rect => rect.bottom > 0 && rect.top < innerHeight && rect.right > 0 && rect.left < innerWidth;

  function drawDock() {
    const building = initialBuild || inProgress > 0;
    controls.classList.toggle('is-building', building);
    status.textContent = building ? 'LIVE BUILD' : 'BUILT WITH CODE';
    action.innerHTML = building ? 'Salta <span>↗</span>' : '<span>↻</span> Rivedi animazione';
    action.setAttribute('aria-label', building ? 'Salta la costruzione animata' : 'Rivedi la costruzione del sito con i cursori');
  }

  function createAgent(name, color) {
    const cursor = document.createElement('div'); cursor.className = 'build-agent';
    cursor.style.setProperty('--agent', color);
    cursor.innerHTML = '<svg viewBox="0 0 24 30"><path d="M3 2 5 24l6-8 10-3Z"/></svg><span class="build-agent-name">' + name + '<span class="build-agent-action"></span></span>';
    const frame = document.createElement('div'); frame.className = 'build-frame';
    frame.style.setProperty('--agent', color);
    frame.innerHTML = Array.from({length:8}, () => '<i class="build-handle"></i>').join('') + '<span class="build-frame-title"></span><span class="build-frame-size"></span>';
    layer.append(frame, cursor);
    return { cursor, frame, queue: Promise.resolve(), x: innerWidth * .6, y: innerHeight * .35 };
  }

  function move(agent, x, y) {
    // Le etichette restano dentro lo schermo, anche su iPhone.
    agent.x = Math.max(5, Math.min(innerWidth - 106, x));
    agent.y = Math.max(6, Math.min(innerHeight - 52, y));
    agent.cursor.style.transform = `translate3d(${agent.x}px,${agent.y}px,0)`;
  }

  function frameAt(agent, rect, progress = 1) {
    const width = Math.max(5, rect.width * progress), height = Math.max(5, rect.height * progress);
    agent.frame.style.transform = `translate3d(${rect.left}px,${rect.top}px,0)`;
    agent.frame.style.width = width + 'px'; agent.frame.style.height = height + 'px';
    agent.frame.querySelector('.build-frame-size').textContent = Math.round(width) + ' × ' + Math.round(height);
  }

  function writeGlyphs(task) {
    if (task.glyphs) return task.glyphs;
    const walker = document.createTreeWalker(task.element, NodeFilter.SHOW_TEXT);
    const nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    task.glyphs = [];
    for (const node of nodes) {
      const fragment = document.createDocumentFragment();
      for (const char of Array.from(node.textContent)) {
        const span = document.createElement('span'); span.className = 'build-glyph';
        span.textContent = char; fragment.append(span); task.glyphs.push(span);
      }
      node.replaceWith(fragment);
    }
    return task.glyphs;
  }

  function restore(task) {
    task.done = true;
    task.element.classList.remove('build-piece', 'build-pending');
    task.element.style.clipPath = task.originalClip;
    if (task.glyphs) {
      task.glyphs.forEach(span => span.replaceWith(document.createTextNode(span.textContent)));
      task.element.normalize(); task.glyphs = null;
    }
  }

  // Ogni passaggio è annullabile; fuori dallo schermo il contenuto viene completato subito.
  function tween(duration, token, update) {
    return new Promise(resolve => {
      let start, raf, settled = false;
      const end = result => { if (settled) return; settled = true; clearTimeout(watchdog); cancelAnimationFrame(raf); resolve(result); };
      const watchdog = setTimeout(() => end(false), duration + 2000);
      function tick(now) {
        if (settled) return;
        if (token !== generation) return end(false);
        start ??= now;
        const progress = Math.min(1, (now - start) / duration);
        try { if (update(progress) === false || progress === 1) return end(true); }
        catch { return end(false); }
        raf = requestAnimationFrame(tick);
      }
      raf = requestAnimationFrame(tick);
    });
  }

  async function build(task, agent, token) {
    if (token !== generation || task.done) return;
    if (!viewport(task.element.getBoundingClientRect()) || document.hidden) { restore(task); return; }
    inProgress++; drawDock();
    const cursor = agent.cursor, frame = agent.frame;
    const startX = agent.x, startY = agent.y;
    cursor.classList.add('visible');
    cursor.querySelector('.build-agent-action').textContent = 'select';
    frame.querySelector('.build-frame-title').textContent = task.label;
    try {
      await tween(340, token, p => {
        const r = task.element.getBoundingClientRect();
        move(agent, startX + (r.left + 4 - startX) * ease(p), startY + (r.top + 4 - startY) * ease(p) - Math.sin(p * Math.PI) * 30);
      });
      if (token !== generation || task.done) return;
      cursor.classList.add('clicking');
      const glyphs = task.type === 'type' ? writeGlyphs(task) : null;
      task.element.classList.remove('build-pending');
      frame.classList.add('visible');
      cursor.querySelector('.build-agent-action').textContent = glyphs ? 'typing…' : 'building…';
      let inked = 0;
      await tween(task.duration, token, p => {
        if (task.done) return false;
        const r = task.element.getBoundingClientRect();
        if (!viewport(r) || document.hidden) return false;
        const progress = ease(p), frameProgress = glyphs ? ease(Math.min(1, p * 3.5)) : progress;
        frameAt(agent, r, frameProgress);
        if (glyphs) {
          // La struttura resta stabile; i caratteri si scrivono senza spostare il layout.
          task.element.style.clipPath = `inset(0 ${(1 - frameProgress) * 100}% 0 0)`;
          const count = Math.min(glyphs.length, Math.ceil(glyphs.length * p));
          while (inked < count) glyphs[inked++].classList.add('inked');
          const last = glyphs[Math.max(0, count - 1)]?.getBoundingClientRect();
          move(agent, last ? last.right + 7 : r.left, last ? last.bottom + 2 : r.top);
        } else {
          task.element.style.clipPath = `inset(0 ${(1 - progress) * 100}% ${(1 - progress) * 100}% 0)`;
          move(agent, r.left + r.width * progress, r.top + r.height * progress);
        }
      });
      if (token !== generation) return;
      restore(task);
      cursor.classList.remove('clicking');
      cursor.querySelector('.build-agent-action').textContent = 'done ✓';
      const r = task.element.getBoundingClientRect(); frameAt(agent, r);
      await pause(220);
    } finally {
      if (token === generation) {
        restore(task); cursor.classList.remove('visible', 'clicking'); frame.classList.remove('visible');
        inProgress = Math.max(0, inProgress - 1); drawDock();
      }
    }
  }

  function enqueue(task, delay = 0) {
    if (task.queued || task.done) return;
    task.queued = true;
    const token = generation, agent = agents[task.agent % agents.length];
    const timer = setTimeout(() => {
      pendingTimers.delete(timer);
      if (token !== generation) return;
      agent.queue = agent.queue.then(() => build(task, agent, token)).catch(() => { if (token === generation) restore(task); });
    }, delay);
    pendingTimers.add(timer);
  }

  function add(selector, agent, type, duration, label, initialDelay) {
    document.querySelectorAll(selector).forEach((element, i) => {
      const task = { element, agent: agent + i, type, duration, label, originalClip: element.style.clipPath, done: false, queued: false };
      element.classList.add('build-piece', 'build-pending'); tasks.push(task);
      if (initialDelay !== undefined) enqueue(task, initialDelay + i * 100);
      else observer.observe(element);
    });
  }

  function finishAll() {
    generation++; clearTimeout(initialTimer);
    pendingTimers.forEach(clearTimeout); pendingTimers.clear();
    observer?.disconnect(); tasks.forEach(restore);
    agents.forEach(agent => { agent.cursor.classList.remove('visible'); agent.frame.classList.remove('visible'); });
    initialBuild = false; inProgress = 0; drawDock();
  }

  function start() {
    finishAll();
    tasks = []; layer.replaceChildren(); initialBuild = true;
    agents = [createAgent('layout', '#80b9ff'), createAgent('visual', '#a9e9d7'), createAgent('code', '#efb5dd')];
    observer = new IntersectionObserver(entries => {
      for (const entry of entries) if (entry.isIntersecting) {
        observer.unobserve(entry.target);
        const task = tasks.find(t => t.element === entry.target);
        if (task) enqueue(task, 80 + (task.agent % 3) * 120);
      }
    }, { threshold: .13, rootMargin: '0px 0px -4% 0px' });
    // Tre cursori lavorano in parallelo, come in un editor collaborativo.
    add('.name-wrap', 0, 'type', 1450, 'H1 / ALBERTO ZANATTA', 160);
    add('.hero-visual', 1, 'draw', 2200, 'FRAME / CODE → REALITY', 350);
    add('.hero-role', 2, 'type', 1200, 'TEXT / SOFTWARE & PLC/HMI', 1000);
    add('.hero-description', 0, 'type', 2100, 'TEXT / HELLO WORLD', 2100);
    add('.hero-index', 2, 'draw', 1500, 'AUTO LAYOUT / FOCUS', 2800);
    add('.hero-actions', 0, 'draw', 900, 'COMPONENT / ACTIONS', 4700);
    add('.about-copy h2', 0, 'type', 1000, 'H2 / ABOUT');
    add('.about-copy > p', 1, 'type', 1050, 'TEXT / PROFILE');
    add('.about-facts > div', 2, 'draw', 650, 'FRAME / DETAILS');
    add('.section-heading h2', 0, 'type', 1200, 'H2 / SECTION');
    add('.section-heading > p', 2, 'type', 900, 'TEXT / INTRO');
    add('.project-card', 1, 'draw', 1100, 'COMPONENT / PROJECT');
    add('.stack-row', 0, 'draw', 800, 'AUTO LAYOUT / STACK');
    add('.contact-kicker', 2, 'type', 750, 'TEXT / LET’S CONNECT');
    add('.contact h2', 0, 'type', 1250, 'H2 / CONTACT');
    add('.contact-bottom', 1, 'draw', 800, 'COMPONENT / CONTACT');
    const token = generation;
    initialTimer = setTimeout(() => { if (token === generation) { initialBuild = false; drawDock(); } }, 6400);
    drawDock();
  }

  action.addEventListener('click', () => {
    if (initialBuild || inProgress) finishAll();
    else {
      const previous = document.documentElement.style.scrollBehavior;
      document.documentElement.style.scrollBehavior = 'auto'; window.scrollTo(0, 0);
      start(); requestAnimationFrame(() => { document.documentElement.style.scrollBehavior = previous; });
    }
  });
  // La navigazione da tastiera e le preferenze di accessibilità hanno precedenza sull’effetto.
  document.addEventListener('keydown', event => { if (event.key === 'Tab' || event.key === 'Escape') finishAll(); });
  document.addEventListener('focusin', event => {
    const task = tasks.find(t => !t.done && t.element.contains(event.target));
    if (task) restore(task);
  });
  motion.addEventListener('change', event => { if (event.matches) { finishAll(); layer.remove(); controls.remove(); } });
  // Un retour depuis une ancre garde sa position; seuls les éléments visibles sont animés.
  start();
})();
