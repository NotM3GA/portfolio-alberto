'use strict';

const $ = (selector, parent = document) => parent.querySelector(selector);
const $$ = (selector, parent = document) => [...parent.querySelectorAll(selector)];
const formatEuro = new Intl.NumberFormat('it-IT', { style: 'currency', currency: 'EUR' });

// Orologio locale di Treviso; nessuna richiesta esterna.
function updateClock() {
  const clock = $('[data-clock]');
  if (clock) clock.textContent = new Intl.DateTimeFormat('it-IT', { timeZone: 'Europe/Rome', hour: '2-digit', minute: '2-digit', second: '2-digit' }).format(new Date());
}
updateClock();
setInterval(updateClock, 1000);
$('[data-year]').textContent = new Date().getFullYear();

// Menu mobile e navigazione interna.
const menuButton = $('.menu-toggle');
const mobileNav = $('#mobile-nav');
function closeMenu() {
  menuButton.setAttribute('aria-expanded', 'false');
  menuButton.setAttribute('aria-label', 'Apri menu');
  mobileNav.hidden = true;
}
menuButton.addEventListener('click', () => {
  const open = menuButton.getAttribute('aria-expanded') !== 'true';
  menuButton.setAttribute('aria-expanded', String(open));
  menuButton.setAttribute('aria-label', open ? 'Chiudi menu' : 'Apri menu');
  mobileNav.hidden = !open;
});
$$('a', mobileNav).forEach(link => link.addEventListener('click', closeMenu));
document.addEventListener('keydown', event => { if (event.key === 'Escape') closeMenu(); });
window.matchMedia('(min-width: 701px)').addEventListener('change', event => { if (event.matches) closeMenu(); });

let scrollScheduled = false;
function updateScroll() {
  const range = document.documentElement.scrollHeight - window.innerHeight;
  $('.scroll-progress').style.width = (range > 0 ? window.scrollY / range * 100 : 0) + '%';
  const current = $$('main > section[id]').filter(section => section.getBoundingClientRect().top < 180).at(-1);
  $$('.nav a').forEach(link => {
    const active = current && link.hash === '#' + current.id;
    link.classList.toggle('active', Boolean(active));
    if (active) link.setAttribute('aria-current', 'location'); else link.removeAttribute('aria-current');
  });
  scrollScheduled = false;
}
window.addEventListener('scroll', () => { if (!scrollScheduled) { scrollScheduled = true; requestAnimationFrame(updateScroll); } }, { passive: true });
window.addEventListener('resize', updateScroll);
updateScroll();

// Una piccola citazione dei riquadri di sviluppo nel riferimento visivo.
const inspectToggle = $('.inspect-toggle');
function setInspect(enabled) {
  document.body.classList.toggle('inspect-mode', enabled);
  inspectToggle.setAttribute('aria-pressed', String(enabled));
  $('.inspect-notice').hidden = !enabled;
}
inspectToggle.addEventListener('click', () => setInspect(inspectToggle.getAttribute('aria-pressed') !== 'true'));
$('.inspect-notice button').addEventListener('click', () => setInspect(false));

// Filtri: il contenuto rimane una normale griglia accessibile.
$$('.filter').forEach(button => button.addEventListener('click', () => {
  $$('.filter').forEach(filter => {
    const active = filter === button;
    filter.classList.toggle('active', active);
    filter.setAttribute('aria-pressed', String(active));
  });
  $$('.project-card').forEach(card => { card.hidden = button.dataset.filter !== 'all' && card.dataset.category !== button.dataset.filter; });
  updateScroll();
}));

let toastTimeout;
function toast(message) {
  clearTimeout(toastTimeout);
  const element = $('.toast');
  element.textContent = message;
  element.classList.add('show');
  toastTimeout = setTimeout(() => element.classList.remove('show'), 3000);
}
$('.copy-profile').addEventListener('click', async event => {
  const button = event.currentTarget;
  try {
    if (!navigator.clipboard?.writeText) throw new Error('Clipboard unavailable');
    await navigator.clipboard.writeText(button.dataset.copy);
    toast('Email copiata: giavera.zans@gmail.com');
  } catch {
    // Il contatto resta selezionabile anche dove gli appunti non sono disponibili.
    let fallback = $('.copy-fallback');
    if (!fallback) {
      fallback = document.createElement('p');
      fallback.className = 'copy-fallback';
      fallback.textContent = button.dataset.copy;
      $('.contact-main').append(fallback);
    }
    const selection = window.getSelection();
    const range = document.createRange();
    range.selectNodeContents(fallback);
    selection.removeAllRanges();
    selection.addRange(range);
    toast('Seleziona e copia il contatto qui sotto.');
  }
});

const dialog = $('.project-dialog');
let cleanupDemo = () => {};
let openedBy = null;
function closeDemo() { dialog.close(); }
$('.dialog-close').addEventListener('click', closeDemo);
dialog.addEventListener('click', event => {
  if (event.target !== dialog) return;
  const rect = dialog.getBoundingClientRect();
  if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) closeDemo();
});
dialog.addEventListener('close', () => {
  cleanupDemo();
  cleanupDemo = () => {};
  document.body.style.overflow = '';
  openedBy?.focus({ preventScroll: true });
});
$$('[data-project]').forEach(card => card.addEventListener('click', () => {
  openedBy = card;
  cleanupDemo();
  $('#dialog-content').innerHTML = demoTemplates[card.dataset.project];
  $('#dialog-kicker').textContent = 'ZANNA / LAB — ' + ({ hmi: '01 · AUTOMAZIONE', money: '02 · WEB APP', data: '03 · SOFTWARE' })[card.dataset.project];
  dialog.showModal();
  document.body.style.overflow = 'hidden';
  cleanupDemo = demoInitializers[card.dataset.project]();
  dialog.scrollTop = 0;
}));

const demoTemplates = {
  hmi: `<h2 id="dialog-title">Control Room<span class="accent">.</span></h2>
    <p class="dialog-intro">Un motore virtuale, un setpoint e qualche segnale. Premi START, cambia la velocità e osserva la rampa. Il 100% corrisponde a 50 Hz.</p>
    <div class="lab-bar mono"><span>MOTOR_01 / VIRTUAL PLC</span><span class="lab-state" id="motor-state" role="status"><i></i> FERMO</span></div>
    <div class="control-body"><div class="control-display"><div class="motor-art" id="motor-art" aria-hidden="true"><svg viewBox="0 0 100 100" fill="none"><circle cx="50" cy="50" r="42" stroke="currentColor" stroke-width="1" opacity=".3"/><circle cx="50" cy="50" r="32" stroke="currentColor" stroke-width="1"/><g class="rotor" fill="currentColor"><path d="M50 42C29 10 65 5 65 30c0 8-4 14-9 18Z"/><path d="M58 50c32-21 37 15 12 15-8 0-14-4-18-9Z"/><path d="M50 58c21 32-15 37-15 12 0-8 4-14 9-18Z"/><path d="M42 50C10 71 5 35 30 35c8 0 14 4 18 9Z"/><circle cx="50" cy="50" r="7"/></g><path d="M20 89h60M28 87l6-10m38 10-6-10" stroke="currentColor"/></svg></div><output id="motor-frequency" aria-label="Frequenza attuale">0.0 <small>Hz</small></output><span class="mono">FREQUENZA ATTUALE</span></div><div class="control-settings"><label class="range-label" for="motor-range">SETPOINT <output id="motor-setpoint">75%</output></label><input id="motor-range" type="range" min="0" max="100" value="75" step="1" aria-describedby="hmi-range-help"><p id="hmi-range-help" class="demo-footnote">0–100% → 0–50 Hz · rampa simulata</p><div class="control-buttons"><button class="button button-primary" id="motor-start">▶ START</button><button class="button button-neutral" id="motor-stop" disabled>■ STOP</button></div><label class="lab-check"><input type="checkbox" id="motor-alarm"> Simula un allarme di processo</label></div></div><div class="demo-log" id="motor-log" role="log" aria-live="polite"></div><p class="demo-footnote">Simulazione didattica locale. Non è un sistema di controllo e non comunica con dispositivi reali.</p>`,
  money: `<h2 id="dialog-title">MoneyFlow<span class="accent">.</span></h2><p class="dialog-intro">Un piccolo esperimento di interfaccia: inserisci le entrate e le uscite del mese. I numeri qui sotto sono soltanto esempi e si aggiornano mentre scrivi.</p><div class="finance-controls"><label class="demo-label" for="budget-income">ENTRATE MENSILI (€)<input class="demo-input" id="budget-income" type="number" min="0" max="100000000" step="0.01" value="1200" inputmode="decimal"></label><label class="demo-label" for="budget-expenses">USCITE MENSILI (€)<input class="demo-input" id="budget-expenses" type="number" min="0" max="100000000" step="0.01" value="650" inputmode="decimal"></label></div><div class="finance-result"><div><span class="mono" id="budget-result-label">TI RESTANO</span><output id="budget-remaining" for="budget-income budget-expenses" aria-live="polite">550,00 €</output><p id="budget-explanation">Entrate meno uscite. Tutto qui.</p></div><div class="budget-donut" id="budget-donut" role="img" aria-label="54% delle entrate utilizzato"><span id="budget-percent">54%</span></div></div><div class="finance-legend"><span><i></i> USCITE</span><span><i></i> RESIDUO</span></div><p class="demo-footnote">Nessun account, nessun dato inviato. I valori si azzerano chiudendo la demo.</p>`,
  data: `<h2 id="dialog-title">Data Pipeline<span class="accent">.</span></h2><p class="dialog-intro">Una piccola automazione, da provare: incolla un CSV con separatore “;”. Le descrizioni vengono ripulite, i totali calcolati e il risultato diventa un nuovo file CSV.</p><div class="data-columns"><label class="demo-label" for="csv-input">01 / INPUT CSV<textarea class="demo-textarea" id="csv-input" spellcheck="false" maxlength="20000">articolo;quantita;prezzo_unitario
  sensore ;2;15.50
cavo;4;3.90
pulsante;3;7.20</textarea></label><div class="demo-label"><span id="csv-result-label">02 / OUTPUT</span><div class="data-output" aria-labelledby="csv-result-label"><pre id="csv-output">Premi «Esegui pipeline»
per generare il risultato.</pre></div></div></div><div class="pipeline-controls"><button class="button button-primary" id="csv-run">Esegui pipeline <span>↗</span></button><button class="text-link" id="csv-download" disabled>Scarica CSV <span>↓</span></button></div><p class="data-message" id="csv-message" role="status" aria-live="polite">Tre righe di esempio, pronte da elaborare.</p><p class="demo-footnote">Elaborazione locale in JavaScript. Il codice Python nella copertina illustra l’idea della pipeline. Il CSV accetta decimali con punto o virgola.</p>`
};

function initHmi() {
  let enabled = false;
  let actual = 0;
  let alarm = false;
  const range = $('#motor-range');
  const start = $('#motor-start');
  const stop = $('#motor-stop');
  const state = $('#motor-state');
  const frequency = $('#motor-frequency');
  const art = $('#motor-art');
  const log = $('#motor-log');
  const logs = [];
  function addLog(message) {
    const time = new Intl.DateTimeFormat('it-IT', { hour: '2-digit', minute: '2-digit', second: '2-digit' }).format(new Date());
    logs.push({ time, message });
    if (logs.length > 3) logs.shift();
    log.replaceChildren(...logs.map(entry => {
      const row = document.createElement('div');
      const timestamp = document.createElement('span');
      timestamp.className = 'log-time'; timestamp.textContent = entry.time;
      row.append(timestamp, document.createTextNode(entry.message));
      return row;
    }));
  }
  function updateState() {
    state.className = 'lab-state' + (alarm ? ' is-alarm' : enabled ? ' is-running' : '');
    state.innerHTML = '<i></i> ' + (alarm ? 'ALLARME' : enabled ? 'IN MARCIA' : 'FERMO');
    start.disabled = enabled || alarm;
    stop.disabled = !enabled;
  }
  range.addEventListener('input', () => { $('#motor-setpoint').textContent = range.value + '%'; });
  range.addEventListener('change', () => addLog('Setpoint → ' + range.value + '% / ' + (Number(range.value) / 2).toFixed(1) + ' Hz'));
  start.addEventListener('click', () => {
    if (alarm) return;
    enabled = true; updateState(); addLog('START → motore abilitato. Rampa in corso.');
  });
  stop.addEventListener('click', () => { enabled = false; updateState(); addLog('STOP → decelerazione fino a 0 Hz.'); });
  $('#motor-alarm').addEventListener('change', event => {
    alarm = event.currentTarget.checked;
    if (alarm) { enabled = false; actual = 0; }
    updateState();
    addLog(alarm ? 'ALLARME → motore fermato, avvio inibito.' : 'RESET → allarme rimosso. Premi START per ripartire.');
  });
  const interval = setInterval(() => {
    const target = enabled && !alarm ? Number(range.value) / 2 : 0;
    const delta = target - actual;
    actual = Math.abs(delta) < .15 ? target : actual + Math.sign(delta) * Math.min(Math.abs(delta), 1.25);
    frequency.innerHTML = actual.toFixed(1) + ' <small>Hz</small>';
    art.classList.toggle('is-running', actual > 0);
    art.style.setProperty('--rotor-speed', Math.max(.18, 1.5 - actual / 38) + 's');
    frequency.style.color = alarm ? 'var(--red)' : 'var(--text)';
  }, 100);
  addLog('PLC virtuale pronto. In attesa di START.');
  updateState();
  return () => clearInterval(interval);
}

function initMoney() {
  const incomeInput = $('#budget-income');
  const expensesInput = $('#budget-expenses');
  function update() {
    const valid = incomeInput.value !== '' && expensesInput.value !== '' && incomeInput.validity.valid && expensesInput.validity.valid;
    if (!valid) {
      $('#budget-remaining').textContent = '—';
      $('#budget-explanation').textContent = 'Inserisci due importi validi, maggiori o uguali a zero.';
      $('#budget-percent').textContent = '—';
      $('#budget-donut').style.background = '#30303a';
      $('#budget-donut').setAttribute('aria-label', 'Inserisci importi validi per calcolare il budget');
      return;
    }
    const income = Number(incomeInput.value);
    const expenses = Number(expensesInput.value);
    const balance = Math.round((income - expenses) * 100) / 100;
    const percentage = income > 0 ? Math.round(expenses / income * 100) : expenses > 0 ? null : 0;
    $('#budget-result-label').textContent = balance < 0 ? 'OLTRE LE ENTRATE' : 'TI RESTANO';
    $('#budget-remaining').textContent = formatEuro.format(Math.abs(balance));
    $('#budget-remaining').style.color = balance < 0 ? 'var(--red)' : 'var(--text)';
    $('#budget-explanation').textContent = balance < 0 ? 'Le uscite superano le entrate del mese.' : balance === 0 ? 'Entrate e uscite sono in equilibrio.' : 'Entrate meno uscite. Tutto qui.';
    const shown = percentage === null ? '—' : percentage + '%';
    $('#budget-percent').textContent = shown;
    const filled = percentage === null ? 100 : Math.min(100, Math.max(0, percentage));
    $('#budget-donut').style.background = `conic-gradient(var(--red) 0 ${filled}%, #30303a ${filled}% 100%)`;
    $('#budget-donut').setAttribute('aria-label', percentage === null ? 'Uscite presenti senza entrate' : percentage + '% delle entrate utilizzato');
  }
  incomeInput.addEventListener('input', update);
  expensesInput.addEventListener('input', update);
  update();
  return () => {};
}

// Parser per CSV con separatore ;, celle quotate ed escape di doppi apici.
function parseCsv(text) {
  const rows = [];
  let row = [], cell = '', quoted = false;
  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (char === '"') {
      if (quoted && text[i + 1] === '"') { cell += '"'; i++; }
      else if (quoted || cell.trim() === '') quoted = !quoted;
      else throw new Error('Virgolette non valide nella riga ' + (rows.length + 1) + '.');
    } else if (char === ';' && !quoted) {
      row.push(cell.trim()); cell = '';
    } else if ((char === '\n' || char === '\r') && !quoted) {
      if (char === '\r' && text[i + 1] === '\n') i++;
      row.push(cell.trim()); rows.push(row); row = []; cell = '';
    } else cell += char;
  }
  if (quoted) throw new Error('Manca la chiusura delle virgolette.');
  if (cell.length || row.length) { row.push(cell.trim()); rows.push(row); }
  return rows.filter(cells => cells.some(value => value !== ''));
}
function transformCsv(text) {
  const rows = parseCsv(text.replace(/^\uFEFF/, ''));
  if (rows.length < 2) throw new Error('Inserisci l’intestazione e almeno una riga di dati.');
  const expected = ['articolo', 'quantita', 'prezzo_unitario'];
  if (rows[0].length !== 3 || !expected.every((header, index) => rows[0][index].toLowerCase() === header)) throw new Error('Intestazione richiesta: articolo;quantita;prezzo_unitario');
  let total = 0;
  const output = rows.slice(1).map((cells, index) => {
    const rowNumber = index + 2;
    if (cells.length !== 3) throw new Error('Riga ' + rowNumber + ': servono 3 colonne separate da “;”.');
    const name = cells[0].replace(/\s+/g, ' ').trim().toUpperCase();
    if (!name) throw new Error('Riga ' + rowNumber + ': manca il nome dell’articolo.');
    if (!/^\d+$/.test(cells[1]) || !Number.isSafeInteger(Number(cells[1])) || Number(cells[1]) < 1) throw new Error('Riga ' + rowNumber + ': la quantità deve essere un intero positivo.');
    if (!/^\d+(?:[.,]\d{1,2})?$/.test(cells[2])) throw new Error('Riga ' + rowNumber + ': il prezzo deve essere positivo, con al massimo 2 decimali.');
    const quantity = Number(cells[1]);
    const unitPrice = Number(cells[2].replace(',', '.'));
    const cents = Math.round(unitPrice * 100);
    if (!Number.isSafeInteger(cents) || !Number.isSafeInteger(quantity * cents)) throw new Error('Riga ' + rowNumber + ': importo troppo grande.');
    const lineCents = quantity * cents;
    total += lineCents;
    if (!Number.isSafeInteger(total)) throw new Error('Il totale supera il limite di calcolo della demo.');
    return [name, String(quantity), (cents / 100).toFixed(2), (lineCents / 100).toFixed(2)];
  });
  function escapeCell(value) {
    // Protegge le descrizioni interpretate come formule dai fogli di calcolo.
    if (/^[=+@-]/.test(value)) value = "'" + value;
    return /[;"\n\r]/.test(value) ? '"' + value.replace(/"/g, '""') + '"' : value;
  }
  const csv = [['articolo', 'quantita', 'prezzo_unitario', 'totale'], ...output].map(row => row.map(escapeCell).join(';')).join('\r\n');
  return { csv, total: total / 100, count: output.length };
}
function initData() {
  let result = null;
  const input = $('#csv-input');
  const output = $('#csv-output');
  const message = $('#csv-message');
  const download = $('#csv-download');
  input.addEventListener('input', () => {
    result = null; download.disabled = true;
    message.classList.remove('error'); message.textContent = 'Input modificato. Esegui di nuovo la pipeline.';
    output.textContent = 'In attesa di elaborazione…';
  });
  $('#csv-run').addEventListener('click', () => {
    try {
      result = transformCsv(input.value);
      output.textContent = result.csv;
      message.textContent = '✓ ' + result.count + ' righe validate · Totale: ' + formatEuro.format(result.total) + ' · CSV pronto.';
      message.classList.remove('error');
      download.disabled = false;
    } catch (error) {
      result = null; download.disabled = true;
      output.textContent = 'Elaborazione interrotta.';
      message.textContent = error.message;
      message.classList.add('error');
    }
  });
  download.addEventListener('click', () => {
    if (!result) return;
    const blob = new Blob(['\uFEFF' + result.csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url; anchor.download = 'zanna-pipeline.csv';
    document.body.append(anchor); anchor.click(); anchor.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    toast('CSV esportato.');
  });
  return () => {};
}

const demoInitializers = { hmi: initHmi, money: initMoney, data: initData };
