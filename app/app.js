'use strict';
// Saans Saathi: a voice-first TB symptom check and daily medicine check-in.
// Speech in and out come from the browser. There is no backend and no API key, and plain rules decide every result.

const $ = (id) => document.getElementById(id);
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
const CANCEL = new Error('cancel');
const quiet = (fn) => { try { fn(); } catch (e) { /* storage and speech can fail; the app carries on */ } };
const save = (k, v) => quiet(() => localStorage.setItem(k, JSON.stringify(v)));
const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) || d; } catch (e) { return d; } };

// Hinglish reuses the English text and only switches speech recognition to Hindi.
const T = {
  en: {
    sub: 'TB screening and treatment companion', check: 'Symptom Check', daily: 'Daily Check-in',
    dash: 'Health Worker Dashboard', back: 'Home', repeat: 'Repeat', slow: 'Slower voice',
    consent: 'I will ask a few questions about your health. This app does not save your voice. Is that okay?',
    q: {
      cough: 'How long have you had a cough?', fever: 'Do you have fever?',
      sweats: 'Do you sweat at night?', weight: 'Have you lost weight?',
      blood: 'Have you coughed up blood?', contact: 'Does anyone close to you have TB?'
    },
    confirm: 'You said: {v}. Is that correct?', yes: 'Yes', no: 'No', wk: 'weeks', dy: 'days', mo: 'month(s)',
    d1: 'Less than 2 weeks', d2: '2 to 4 weeks', d3: 'More than a month',
    retry: 'I could not hear well. Please say it again.', tap: 'Please tap an answer.',
    micBlocked: 'The microphone is blocked. Click the lock icon next to the address bar and allow it.',
    noMic: 'No microphone was found.', net: 'Speech recognition needs an internet connection.',
    noSpeech: 'I did not hear anything. Check that the right microphone is selected.',
    speakNow: 'Speak now.', voice: 'Voice',
    noise: 'Background noise. Move somewhere quieter or closer to the phone.',
    nosr: 'Voice input is not supported on this browser. Please tap the buttons.',
    resTest: 'You should get a TB test at a government health centre soon.',
    resUrgent: 'Please go to a health centre today.',
    resOk: 'Your answers do not suggest TB, but if symptoms continue, please visit the health centre.',
    disc: 'I am not a doctor. This is not a diagnosis.', centres: 'Sample testing centres (demo data)',
    answers: 'Your answers', who: 'Who is checking in?', took: 'Did you take your TB medicine today?',
    why: 'Why not?', problems: 'Any problems today?',
    missedMsg: 'Please do not stop your medicine. Your health worker will contact you.',
    urgentMsg: 'Please contact your health worker today.', thanks: 'Thank you. See you tomorrow.',
    names: { cough: 'Cough', fever: 'Fever', sweats: 'Night sweats', weight: 'Weight loss', blood: 'Blood in cough', contact: 'TB contact' },
    whyOpts: [['forgot', 'Forgot'], ['better', 'Felt better'], ['side', 'Side effects'], ['out', 'Ran out']],
    probOpts: [['yellow', 'Yellow eyes'], ['vomit', 'Repeated vomiting'], ['rash', 'Rash'], ['numb', 'Numbness'], ['dizzy', 'Dizziness'], ['none', 'None']],
    th: ['Patient', 'Last check-in', 'Missed in a row', 'Flag', 'Status'],
    st: { green: 'On track', amber: 'Follow up', red: 'Urgent' }
  },
  hi: {
    sub: 'टीबी जाँच और इलाज का साथी', check: 'लक्षण जाँच', daily: 'रोज़ की जाँच',
    dash: 'स्वास्थ्यकर्मी स्क्रीन', back: 'होम', repeat: 'दोबारा सुनें', slow: 'धीमी आवाज़',
    consent: 'आपसे सेहत के कुछ सवाल पूछे जाएँगे। यह ऐप आपकी आवाज़ सेव नहीं करता। क्या यह ठीक है?',
    q: {
      cough: 'आपको कितने समय से खाँसी है?', fever: 'क्या आपको बुखार है?',
      sweats: 'क्या रात को पसीना आता है?', weight: 'क्या आपका वज़न कम हुआ है?',
      blood: 'क्या खाँसी में खून आया है?', contact: 'क्या आपके घर या आसपास किसी को टीबी है?'
    },
    confirm: 'आपने कहा: {v}। क्या यह सही है?', yes: 'हाँ', no: 'नहीं', wk: 'हफ्ते', dy: 'दिन', mo: 'महीने',
    d1: '2 हफ्ते से कम', d2: '2 से 4 हफ्ते', d3: 'एक महीने से ज़्यादा',
    retry: 'मुझे ठीक से सुनाई नहीं दिया। कृपया फिर से बोलिए।', tap: 'कृपया एक जवाब दबाइए।',
    micBlocked: 'माइक्रोफ़ोन बंद है। एड्रेस बार के पास ताले के निशान पर क्लिक करके उसे चालू करें।',
    noMic: 'माइक्रोफ़ोन नहीं मिला।', net: 'आवाज़ पहचानने के लिए इंटरनेट चाहिए।',
    noSpeech: 'कुछ सुनाई नहीं दिया। जाँचिए कि सही माइक्रोफ़ोन चुना है।',
    speakNow: 'अब बोलिए।', voice: 'आवाज़',
    noise: 'आसपास शोर है। शांत जगह जाइए या फ़ोन पास लाइए।',
    nosr: 'इस ब्राउज़र में आवाज़ से जवाब नहीं चलेगा। कृपया बटन दबाइए।',
    resTest: 'आपको जल्दी सरकारी स्वास्थ्य केंद्र में टीबी की जाँच करानी चाहिए।',
    resUrgent: 'कृपया आज ही स्वास्थ्य केंद्र जाइए।',
    resOk: 'आपके जवाबों से टीबी का संकेत नहीं मिलता, लेकिन लक्षण बने रहें तो स्वास्थ्य केंद्र जाइए।',
    disc: 'मैं डॉक्टर नहीं हूँ। यह कोई निदान नहीं है।', centres: 'जाँच केंद्र के नमूने (डेमो डेटा)',
    answers: 'आपके जवाब', who: 'कौन जाँच करा रहा है?', took: 'क्या आज आपने टीबी की दवा ली?',
    why: 'दवा क्यों नहीं ली?', problems: 'आज कोई तकलीफ है?',
    missedMsg: 'कृपया दवा बंद न करें। आपके स्वास्थ्यकर्मी आपसे संपर्क करेंगे।',
    urgentMsg: 'कृपया आज ही अपने स्वास्थ्यकर्मी से संपर्क करें।', thanks: 'धन्यवाद। कल फिर मिलेंगे।',
    names: { cough: 'खाँसी', fever: 'बुखार', sweats: 'रात का पसीना', weight: 'वज़न घटना', blood: 'खाँसी में खून', contact: 'टीबी का संपर्क' },
    whyOpts: [['forgot', 'भूल गया'], ['better', 'ठीक लग रहा था'], ['side', 'दवा से तकलीफ'], ['out', 'दवा खत्म']],
    probOpts: [['yellow', 'आँखें पीली'], ['vomit', 'बार-बार उल्टी'], ['rash', 'दाने'], ['numb', 'सुन्नपन'], ['dizzy', 'चक्कर'], ['none', 'कोई नहीं']],
    th: ['मरीज़', 'आखिरी जाँच', 'लगातार छूटी खुराक', 'निशान', 'स्थिति'],
    st: { green: 'ठीक', amber: 'फ़ॉलो-अप', red: 'तुरंत' }
  }
};

// Words we listen for, in Hindi, Hinglish and English.
const YES = ['haan', 'han', 'ha', 'ji', 'hanji', 'yes', 'yeah', 'yep', 'theek', 'thik', 'sahi', 'हाँ', 'हां', 'हा', 'जी', 'ठीक', 'सही', 'यस', 'येस', 'ओके', 'ok', 'okay'];
const NO = ['nahi', 'nahin', 'nhi', 'no', 'na', 'nope', 'नहीं', 'नही', 'ना', 'नो', 'नॉ', 'नहि', 'नहिं', 'नाही', 'नाहीं', 'नहीँ', 'nahee'];
const NUM = {
  ek: 1, one: 1, 'एक': 1, do: 2, two: 2, 'दो': 2, teen: 3, three: 3, 'तीन': 3, char: 4, four: 4, 'चार': 4,
  paanch: 5, panch: 5, five: 5, 'पांच': 5, 'पाँच': 5, chhe: 6, six: 6, 'छह': 6, saat: 7, seven: 7, 'सात': 7, aath: 8, eight: 8, 'आठ': 8
};
const WHY = [['forgot', /bhool|bhul|forgot|भूल/], ['side', /ulti|takleef|side|तकलीफ|उल्टी/], ['out', /khatam|finished|ran out|खत्म/], ['better', /theek|better|accha|ठीक|अच्छा/]];
const PROB = [['yellow', /peel|yellow|पील/], ['vomit', /ulti|vomit|उल्टी/], ['rash', /dane|rash|दाने/], ['numb', /sunn|numb|सुन्न/], ['dizzy', /chakkar|dizz|चक्कर/]];
const CENTRES = ['Sample PHC, Ward 1', 'Sample CHC, Block HQ', 'Sample TB Unit, District Hospital'];
const SEED = [
  { id: 1, name: 'Ramu', missed: 0, flag: '', urgent: false, last: 'Today' },
  { id: 2, name: 'Sita', missed: 3, flag: '', urgent: false, last: '3 days ago' },
  { id: 3, name: 'Mohan', missed: 1, flag: '', urgent: false, last: 'Yesterday' },
  { id: 4, name: 'Geeta', missed: 0, flag: 'dizzy', urgent: false, last: 'Today' },
  { id: 5, name: 'Karan', missed: 0, flag: '', urgent: false, last: 'Today' }
];

let lang = 'hi';
let L = T.hi;
let rate = 0.95;
let run = 0;
let rec = null;
let pending = null;
let current = '';
let lastError = '';
let patients = load('patients', SEED);

const recLang = () => (lang === 'en' ? 'en-IN' : 'hi-IN');
const ttsLang = () => (lang === 'hi' ? 'hi-IN' : 'en-IN'); // Hinglish text is English, so an English voice speaks it
const YN = () => [[true, L.yes], [false, L.no]];
const DUR = () => [['lt2', L.d1], ['2to4', L.d2], ['gt4', L.d3]];
const BUCKET = { lt2: 7, '2to4': 21, gt4: 45 };
const toDays = (v) => (typeof v === 'string' ? BUCKET[v] : v);
const fmtYN = (v) => (v ? L.yes : L.no);
const fmtDur = (v) => {
  if (typeof v === 'string') return { lt2: L.d1, '2to4': L.d2, gt4: L.d3 }[v];
  if (v >= 30 && v % 30 === 0) return `${v / 30} ${L.mo}`;
  return v >= 14 && v % 7 === 0 ? `${v / 7} ${L.wk}` : `${v} ${L.dy}`;
};
const fmtOpt = (opts) => (v) => opts.find((o) => o[0] === v)[1];

const words = (t) => t.toLowerCase().replace(/[.,!?।]/g, ' ').split(/\s+/).filter(Boolean);

function parseYN(t) {
  const w = words(t);
  if (w.some((x) => NO.includes(x))) return false;
  if (w.some((x) => YES.includes(x))) return true;
  return null;
}

function parseDays(t) {
  const s = t.toLowerCase();
  let n = null;
  for (const x of words(t)) {
    if (/^\d+$/.test(x)) n = Number(x);
    else if (NUM[x]) n = NUM[x];
  }
  const unit = /hafta|hafte|week|हफ्त|सप्ताह/.test(s) ? 7 : /mahin|month|महीन/.test(s) ? 30 : /\bdin\b|day|दिन/.test(s) ? 1 : 0;
  if (!unit) return null;
  return (n === null ? 1 : n) * unit;
}

function parse(kind, t) {
  if (kind === 'yn') return parseYN(t);
  if (kind === 'dur') return parseDays(t);
  const s = t.toLowerCase();
  for (const [k, re] of kind === 'why' ? WHY : PROB) if (re.test(s)) return k;
  return kind === 'prob' && parseYN(t) === false ? 'none' : null;
}

// The recognizer offers several guesses; use the first one we can understand.
function parseAny(kind, guesses) {
  for (const g of guesses) {
    const v = parse(kind, g);
    if (v !== null) return v;
  }
  return null;
}

// Picks the clearest installed voice for the language: "Natural" voices first, then online ones.
// A voice chosen from the menu is remembered.
function pickVoice() {
  const base = ttsLang().slice(0, 2);
  const pool = speechSynthesis.getVoices().filter((v) => v.lang.toLowerCase().startsWith(base));
  const saved = load('voice-' + base, '');
  const score = (v) => (/natural/i.test(v.name) ? 6 : 0)
    + (v.lang.replace('_', '-').toLowerCase() === ttsLang().toLowerCase() ? 3 : 0)
    + (/online|google/i.test(v.name) ? 2 : 0);
  return pool.find((v) => v.name === saved) || pool.sort((a, b) => score(b) - score(a))[0] || null;
}

function fillVoices() {
  const sel = $('voiceSel');
  if (!('speechSynthesis' in window)) { sel.hidden = true; return; }
  const base = ttsLang().slice(0, 2);
  const pool = speechSynthesis.getVoices().filter((v) => v.lang.toLowerCase().startsWith(base));
  const best = pool.length ? pickVoice() : null;
  sel.hidden = pool.length === 0;
  sel.innerHTML = '';
  pool.forEach((v) => {
    const o = document.createElement('option');
    o.value = v.name;
    o.textContent = v.name;
    o.selected = !!best && v.name === best.name;
    sel.appendChild(o);
  });
}

function speak(text) {
  current = text;
  return new Promise((res) => {
    if (!('speechSynthesis' in window)) return res();
    const voice = pickVoice();
    // No voice installed for this language: show the text only instead of waiting for speech that never comes.
    if (speechSynthesis.getVoices().length && !voice) return res();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = voice ? voice.lang : ttsLang();
    if (voice) u.voice = voice;
    u.rate = rate;
    u.onend = u.onerror = () => res();
    speechSynthesis.cancel();
    setTimeout(() => speechSynthesis.speak(u), 60); // speaking straight after cancel() can drop the sentence in Chrome
    setTimeout(res, Math.min(15000, 3000 + text.length * 80));
  });
}

// Listens until the answer is understood or 7 seconds pass. The mic ring and "Speak now"
// appear only once the browser is really capturing audio, so there is no talking too early.
function listen(kind) {
  return new Promise((res) => {
    if (!SR) return res(null);
    const sr = new SR();
    rec = sr;
    sr.lang = recLang();
    sr.interimResults = true;
    sr.continuous = true;
    sr.maxAlternatives = 5;
    let best = null;
    lastError = '';
    const timer = setTimeout(() => quiet(() => sr.stop()), 7000);
    sr.onaudiostart = () => { $('mic').classList.add('on'); showStatus(L.speakNow); };
    sr.onresult = (e) => {
      const r = e.results[e.results.length - 1];
      $('heard').textContent = r[0].transcript;
      best = { text: r[0].transcript, conf: r[0].confidence, alts: Array.from(r, (a) => a.transcript) };
      // Stop as soon as we understand it: a short word like "no" may never get a final result.
      if (parseAny(kind, best.alts) !== null) quiet(() => sr.stop());
    };
    sr.onerror = (e) => { lastError = e.error; };
    sr.onend = () => { clearTimeout(timer); $('mic').classList.remove('on'); showStatus(''); res(best); };
    try { sr.start(); } catch (e) { res(null); }
  });
}

function choose(v) {
  if (rec) quiet(() => rec.abort());
  if (pending) { const p = pending; pending = null; p({ tap: v }); }
}

function cancelFlow() {
  run++;
  if ('speechSynthesis' in window) speechSynthesis.cancel();
  if (rec) quiet(() => rec.abort());
  if (pending) { const p = pending; pending = null; p({ cancel: true }); }
}

// Waits for a spoken answer or a tapped button. After two failed tries it uses buttons only.
async function getAnswer(kind, opts, voice = true) {
  const mine = run;
  $('opts').innerHTML = '';
  opts.forEach(([v, label]) => {
    const b = document.createElement('button');
    b.textContent = label;
    b.onclick = () => choose(v);
    $('opts').appendChild(b);
  });
  let fails = voice && SR ? 0 : 2;
  if (voice && !SR) hint(L.nosr);
  for (;;) {
    const r = await new Promise((res) => {
      pending = res;
      if (fails < 2) listen(kind).then((v) => { if (pending === res) { pending = null; res({ voice: v }); } });
    });
    if (mine !== run || r.cancel) throw CANCEL;
    if (r.tap !== undefined) return { value: r.tap, byVoice: false };
    const v = r.voice ? parseAny(kind, r.voice.alts || [r.voice.text]) : null;
    if (v !== null) { hint(''); return { value: v, byVoice: true }; }
    if (['not-allowed', 'service-not-allowed', 'audio-capture', 'network'].includes(lastError)) {
      fails = 2; // no point retrying; say why and use the buttons
      const why = { 'not-allowed': L.micBlocked, 'service-not-allowed': L.micBlocked, 'audio-capture': L.noMic, network: L.net };
      hint(`${why[lastError]} ${L.tap}`);
      continue;
    }
    fails++;
    const noisy = !r.voice || (r.voice.conf && r.voice.conf < 0.5);
    hint((fails < 2 ? L.retry : L.tap) + (noisy ? ' ' + (lastError === 'no-speech' || !r.voice ? L.noSpeech : L.noise) : ''));
    if (fails < 2) await speak(L.retry);
  }
}

const hint = (m) => { $('hint').textContent = m; };
const showStatus = (m) => { $('status').textContent = m; };
const go = (view) => ['home', 'flow', 'dash'].forEach((v) => { $(v).hidden = v !== view; });

function setQ(text) {
  $('q').textContent = text;
  $('heard').textContent = '';
  $('hint').textContent = '';
  $('status').textContent = '';
  $('result').innerHTML = '';
  $('opts').innerHTML = '';
  current = text;
}

// Asks one question, repeats the answer back when it came from voice, and waits for confirmation.
async function ask(text, kind, opts, fmt) {
  for (;;) {
    setQ(text);
    await speak(text);
    const a = await getAnswer(kind, opts);
    if (!a.byVoice) return a.value;
    const ct = L.confirm.replace('{v}', fmt(a.value));
    setQ(ct);
    await speak(ct);
    if ((await getAnswer('yn', YN())).value) return a.value;
  }
}

function endButtons() {
  $('opts').innerHTML = '';
  [[L.dash, () => { renderDash(); go('dash'); }], [L.back, () => go('home')]].forEach(([label, fn]) => {
    const b = document.createElement('button');
    b.textContent = label;
    b.onclick = fn;
    $('opts').appendChild(b);
  });
}

function startFlow(fn) {
  cancelFlow();
  go('flow');
  (async () => { try { await fn(); } catch (e) { if (e !== CANCEL) console.error(e); } })();
}

async function symptomCheck() {
  setQ(L.consent);
  await speak(L.consent);
  if (!(await getAnswer('yn', YN())).value) return go('home');
  const a = { cough: await ask(L.q.cough, 'dur', DUR(), fmtDur) };
  for (const k of ['fever', 'sweats', 'weight', 'blood', 'contact']) a[k] = await ask(L.q[k], 'yn', YN(), fmtYN);
  await showResult(a);
}

// Fixed rules, no AI judgment: blood means urgent; 2+ weeks of cough or 2+ other symptoms means test.
function decide(a) {
  const others = ['fever', 'sweats', 'weight', 'blood'].filter((k) => a[k]).length;
  if (a.blood) return 'resUrgent';
  return toDays(a.cough) >= 14 || others >= 2 ? 'resTest' : 'resOk';
}

async function showResult(a) {
  const key = decide(a);
  setQ(L[key]);
  const rows = Object.keys(L.names).map((k) => `<li>${L.names[k]}: ${k === 'cough' ? fmtDur(a[k]) : fmtYN(a[k])}</li>`).join('');
  const centres = key === 'resOk' ? '' : `<h3>${L.centres}</h3><ul>${CENTRES.map((c) => `<li>${c}</li>`).join('')}</ul>`;
  $('result').innerHTML = `<div class="card ${key}"><h3>${L.answers}</h3><ul>${rows}</ul>${centres}<p class="disc">${L.disc}</p></div>`;
  endButtons();
  await speak(`${L[key]} ${L.disc}`);
}

async function daily() {
  setQ(L.who);
  const pid = (await getAnswer('pick', patients.map((p) => [p.id, p.name]), false)).value;
  const p = patients.find((x) => x.id === pid);
  const took = await ask(L.took, 'yn', YN(), fmtYN);
  let msg = L.thanks;
  let pr = 'none';
  if (!took) {
    await ask(L.why, 'why', L.whyOpts, fmtOpt(L.whyOpts));
    msg = L.missedMsg;
  } else {
    pr = await ask(L.problems, 'prob', L.probOpts, fmtOpt(L.probOpts));
    if (pr === 'yellow' || pr === 'vomit') msg = L.urgentMsg;
  }
  // Save only after every question is answered, so leaving midway changes nothing.
  p.last = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  p.missed = took ? 0 : p.missed + 1;
  if (took) { p.flag = pr === 'none' ? '' : pr; p.urgent = pr === 'yellow' || pr === 'vomit'; }
  save('patients', patients);
  setQ(msg);
  endButtons();
  await speak(msg);
}

const status = (p) => (p.urgent || p.missed >= 3 ? 'red' : p.missed > 0 || p.flag ? 'amber' : 'green');

function renderDash() {
  const head = `<tr>${L.th.map((h) => `<th>${h}</th>`).join('')}</tr>`;
  const rows = patients.map((p) => {
    const s = status(p);
    const flag = p.flag ? fmtOpt(L.probOpts)(p.flag) : '-';
    return `<tr><td>${p.name}</td><td>${p.last}</td><td>${p.missed}</td><td>${flag}</td><td><span class="dot ${s}"></span>${L.st[s]}</td></tr>`;
  });
  $('tbl').innerHTML = head + rows.join('');
}

function setLang(l) {
  lang = l;
  L = T[l === 'mix' ? 'en' : l];
  document.documentElement.lang = l === 'hi' ? 'hi' : 'en';
  fillVoices();
  document.querySelectorAll('[data-t]').forEach((el) => { el.textContent = L[el.dataset.t]; });
  document.querySelectorAll('[data-lang]').forEach((b) => b.classList.toggle('on', b.dataset.lang === l));
  renderDash();
}

document.querySelectorAll('[data-lang]').forEach((b) => { b.onclick = () => { cancelFlow(); setLang(b.dataset.lang); go('home'); }; });
$('bCheck').onclick = () => startFlow(symptomCheck);
$('bDaily').onclick = () => startFlow(daily);
$('bDash').onclick = () => { renderDash(); go('dash'); };
$('bHome').onclick = $('bHome2').onclick = () => { cancelFlow(); go('home'); };
$('bRepeat').onclick = () => speak(current);
$('bSlow').onclick = () => { rate = rate > 0.8 ? 0.75 : 0.95; speak(current); };
$('voiceSel').onchange = (e) => { save('voice-' + ttsLang().slice(0, 2), e.target.value); speak(current); };
if ('speechSynthesis' in window) speechSynthesis.onvoiceschanged = fillVoices;
setLang('hi');
