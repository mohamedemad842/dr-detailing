'use strict';
/* الرسائل الآلية (واتساب)، الحجوزات، وشاشة الدور. يستخدم المساعدات المعرّفة في app.js و stock.js. */

/* ---------- message flows ---------- */
const READY_TEXT = `🚘 Dr.Detailing – Car Care Center

أهلاً بحضرتك، نورتنا ❤️

👤 اسم العميل: {الاسم}

📅 التاريخ: {التاريخ}

🚗 نوع السيارة: {السيارة}

🔢 رقم السيارة: {اللوحة}

🛠️ الخدمات المقدمة:
{الخدمات}
💰 إجمالي السعر: {الإجمالي} جنيه

شكراً لثقتك في Dr.Detailing ❤️

Your Car Deserves The Best. ✨`;
const BACK_TEXT = `🚘 Dr.Detailing – Car Care Center

أهلاً {الاسم} 👋

مرّ {الأيام} يومًا على آخر غسيل لسيارتك {السيارة}.
لك خصم {الخصم}% على الغسيل القادم، والعرض سارٍ لمدة {المدة} أيام.

Your Car Deserves The Best. ✨`;
const seedFlows = () => [
  { id: 'ready', kind: 'ready', name: 'السيارة جاهزة للتسليم', on: true, text: READY_TEXT },
  { id: 'back1', kind: 'back', name: 'عرض العودة الأول', on: true, days: 7, disc: 10, valid: 7, text: BACK_TEXT },
  { id: 'back2', kind: 'back', name: 'عرض العودة الثاني', on: true, days: 14, disc: 20, valid: 7, text: BACK_TEXT },
];
const VARS = { ready: ['الاسم', 'التاريخ', 'السيارة', 'اللوحة', 'الخدمات', 'الإجمالي'], back: ['الاسم', 'السيارة', 'الأيام', 'الخصم', 'المدة', 'التاريخ'] };
const fillMsg = (t, v) => t.replace(/\{([^}]+)\}/g, (x, k) => k in v ? v[k] : x);
const dmy = d => d.replace(/-/g, '/');
const jobVars = j => {
  const c = cust(j.cust), car = carOf(j), inv = j.inv && by(db.invoices, j.inv);
  return { 'الاسم': c.name, 'التاريخ': dmy(TODAY), 'السيارة': car.name, 'اللوحة': `${car.letters} ${car.digits}`,
    'الخدمات': (inv ? inv.items.map(i => i[0]) : j.items).map((k, i) => `${i + 1}. ${cat(k).name}`).join('\n'),
    'الإجمالي': m(inv ? total(inv) : j.items.reduce((a, k) => a + cat(k).price, 0)) };
};
const addMsg = (flow, c, text, job = null) => { const x = { id: nextId(db.msgs), flow: flow.id, name: flow.name, disc: flow.disc, valid: flow.valid, cust: c, job, text, at: NOW(), sent: null }; db.msgs.unshift(x); return x; };
function flowReady(j) {
  const f = db.flows.find(x => x.kind === 'ready');
  if (!f || !f.on || db.msgs.some(x => x.job === j.id && x.flow === f.id && !x.sent)) return null;
  return addMsg(f, j.cust, fillMsg(f.text, jobVars(j)), j.id);
}
const lastWash = c => db.jobs.filter(j => j.cust === c.id && j.items.some(k => WASH.includes(k))).sort((a, b) => b.in.localeCompare(a.in))[0];
/* لكل عميل: أبعد مرحلة عودة مفعّلة حان وقتها ولم تُجهَّز رسالتها منذ آخر غسيل */
function runFlows() {
  const steps = db.flows.filter(f => f.kind === 'back' && f.on).sort((a, b) => b.days - a.days);
  let added = 0;
  if (steps.length) db.customers.forEach(c => {
    const w = lastWash(c); if (!w || db.jobs.some(j => j.cust === c.id && j.stage < 4)) return;
    const d = w.in.slice(0, 10), n = daysSince(d), f = steps.find(s => n >= s.days);
    if (!f || db.msgs.some(x => x.cust === c.id && x.flow === f.id && x.at.slice(0, 10) >= d)) return;
    addMsg(f, c.id, fillMsg(f.text, { 'الاسم': c.name, 'السيارة': carOf(w).name, 'الأيام': n, 'الخصم': f.disc, 'المدة': f.valid, 'التاريخ': dmy(TODAY) })); added++;
  });
  if (added) persist();
}
/* عرض سارٍ: رسالة عودة أُرسلت، لم تنتهِ مدتها، ولم يغسل العميل بعدها */
function offer(cid) {
  const c = cust(cid), w = c && lastWash(c);
  for (const x of db.msgs) {
    const f = db.flows.find(k => k.id === x.flow);
    if (x.cust !== cid || !x.sent || !f || f.kind !== 'back') continue;
    const d = x.sent.slice(0, 10), until = new Date(d + 'T12:00Z'); until.setUTCDate(until.getUTCDate() + x.valid);
    if (until.toISOString().slice(0, 10) >= TODAY && (!w || w.in.slice(0, 10) <= d)) return { disc: x.disc, until: until.toISOString().slice(0, 10) };
  }
  return null;
}
const offerNote = b => { const o = offer(b.cust); return o ? `<p class="note">${chip(`عرض سارٍ: خصم ${o.disc}% على الغسيل`, 'ok')} حتى ${day(o.until)}. <button type="button" class="btn" data-act="useoffer">تطبيق الخصم</button></p>` : ''; };

function flows() {
  const pend = db.msgs.filter(x => !x.sent && !x.drop), sent = db.msgs.filter(x => x.sent), list = ui.box === 'sent' ? sent : pend;
  const sample = f => {
    if (f.kind === 'ready') { const j = db.jobs.find(x => x.stage < 4) || db.jobs[0]; return fillMsg(f.text, jobVars(j)); }
    const c = db.customers.find(lastWash) || db.customers[0], w = lastWash(c);
    return fillMsg(f.text, { 'الاسم': c.name, 'السيارة': (w ? carOf(w) : c.cars[0]).name, 'الأيام': f.days, 'الخصم': f.disc, 'المدة': f.valid, 'التاريخ': dmy(TODAY) });
  };
  const n = (k, l, v) => `<label for="${k}">${l}<input id="${k}" name="${k.split('-')[0]}" inputmode="numeric" autocomplete="off" value="${v}"></label>`;
  const card = f => `<form class="card pad flow" data-form="flow" data-id="${f.id}"><div class="sp"><div><h2>${esc(f.name)}</h2><p class="muted">${f.kind === 'ready' ? 'تُجهَّز عند انتقال السيارة إلى «جاهزة للتسليم».' : `تُجهَّز بعد ${m(f.days)} يومًا من آخر غسيل دون زيارة جديدة.`}</p></div><div class="row">${f.on ? chip('مفعّلة', 'ok') : chip('موقوفة')}<button type="button" class="btn nw" data-act="flowtoggle" data-id="${f.id}">${f.on ? 'إيقاف' : 'تفعيل'}</button></div></div>
  ${f.kind === 'back' ? `<div class="fields">${n(`days-${f.id}`, 'بعد كم يوم', f.days)}${n(`disc-${f.id}`, 'نسبة الخصم %', f.disc)}${n(`valid-${f.id}`, 'مدة العرض بالأيام', f.valid)}</div>` : ''}
  <label for="text-${f.id}">نص الرسالة<textarea id="text-${f.id}" name="text" rows="9" dir="auto">${esc(f.text)}</textarea></label>
  <p class="muted">المتغيرات المتاحة: ${VARS[f.kind].map(v => `<code dir="rtl">{${v}}</code>`).join(' ')}</p>
  <details><summary>معاينة الرسالة</summary><pre class="bubble" dir="auto">${esc(sample(f))}</pre></details>
  ${ui.errAt === f.id ? err() : ''}<div class="row"><button class="btn red">حفظ الرسالة</button>${f.kind === 'back' ? `<button type="button" class="btn" data-act="flowdel" data-id="${f.id}">حذف المرحلة</button>` : ''}</div></form>`;
  return head('الرسائل الآلية', 'رسائل واتساب تُجهَّز تلقائيًا حسب حالة السيارة وآخر زيارة للعميل', '<button type="button" class="btn" data-act="flowadd">مرحلة عودة جديدة</button>') +
  `<p class="note">في النسخة التجريبية تُجهَّز الرسالة تلقائيًا ويفتح الزر واتساب لإرسالها يدويًا. الإرسال التلقائي الكامل يتطلب ربط حساب WhatsApp Business API.</p>
  <section class="card"><div class="top"><h2>صندوق الرسائل</h2><div class="row">${tab('box', 'pend', `بانتظار الإرسال ${pend.length}`, ui.box !== 'sent')}${tab('box', 'sent', `أُرسلت ${sent.length}`, ui.box === 'sent')}</div></div>${list.length ? table(['العميل', 'الرسالة', 'وقت التجهيز', 'النص', ''], list.map(x => { const c = cust(x.cust); return `<tr><th scope="row"><a href="#/customer/${c.id}">${esc(c.name)}</a><br><small class="muted" dir="ltr">${esc(c.phone)}</small></th><td>${esc(x.name)}</td><td>${when(x.at)}</td><td><details><summary>عرض النص</summary><pre class="bubble" dir="auto">${esc(x.text)}</pre></details></td><td>${x.sent ? chip('أُرسلت', 'ok') : `<div class="row"><a class="btn red" target="_blank" rel="noopener" href="${wa(c, x.text)}" data-act="msgsent" data-id="${x.id}">${icon('chat')}إرسال عبر واتساب</a><button type="button" class="btn" data-act="msgdrop" data-id="${x.id}">تجاهل</button></div>`}</td></tr>`; }), 860) : `<p class="empty">${ui.box === 'sent' ? 'لم تُرسل رسائل بعد.' : 'لا توجد رسائل بانتظار الإرسال.'}</p>`}</section>
  <div class="flowgrid">${db.flows.map(card).join('')}</div>`;
}

/* ---------- queue ---------- */
const QUICK = 240;
const mins = k => cat(k).mins || 60;
const jobMins = j => j.items.reduce((a, k) => a + mins(k), 0);
const dur = n => n < 60 ? `${n} دقيقة` : `${Math.floor(n / 60)} س${n % 60 ? ` و${n % 60} د` : ''}`;
const carsWord = n => n === 0 ? 'لا توجد سيارات' : n === 1 ? 'سيارة واحدة' : n === 2 ? 'سيارتان' : n < 11 ? `${n} سيارات` : `${n} سيارة`;
/* دور الخدمات السريعة: ما قيد التنفيذ أولًا ثم المنتظرون بترتيب الوصول */
function queue() {
  const bays = db.settings.bays; let load = 0;
  return db.jobs.filter(j => j.stage < 2 && jobMins(j) <= QUICK).sort((a, b) => b.stage - a.stage || a.in.localeCompare(b.in)).map((j, i) => {
    const wait = j.stage ? 0 : Math.ceil(load / bays / 5) * 5; load += j.stage ? jobMins(j) / 2 : jobMins(j);
    return { j, pos: i + 1, ahead: i, wait, end: wait + jobMins(j) };
  });
}
const newWait = () => { const q = queue(); return Math.ceil(q.reduce((a, x) => a + (x.j.stage ? jobMins(x.j) / 2 : jobMins(x.j)), 0) / db.settings.bays / 5) * 5; };
function queuePage(id) {
  const q = queue(), j = id && by(db.jobs, id), me = j && q.find(x => x.j === j);
  const mine = !j ? '' : `<section class="dark hero">${HEX}<h2>${esc(carOf(j).name)}</h2><div class="figs">${me && !j.stage ? `<div><div class="num">${me.pos}</div><span class="muted">دورك</span></div><div><div class="num">${carsWord(me.ahead)}</div><span class="muted">أمامك</span></div><div><div class="num">${dur(me.wait)}</div><span class="muted">الانتظار المتوقع</span></div><div><div class="num">${dur(me.end)}</div><span class="muted">حتى انتهاء الخدمة</span></div>` : `<div><div class="num">${j.stage > 3 ? 'تم التسليم' : STAGES[j.stage].name}</div><span class="muted">حالة سيارتك الآن</span></div>`}</div></section>`;
  return head('الدور', `${carsWord(q.filter(x => !x.j.stage).length)} في الانتظار، والانتظار المتوقع لسيارة جديدة ${dur(newWait())}`, '<a class="btn" href="#/bookings">العودة إلى النظام</a>') + mine +
  `<section class="card">${q.length ? table(['الدور', 'السيارة', 'اللوحة', 'الخدمة', 'الحالة', 'الانتظار المتوقع'], q.map(x => `<tr class="${x.j === j ? 'me' : ''}"><th scope="row" class="num">${x.pos}</th><td>${esc(carOf(x.j).name)}</td><td>${plate(carOf(x.j))}</td><td>${names(x.j.items)}</td><td>${chip(STAGES[x.j.stage].name, STAGES[x.j.stage].cls)}</td><td>${x.j.stage ? 'قيد التنفيذ الآن' : dur(x.wait)}</td></tr>`), 640) : '<p class="empty">لا توجد سيارات في الدور الآن.</p>'}</section>
  <p class="muted">الوقت تقديري، ويُحسب من مدة كل خدمة وعدد خطوط العمل (${db.settings.bays}).</p>`;
}

/* ---------- bookings ---------- */
const newBook = () => ({ phone: '', name: '', car: '', items: [], date: TODAY, time: '', err: '' });
function bookings() {
  const b = ui.book ||= newBook(), up = db.bookings.filter(x => x.status === 'booked').sort((a, c) => a.at.localeCompare(c.at)), q = queue();
  const f = (k, l, x = '') => `<label for="bk-${k}">${l}<input id="bk-${k}" data-bk="${k}" value="${esc(b[k])}" autocomplete="off" ${x}></label>`;
  const known = db.customers.find(c => digits(c.phone) === digits(b.phone));
  return head('الحجوزات', `حجوزات قادمة: ${up.length}`, '<a class="btn" href="landing.html" target="_blank" rel="noopener">صفحة الحجز للعملاء</a><a class="btn" href="#/queue">شاشة الدور</a>') +
  `<div class="cols"><div class="wide stack"><section class="card"><div class="top"><h2>الحجوزات القادمة</h2></div>${up.length ? table(['الموعد', 'العميل', 'السيارة', 'الخدمات', 'المدة', ''], up.map(x => `<tr><td>${when(x.at)}${x.at < NOW() ? ' ' + chip('تجاوز الموعد', 'warn') : ''}</td><th scope="row">${esc(x.name)}${x.web ? ' ' + chip('من الموقع', 'work') : ''}<br><small class="muted" dir="ltr">${esc(x.phone)}</small></th><td>${esc(x.car)}</td><td>${names(x.items)}</td><td class="nw">${dur(x.items.reduce((a, k) => a + mins(k), 0))}</td><td><div class="row"><button type="button" class="btn black" data-act="bookin" data-id="${x.id}">حضر العميل</button><button type="button" class="btn" data-act="bookcancel" data-id="${x.id}">إلغاء</button></div></td></tr>`), 820) : '<p class="empty">لا توجد حجوزات قادمة.</p>'}</section></div>
  <div class="narrow stack"><section class="card pad"><div><h2>الدور الآن</h2><p class="muted">للرد على استفسارات العملاء عن وقت الانتظار.</p></div><div>${kv('قيد التنفيذ', m(q.filter(x => x.j.stage).length))}${kv('في الانتظار', m(q.filter(x => !x.j.stage).length))}${kv('انتظار سيارة تصل الآن', dur(newWait()))}</div><label for="bays">عدد خطوط العمل<input id="bays" data-bays inputmode="numeric" value="${db.settings.bays}"></label></section>
  <form class="card pad" data-form="book"><h2>حجز جديد</h2>${f('phone', 'رقم الهاتف', 'type="tel" dir="ltr"')}${known ? `<p class="muted">عميل مسجَّل: ${esc(known.name)}</p>` : ''}${f('name', 'اسم العميل')}${f('car', 'السيارة')}<div><span class="lbl">الخدمات</span><div class="row">${services().map(c => tab('bksvc', c.id, esc(c.name), b.items.includes(c.id))).join('')}</div></div><div class="fields">${f('date', 'اليوم', `type="date" min="${TODAY}"`)}${f('time', 'الساعة', 'type="time"')}</div>${b.err ? `<p class="err" role="alert">${b.err}</p>` : ''}<button class="btn red">تأكيد الحجز</button></form></div></div>`;
}

const FLOW_ACT = {
  box: id => { ui.box = id; render(); },
  flowtoggle: id => { const f = db.flows.find(x => x.id === id); f.on = !f.on; commit(); toast(f.on ? `تم تفعيل «${f.name}»` : `تم إيقاف «${f.name}»`); },
  flowadd: () => { const last = db.flows.filter(f => f.kind === 'back').sort((a, b) => b.days - a.days)[0]; withUndo('أُضيفت مرحلة عودة جديدة، وهي موقوفة حتى تراجعها', () => db.flows.push({ id: 'back' + Date.now(), kind: 'back', name: 'عرض عودة جديد', on: false, days: (last ? last.days : 0) + 7, disc: last ? Math.min(90, last.disc + 5) : 10, valid: 7, text: BACK_TEXT })); },
  flowdel: id => withUndo('تم حذف المرحلة', () => { db.flows = db.flows.filter(f => f.id !== id); }),
  msgsent: id => { by(db.msgs, id).sent = NOW(); commit(); },
  msgdrop: id => withUndo('تم تجاهل الرسالة', () => { by(db.msgs, id).drop = true; }),
  useoffer: () => { const b = ui.bill, o = offer(b.cust), w = b.items.filter(i => WASH.includes(i[0])).reduce((a, [k, q]) => a + cat(k).price * q, 0); if (!w) return toast('أضف خدمة غسيل أولًا لتطبيق العرض'); b.disc = String(Math.round(w * o.disc / 100)); render(); },
  bksvc: id => { ui.book.items = flip(ui.book.items, id); render(); },
  bookin: id => { const x = by(db.bookings, id), c = db.customers.find(k => digits(k.phone) === digits(x.phone)), car = c && c.cars[0]; x.status = 'done'; persist(); ui.intake = { ...newIntake(), phone: x.phone, name: c ? c.name : x.name, cust: c ? c.id : null, car: car ? car.name : x.car, letters: car ? car.letters : '', digits: car ? car.digits : '', items: x.items.filter(k => services().some(s => s.id === k)), date: TODAY, time: '' }; go('#/intake'); toast('أكمل بيانات الاستلام للحجز'); },
  bookcancel: id => withUndo('تم إلغاء الحجز', () => { by(db.bookings, id).status = 'cancel'; }),
};
const FLOW_FORM = {
  flow(id, f) {
    const x = db.flows.find(k => k.id === id), text = f.text.trim(), back = x.kind === 'back', days = num(f.days), disc = num(f.disc), valid = num(f.valid);
    const bad = !text ? 'نص الرسالة مطلوب.' : back && !days ? 'أدخل عدد الأيام.' : back && (disc < 1 || disc > 100) ? 'نسبة الخصم بين 1 و100.' : back && !valid ? 'أدخل مدة العرض بالأيام.' : back && db.flows.some(k => k !== x && k.kind === 'back' && k.days === days) ? 'توجد مرحلة أخرى بعدد الأيام نفسه.' : '';
    if (bad) { ui.err = bad; ui.errAt = id; return render(); }
    withUndo(`تم حفظ «${x.name}»`, () => Object.assign(x, back ? { text, days, disc, valid } : { text }));
  },
  book() {
    const b = ui.book, ph = digits(b.phone), at = `${b.date}T${b.time}`, c = db.customers.find(k => digits(k.phone) === ph);
    const same = db.bookings.filter(x => x.status === 'booked' && x.at.slice(0, 13) === at.slice(0, 13)).length;
    b.err = ph.length !== 11 ? 'أدخل رقم هاتف من 11 رقمًا.' : !c && !b.name.trim() ? 'أدخل اسم العميل.' : !c && !b.car.trim() ? 'أدخل نوع السيارة.' : !b.items.length ? 'اختر خدمة واحدة على الأقل.' : !b.date || !b.time ? 'حدد يوم وساعة الحجز.' : at < NOW() ? 'موعد الحجز في وقت مضى.' : same >= db.settings.bays ? `هذه الساعة مكتملة (${same} حجز). اختر ساعة أخرى.` : '';
    if (b.err) return render();
    const x = { id: nextId(db.bookings), phone: c ? c.phone : b.phone.trim(), name: c ? c.name : b.name.trim(), car: b.car.trim() || c.cars[0].name, items: b.items, at, status: 'booked' };
    ui.book = newBook(); withUndo(`تم حجز ${x.name}، ${day(b.date)}`, () => db.bookings.push(x));
  },
};

/* ---------- daily closing ---------- */
const dayLog = d => {
  const pays = db.invoices.flatMap(i => i.pays.filter(p => p[2] === d).map(p => ({ i, amt: p[0], by: p[1] })));
  const exps = db.expenses.filter(e => e.date === d);
  const sup = db.pos.flatMap(o => o.pays.filter(p => p[2] === d).map(p => ({ o, amt: p[0], by: p[1] })));
  return { pays, exps, sup, s: (l, by) => l.filter(x => !by || x.by === by).reduce((a, x) => a + x.amt, 0) };
};
function dayTotals(d) {
  const L = dayLog(d), done = db.closes.find(c => c.date === d), prev = db.closes.filter(c => c.date < d).sort((a, b) => b.date.localeCompare(a.date))[0];
  const open = done ? done.open : prev ? prev.counted : 0, inn = L.s(L.pays), exp = L.s(L.exps), sup = L.s(L.sup);
  const xf = (db.transfers || []).filter(t => t.date === d), xs = k => xf.filter(t => t[k] === 'نقدي').reduce((a, t) => a + t.amt, 0);
  const cashIn = L.s(L.pays, 'نقدي') + xs('to'), cashOut = L.s(L.exps, 'نقدي') + L.s(L.sup, 'نقدي') + xs('from');
  return { L, done, open, inn, exp, sup, cashIn, cashOut, expected: open + cashIn - cashOut };
}
function closeDay() {
  const d = TODAY, x = dayTotals(d), { L, done } = x;
  const inv = db.invoices.filter(i => i.date === d), jin = db.jobs.filter(j => j.in.slice(0, 10) === d), jout = db.jobs.filter(j => j.out && j.out.slice(0, 10) === d), act = active(), mv = db.moves.filter(k => k.date === d);
  const ready = act.filter(j => j.stage === 3), lates = act.filter(late), pend = db.msgs.filter(k => !k.sent && !k.drop).length;
  const diff = c => c.diff === 0 ? chip('مطابق', 'ok') : chip(`${c.diff > 0 ? 'زيادة' : 'عجز'} ${m(Math.abs(c.diff))} ج.م`, 'bad');
  return head('تقفيل اليوم', `${day(d)}، ${done ? 'تم الإقفال' : 'اليوم ما زال مفتوحًا'}`, '<button type="button" class="btn" data-act="print">طباعة</button>') +
  `<section class="dark figs"><div><div class="num">${egp(x.inn)}</div><span class="muted">إجمالي التحصيل</span></div><div><div class="num">${egp(x.exp)}</div><span class="muted">المصروفات</span></div><div><div class="num">${egp(x.sup)}</div><span class="muted">مدفوعات الموردين</span></div><div><div class="num">${x.inn - x.exp - x.sup < 0 ? 'سالب ' : ''}${egp(Math.abs(x.inn - x.exp - x.sup))}</div><span class="muted">صافي اليوم</span></div></section>
  <div class="cols"><div class="wide stack">
  <section class="card"><div class="top"><h2>الحركة حسب طريقة الدفع</h2></div>${table(['الطريقة', 'تحصيل', 'مصروفات', 'موردون', 'الصافي'], METHODS.map(k => { const a = L.s(L.pays, k), b = L.s(L.exps, k), c = L.s(L.sup, k); return `<tr><th scope="row">${k}</th><td>${m(a)}</td><td>${m(b)}</td><td>${m(c)}</td><td><b>${m(a - b - c)}</b></td></tr>`; }), 480)}</section>
  <section class="card"><div class="top"><h2>تحصيلات اليوم</h2><span class="muted">${L.pays.length} دفعة</span></div>${L.pays.length ? table(['الفاتورة', 'العميل', 'البيان', 'الطريقة', 'المبلغ'], L.pays.map(p => `<tr><th scope="row"><a href="#/invoice/${p.i.id}">${p.i.id}</a></th><td>${esc(cust(p.i.cust).name)}</td><td>${names(p.i.items)}</td><td>${p.by}</td><td><b>${m(p.amt)}</b></td></tr>`), 560) : '<p class="empty">لا توجد تحصيلات اليوم.</p>'}</section>
  <section class="card"><div class="top"><h2>مصروفات اليوم</h2><span class="muted">${egp(x.exp)}</span></div>${L.exps.length ? table(['البند', 'ملاحظة', 'الطريقة', 'المبلغ'], L.exps.map(e => `<tr><th scope="row">${esc(e.cat)}</th><td>${esc(e.note) || ''}</td><td>${e.by}</td><td><b>${m(e.amt)}</b></td></tr>`), 480) : '<p class="empty">لا توجد مصروفات اليوم.</p>'}${L.sup.length ? table(['أمر الشراء', 'المورد', 'الطريقة', 'المبلغ'], L.sup.map(p => `<tr><th scope="row"><a href="#/po/${p.o.id}">${p.o.id}</a></th><td>${esc(p.o.supplier)}</td><td>${p.by}</td><td><b>${m(p.amt)}</b></td></tr>`), 480) : ''}</section>
  <section class="card"><div class="top"><h2>حركة المخزون اليوم</h2><a href="#/moves">كل الحركات</a></div>${mv.length ? table(['الصنف', 'السبب', 'الكمية', 'التكلفة'], mv.map(k => { const s = by(db.stock, k.stock); return `<tr><th scope="row"><a href="#/item/${s.id}">${esc(s.name)}</a></th><td>${KINDS[k.kind]}</td><td class="nw">${k.qty > 0 ? '+' : ''}${m(k.qty)} ${esc(s.unit)}</td><td>${m(Math.round(Math.abs(k.qty) * k.cost))}</td></tr>`; }), 480) : '<p class="empty">لا توجد حركة مخزون اليوم.</p>'}</section>
  ${db.closes.length ? `<section class="card noprint"><div class="top"><h2>تقفيلات سابقة</h2></div>${table(['اليوم', 'رصيد أول اليوم', 'نقدي وارد', 'نقدي منصرف', 'المتوقع', 'الفعلي', 'الفرق'], [...db.closes].sort((a, b) => b.date.localeCompare(a.date)).map(c => `<tr><th scope="row" class="nw">${day(c.date)}</th><td>${m(c.open)}</td><td>${m(c.cashIn)}</td><td>${m(c.cashOut)}</td><td>${m(c.expected)}</td><td><b>${m(c.counted)}</b></td><td>${diff(c)}</td></tr>`), 640)}</section>` : ''}</div>
  <div class="narrow stack">
  <section class="card pad"><div><h2>الدرج النقدي</h2><p class="muted">النقدي فقط، ويشمل التحويلات والمسحوبات النقدية المسجَّلة في المالية. إنستاباي وفودافون كاش لا يدخلان الدرج.</p></div><div>${kv('رصيد أول اليوم', m(x.open))}${kv('نقدي وارد', m(x.cashIn))}${kv('نقدي منصرف', m(x.cashOut))}<div class="kv total"><span>المتوقع في الدرج</span><b>${egp(x.expected)}</b></div>${done ? kv('الفعلي في الدرج', egp(done.counted)) + kv('الفرق', diff(done)) + (done.note ? kv('ملاحظة', esc(done.note)) : '') : ''}</div>
  ${done ? `<button type="button" class="btn noprint" data-act="reopen">إعادة فتح اليوم</button>` : `<form class="stack noprint" style="gap:12px" data-form="close"><label for="cl-count">المبلغ الفعلي في الدرج (ج.م)<input id="cl-count" name="counted" inputmode="decimal" autocomplete="off"></label><label for="cl-note">ملاحظة<input id="cl-note" name="note" autocomplete="off"></label>${ui.errAt === 'close' ? err() : ''}<button class="btn red">إقفال اليوم</button></form>`}</section>
  <section class="card pad"><h2>ملخص التشغيل</h2><div>${kv('سيارات استُلمت', m(jin.length))}${kv('سيارات سُلّمت', m(jout.length))}${kv('باقية في المركز', m(act.length))}${kv('فواتير اليوم', `${m(inv.length)}، بقيمة ${m(inv.reduce((a, i) => a + total(i), 0))}`)}${kv('آجل من فواتير اليوم', m(inv.reduce((a, i) => a + left(i), 0)))}${kv('إجمالي المستحق على العملاء', m(db.invoices.reduce((a, i) => a + left(i), 0)))}</div></section>
  ${ready.length || lates.length || pend ? `<section class="card pad"><h2>قبل الإقفال</h2><div>${ready.length ? kv('سيارات جاهزة لم تُسلَّم', m(ready.length)) : ''}${lates.length ? kv('سيارات تجاوزت موعدها', m(lates.length)) : ''}${pend ? kv('<a href="#/flows">رسائل واتساب لم تُرسل</a>', m(pend)) : ''}</div></section>` : ''}
  <form class="card pad noprint" data-form="exp"><div><h2>مصروف سريع</h2><p class="muted">للمصروفات البسيطة مثل الأكل والمشروبات والطوارئ.</p></div><label for="ex-cat">البند<select id="ex-cat" name="cat">${opts(EXP_CATS.map(c => [c, c]))}</select></label><label for="ex-amt">المبلغ (ج.م)<input id="ex-amt" name="amt" inputmode="decimal" autocomplete="off"></label><label for="ex-by">الدفع<select id="ex-by" name="by">${opts(METHODS.map(c => [c, c]))}</select></label><label for="ex-note">ملاحظة<input id="ex-note" name="note" autocomplete="off"></label>${ui.errAt !== 'close' ? err() : ''}<button class="btn red">تسجيل المصروف</button></form></div></div>`;
}
Object.assign(FLOW_ACT, { reopen: () => withUndo('أُعيد فتح اليوم', () => { db.closes = db.closes.filter(c => c.date !== TODAY); }) });
Object.assign(FLOW_FORM, {
  close(_, f) {
    if (!f.counted.trim()) { ui.err = 'أدخل المبلغ الفعلي في الدرج.'; ui.errAt = 'close'; return render(); }
    const x = dayTotals(TODAY), counted = dec(f.counted), diff = r2(counted - x.expected);
    withUndo(`تم إقفال اليوم، ${diff === 0 ? 'والدرج مطابق' : `${diff > 0 ? 'بزيادة' : 'بعجز'} ${m(Math.abs(diff))} ج.م`}`, () => db.closes.push({ date: TODAY, open: x.open, cashIn: x.cashIn, cashOut: x.cashOut, expected: x.expected, counted, diff, inn: x.inn, out: x.exp + x.sup, note: f.note.trim() }));
  },
});
