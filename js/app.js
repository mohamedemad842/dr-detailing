'use strict';
/* ---------- store ---------- */
const KEY = STORE_KEY;
let db;
try { db = JSON.parse(localStorage.getItem(KEY)) || SEED(); } catch { db = SEED(); }
const persist = () => { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch { /* private mode */ } };

/* ---------- helpers ---------- */
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const m = n => (n || 0).toLocaleString('en-US', { maximumFractionDigits: 2 });
const egp = n => `<span class="nw">${m(n)} ج.م</span>`;
const digits = s => String(s ?? '').replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/\D/g, '');
const num = s => parseInt(digits(s), 10) || 0;
const by = (list, id) => list.find(x => x.id === Number(id));
const day = d => new Date(d + 'T12:00').toLocaleDateString('ar-EG-u-nu-latn', { day: 'numeric', month: 'long' });
const addDay = n => { const d = new Date(TODAY + 'T12:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const when = s => {
  const [d, t] = s.split('T'), [h, min] = t.split(':');
  const label = d === TODAY ? 'اليوم' : d === addDay(1) ? 'غدًا' : day(d);
  return `<span class="nw">${label}، ${h % 12 || 12}:${min} ${h < 12 ? 'ص' : 'م'}</span>`;
};
const services = () => db.services.filter(s => !s.off);
const gid = s => s.code || 's' + s.id;
const goods = () => db.stock.filter(s => s.sell).map(s => ({ id: gid(s), name: s.name, price: s.sell, stock: s.id, unit: s.unit }));
const cat = id => db.services.find(c => c.id === id) || (s => ({ id, name: s.name, price: s.sell, stock: s.id, unit: s.unit }))(db.stock.find(s => gid(s) === id));
const cname = id => esc(cat(id).name);
const cust = id => by(db.customers, id);
const carOf = j => cust(j.cust).cars.find(c => c.id === j.car);
const names = items => items.map(i => cname(Array.isArray(i) ? i[0] : i)).join(' + ');
const sub = inv => inv.items.reduce((a, [id, q, p]) => a + (p ?? cat(id).price) * q, 0);
const total = inv => sub(inv) - inv.disc + inv.tax;
const paid = inv => inv.pays.reduce((a, p) => a + p[0], 0);
const left = inv => total(inv) - paid(inv);
const status = inv => left(inv) <= 0 ? 'paid' : paid(inv) ? 'part' : 'open';
const STATUS = { paid: ['مدفوعة', 'ok'], part: ['مدفوعة جزئيًا', 'warn'], open: ['غير مدفوعة', 'bad'] };
const chip = (t, c = '') => `<span class="chip ${c}">${t}</span>`;
const stChip = inv => chip(...STATUS[status(inv)]);
const low = s => s.qty < s.min;
const nextId = list => Math.max(0, ...list.map(x => x.id)) + 1;
const kv = (k, v) => `<div class="kv"><span>${k}</span><b>${v}</b></div>`;
const head = (t, s, act = '') => `<header class="top"><div><h1>${t}</h1><p class="muted">${s}</p></div><div class="row noprint">${act}</div></header>`;
const tab = (act, id, label, on, cls = '') => `<button type="button" class="tab ${cls}" data-act="${act}" data-id="${id}" aria-pressed="${on}">${label}</button>`;
const table = (heads, rows, min = 700, foot = '') => `<div class="tw"><table style="min-width:${min}px"><thead><tr>${heads.map(h => `<th scope="col">${h}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody>${foot}</table></div>`;
const carMap = (on, label) => `<div class="car"><svg viewBox="14 10 212 450" role="img" aria-label="${label}">${Object.entries(PANELS).map(([k, p]) => `<path class="${on.includes(k) ? 'on' : ''}" d="${p[1]}"/>`).join('')}<path class="glass" d="M70 156Q120 142 170 156L160 196Q120 186 80 196ZM80 312Q120 320 160 312L168 348Q120 358 72 348Z"/><path class="glass" d="M40 172L24 178 27 189 42 187ZM200 172L216 178 213 189 198 187Z"/></svg></div>`;
const parts = (act, on) => `<div class="row">${Object.entries(PANELS).map(([k, p]) => tab(act, k, p[0], on.includes(k), 'part')).join('')}</div>`;
const workers = j => [...new Set(Object.values(j.by).filter(Boolean))].join('، ') || 'لم يُحدد بعد';
const WASH = ['wash', 'inn', 'chem'];
const NOW = () => `${TODAY}T${new Date().toTimeString().slice(0, 5)}`;
const late = j => j.stage < 4 && j.due < NOW();
const lateChip = j => late(j) ? ' ' + chip('متأخرة', 'bad') : '';
const wa = (c, text) => `https://wa.me/2${digits(c.phone)}?text=${encodeURIComponent(text)}`;
const waBtn = (c, text, label) => `<a class="btn" target="_blank" rel="noopener" href="${wa(c, text)}">${icon('chat')}${label}</a>`;
const daysSince = d => Math.round((new Date(TODAY + 'T12:00Z') - new Date(d + 'T12:00Z')) / 864e5);
const lastVisit = c => db.jobs.filter(j => j.cust === c.id).map(j => j.in.slice(0, 10)).sort().pop();
const FOLLOW = 30;
const dueBack = c => { const l = lastVisit(c); return !c.walk && l && daysSince(l) >= FOLLOW && !db.jobs.some(j => j.cust === c.id && j.stage < 4); };
const owes = c => db.invoices.filter(i => i.cust === c.id).reduce((a, i) => a + left(i), 0);
const lineVal = (j, k) => { const inv = j.inv && by(db.invoices, j.inv), l = inv && inv.items.find(i => i[0] === k); return l ? l[2] * l[1] : cat(k).price; };
const ago = d => { const n = Math.round((new Date(TODAY + 'T12:00Z') - new Date(d + 'T12:00Z')) / 864e5); return n < 1 ? 'اليوم' : n === 1 ? 'أمس' : n === 2 ? 'منذ يومين' : n < 11 ? `منذ ${n} أيام` : `منذ ${n} يومًا`; };
const pk = c => (c.letters + c.digits).replace(/\s/g, '');
const plate = c => `<span class="plate" aria-label="لوحة ${esc(c.letters)} ${esc(c.digits)}"><b>${esc(c.letters)}</b><b dir="ltr">${esc(c.digits)}</b></span>`;
const flip = (list, x) => list.includes(x) ? list.filter(y => y !== x) : [...list, x];

/* موعد التسليم يُحسب تلقائيًا: الانتظار الحالي + مدة الخدمات؛ والأعمال الطويلة بأيام عمل (10 ساعات) وتُسلَّم 6 مساءً */
const autoDue = items => { const n = items.reduce((a, k) => a + mins(k), 0); if (n > QUICK) return `${addDay(Math.ceil(n / 600))}T18:00`;
  const t = new Date(NOW()); t.setMinutes(Math.ceil((t.getMinutes() + newWait() + n) / 5) * 5); const p = x => String(x).padStart(2, '0');
  return `${t.getFullYear()}-${p(t.getMonth() + 1)}-${p(t.getDate())}T${p(t.getHours())}:${p(t.getMinutes())}`; };

/* ---------- screen state ---------- */
const newIntake = () => ({ cust: null, phone: '', name: '', car: '', letters: '', digits: '', mats: [], payNow: false, pay: 'نقدي', paid: '', date: addDay(1), time: '16:00', tech: '', note: '', items: [], damage: [], err: '' });
const newBill = (phone = '') => ({ phone, name: '', items: [], disc: '', vat: false, paid: '', pay: 'نقدي', group: 's' });
const ui = { q: '', inv: 'all', stock: 'all', intake: newIntake(), bill: null, shots: {}, payAmt: '', payBy: 'نقدي', matErr: '', err: '', errAt: '', keep: null, pick: null, gate: null, gateAmt: '', gatePay: 'نقدي', cf: 'all', box: 'pend', book: null, po: null, upd: 'count', moves: 'all', money: 'month', worker: '', period: 7 };

/* ---------- screens ---------- */
const HEX = `<svg class="hex" aria-hidden="true"><defs><pattern id="hex" width="120" height="69.28" patternUnits="userSpaceOnUse"><path d="M0 34.64H20L40 0H80L100 34.64H120M20 34.64L40 69.28H80L100 34.64" fill="none" stroke="#fff" stroke-width="2.5"/></pattern><linearGradient id="fade" x2="0" y2="1"><stop stop-color="#fff"/><stop offset=".62"/></linearGradient><mask id="mask"><rect width="100%" height="100%" fill="url(#fade)"/></mask></defs><rect width="100%" height="100%" fill="url(#hex)" mask="url(#mask)"/></svg>`;

const jobLeft = j => { const inv = j.inv && by(db.invoices, j.inv); return !inv ? 'بدون فاتورة' : left(inv) > 0 ? egp(left(inv)) : 'مدفوعة'; };
const active = () => db.jobs.filter(j => j.stage < 4).sort((a, b) => a.due.localeCompare(b.due));

function today() {
  const jobs = active(), n = jobs.length;
  const count = n === 0 ? 'لا توجد سيارات في المركز' : n === 1 ? 'سيارة واحدة في المركز' : n === 2 ? 'سيارتان في المركز' : n < 11 ? `${n} سيارات في المركز` : `${n} سيارة في المركز`;
  const list = js => js.length ? table(['الموعد', 'السيارة', 'العميل', 'الخدمة', 'الحالة', 'المتبقي'], js.map(j => `<tr><td>${when(j.due)}</td><th scope="row"><a href="#/job/${j.id}">${esc(carOf(j).name)}</a></th><td>${esc(cust(j.cust).name)}</td><td>${names(j.items)}</td><td>${chip(STAGES[j.stage].name, STAGES[j.stage].cls)}${lateChip(j)}</td><td>${jobLeft(j)}</td></tr>`), 760) : '<p class="empty">لا توجد تسليمات.</p>';
  const got = db.invoices.flatMap(i => i.pays).filter(p => p[2] === TODAY), sum = got.reduce((a, p) => a + p[0], 0);
  const lows = db.stock.filter(low), open = db.invoices.filter(i => left(i) > 0), lates = jobs.filter(late), back = db.customers.filter(dueBack), noinv = jobs.filter(j => j.stage === 3 && !j.inv);
  return head('اليوم', 'الأحد 27 ديسمبر 2026') +
  `<section class="dark hero">${HEX}<h2>${count}</h2><div class="stages">${STAGES.map((s, i) => `<a href="#/jobs"><span class="num">${jobs.filter(j => j.stage === i).length}</span>${s.name}<br><small class="muted">${s.hint}</small></a>`).join('')}</div></section>
  <div class="cols"><section class="card wide"><div class="top"><h2>تسليمات اليوم</h2><a href="#/jobs">جميع أوامر العمل</a></div>${list(jobs.filter(j => j.due.slice(0, 10) <= TODAY))}<div class="top"><h2>الأيام القادمة</h2></div>${list(jobs.filter(j => j.due.slice(0, 10) > TODAY))}</section>
  <div class="narrow stack"><section class="card pad"><div><h2>تحصيلات اليوم</h2><p class="num big">${egp(sum)}</p></div><div>${METHODS.map(x => kv(x, m(got.filter(p => p[1] === x).reduce((a, p) => a + p[0], 0)))).join('')}</div></section>
  <section class="card pad"><h2>يتطلب المتابعة</h2>${db.closes.some(c => c.date === TODAY) ? '' : '<div><b>اليوم لم يُقفل بعد</b><br><a href="#/close">فتح تقفيل اليوم</a></div>'}${(n => n ? `<div><b>رسائل واتساب بانتظار الإرسال: ${n}</b><br><a href="#/flows">فتح صندوق الرسائل</a></div>` : '')(db.msgs.filter(x => !x.sent && !x.drop).length)}${(n => n ? `<div><b>حجوزات اليوم: ${n}</b><br><a href="#/bookings">عرض الحجوزات</a></div>` : '')(db.bookings.filter(x => x.status === 'booked' && x.at.slice(0, 10) === TODAY).length)}${lates.length ? `<div><b>${chip('متأخرة', 'bad')} سيارات تجاوزت موعد التسليم: ${lates.length}</b><p class="muted">${lates.map(j => esc(carOf(j).name)).join('، ')}</p><a href="#/jobs">عرض أوامر العمل</a></div>` : ''}${noinv.length ? `<div><b>سيارات جاهزة بدون فاتورة: ${noinv.length}</b><p class="muted">${noinv.map(j => esc(carOf(j).name)).join('، ')}</p></div>` : ''}${back.length ? `<div><b>عملاء لم يزوروا المركز منذ ${FOLLOW} يومًا: ${back.length}</b><br><a href="#/customers" data-act="cf" data-id="back">عرض قائمة المتابعة</a></div>` : ''}${open.length ? `<div><b>${egp(open.reduce((a, i) => a + left(i), 0))} غير محصّلة</b><p class="muted">فواتير مفتوحة: ${open.length}</p><a href="#/invoices">عرض الفواتير</a></div>` : ''}${lows.length ? `<div><b>أصناف تحتاج إلى شراء: ${lows.length}</b><p class="muted">${lows.map(s => esc(s.name)).join('، ')}</p><a href="#/stock">عرض المخزون</a></div>` : ''}${!open.length && !lows.length && !lates.length && !back.length && !noinv.length ? '<p class="muted">لا يوجد ما يتطلب المتابعة.</p>' : ''}</section></div></div>`;
}

function gatePanel(j) {
  if (ui.gate !== j.id || j.stage !== 3) return '';
  const inv = j.inv && by(db.invoices, j.inv), due = inv ? left(inv) : j.items.reduce((a, k) => a + cat(k).price, 0);
  return `<section class="card pad alert" id="gate" role="alert"><div><h2>تحصيل وتسليم ${esc(carOf(j).name)}</h2><p>المتبقي على العميل ${egp(due)}.${inv ? '' : ' ستُنشأ الفاتورة تلقائيًا.'} اجعل المبلغ صفرًا للتسليم والمبلغ آجل.</p></div><div class="fields"><label for="gate-amt">المبلغ المحصَّل (ج.م)<input id="gate-amt" data-ui="gateAmt" inputmode="numeric" autocomplete="off" value="${esc(ui.gateAmt)}"></label><div><span class="lbl">طريقة الدفع</span><div class="row">${METHODS.map(x => tab('gatepay', x, x, ui.gatePay === x)).join('')}</div></div></div><div class="row"><button type="button" class="btn red" data-act="paydeliver" data-id="${j.id}">${icon('check')}تحصيل وتسليم</button><button type="button" class="btn" data-act="ungate">إلغاء</button></div></section>`;
}
/* أجر الفني بالخدمة: يُثبَّت عند جاهزية السيارة، ويُستحق للفني المسجَّل على الخدمة */
const snapWage = j => { j.wage ||= {}; j.items.forEach(k => { if (!(k in j.wage)) j.wage[k] = cat(k).wage || 0; }); };
const wageOf = (j, k) => j.stage < 3 || !j.by[k] ? 0 : j.wage && k in j.wage ? j.wage[k] : cat(k).wage || 0;
const earned = t => db.jobs.reduce((a, j) => a + j.items.reduce((s, k) => s + (j.by[k] === t ? wageOf(j, k) : 0), 0), 0);
const payouts = t => db.expenses.filter(e => e.tech && (!t || e.tech === t));
const techPick = j => ui.pick === j.id ? `<label for="ct-${j.id}">الفني<select id="ct-${j.id}" data-cardtech="${j.id}"><option value="">اختر الفني</option>${db.techs.map(t => `<option>${esc(t)}</option>`).join('')}<option value="+">فني جديد…</option></select></label>`
  : ui.pick === j.id + 'n' ? `<form class="stack" style="gap:8px" data-form="cardtech" data-id="${j.id}"><label for="cn-${j.id}">اسم الفني الجديد<input id="cn-${j.id}" name="name" autocomplete="off"></label><button class="btn black">حفظ الفني</button></form>`
  : Object.values(j.by).some(Boolean) ? `<div class="sp tech"><span><span class="muted">الفني</span> <b>${esc(workers(j))}</b></span><button type="button" class="btn icon" data-act="pick" data-id="${j.id}" aria-label="تعديل الفني" title="تعديل الفني">${icon('edit')}</button></div>`
  : `<button type="button" class="btn" data-act="pick" data-id="${j.id}">${icon('plus')}تحديد الفني</button>`;
function setTech(id, name) {
  const j = by(db.jobs, id), old = { ...j.by };
  j.items.forEach(k => { j.by[k] = name; }); ui.pick = null; commit();
  toast(`${carOf(j).name}: الفني ${name}`, () => { j.by = old; commit(); });
}
function jobs() {
  const js = active();
  return head('أوامر العمل', 'اسحب السيارة إلى المرحلة التالية، أو استخدم الزر في البطاقة') + js.map(gatePanel).join('') +
  `<div class="board">${STAGES.map((s, i) => { const l = js.filter(j => j.stage === i); return `<section class="lane" data-lane="${i}"><h2><span>${s.name}</span><span>${l.length}</span></h2>${l.map(j => `<article class="card job" draggable="true" data-job="${j.id}"><div><div class="sp"><b>${esc(carOf(j).name)}</b><span class="muted">#${j.id}</span></div><span class="muted">${esc(cust(j.cust).name)}</span></div>${plate(carOf(j))}<div><b>${names(j.items)}</b><br>التسليم: ${when(j.due)}${lateChip(j)}</div>${techPick(j)}<div class="sp foot"><span class="muted">المتبقي</span><b>${jobLeft(j)}</b></div><a class="btn" href="#/job/${j.id}">عرض البطاقة</a><button type="button" class="btn black" data-act="advance" data-id="${j.id}">${s.next}</button></article>`).join('') || '<p class="empty">لا توجد سيارات في هذه المرحلة.</p>'}</section>`; }).join('')}</div>`;
}

function job(id) {
  const j = by(db.jobs, id); if (!j) return missing();
  const c = cust(j.cust), car = carOf(j), inv = j.inv && by(db.invoices, j.inv), ppf = j.items.some(i => cat(i).ppf), gone = j.stage > 3;
  const map = ppf
    ? `<section class="dark map">${carMap(j.done, 'الأجزاء التي اكتمل عليها تركيب PPF')}<div><div><h2>تركيب ${names(j.items)}</h2><p class="num big">${j.done.length} من 13 جزءًا</p><p class="muted">الأحمر مكتمل. اضغط على الجزء عند اكتمال تركيبه.</p></div>${parts('done', j.done)}</div></section>`
    : `<section class="card pad damage"><div class="map">${carMap(j.damage, 'الأجزاء التي بها عيوب')}<div><div><h2>حالة السيارة عند الاستلام</h2><p class="muted">البرتقالي يمثل عيوبًا سابقة.</p></div>${parts('jobdamage', j.damage)}</div></div></section>`;
  const rf = db.flows.find(x => x.kind === 'ready'), msg = fillMsg(rf.text, jobVars(j));
  const gate = gatePanel(j);
  const shot = (k, t) => { const u = ui.shots[id + k]; return `<label class="shot" ${u ? `style="background-image:url(${u})"` : ''}><span>${t}</span><input type="file" accept="image/*" data-shot="${id + k}" aria-label="إضافة صورة ${t}"></label>`; };
  return head(esc(car.name), `أمر عمل #${j.id}، التسليم ${when(j.due)}`, `<a class="btn" href="#/jobs">العودة إلى أوامر العمل</a>${j.stage === 3 ? waBtn(c, msg, 'إبلاغ العميل') : ''}${gone ? '' : `<button type="button" class="btn black" data-act="advance" data-id="${j.id}">${STAGES[j.stage].next}</button>`}`) +
  `${gate}<div class="cols"><div class="wide stack">${map}<section class="card pad"><div><h2>صور السيارة</h2><p class="muted">في النسخة التجريبية تبقى الصور حتى إغلاق الصفحة.</p></div><div class="shots">${shot('a', 'قبل: من الأمام')}${shot('b', 'قبل: من الخلف')}${shot('c', 'بعد')}</div></section></div>
  <div class="narrow stack"><section class="card pad"><h2>الحساب</h2>${inv ? `<div>${kv('الإجمالي', egp(total(inv)))}${kv('المدفوع', egp(paid(inv)))}${kv('المتبقي', egp(left(inv)))}</div><a class="btn ${left(inv) > 0 ? 'red' : ''}" href="#/invoice/${inv.id}">${left(inv) > 0 ? 'تسجيل دفعة' : 'عرض الفاتورة'}</a>` : `<p class="muted">تصدر الفاتورة تلقائيًا عند التحصيل والتسليم.</p>`}</section>
  <section class="card pad"><h2>بيانات أمر العمل</h2><div>${kv('المرحلة', gone ? chip('تم التسليم', 'ok') : chip(STAGES[j.stage].name, STAGES[j.stage].cls))}${kv('العميل', `<a href="#/customer/${c.id}">${esc(c.name)}</a>`)}${kv('اللوحة', plate(car))}${j.stage < 2 && jobMins(j) <= QUICK ? kv('الدور', `<a href="#/queue/${j.id}">صفحة متابعة الدور</a>`) : ''}${kv('الاستلام', when(j.in))}${kv('موعد التسليم المتوقع', when(j.due) + lateChip(j))}${ppf ? kv('عيوب عند الاستلام', j.damage.map(k => PANELS[k][0]).join('، ') || 'لا يوجد') : ''}${j.note ? kv('ملاحظات', esc(j.note)) : ''}</div></section>
  <section class="card pad"><div><h2>توزيع العمل على الفنيين</h2><p class="muted">حدد الفني المسؤول عن كل خدمة.</p></div>${j.items.map(k => `<label for="by-${k}">${cname(k)}<select id="by-${k}" data-by="${k}" data-job-id="${j.id}"><option value="">لم يُحدد بعد</option>${db.techs.map(t => `<option ${t === j.by[k] ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></label>`).join('')}</section>
  <section class="card pad"><div><h2>خامات مصروفة على السيارة</h2><p class="muted">مثل فيلم PPF والنانو. منتجات الغسيل استهلاكية ولا تُسجَّل هنا.</p></div><div>${j.mats.map(([s, q]) => kv(esc(by(db.stock, s).name), `${m(q)} ${esc(by(db.stock, s).unit)}`)).join('') || '<p class="muted">لم تُصرف خامات بعد.</p>'}${j.mats.length ? kv('تكلفة الخامات', rnd(jobCost(j))) : ''}${j.mats.length && inv ? kv('هامش الفاتورة', rnd(total(inv) - inv.tax - invCost(inv))) : ''}</div><form class="stack" style="gap:12px" data-form="mat" data-id="${j.id}"><label for="mat">الصنف<select id="mat">${db.stock.filter(s => s.cat !== 'a').map(s => `<option value="${s.id}">${esc(s.name)} (متوفر ${m(s.qty)} ${esc(s.unit)})</option>`).join('')}</select></label><label for="matq">الكمية<input id="matq" inputmode="decimal" value="1"></label>${ui.matErr ? `<p class="err">${ui.matErr}</p>` : ''}<button class="btn">صرف من المخزون</button></form></section></div></div>`;
}

const findPhone = v => { const q = digits(v); return q.length < 3 ? [] : db.customers.filter(c => digits(c.phone).includes(q)).slice(0, 5); };
const visits = id => db.jobs.filter(j => j.cust === id).sort((a, b) => b.in.localeCompare(a.in));
function washes(c) {
  const all = visits(c.id), w = all.filter(j => j.items.some(i => WASH.includes(i))), other = all.filter(j => !w.includes(j));
  return `<section class="card"><div class="top"><div><h2>آخر عمليات الغسيل</h2><p class="muted">${w.length ? `آخر غسيل ${ago(w[0].in.slice(0, 10))}، وعدد مرات الغسيل ${w.length}` : 'لم يسبق لهذا العميل الغسيل لدينا.'}</p></div><a href="#/customer/${c.id}">ملف العميل</a></div>${w.length ? table(['التاريخ', 'السيارة', 'الغسيل', 'الفني'], w.slice(0, 5).map(j => `<tr><td class="nw">${day(j.in.slice(0, 10))}</td><td>${esc(carOf(j).name)}</td><td>${names(j.items.filter(i => WASH.includes(i)))}${j.stage < 4 ? ` ${chip(STAGES[j.stage].name, STAGES[j.stage].cls)}` : ''}</td><td>${esc([...new Set(WASH.map(i => j.by[i]).filter(Boolean))].join('، ')) || 'لم يُحدد بعد'}</td></tr>`), 440) : ''}${other.length ? `<p class="empty">خدمات أخرى: ${other.slice(0, 3).map(j => `${names(j.items)} (${day(j.in.slice(0, 10))})`).join('، ')}</p>` : ''}</section>`;
}

const intakeOff = d => { const o = d.cust && offer(d.cust), w = d.items.filter(k => WASH.includes(k)).reduce((s, k) => s + cat(k).price, 0); return o && w ? { pct: o.disc, amt: Math.round(w * o.disc / 100) } : null; };
function intake() {
  const d = ui.intake, f = (k, l, x = '') => `<label for="i-${k}">${l}<input id="i-${k}" data-in="${k}" value="${esc(d[k])}" ${x}></label>`;
  const known = d.cust && cust(d.cust), hits = known ? [] : findPhone(d.phone), typed = digits(d.phone);
  const pick = d.mats.filter(l => l.s && dec(l.q)).map(l => [l.s, dec(l.q)]), est = d.items.reduce((s, k) => s + cat(k).price, 0) + pick.reduce((s, [k, q]) => s + cat(k).price * q, 0);
  const off = intakeOff(d);
  const summary = d.items.length || pick.length ? `<div class="sum"><h3>ملخص الطلب</h3>${d.items.map(k => kv(cname(k), m(cat(k).price))).join('')}${pick.map(([k, q]) => kv(`${cname(k)} × ${m(q)}`, m(r2(cat(k).price * q)))).join('')}${off ? kv(`خصم العرض ${off.pct}% على الغسيل`, '−' + m(off.amt)) : ''}<div class="kv total"><span>الإجمالي المتوقع</span><b>${egp(r2(est - (off ? off.amt : 0)))}</b></div></div>` : '';
  return head('استلام سيارة', 'سجّل السيارة وحالتها قبل بدء العمل') +
  `<form class="cols" data-form="intake"><div class="half stack"><section class="card pad"><h2>العميل والسيارة</h2><div class="fields">${f('phone', 'البحث برقم الهاتف', 'type="tel" dir="ltr" autocomplete="off" placeholder="0100 555 0192" aria-describedby="found"')}${f('name', 'اسم العميل', `autocomplete="off" ${known ? 'readonly' : ''}`)}</div>
  <div id="found" aria-live="polite">${known ? '' : hits.length ? `<div class="hits">${hits.map(c => `<button type="button" data-act="pickcust" data-id="${c.id}"><b>${esc(c.name)}</b><span dir="ltr">${esc(c.phone)}</span><span class="muted">${c.cars.map(x => esc(x.name)).join('، ')}</span></button>`).join('')}</div>` : typed.length < 3 ? '<p class="muted">أدخل 3 أرقام أو أكثر من أي جزء من الرقم.</p>' : '<p class="muted">هذا الرقم غير مسجَّل. أكمل البيانات وسيُضاف كعميل جديد.</p>'}</div>
  ${known ? `<div class="row">${known.cars.map(c => tab('pickcar', c.id, esc(c.name), pk(d) === pk(c))).join('')}${tab('pickcar', 'new', 'سيارة جديدة', !known.cars.some(c => pk(c) === pk(d)))}</div>` : ''}<div class="fields">${f('car', 'السيارة', 'placeholder="مثال: كيا سبورتاج"')}</div><fieldset class="platein"><legend>رقم اللوحة</legend>${f('letters', 'الحروف', 'autocomplete="off" placeholder="س ط ر"')}${f('digits', 'الأرقام', 'dir="ltr" inputmode="numeric" autocomplete="off" placeholder="4821"')}</fieldset></section>
  ${known ? washes(known) : ''}${known && offer(known.id) ? `<p class="note">${chip(`عرض سارٍ: خصم ${offer(known.id).disc}% على الغسيل`, 'ok')} يُطبَّق عند إنشاء الفاتورة.</p>` : ''}
  <section class="card pad"><h2>الخدمات</h2><div class="row">${services().map(c => tab('svc', c.id, `${esc(c.name)} ${m(c.price)}`, d.items.includes(c.id))).join('')}</div></section>
  <section class="card pad"><div><h2>منتجات تُركَّب على السيارة</h2><p class="muted">اختياري. تُخصم من المخزون وتُضاف إلى فاتورة العميل. لبيع منتج دون استلام سيارة استخدم <a href="#/sale">أمر بيع</a>.</p></div>${d.mats.map((l, i) => `<div class="line"><label for="im-s${i}">المنتج<select id="im-s${i}" data-im="s" data-i="${i}">${opts([['', 'اختر المنتج'], ...goods().map(g => [g.id, `${g.name}، ${m(g.price)} ج.م/${g.unit} (متوفر ${m(by(db.stock, g.stock).qty)})`])], l.s)}</select></label><label for="im-q${i}">الكمية${l.s ? ` (${esc(cat(l.s).unit)})` : ''}<input id="im-q${i}" data-im="q" data-i="${i}" inputmode="decimal" autocomplete="off" value="${esc(l.q)}"></label><button type="button" class="btn" data-act="imdel" data-id="${i}" aria-label="حذف المنتج">حذف</button></div>`).join('')}<button type="button" class="btn" data-act="imadd" style="align-self:flex-start">إضافة منتج</button></section>
  <section class="card pad"><h2>الفني والتسليم</h2>${d.items.length ? kv('موعد التسليم المتوقع', when(autoDue(d.items))) + '<p class="muted">يُحسب تلقائيًا من مدة الخدمات وعدد السيارات في الانتظار.</p>' : ''}<div class="fields">${d.newTech ? `<label for="i-tech">اسم الفني الجديد<input id="i-tech" data-in="tech" autocomplete="off" value="${esc(d.tech)}"></label><button type="button" class="btn" data-act="techlist" style="align-self:end">اختيار من القائمة</button>` : `<label for="i-tech">الفني<select id="i-tech" data-in="tech"><option value="">يُحدد لاحقًا</option>${db.techs.map(t => `<option ${t === d.tech ? 'selected' : ''}>${esc(t)}</option>`).join('')}<option value="+">فني جديد…</option></select></label>`}</div>${summary}<div><span class="lbl">الدفع</span><div class="row">${tab('ipay', 'later', 'عند التسليم', !d.payNow)}${tab('ipay', 'now', 'مدفوع الآن', d.payNow)}</div></div><div><span class="lbl">طريقة الدفع</span><div class="row">${METHODS.map(x => tab('imethod', x, x, d.pay === x)).join('')}</div></div>${d.payNow ? f('paid', 'المبلغ المدفوع (ج.م)', `inputmode="numeric" autocomplete="off" placeholder="${m(r2(est))}"`) + '<p class="muted">اترك الخانة فارغة لتسجيل المبلغ كاملًا.</p>' : ''}${d.err ? `<p class="err" role="alert">${d.err}</p>` : ''}<button class="btn red">${d.payNow ? 'تسجيل الاستلام والدفع' : 'تسجيل الاستلام'}</button><p class="muted">تُنشأ الفاتورة تلقائيًا مع أمر العمل.</p></section></div>
  <section class="card pad damage half"><div><h2>خدوش وصدمات سابقة</h2><p class="muted">حدد الأجزاء التي بها عيوب قبل الاستلام. المحدد ${d.damage.length} من 13.</p></div><div class="map">${carMap(d.damage, 'الأجزاء التي بها عيوب')}<div>${parts('damage', d.damage)}</div></div><label for="i-note">ملاحظات<textarea id="i-note" rows="2" data-in="note">${esc(d.note)}</textarea></label></section></form>`;
}

const custInv = id => db.invoices.filter(i => i.cust === Number(id));
function customers() {
  const q = ui.q.trim(), qd = digits(q);
  const found = db.customers.filter(c => !q || (c.name + c.cars.map(x => x.name + x.letters + x.digits + pk(x)).join(' ')).toLowerCase().includes(q.toLowerCase()) || (qd && digits(c.phone).includes(qd)));
  const F = { all: () => true, back: dueBack, owe: c => owes(c) > 0 }, rows = found.filter(F[ui.cf]);
  return head('العملاء', `عدد العملاء: ${db.customers.length}`) +
  `<label for="q" style="max-width:460px">البحث بالاسم أو الهاتف أو السيارة أو اللوحة<input id="q" type="search" data-q value="${esc(ui.q)}"></label>
  <div class="row" role="group" aria-label="تصفية العملاء">${[['all', 'الكل'], ['back', `للمتابعة، آخر زيارة قبل ${FOLLOW} يومًا`], ['owe', 'عليهم مستحقات']].map(([k, l]) => tab('cf', k, `${l} ${found.filter(F[k]).length}`, ui.cf === k)).join('')}</div>
  <section class="card">${rows.length ? table(['العميل', 'الهاتف', 'السيارات', 'آخر زيارة', 'إجمالي التعاملات', 'المتبقي', ''], rows.map(c => { const v = custInv(c.id), l = owes(c), lv = lastVisit(c); return `<tr><th scope="row"><a href="#/customer/${c.id}">${esc(c.name)}</a></th><td><span dir="ltr" class="nw">${esc(c.phone)}</span></td><td>${c.cars.map(x => esc(x.name)).join('، ')}</td><td class="nw">${lv ? ago(lv) : 'لا توجد'}${dueBack(c) ? ' ' + chip('للمتابعة', 'warn') : ''}</td><td>${m(c.prev + v.reduce((a, i) => a + total(i), 0))}</td><td>${l ? `<b>${m(l)}</b>` : '0'}</td><td>${l ? waBtn(c, `مرحبًا ${c.name}، نذكّركم بالمبلغ المتبقي ${m(l)} ج.م لدى Dr.Detailing. شكرًا لكم.`, 'تذكير') : dueBack(c) ? waBtn(c, `مرحبًا ${c.name}، مرّ وقت على آخر زيارة لسيارتكم. يسعدنا استقبالكم في Dr.Detailing.`, 'دعوة') : ''}</td></tr>`; }), 900) : '<p class="empty">لا يوجد عميل بهذه البيانات.</p>'}</section>`;
}

const invRow = (i, who) => `<tr><th scope="row"><a href="#/invoice/${i.id}">${i.id}</a></th><td class="nw">${day(i.date)}</td>${who ? `<td>${esc(cust(i.cust).name)}</td>` : ''}<td>${names(i.items)}</td><td>${m(total(i))}</td><td><b>${m(left(i))}</b></td><td>${stChip(i)}</td></tr>`;
function customer(id) {
  const c = cust(id); if (!c) return missing();
  const v = custInv(id), t = c.prev + v.reduce((a, i) => a + total(i), 0), l = v.reduce((a, i) => a + left(i), 0);
  return head(esc(c.name), `<span dir="ltr">${esc(c.phone)}</span>`, `<a class="btn" href="#/customers">العودة إلى العملاء</a><button type="button" class="btn red" data-act="billcust" data-id="${c.id}">أمر بيع</button>`) +
  `<section class="dark figs"><div><div class="num">${egp(t)}</div><span class="muted">إجمالي التعاملات</span></div><div><div class="num">${egp(t - l)}</div><span class="muted">المدفوع</span></div><div><div class="num">${egp(l)}</div><span class="muted">المستحق عليه</span></div></section>
  <div class="cols">${c.cars.map(x => { const j = db.jobs.filter(j => j.car === x.id).pop(); return `<section class="card pad" style="flex:1 1 320px"><h2>${esc(x.name)}</h2>${plate(x)}<div>${j ? kv(names(j.items), `<a href="#/job/${j.id}">${j.stage > 3 ? 'تم التسليم' : STAGES[j.stage].name}</a>`) : ''}${x.warranty ? kv('الضمان', x.warranty) : ''}${!j && !x.warranty ? '<p class="muted">لا توجد أوامر عمل مفتوحة.</p>' : ''}</div></section>`; }).join('')}</div>
  <section class="card"><div class="top"><h2>الفواتير</h2></div>${v.length ? table(['رقم', 'التاريخ', 'الخدمة', 'القيمة', 'المتبقي', 'الحالة'], v.map(i => invRow(i))) : '<p class="empty">لا توجد فواتير لهذا العميل بعد.</p>'}</section>`;
}

function invoices() {
  const all = db.invoices, sum = f => all.reduce((a, i) => a + f(i), 0), rows = all.filter(i => ui.inv === 'all' || status(i) === ui.inv);
  return head('الفواتير', `عدد الفواتير: ${all.length}`, '<a class="btn red" href="#/sale">أمر بيع</a>') +
  `<section class="dark figs"><div><div class="num">${egp(sum(total))}</div><span class="muted">إجمالي الفواتير</span></div><div><div class="num">${egp(sum(paid))}</div><span class="muted">المحصَّل</span></div><div><div class="num">${egp(sum(left))}</div><span class="muted">غير المحصَّل</span></div></section>
  <div class="row">${[['all', 'الكل'], ['open', 'غير مدفوعة'], ['part', 'مدفوعة جزئيًا'], ['paid', 'مدفوعة']].map(([k, l]) => tab('invtab', k, `${l} ${all.filter(i => k === 'all' || status(i) === k).length}`, ui.inv === k)).join('')}</div>
  <section class="card">${rows.length ? table(['رقم', 'التاريخ', 'العميل', 'الخدمة', 'القيمة', 'المتبقي', 'الحالة'], rows.map(i => invRow(i, true)), 860) : '<p class="empty">لا توجد فواتير بهذه الحالة.</p>'}</section>`;
}

function invoice(id) {
  const i = by(db.invoices, id); if (!i) return missing();
  const c = cust(i.cust), l = left(i);
  return head(`فاتورة ${i.id}`, `${day(i.date)} ${i.date.slice(0, 4)}`, '<a class="btn" href="#/invoices">العودة إلى الفواتير</a><button type="button" class="btn black" data-act="print">طباعة</button>') +
  `<div class="cols"><section class="card paper wide"><div class="top"><div class="brand" dir="ltr"><span><b>Dr.</b>Detailing</span></div>${stChip(i)}</div><div><b>${esc(c.name)}</b><br><span dir="ltr">${esc(c.phone)}</span></div>${table(['البند', 'السعر', 'الكمية', 'الإجمالي'], i.items.map(([k, q, p = cat(k).price]) => `<tr><th scope="row">${cname(k)}</th><td>${m(p)}</td><td>${m(q)}${cat(k).stock ? ' ' + esc(cat(k).unit) : ''}</td><td>${m(r2(p * q))}</td></tr>`), 420)}<div>${i.disc ? kv('خصم', egp(i.disc)) : ''}${i.tax ? kv('ضريبة 14%', egp(i.tax)) : ''}${kv('الإجمالي', egp(total(i)))}${i.pays.map(p => kv(`مدفوع ${p[1]}، ${day(p[2])}`, egp(p[0]))).join('')}${kv('المتبقي', egp(l))}</div></section>
  ${l > 0 ? `<form class="dark bill narrow noprint" data-form="pay" data-id="${i.id}"><div><h2>تسجيل دفعة</h2><p class="muted">المتبقي ${egp(l)}</p></div><label for="payamt">المبلغ (ج.م)<input id="payamt" inputmode="numeric" data-ui="payAmt" value="${esc(ui.payAmt)}" placeholder="${l}"></label><div class="pay" role="group" aria-label="طريقة الدفع">${METHODS.map(x => tab('payby', x, x, ui.payBy === x)).join('')}</div><button class="btn red">تسجيل الدفعة</button></form>` : ''}</div>`;
}

function billTotals() {
  const b = ui.bill, s = b.items.reduce((a, [k, q]) => a + cat(k).price * q, 0), disc = Math.min(s, num(b.disc)), tax = b.vat ? Math.round((s - disc) * .14) : 0;
  return { s, disc, tax, t: s - disc + tax, r: b.paid === '' ? 0 : s - disc + tax - num(b.paid) };
}
const canAdd = k => { const c = cat(k); return !c.stock || by(db.stock, c.stock).qty >= (ui.bill.items.find(i => i[0] === k)?.[1] || 0) + 1; };
/* أمر بيع: منتجات تُباع مباشرة دون استلام سيارة؛ ينشئ فاتورة ويخصم من المخزون */
const walkin = () => db.customers.find(c => c.walk) || (db.customers.push({ id: nextId(db.customers), name: 'عميل نقدي', phone: '', prev: 0, cars: [], walk: true }), db.customers.at(-1));
function sale() {
  const b = ui.bill ||= newBill(), x = billTotals(), ph = digits(b.phone), known = ph.length === 11 && db.customers.find(c => digits(c.phone) === ph);
  return head('أمر بيع', `بيع منتجات دون استلام سيارة، فاتورة رقم ${nextId(db.invoices)}`, '<a class="btn" href="#/invoices">العودة إلى الفواتير</a>') +
  `<div class="cols"><div class="wide stack"><section class="card pad"><div><h2>العميل</h2><p class="muted">اختياري. اترك الهاتف فارغًا للبيع النقدي دون تسجيل عميل.</p></div><div class="fields"><label for="s-phone">رقم الهاتف<input id="s-phone" data-bill="phone" type="tel" dir="ltr" inputmode="numeric" autocomplete="off" placeholder="01xxxxxxxxx" value="${esc(b.phone)}"></label>${known ? `<div class="kv"><span>عميل مسجَّل</span><b><a href="#/customer/${known.id}">${esc(known.name)}</a></b></div>` : ph.length === 11 ? `<label for="s-name">اسم العميل الجديد<input id="s-name" data-bill="name" autocomplete="off" value="${esc(b.name)}"></label>` : ''}</div></section>
  <section class="card pad"><div><h2>المنتجات</h2><p class="muted">المنتجات التي تُركَّب على سيارة تُسجَّل من شاشة استلام السيارة.</p></div><div class="cat">${goods().map(c => `<button type="button" data-act="add" data-id="${c.id}" ${canAdd(c.id) ? '' : 'disabled'}><b>${esc(c.name)}</b><span class="muted">${m(c.price)} ج.م/${esc(c.unit)}</span><span class="muted">في المخزون ${m(by(db.stock, c.stock).qty)}</span></button>`).join('')}</div></section>
  <section class="card">${b.items.length ? table(['المنتج', 'السعر', 'الكمية', 'الإجمالي'], b.items.map(([k, q]) => `<tr><th scope="row">${cname(k)}</th><td>${m(cat(k).price)}</td><td><div class="qty"><button type="button" data-act="add" data-id="${k}" aria-label="زيادة ${cname(k)}" ${canAdd(k) ? '' : 'disabled'}>+</button><input id="bq-${k}" data-billq="${k}" inputmode="decimal" value="${q}" aria-label="كمية ${cname(k)}"><small class="muted">${esc(cat(k).unit)}</small><button type="button" data-act="sub" data-id="${k}" aria-label="إنقاص ${cname(k)}">−</button></div></td><td><b>${m(r2(cat(k).price * q))}</b></td></tr>`), 540) : '<p class="empty">لم يُضف منتج بعد. اختر منتجًا من الأعلى.</p>'}</section></div>
  <form class="dark bill narrow" data-form="bill"><h2>الحساب</h2><div class="sp"><span>المجموع</span><b>${m(x.s)}</b></div><label for="disc">خصم (ج.م)<input id="disc" inputmode="numeric" data-bill="disc" value="${esc(b.disc)}" placeholder="0"></label><label class="check" for="vat"><input id="vat" type="checkbox" data-bill="vat" ${b.vat ? 'checked' : ''}><span>ضريبة 14%</span><b>${m(x.tax)}</b></label><div><span class="muted">المبلغ المستحق</span><div class="num big">${egp(x.t)}</div></div><label for="paid">المدفوع الآن (ج.م)<input id="paid" inputmode="numeric" data-bill="paid" value="${esc(b.paid)}" placeholder="${m(x.t)} (المبلغ كاملًا)"></label><div class="pay" role="group" aria-label="طريقة الدفع">${METHODS.map(y => tab('method', y, y, b.pay === y)).join('')}</div>${x.r ? `<div class="sp"><span>${x.r < 0 ? 'الباقي للعميل' : 'المتبقي على العميل'}</span><b>${egp(Math.abs(x.r))}</b></div>` : ''}${ui.errAt === 'bill' ? err() : ''}<button class="btn red" ${b.items.length ? '' : 'disabled'}>حفظ أمر البيع</button></form></div>`;
}

const missing = () => head('الصفحة غير موجودة', 'ربما حُذفت مع البيانات التجريبية.', '<a class="btn" href="#/">العودة إلى اليوم</a>');

/* ---------- icons ---------- */
const ICONS = {
  plus: '<path d="M12 5v14M5 12h14"/>', back: '<path d="M5 12h14M13 6l6 6-6 6"/>', forward: '<path d="M19 12H5M11 6l-6 6 6 6"/>',
  print: '<path d="M7 9V4h10v5M7 17H5a2 2 0 0 1-2-2v-4a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2h-2M7 14h10v6H7z"/>',
  trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>', check: '<path d="M5 12.5l4.500 4.500L19 7.500"/>',
  cash: '<rect x="3" y="6" width="18" height="12" rx="2"/><circle cx="12" cy="12" r="2.500"/><path d="M6.500 9.500v5M17.500 9.500v5"/>',
  box: '<path d="M4 8l8-4 8 4v8l-8 4-8-4zM4 8l8 4 8-4M12 12v8"/>', download: '<path d="M12 4v11M7 10.500l5 5 5-5M5 20h14"/>',
  cart: '<path d="M3 4h2.500l2.200 10.500h10L20 7H7"/><circle cx="9" cy="19" r="1.500"/><circle cx="17" cy="19" r="1.500"/>',
  power: '<path d="M12 3v8M6.500 6.500a8 8 0 1 0 11 0"/>', chat: '<path d="M4 5h16v11H9l-5 4z"/>', edit: '<path d="M4 20h4L19 9l-4-4L4 16zM13.500 6.500l4 4"/>', x: '<path d="M6 6l12 12M18 6L6 18"/>',
};
const icon = n => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${ICONS[n]}</svg>`;
const ICON_FOR = [
  ['a.btn[href="#/sale"],[data-act=billcust]', 'cart'],
  ['[data-act=print]', 'print'], ['[data-act=imdel],[data-act=podel]', 'trash', true], ['header .btn[href^="#"]:not([href*="new"])', 'back'],
  ['a.btn[href*="new"],[data-act=imadd],[data-act=poadd],[data-act=billcust],[data-act=billjob],[data-act=polist],[data-act=poitem],[data-form=exp] button,[data-form=tech] button,[data-form=svc] button', 'plus'],
  ['[data-act=advance]', 'forward'], ['[data-form=intake] button:not([type]),[data-form=bill] button:not([type]),[data-form=item] button,[data-form=po] button:not([type])', 'check'],
  ['[data-form=pay] button:not([type]),[data-form=popay] button:not([type]),a.btn[href^="#/invoice/"]', 'cash'], ['[data-form=mat] button,[data-form=upd] button', 'box'],
  ['[data-form=receive] button:not([type])', 'download'], ['[data-act=buy]', 'cart'], ['[data-act=svctoggle]', 'power'], ['[data-act=pocancel]', 'x'],
];
/* على الهاتف تتحول الجداول إلى بطاقات: كل خانة تحمل اسم عمودها */
function labelCells() { for (const t of document.querySelectorAll('#app table')) { const hs = [...t.querySelectorAll('thead th')].map(x => x.textContent.trim()); for (const r of t.tBodies[0]?.rows || []) [...r.cells].forEach((c, i) => { if (hs[i]) c.dataset.label = hs[i]; }); } }
function decorate() {
  labelCells();
  for (const [sel, n, only] of ICON_FOR) for (const el of document.querySelectorAll(sel)) {
    if (el.querySelector('.ic')) continue;
    if (only) { el.innerHTML = icon(n); el.classList.add('icon'); } else el.insertAdjacentHTML('afterbegin', icon(n));
  }
}

/* ---------- global search ---------- */
function gsFind(v) {
  const q = v.trim().toLowerCase(), qd = digits(q), out = [];
  if (q.length < 2) return out;
  const has = t => String(t).toLowerCase().includes(q);
  db.customers.forEach(c => {
    if (has(c.name) || (qd.length > 2 && digits(c.phone).includes(qd))) out.push(['عميل', c.name, c.phone, '#/customer/' + c.id]);
    c.cars.forEach(x => { if (has(x.name) || has(x.letters) || has(pk(x)) || (qd && x.digits.includes(qd))) out.push(['سيارة', `${x.name}، ${x.letters} ${x.digits}`, c.name, '#/customer/' + c.id]); });
  });
  if (qd) {
    db.invoices.filter(i => String(i.id).includes(qd)).forEach(i => out.push(['فاتورة', `فاتورة ${i.id}`, cust(i.cust).name, '#/invoice/' + i.id]));
    db.jobs.filter(j => String(j.id).includes(qd)).forEach(j => out.push(['أمر عمل', `أمر عمل #${j.id}`, carOf(j).name, '#/job/' + j.id]));
  }
  db.stock.filter(s => has(s.name)).forEach(s => out.push(['صنف', s.name, `${m(s.qty)} ${s.unit}`, '#/item/' + s.id]));
  return out.slice(0, 8);
}
function gsShow(v) {
  const r = gsFind(v);
  $('#gsr').innerHTML = v.trim().length < 2 ? '' : r.length ? r.map(x => `<a href="${x[3]}"><span class="chip">${x[0]}</span><b>${esc(x[1])}</b><span class="muted">${esc(x[2])}</span></a>`).join('') : '<p class="empty">لا توجد نتائج.</p>';
}
const gsClose = () => { $('#gs').value = ''; $('#gsr').innerHTML = ''; };

/* ---------- router ---------- */
const NAV = [['', 'اليوم', '<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M8 3v4M16 3v4"/>', ''], ['jobs', 'أوامر العمل', '<path d="M3 13l2-6h14l2 6v5H3zM3 13h18"/><circle cx="7.5" cy="18" r="1.8"/><circle cx="16.5" cy="18" r="1.8"/>', 'التشغيل'], ['bookings', 'الحجوزات', '<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M8 3v4M16 3v4M8.500 13.500l2.500 2.500 4.500-5"/>', ''], ['customers', 'العملاء', '<circle cx="12" cy="8" r="4"/><path d="M4 20c1-4 4-6 8-6s7 2 8 6"/>', ''], ['team', 'الفنيون', '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-4 3.200-6 6.500-6s5.700 2 6.500 6M16 5a3.500 3.500 0 0 1 0 6.500M18 14.500c2 .8 3.200 2.700 3.600 5.500"/>', ''], ['flows', 'الرسائل الآلية', '<path d="M4 5h16v11H9l-5 4z"/><path d="M8 9h8M8 12.500h5"/>', ''], ['money', 'المالية', '<path d="M4 20V10M10 20V4M16 20v-7M21 20H3"/>', 'المالية'], ['close', 'تقفيل اليوم', '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>', ''], ['invoices', 'الفواتير', '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6"/>', ''], ['stock', 'المخزون', '<path d="M4 8l8-4 8 4v8l-8 4-8-4zM4 8l8 4 8-4M12 12v8"/>', 'المخزون'], ['prices', 'الأسعار', '<path d="M3 12V4h8l10 10-8 8z"/><circle cx="7.5" cy="8.5" r="1.5"/>', '']];
const ROUTES = { '': [today, ''], jobs: [jobs, 'jobs'], job: [job, 'jobs'], intake: [intake, 'jobs'], customers: [customers, 'customers'], customer: [customer, 'customers'], invoices: [invoices, 'invoices'], invoice: [invoice, 'invoices'], sale: [sale, 'invoices'], money: [money, 'money'], stock: [stock, 'stock'], item: [item, 'stock'], moves: [moves, 'stock'], purchases: [purchases, 'stock'], 'new-po': [newPo, 'stock'], po: [po, 'stock'], team: [team, 'team'], tech: [tech, 'team'], prices: [prices, 'prices'], flows: [flows, 'flows'], bookings: [bookings, 'bookings'], queue: [queuePage, 'bookings'], close: [closeDay, 'close'] };
function render() {
  const [, name = '', id] = location.hash.split('/'), [view, nav] = ROUTES[name] || [missing, null];
  runFlows(); document.body.classList.toggle('kiosk', name === 'queue');
  const a = document.activeElement, sel = a?.id && a.closest('#app') ? '#' + CSS.escape(a.id) : a?.dataset?.act ? `[data-act="${a.dataset.act}"][data-id="${CSS.escape(a.dataset.id || '')}"]` : '', pos = a?.selectionStart;
  const board = $('.board')?.scrollLeft;
  $('#app').innerHTML = view(id);
  $('#nav').innerHTML = NAV.map(([h, l, i, g]) => `${g ? `<small>${g}</small>` : ''}<a href="#/${h}" ${h === nav ? 'aria-current="page"' : ''}><svg viewBox="0 0 24 24" aria-hidden="true">${i}</svg>${l}</a>`).join('');
  document.title = `${$('#app h1').textContent} | Dr.Detailing`;
  decorate();
  if (board && $('.board')) $('.board').scrollLeft = board;
  if (ui.keep) { for (const [k, v] of Object.entries(ui.keep)) { const x = document.querySelector(ui.errAt === 'item' ? `[data-form=item] [name="${k}"]` : `[data-form=upd] [name="${k}"], [data-form=exp] [name="${k}"], [data-form=svc] [name="${k}"], [data-form=tpay] [name="${k}"], [data-form=xfer] [name="${k}"]`); if (x) x.value = v; } ui.keep = null; }
  const el = sel && $('#app').querySelector(sel);
  if (el) { el.focus({ preventScroll: true }); if (pos != null && el.setSelectionRange && /^(text|search|tel)$/.test(el.type)) el.setSelectionRange(pos, pos); }
}
const go = h => { if (location.hash === h) render(); else location.hash = h; };
let timer, undo;
function toast(msg, back) {
  undo = back; $('#toast').textContent = msg;
  if (back) $('#toast').insertAdjacentHTML('beforeend', '<button type="button" data-act="undo">تراجع</button>');
  clearTimeout(timer); timer = setTimeout(() => { $('#toast').textContent = ''; }, 7000);
}
const commit = () => { ui.err = ''; persist(); render(); };

function move(id, stage, force) {
  const j = by(db.jobs, id), old = j.stage, out = j.out;
  if (old === stage) return;
  const bill = j.inv && by(db.invoices, j.inv);
  if (stage === 4 && !force && (!bill || left(bill) > 0)) {
    Object.assign(ui, { gate: j.id, gateAmt: String(bill ? left(bill) : j.items.reduce((a, k) => a + cat(k).price, 0)), gatePay: j.pay || 'نقدي' });
    if (!/^#\/(jobs$|job\/)/.test(location.hash)) return go('#/jobs');
    render(); $('#gate').scrollIntoView({ block: 'center' }); return $('#gate-amt').focus();
  }
  ui.gate = null;
  j.stage = stage; if (stage >= 3) snapWage(j); const msg = stage === 3 ? flowReady(j) : null; if (stage === 4) j.out = `${TODAY}T${new Date().toTimeString().slice(0, 5)}`; commit();
  const inv = j.inv && by(db.invoices, j.inv), owed = stage === 4 ? (!inv ? '، ولم تصدر لها فاتورة' : left(inv) > 0 ? `، والمتبقي ${m(left(inv))} ج.م` : '') : '';
  const who = stage > 0 && j.items.some(k => !j.by[k]) ? '، ولم يُحدد الفني بعد' : '';
  toast((stage === 4 ? `تم التسليم ${carOf(j).name}${owed}` : `${carOf(j).name}: ${STAGES[stage].name}`) + who + (msg ? '، وجُهزت رسالة واتساب للعميل' : ''), () => { j.stage = old; j.out = out; if (msg) db.msgs = db.msgs.filter(x => x !== msg); commit(); });
}

/* ---------- actions ---------- */
function pickCust(c) {
  const last = visits(c.id)[0], car = c.cars.find(x => x.id === last?.car) || c.cars[0];
  Object.assign(ui.intake, { cust: c.id, phone: c.phone, name: c.name, car: car.name, letters: car.letters, digits: car.digits, err: '' });
  render(); const p = $('#i-phone'); p.focus(); p.setSelectionRange(99, 99);
}
const ACT = {
  advance: id => move(id, by(db.jobs, id).stage + 1),
  deliver: id => move(id, 4, true),
  ipay: id => { ui.intake.payNow = id === 'now'; render(); },
  imethod: id => { ui.intake.pay = id; render(); },
  gatepay: id => { ui.gatePay = id; render(); },
  paydeliver: id => {
    const j = by(db.jobs, id), inv0 = j.inv && by(db.invoices, j.inv), due = inv0 ? left(inv0) : j.items.reduce((a, k) => a + cat(k).price, 0), amt = Math.min(num(ui.gateAmt), due), by2 = ui.gatePay;
    withUndo(`تم تسليم ${carOf(j).name}${amt ? `، وتحصيل ${m(amt)} ج.م ${by2}` : ''}${due - amt > 0 ? `، والمتبقي ${m(due - amt)} ج.م آجل` : ''}`, () => {
      let inv = inv0;
      if (!inv) { inv = { id: nextId(db.invoices), date: TODAY, cust: j.cust, items: j.items.map(k => [k, 1, cat(k).price]), disc: 0, tax: 0, pays: [] }; db.invoices.unshift(inv); j.inv = inv.id; }
      if (amt) inv.pays.push([amt, by2, TODAY]);
      j.stage = 4; snapWage(j); j.out = NOW(); ui.gate = null;
    });
  },
  techlist: () => { Object.assign(ui.intake, { tech: '', newTech: false }); render(); $('#i-tech').focus(); },
  pick: id => { ui.pick = Number(id); render(); $('#ct-' + id)?.focus(); },
  ungate: () => { ui.gate = null; render(); },
  cf: id => { ui.cf = id; render(); },
  undo: () => { const f = undo; $('#toast').textContent = ''; f?.(); },
  reset: () => { const old = db; db = SEED(); ui.intake = newIntake(); ui.bill = ui.po = null; persist(); go('#/'); toast('تمت استعادة البيانات التجريبية', () => { db = old; commit(); }); },
  done: k => { const j = by(db.jobs, location.hash.split('/')[2]); j.done = flip(j.done, k); commit(); },
  jobdamage: k => { const j = by(db.jobs, location.hash.split('/')[2]); j.damage = flip(j.damage, k); commit(); },
  damage: k => { ui.intake.damage = flip(ui.intake.damage, k); render(); },
  svc: k => { ui.intake.items = flip(ui.intake.items, k); render(); },
  imadd: () => { ui.intake.mats.push({ s: '', q: '1' }); render(); $(`#im-s${ui.intake.mats.length - 1}`).focus(); },
  imdel: i => { ui.intake.mats.splice(i, 1); render(); },
  pickcust: id => pickCust(cust(id)),
  pickcar: id => { const c = cust(ui.intake.cust).cars.find(x => x.id === Number(id)); Object.assign(ui.intake, { car: c?.name || '', letters: c?.letters || '', digits: c?.digits || '' }); render(); if (!c) $('#i-car').focus(); },
  worker: t => { ui.worker = ui.worker === t ? '' : t; render(); },
  period: n => { ui.period = Number(n); render(); },
  billcust: id => { ui.bill = newBill(cust(id).phone); go('#/sale'); },
  invtab: k => { ui.inv = k; render(); },
  stocktab: k => { ui.stock = k; render(); },
  group: k => { ui.bill.group = k; render(); },
  method: k => { ui.bill.pay = k; render(); },
  payby: k => { ui.payBy = k; render(); },
  add: k => { if (!canAdd(k)) return; const l = ui.bill.items.find(i => i[0] === k); if (l) l[1] = r2(l[1] + 1); else ui.bill.items.push([k, 1]); render(); },
  sub: k => { const l = ui.bill.items.find(i => i[0] === k); l[1] = r2(l[1] - 1); if (l[1] <= 0) ui.bill.items = ui.bill.items.filter(i => i !== l); render(); },
  buy: id => { db.buy = flip(db.buy, Number(id)); commit(); },
  print: () => window.print(),
  ...STOCK_ACT,
  ...FLOW_ACT,
  ...TEAM_ACT,
};
const FORM = {
  ...STOCK_FORM,
  ...FLOW_FORM,
  ...TEAM_FORM,
  ...FIN_FORM,
  payout(t, f) { const amt = dec(f.amt); if (!amt) return toast('أدخل مبلغ الدفعة'); withUndo(`تم تسجيل دفعة ${m(amt)} ج.م للفني ${t}`, () => db.expenses.push({ id: nextId(db.expenses), date: TODAY, cat: 'أجور وسلف', amt, note: `دفعة للفني ${t}`, by: f.by, tech: t })); },
  cardtech(id, f) { const name = f.name.trim(); if (!name) return; if (!db.techs.includes(name)) db.techs.push(name); setTech(id, name); },
  intake() {
    const d = ui.intake, ph = digits(d.phone);
    const sold = d.mats.filter(l => l.s).map(l => [l.s, dec(l.q)]), sum = {};
    sold.forEach(([k, q]) => { sum[k] = r2((sum[k] || 0) + q); });
    const st = k => by(db.stock, cat(k).stock), over = sold.find(([k]) => sum[k] > st(k).qty), matErr = sold.some(l => !l[1]) ? 'أدخل الكمية لكل منتج.' : over ? `${cname(over[0])}: المتوفر ${m(st(over[0]).qty)} فقط.` : '';
    d.err = ph.length !== 11 ? 'أدخل رقم هاتف من 11 رقمًا.' : !d.name.trim() ? 'أدخل اسم العميل.' : !d.car.trim() ? 'أدخل نوع السيارة.' : !d.letters.trim() || !d.digits ? 'أدخل حروف وأرقام اللوحة.' : !d.items.length && !sold.length ? 'اختر خدمة أو منتجًا واحدًا على الأقل.' : matErr ? matErr : '';
    if (d.err) return render();
    let c = db.customers.find(x => digits(x.phone) === ph);
    if (!c) db.customers.push(c = { id: nextId(db.customers), name: d.name.trim(), phone: ph.replace(/(\d{4})(\d{3})(\d{4})/, '$1 $2 $3'), prev: 0, cars: [] });
    let car = c.cars.find(x => pk(x) === pk(d));
    if (!car) c.cars.push(car = { id: nextId(db.customers.flatMap(x => x.cars)), name: d.car.trim(), letters: d.letters.trim(), digits: d.digits });
    d.tech = d.tech.trim(); if (d.tech && !db.techs.includes(d.tech)) db.techs.push(d.tech);
    const j = d.items.length && { id: nextId(db.jobs), cust: c.id, car: car.id, items: d.items, stage: 0, by: Object.fromEntries(d.items.map(k => [k, d.tech])), in: `${TODAY}T${new Date().toTimeString().slice(0, 5)}`, due: autoDue(d.items), inv: null, damage: d.damage, done: [], mats: [], note: d.note.trim() };
    let inv = null;
    const quick = d.items.every(k => WASH.includes(k)), tot = r2(d.items.reduce((s, k) => s + cat(k).price, 0) + Object.entries(sum).reduce((s, [k, q]) => s + cat(k).price * q, 0) - (intakeOff({ cust: c.id, items: d.items })?.amt || 0)), got = d.payNow ? Math.min(num(d.paid) || tot, tot) : 0;
    {
      inv = nextId(db.invoices);
      db.invoices.unshift({ id: inv, date: TODAY, cust: c.id, items: [...d.items.map(k => [k, 1, cat(k).price]), ...Object.entries(sum).map(([k, q]) => [k, q, cat(k).price])], disc: intakeOff({ cust: c.id, items: d.items })?.amt || 0, tax: 0, pays: got ? [[got, d.pay, TODAY]] : [] });
      Object.entries(sum).forEach(([k, q]) => stockMove(st(k), -q, 'sale', inv));
    }
    if (j) { j.inv = inv; j.pay = d.pay; db.jobs.push(j); }
    ui.intake = newIntake(); persist(); go(!j ? '#/invoice/' + inv : quick ? '#/jobs' : '#/job/' + j.id);
    toast(j ? `تم تسجيل استلام ${car.name}، أمر عمل #${j.id}، وفاتورة ${inv}${got ? `، وتحصيل ${m(got)} ج.م ${d.pay}` : ''}` : `تم إنشاء الفاتورة ${inv} وخُصمت المنتجات من المخزون`);
  },
  tech() {
    const n = $('#techname').value.trim(); if (!n) return $('#techname').focus();
    if (db.techs.includes(n) || n === '-') return toast('هذا الاسم موجود مسبقًا');
    db.techs.push(n); $('#techname').value = ''; commit(); toast(`تمت إضافة ${n}`);
  },
  bill() {
    const b = ui.bill; b.items = b.items.filter(i => i[1] > 0); const x = billTotals(); if (!b.items.length) return render();
    const ph = digits(b.phone), got = b.paid === '' ? x.t : Math.min(num(b.paid), x.t); let c = ph && db.customers.find(y => digits(y.phone) === ph);
    const bad = ph && ph.length !== 11 ? 'أدخل رقم هاتف من 11 رقمًا، أو اتركه فارغًا.' : ph && !c && !b.name.trim() ? 'أدخل اسم العميل الجديد.' : !ph && got < x.t ? 'البيع الآجل يتطلب تسجيل رقم هاتف العميل.' : '';
    if (bad) { ui.err = bad; ui.errAt = 'bill'; return render(); }
    const snap = JSON.stringify(db), id = nextId(db.invoices);
    if (!ph) c = walkin(); else if (!c) db.customers.push(c = { id: nextId(db.customers), name: b.name.trim(), phone: ph.replace(/(\d{4})(\d{3})(\d{4})/, '$1 $2 $3'), prev: 0, cars: [] });
    db.invoices.unshift({ id, date: TODAY, cust: c.id, sale: true, items: b.items.map(([k, q]) => [k, q, cat(k).price]), disc: x.disc, tax: x.tax, pays: got ? [[got, b.pay, TODAY]] : [] });
    b.items.forEach(([k, q]) => stockMove(by(db.stock, cat(k).stock), -q, 'sale', id));
    ui.bill = null; ui.err = ''; persist(); go('#/invoice/' + id); toast(`تم حفظ أمر البيع، فاتورة رقم ${id}`, () => { db = JSON.parse(snap); persist(); go('#/sale'); });
  },
  pay(id) {
    const i = by(db.invoices, id), amt = Math.min(ui.payAmt ? num(ui.payAmt) : left(i), left(i)); if (!amt) return;
    i.pays.push([amt, ui.payBy, TODAY]); ui.payAmt = ''; commit();
    toast(`تم تسجيل دفعة ${m(amt)} ج.م`, () => { i.pays.pop(); commit(); });
  },
  mat(id) {
    const s = by(db.stock, $('#mat').value), q = dec($('#matq').value), j = by(db.jobs, id);
    ui.matErr = !q ? 'أدخل الكمية.' : q > s.qty ? `المتوفر ${m(s.qty)} ${esc(s.unit)} فقط.` : '';
    if (ui.matErr) return render();
    withUndo(`تم صرف ${m(q)} ${s.unit} من ${s.name}`, () => {
      const l = j.mats.find(x => x[0] === s.id);
      stockMove(s, -q, 'job', j.id); if (l) l[1] = r2(l[1] + q); else j.mats.push([s.id, q]);
    });
  },
};

/* ---------- events ---------- */
const menu = on => { $('.side').classList.toggle('open', on); $('#menu').setAttribute('aria-expanded', on); };
document.addEventListener('click', e => { if (e.target.closest('#menu')) menu(!$('.side').classList.contains('open')); else if (e.target.closest('.side a') || !e.target.closest('.side')) menu(false); });
document.addEventListener('keydown', e => { if (e.key === 'Escape') menu(false); });
document.addEventListener('click', e => { const b = e.target.closest('[data-act]'); if (b) ACT[b.dataset.act](b.dataset.id); });
document.addEventListener('submit', e => { const f = e.target.dataset.form; if (f) { e.preventDefault(); FORM[f](e.target.dataset.id, Object.fromEntries(new FormData(e.target))); } });
document.addEventListener('input', e => {
  const t = e.target, d = t.dataset;
  if (e.isComposing) return;
  if (t.id === 'gs') return gsShow(t.value);
  if ('q' in d) { ui.q = t.value; render(); }
  else if (d.billq) {
    const l = ui.bill.items.find(i => i[0] === d.billq), st = cat(d.billq).stock, v = dec(t.value);
    l[1] = st ? Math.min(v, by(db.stock, st).qty) : v;
    if (l[1] !== v || /^\d+(\.\d{1,2})?$/.test(t.value.trim())) render();
  }
  else if (d.bk) ui.book[d.bk] = t.value;
  else if (d.po) poInput(t);
  else if (d.ui) ui[d.ui] = t.value;
  else if (d.im) { ui.intake.mats[d.i][d.im] = t.value; render(); }
  else if (d.in) {
    if (d.in === 'letters') t.value = [...t.value.replace(/[^\p{L}]/gu, '')].slice(0, 3).join(' ');
    if (d.in === 'digits') t.value = digits(t.value).slice(0, 4);
    ui.intake[d.in] = t.value;
    if (d.in === 'tech' && t.value === '+') { Object.assign(ui.intake, { tech: '', newTech: true }); render(); $('#i-tech').focus(); }
    if (d.in === 'phone') {
      if (ui.intake.cust && digits(t.value) !== digits(cust(ui.intake.cust).phone)) Object.assign(ui.intake, { cust: null, name: '', car: '', letters: '', digits: '' });
      const c = !ui.intake.cust && db.customers.find(x => digits(x.phone) === digits(t.value));
      if (c) pickCust(c); else render();
    }
  } else if (d.bill) { ui.bill[d.bill] = d.bill === 'vat' ? t.checked : t.value; ui.err = ''; render(); }
});
document.addEventListener('compositionend', e => e.target.dispatchEvent(new Event('input', { bubbles: true })));
document.addEventListener('change', e => {
  const t = e.target;
  if ('updkind' in t.dataset) { ui.keep = Object.fromEntries(new FormData(t.form)); ui.upd = t.value; render(); }
  if (t.dataset.cardtech) { const id = t.dataset.cardtech; if (t.value === '+') { ui.pick = id + 'n'; render(); $('#cn-' + id)?.focus(); } else if (t.value) setTech(id, t.value); }
  if ('bays' in t.dataset) { db.settings.bays = Math.max(1, num(t.value)); commit(); }
  if (t.dataset.bk === 'phone') render();
  if (t.dataset.svc || t.dataset.sell) priceChange(t);
  if (t.dataset.by) { by(db.jobs, t.dataset.jobId).by[t.dataset.by] = t.value; commit(); }
  if (t.dataset.shot && t.files[0]) { ui.shots[t.dataset.shot] = URL.createObjectURL(t.files[0]); render(); }
});
document.addEventListener('keydown', e => {
  if (e.target.id === 'gs' && e.key === 'Escape') return gsClose();
  if (e.target.id === 'gs' && e.key === 'Enter') { const r = gsFind(e.target.value)[0]; if (r) go(r[3]); return; }
  if (e.key !== 'Enter' || e.target.id !== 'i-phone' || ui.intake.cust) return;
  e.preventDefault(); const c = findPhone(e.target.value)[0]; if (c) pickCust(c);
});
const read = e => { const b = e.target.closest?.('[data-read]'); if (b) $('#readout').textContent = b.dataset.read; };
['mouseover', 'focusin', 'click'].forEach(n => document.addEventListener(n, read));
let drag;
document.addEventListener('dragstart', e => { drag = e.target.closest?.('[data-job]')?.dataset.job; if (drag) e.dataTransfer.setData('text/plain', drag); });
document.addEventListener('dragover', e => { const l = e.target.closest('[data-lane]'); document.querySelectorAll('.over').forEach(x => x !== l && x.classList.remove('over')); if (l && drag) { e.preventDefault(); l.classList.add('over'); } });
document.addEventListener('drop', e => { const l = e.target.closest('[data-lane]'); if (l && drag) { e.preventDefault(); move(drag, Number(l.dataset.lane)); } });
document.addEventListener('dragend', () => { drag = null; document.querySelectorAll('.over').forEach(x => x.classList.remove('over')); });
window.addEventListener('storage', e => { if (e.key === KEY && e.newValue) { db = JSON.parse(e.newValue); render(); toast('تم تحديث البيانات من صفحة العملاء'); } });
window.addEventListener('hashchange', () => { gsClose(); ui.matErr = ui.err = ui.errAt = ''; ui.payAmt = ''; ui.upd = 'count'; render(); scrollTo(0, 0); $('#app').focus({ preventScroll: true }); });
render();
