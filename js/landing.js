'use strict';
/* صفحة العملاء: تقرأ وتكتب نفس بيانات النظام (الحجوزات والدور). */
let db;
const load = () => { try { db = JSON.parse(localStorage.getItem(STORE_KEY)) || SEED(); } catch { db = SEED(); } };
const save = () => { try { localStorage.setItem(STORE_KEY, JSON.stringify(db)); } catch { /* private mode */ } };
load();
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const m = n => (n || 0).toLocaleString('en-US', { maximumFractionDigits: 2 });
const digits = s => String(s ?? '').replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/\D/g, '');
const by = (list, id) => list.find(x => x.id === Number(id));
const cat = id => db.services.find(c => c.id === id) || {};
const nextId = list => Math.max(0, ...list.map(x => x.id)) + 1;
const NOW = () => `${TODAY}T${new Date().toTimeString().slice(0, 5)}`;
const day = d => new Date(d + 'T12:00').toLocaleDateString('ar-EG-u-nu-latn', { weekday: 'long', day: 'numeric', month: 'long' });
const hour = t => { const [h, min] = t.split(':'); return `${h % 12 || 12}:${min} ${h < 12 ? 'ص' : 'م'}`; };
const carOf = j => by(db.customers, j.cust).cars.find(c => c.id === j.car);
const active = () => db.services.filter(s => !s.off);
const st = { items: [], err: '', done: null, plate: '' };

function live() { $('#live').innerHTML = ''; }
function services() {
  $('#svc').innerHTML = active().map((s, i) => `<article class="svc ${st.shown ? '' : 'rv'}" style="--i:${i}"><h3>${esc(s.name)}</h3><p class="price">${m(s.price)} <small>ج.م</small></p><p class="muted">المدة التقريبية ${dur(s.mins || 60)}</p><a class="btn" href="#book" data-pick="${s.id}">احجز هذه الخدمة</a></article>`).join('');
  st.shown = true;
}
function chips() {
  const mins = st.items.reduce((a, k) => a + (cat(k).mins || 60), 0), sum = st.items.reduce((a, k) => a + cat(k).price, 0);
  $('#chips').innerHTML = active().map(s => `<button type="button" class="chipb" data-svc="${s.id}" aria-pressed="${st.items.includes(s.id)}">${esc(s.name)}</button>`).join('');
  $('#sum').innerHTML = st.items.length ? `<span>المدة التقريبية <b>${dur(mins)}</b></span><span>الإجمالي <b>${m(sum)} ج.م</b></span>` : '<span class="muted">اختر خدمة واحدة على الأقل.</span>';
}
function form() {
  const b = st.done;
  $('#form').innerHTML = b ? `<div class="ok" role="status"><h3>تم تأكيد حجزك</h3><p>نراك ${day(b.at.slice(0, 10))}، الساعة ${hour(b.at.slice(11))}.</p><div><div class="kv"><span>الاسم</span><b>${esc(b.name)}</b></div><div class="kv"><span>السيارة</span><b>${esc(b.car)}</b></div><div class="kv"><span>الخدمات</span><b>${b.items.map(k => esc(cat(k).name)).join('، ')}</b></div><div class="kv"><span>الإجمالي</span><b>${m(b.items.reduce((a, k) => a + cat(k).price, 0))} ج.م</b></div></div><button type="button" class="btn" data-again>حجز موعد آخر</button></div>`
  : `<form id="bk" novalidate><div class="card" style="border:0;box-shadow:none;padding:0"><div class="f2"><label for="b-name">الاسم<input id="b-name" autocomplete="name"></label><label for="b-phone">رقم الهاتف<input id="b-phone" type="tel" dir="ltr" inputmode="numeric" autocomplete="tel" placeholder="01xxxxxxxxx"></label></div><label for="b-car">نوع السيارة<input id="b-car" autocomplete="off" placeholder="مثال: كيا سبورتاج"></label><div><span class="lbl">الخدمات</span><div class="row" id="chips"></div></div><div class="sum" id="sum" aria-live="polite"></div><div class="f2"><label for="b-date">اليوم<input id="b-date" type="date" min="${TODAY}" value="${TODAY}"></label><label for="b-time">الساعة<input id="b-time" type="time"></label></div><p class="err" id="err" role="alert"></p><button class="btn red big">تأكيد الحجز</button></div></form>`;
  if (!b) chips();
}
function board() {
  const d = digits(st.plate), q = queue(), phone = d.length === 11;
  const jobs = !d ? [] : db.jobs.filter(x => x.stage < 4 && (phone ? digits(by(db.customers, x.cust).phone) === d : digits(carOf(x).digits) === d));
  const line = x => { const me = q.find(y => y.j === x), c = carOf(x);
    return `<div class="mine"><b>${esc(c.name)}</b><span>${me && !x.stage ? `أمامك ${carsWord(me.ahead)}، والانتظار المتوقع ${dur(me.wait)}.` : x.stage === 3 ? 'سيارتك جاهزة للتسليم.' : x.stage === 2 ? 'سيارتك في مراجعة الجودة.' : x.stage === 1 ? 'سيارتك قيد التنفيذ الآن.' : 'سيارتك مسجَّلة وبانتظار البدء.'}</span></div>`; };
  const out = !st.asked ? '' : !d ? '<p class="err">أدخل رقم الموبايل أو أرقام اللوحة.</p>' : jobs.length ? jobs.map(line).join('') : '<p class="muted">لا توجد سيارة مسجَّلة بهذا الرقم في المركز الآن.</p>';
  $('#q').innerHTML = `<form class="find" id="find" novalidate><label for="pl">رقم الموبايل أو أرقام اللوحة<input id="pl" dir="ltr" inputmode="numeric" autocomplete="off" placeholder="01xxxxxxxxx أو 4821" value="${esc(st.plate)}"></label><button class="btn red">عرض الدور</button></form><div role="status" class="found">${out}</div>`;
}
function book() {
  const v = k => $('#b-' + k).value.trim(), ph = digits(v('phone')), at = `${v('date')}T${v('time')}`;
  load();
  const same = db.bookings.filter(x => x.status === 'booked' && x.at.slice(0, 13) === at.slice(0, 13)).length;
  const err = !v('name') ? 'أدخل الاسم.' : ph.length !== 11 ? 'أدخل رقم هاتف من 11 رقمًا.' : !v('car') ? 'أدخل نوع السيارة.' : !st.items.length ? 'اختر خدمة واحدة على الأقل.' : !v('date') || !v('time') ? 'حدد يوم وساعة الحجز.' : at < NOW() ? 'هذا الموعد مضى. اختر وقتًا قادمًا.' : same >= db.settings.bays ? 'هذه الساعة مكتملة. اختر ساعة أخرى.' : '';
  if (err) { $('#err').textContent = err; return; }
  const x = { id: nextId(db.bookings), phone: ph.replace(/(\d{4})(\d{3})(\d{4})/, '$1 $2 $3'), name: v('name'), car: v('car'), items: [...st.items], at, status: 'booked', web: true };
  db.bookings.push(x); save(); st.done = x; st.items = []; form(); $('#form').scrollIntoView({ block: 'center' });
}
document.addEventListener('click', e => {
  const t = e.target.closest('[data-svc],[data-pick],[data-again]'); if (!t) return;
  if (t.dataset.svc) { const k = t.dataset.svc; st.items = st.items.includes(k) ? st.items.filter(x => x !== k) : [...st.items, k]; chips(); $(`[data-svc="${k}"]`).focus(); }
  else if (t.dataset.pick) { if (st.done) { st.done = null; form(); } if (!st.items.includes(t.dataset.pick)) st.items.push(t.dataset.pick); chips(); }
  else { st.done = null; form(); $('#b-name').focus(); }
});
document.addEventListener('submit', e => { e.preventDefault(); if (e.target.id === 'find') { load(); st.plate = $('#pl').value.trim(); st.asked = true; board(); } else book(); });
window.addEventListener('storage', e => { if (e.key === STORE_KEY) { load(); live(); services(); board(); } });
live(); services(); form(); board();
