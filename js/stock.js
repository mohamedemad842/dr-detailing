'use strict';
/* المخزون، أوامر الشراء، المصروفات، وداشبورد المالية. الدوال بتستخدم المساعدات اللي في app.js. */
const CATS = { p: 'حماية وعزل', w: 'غسيل وتلميع', a: 'إكسسوارات' };
const KINDS = { open: 'رصيد أول المدة', buy: 'أمر شراء', job: 'عمل على سيارة', sale: 'بيع', use: 'استهلاك عام', waste: 'تالف أو مفقود', count: 'جرد', add: 'إضافة بدون شراء' };
const EXP_CATS = ['أكل ومشروبات', 'طوارئ ونثريات', 'إيجار', 'أجور وسلف', 'كهرباء ومياه', 'إعلانات', 'صيانة', 'مصروفات أخرى'];

/* ---------- calculations ---------- */
const r2 = n => Math.round(n * 100) / 100;
const dec = s => { const t = String(s ?? '').replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace('٫', '.').replace(/[,٬\s]/g, ''); return /^\d*\.?\d*$/.test(t) ? r2(parseFloat(t) || 0) : 0; };
/* كل تغيير في الكمية بيعدي من هنا، والتكلفة متوسط مرجّح */
function stockMove(s, qty, kind, ref = null, note = '', cost = s.cost) {
  if (qty > 0 && (kind === 'buy' || kind === 'add')) s.cost = r2((s.qty * s.cost + qty * cost) / (s.qty + qty));
  s.qty = r2(s.qty + qty);
  db.moves.push({ id: nextId(db.moves), date: TODAY, stock: s.id, qty: r2(qty), cost, kind, ref, note });
}
const moveVal = x => x.qty * x.cost;
const used = list => -list.filter(x => !['open', 'buy', 'add'].includes(x.kind)).reduce((a, x) => a + moveVal(x), 0);
const jobCost = j => used(db.moves.filter(x => x.kind === 'job' && x.ref === j.id));
const invCost = i => used(db.moves.filter(x => x.kind === 'sale' && x.ref === i.id)) + db.jobs.filter(j => j.inv === i.id).reduce((a, j) => a + jobCost(j), 0);
const poSub = p => p.lines.reduce((a, [, q, c]) => a + q * c, 0);
const poTotal = p => r2(poSub(p) + p.ship);
const poLeft = p => r2(poTotal(p) - p.pays.reduce((a, x) => a + x[0], 0));
/* وحدة الشراء (رول) غير وحدة الصرف والبيع (متر): الكميات والتكلفة متخزنة بوحدة الصرف */
const lf = l => l[3] === 'pack' ? by(db.stock, l[0]).per : 1;
const packs = s => s.per ? `${m(r2(s.qty / s.per))} ${esc(s.pack)}` : '';
const coming = id => db.pos.filter(p => !p.got).flatMap(p => p.lines).filter(l => l[0] === id).reduce((a, l) => a + l[1] * lf(l), 0);
const toBuy = s => Math.max(1, r2(s.min * 2 - s.qty - coming(s.id)));
const value = list => list.reduce((a, s) => a + s.qty * s.cost, 0);
const cashLog = () => [
  ...db.invoices.flatMap(i => i.pays.map(p => ({ date: p[2], amt: p[0], group: 'تحصيل' }))),
  ...db.pos.flatMap(o => o.pays.map(p => ({ date: p[2], amt: -p[0], group: 'شراء بضائع' }))),
  ...db.expenses.map(e => ({ date: e.date, amt: -e.amt, group: e.cat })),
].filter(x => x.date >= CASH_START);
const withUndo = (msg, fn, hash) => { ui.err = ui.errAt = ''; const old = JSON.stringify(db); fn(); persist(); hash ? go(hash) : render(); toast(msg, () => { db = JSON.parse(old); persist(); render(); }); };
const rnd = n => egp(Math.round(n));
const err = () => ui.err ? `<p class="err" role="alert">${ui.err}</p>` : '';
const fail = t => { ui.err = t; render(); };
const opts = (list, on) => list.map(([v, l]) => `<option value="${esc(v)}" ${String(v) === String(on) ? 'selected' : ''}>${esc(l)}</option>`).join('');

/* ---------- stock ---------- */
const subnav = on => `<nav class="row noprint" aria-label="أقسام المخزون">${[['stock', 'الأصناف'], ['purchases', 'أوامر الشراء'], ['moves', 'حركة المخزون']].map(([h, l]) => `<a class="btn ${h === on ? 'black' : ''}" href="#/${h}" ${h === on ? 'aria-current="page"' : ''}>${l}</a>`).join('')}</nav>`;
const qtyChip = s => chip(s.qty ? `${m(s.qty)} ${esc(s.unit)}` : 'نفد', !s.qty ? 'bad' : low(s) ? 'warn' : '') + (s.per && s.qty ? `<br><small class="muted">${packs(s)}</small>` : '');

function stock() {
  const F = { all: () => true, low, p: s => s.cat === 'p', w: s => s.cat === 'w', a: s => s.cat === 'a' }, buy = db.buy.map(i => by(db.stock, i)), rows = db.stock.filter(F[ui.stock]);
  return head('المخزون', `عدد الأصناف: ${db.stock.length}، وقيمتها بالتكلفة ${rnd(value(db.stock))}`, '<a class="btn" href="#/item/new">صنف جديد</a><a class="btn red" href="#/new-po">أمر شراء جديد</a>') + subnav('stock') +
  `<div class="row">${[['all', 'الكل'], ['low', 'تحت الحد الأدنى'], ...Object.entries(CATS)].map(([k, l]) => tab('stocktab', k, `${l} ${db.stock.filter(F[k]).length}`, ui.stock === k)).join('')}</div>
  <div class="cols"><section class="card wide">${rows.length ? table(['الصنف', 'المتوفر', 'الحد الأدنى', 'متوسط التكلفة', 'القيمة', ''], rows.map(s => { const on = db.buy.includes(s.id), c = coming(s.id); return `<tr><th scope="row"><a href="#/item/${s.id}">${esc(s.name)}</a></th><td>${qtyChip(s)}${c ? `<br><small class="muted">قيد التوريد ${m(c)}</small>` : ''}</td><td>${m(s.min)}</td><td>${m(s.cost)}<small class="muted"> /${esc(s.unit)}</small></td><td>${m(Math.round(s.qty * s.cost))}</td><td><div class="row" style="flex-wrap:nowrap"><a class="btn nw" href="#/item/${s.id}">تحديث الكمية</a><button type="button" class="btn nw" data-act="buy" data-id="${s.id}" aria-pressed="${on}">${on ? 'حذف من القائمة' : 'إضافة للشراء'}</button></div></td></tr>`; }), 860) : '<p class="empty">لا توجد أصناف.</p>'}</section>
  <section class="card pad narrow"><div><h2>قائمة الشراء</h2><p class="muted">الكمية المقترحة ترفع الرصيد إلى ضعف الحد الأدنى، بعد احتساب ما هو قيد التوريد.</p></div><div>${buy.map(s => `<div class="kv"><div><b>${esc(s.name)}</b><br><span class="muted">${m(toBuy(s))} ${esc(s.unit)}</span></div><b>${m(Math.round(toBuy(s) * s.cost))}</b></div>`).join('') || '<p class="muted">القائمة فارغة.</p>'}</div>${buy.length ? `<div class="sp"><b>التكلفة المتوقعة</b><b class="num">${rnd(buy.reduce((a, s) => a + toBuy(s) * s.cost, 0))}</b></div><button type="button" class="btn black" data-act="polist">إنشاء أمر شراء بالقائمة</button>` : ''}</section></div>`;
}

const moveRow = (x, who) => {
  const s = by(db.stock, x.stock), link = x.kind === 'job' ? `#/job/${x.ref}` : x.kind === 'sale' ? `#/invoice/${x.ref}` : x.kind === 'buy' ? `#/po/${x.ref}` : '';
  return `<tr><td class="nw">${day(x.date)}</td>${who ? `<th scope="row"><a href="#/item/${s.id}">${esc(s.name)}</a></th>` : ''}<td>${link ? `<a href="${link}">${KINDS[x.kind]} ${x.ref}</a>` : KINDS[x.kind]}${x.note ? `<br><small class="muted">${esc(x.note)}</small>` : ''}</td><td><b class="nw">${x.qty > 0 ? 'وارد' : 'منصرف'} ${m(Math.abs(x.qty))} ${esc(s.unit)}</b></td><td>${m(x.cost)}</td><td>${m(Math.round(Math.abs(moveVal(x))))}</td></tr>`;
};
const newest = list => [...list].sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id);
const moves = () => head('المخزون', 'كل كمية واردة أو منصرفة مع تكلفتها') + subnav('moves') +
  `<div class="row">${[['all', 'الكل'], ['in', 'وارد'], ['out', 'منصرف']].map(([k, l]) => tab('movetab', k, l, ui.moves === k)).join('')}</div><section class="card">${table(['التاريخ', 'الصنف', 'السبب', 'الكمية', 'تكلفة الوحدة', 'القيمة'], newest(db.moves.filter(x => ui.moves === 'all' || (x.qty > 0) === (ui.moves === 'in'))).map(x => moveRow(x, true)), 820)}</section>`;

function item(id) {
  const isNew = id === 'new', s = isNew ? { name: '', cat: 'w', unit: 'عبوة', min: '', sell: '' } : by(db.stock, id);
  if (!s) return missing();
  const f = (n, l, v, x = '') => `<label for="it-${n}">${l}<input id="it-${n}" name="${n}" value="${esc(v)}" autocomplete="off" ${x}></label>`, dcm = 'inputmode="decimal"';
  const info = `<form class="card pad half" data-form="item" data-id="${id}"><h2>${isNew ? 'بيانات الصنف' : 'تعديل بيانات الصنف'}</h2>${f('name', 'اسم الصنف', s.name)}<div class="fields"><label for="it-cat">القسم<select id="it-cat" name="cat">${opts(Object.entries(CATS), s.cat)}</select></label>${f('unit', 'وحدة الصرف والبيع', s.unit, 'placeholder="متر، عبوة، قطعة"')}${f('pack', 'وحدة الشراء، إن اختلفت', s.pack || '', 'placeholder="رول، كرتونة"')}${f('per', 'محتوى وحدة الشراء', s.per || '', dcm + ' placeholder="مثال: الرول 15 مترًا"')}${f('min', 'الحد الأدنى (بوحدة الصرف)', s.min, dcm)}${f('sell', 'سعر بيع الوحدة (إن كان للبيع)', s.sell || '', dcm)}${isNew ? f('qty', 'الرصيد الحالي (بوحدة الصرف)', '', dcm + ' placeholder="0"') + f('cost', 'تكلفة وحدة الصرف (ج.م)', '', dcm) : ''}</div>${ui.errAt !== 'upd' ? err() : ''}<button class="btn ${isNew ? 'red' : ''}">${isNew ? 'إضافة الصنف' : 'حفظ التعديل'}</button></form>`;
  if (isNew) return head('صنف جديد', 'إذا كان له سعر بيع فسيظهر ضمن المنتجات عند إنشاء الفاتورة', '<a class="btn" href="#/stock">العودة إلى المخزون</a>') + `<div class="cols">${info}</div>`;
  const mv = newest(db.moves.filter(x => x.stock === s.id)), c = coming(s.id);
  return head(esc(s.name), CATS[s.cat], `<a class="btn" href="#/stock">العودة إلى المخزون</a><button type="button" class="btn red" data-act="poitem" data-id="${s.id}">طلب من المورد</button>`) +
  `<section class="dark figs"><div><div class="num">${m(s.qty)} ${esc(s.unit)}</div><span class="muted">المتوفر${s.per ? `، أي ${packs(s)}` : ''}${c ? `، وقيد التوريد ${m(c)}` : ''}</span></div><div><div class="num">${egp(s.cost)}</div><span class="muted">متوسط تكلفة ال${esc(s.unit)}${s.per ? `، وال${esc(s.pack)} بـ ${m(r2(s.cost * s.per))}` : ''}</span></div><div><div class="num">${rnd(s.qty * s.cost)}</div><span class="muted">قيمة المتوفر</span></div>${s.sell ? `<div><div class="num">${egp(r2(s.sell - s.cost))}</div><span class="muted">ربح الوحدة</span></div>` : ''}</section>
  <div class="cols"><form class="card pad half" data-form="upd" data-id="${s.id}"><div><h2>تحديث الكمية</h2><p class="muted">عند شراء بضائع أنشئ أمر شراء حتى تُحتسب المدفوعات.</p></div><div class="fields"><label for="up-kind">نوع التحديث<select id="up-kind" name="kind" data-updkind>${opts([['count', 'جرد: العدد الفعلي'], ['use', 'صرف للاستهلاك (مثل منتجات الغسيل)'], ['waste', 'تالف أو مفقود'], ['add', 'إضافة بدون شراء']], ui.upd)}</select></label><label for="up-qty">${ui.upd === 'count' ? 'العدد الفعلي الآن' : 'الكمية'}${s.per ? '' : ` (${esc(s.unit)})`}<input id="up-qty" name="qty" inputmode="decimal" autocomplete="off"></label>${s.per ? `<label for="up-u">بوحدة<select id="up-u" name="u">${opts([['', s.unit], ['pack', `${s.pack} (${m(s.per)} ${s.unit})`]])}</select></label>` : ''}<label for="up-note">ملاحظة<input id="up-note" name="note" autocomplete="off"></label></div>${ui.errAt === 'upd' ? err() : ''}<button class="btn black">تحديث المخزون</button></form>${info}</div>
  <section class="card"><div class="top"><h2>حركة الصنف</h2></div>${table(['التاريخ', 'السبب', 'الكمية', 'تكلفة الوحدة', 'القيمة'], mv.map(x => moveRow(x)), 680)}</section>`;
}

/* ---------- purchase orders ---------- */
const poChips = p => `${p.got ? chip('تم الاستلام', 'ok') : chip('قيد التوريد', 'work')} ${poLeft(p) > 0 ? chip(p.pays.length ? 'مدفوعة جزئيًا' : 'غير مدفوع', p.got ? 'warn' : '') : chip('مدفوع', 'ok')}`;
function purchases() {
  const owe = db.pos.filter(p => p.got).reduce((a, p) => a + poLeft(p), 0), way = db.pos.filter(p => !p.got);
  return head('المخزون', 'أوامر الشراء من الموردين', '<a class="btn red" href="#/new-po">أمر شراء جديد</a>') + subnav('purchases') +
  `<section class="dark figs"><div><div class="num">${egp(r2(db.pos.reduce((a, p) => a + poTotal(p), 0)))}</div><span class="muted">إجمالي أوامر الشراء</span></div><div><div class="num">${egp(r2(way.reduce((a, p) => a + poTotal(p), 0)))}</div><span class="muted">بضائع قيد التوريد</span></div><div><div class="num">${egp(r2(owe))}</div><span class="muted">مستحقات الموردين</span></div></section>
  <section class="card">${db.pos.length ? table(['رقم', 'التاريخ', 'المورد', 'الأصناف', 'الإجمالي', 'المتبقي', 'الحالة'], [...db.pos].reverse().map(p => `<tr><th scope="row"><a href="#/po/${p.id}">${p.id}</a></th><td class="nw">${day(p.date)}</td><td>${esc(p.supplier)}</td><td>${p.lines.map(l => esc(by(db.stock, l[0]).name)).join('، ')}</td><td>${m(poTotal(p))}</td><td><b>${m(poLeft(p))}</b></td><td>${poChips(p)}</td></tr>`), 900) : '<p class="empty">لا توجد أوامر شراء بعد.</p>'}</section>`;
}

const poLine = (s, u = s.per ? 'pack' : '') => u ? { s: s.id, u, q: Math.ceil(toBuy(s) / s.per), p: r2(s.cost * s.per) } : { s: s.id, u, q: toBuy(s), p: s.cost };
const newPO = (ids = []) => ({ supplier: '', ship: '', paid: '', pay: 'نقدي', got: false, lines: ids.length ? ids.map(i => poLine(by(db.stock, i))) : [{ s: '', u: '', q: '', p: '' }] });
const poDraft = () => { const s = ui.po.lines.reduce((a, l) => a + dec(l.q) * dec(l.p), 0); return { s: r2(s), t: r2(s + dec(ui.po.ship)) }; };
function newPo() {
  const d = ui.po ||= newPO(), x = poDraft(), items = [['', 'اختر الصنف'], ...db.stock.map(s => [s.id, `${s.name} (متوفر ${m(s.qty)} ${s.unit})`])];
  return head('أمر شراء جديد', `رقم ${nextId(db.pos)}`, '<a class="btn" href="#/purchases">العودة إلى أوامر الشراء</a>') +
  `<form class="cols" data-form="po"><div class="wide stack"><section class="card pad"><label for="po-sup">المورد<input id="po-sup" data-po="supplier" list="sups" value="${esc(d.supplier)}" autocomplete="off"></label><datalist id="sups">${[...new Set(db.pos.map(p => p.supplier))].map(s => `<option value="${esc(s)}">`).join('')}</datalist></section>
  <section class="card">${table(['الصنف', 'الوحدة', 'الكمية', 'سعر الوحدة', 'الإجمالي', ''], d.lines.map((l, i) => { const it = l.s && by(db.stock, l.s); return `<tr><td><select id="po-s${i}" data-po="s" data-i="${i}" aria-label="الصنف">${opts(items, l.s)}</select></td><td>${it && it.per ? `<select id="po-u${i}" data-po="u" data-i="${i}" aria-label="الوحدة">${opts([['pack', `${it.pack} (${m(it.per)} ${it.unit})`], ['', it.unit]], l.u)}</select>` : esc(it ? it.unit : '')}</td><td><input id="po-q${i}" data-po="q" data-i="${i}" inputmode="decimal" value="${esc(l.q)}" aria-label="الكمية"></td><td><input id="po-p${i}" data-po="p" data-i="${i}" inputmode="decimal" value="${esc(l.p)}" aria-label="سعر الوحدة"></td><td><b>${m(r2(dec(l.q) * dec(l.p)))}</b></td><td><button type="button" class="btn" data-act="podel" data-id="${i}" aria-label="حذف الصنف">حذف</button></td></tr>`; }), 860).replace('<th scope="col">الصنف', '<th scope="col" style="width:32%">الصنف')}<div class="top"><button type="button" class="btn" data-act="poadd">إضافة سطر</button><a href="#/item/new">الصنف غير موجود؟ أضفه أولًا</a></div></section></div>
  <section class="dark bill narrow"><h2>الحساب</h2><div class="sp"><span>البضائع</span><b>${m(x.s)}</b></div><label for="po-ship">نقل ومصاريف (ج.م)<input id="po-ship" data-po="ship" inputmode="decimal" value="${esc(d.ship)}" placeholder="0"></label><p class="muted">تُوزَّع تكلفة النقل على الأصناف.</p><div><span class="muted">إجمالي الأمر</span><div class="num big">${egp(x.t)}</div></div><label for="po-paid">المدفوع الآن (ج.م)<input id="po-paid" data-po="paid" inputmode="decimal" value="${esc(d.paid)}" placeholder="0"></label><div class="pay" role="group" aria-label="طريقة الدفع">${METHODS.map(y => tab('popay', y, y, d.pay === y)).join('')}</div><label class="check" for="po-got"><input id="po-got" type="checkbox" data-po="got" ${d.got ? 'checked' : ''}><span>تم استلام البضائع</span></label>${ui.err ? `<p class="chip bad" role="alert" style="white-space:normal">${ui.err}</p>` : ''}<button class="btn red">حفظ أمر الشراء</button></section></form>`;
}

function receivePO(p) {
  const s = poSub(p), k = s ? 1 + p.ship / s : 1;
  p.lines.forEach(l => { const [id, q, c] = l, f = lf(l); if (q) stockMove(by(db.stock, id), r2(q * f), 'buy', p.id, p.supplier, r2(c * k / f)); });
  p.got = TODAY;
}
function po(id) {
  const p = by(db.pos, id); if (!p) return missing();
  const l = poLeft(p), lines = p.lines.map(([k, q, c, pu], i) => { const s = by(db.stock, k), u = esc(pu ? s.pack : s.unit); return `<tr><th scope="row"><a href="#/item/${k}">${esc(s.name)}</a></th>${p.got ? `<td>${m(q)} ${u}</td><td>${m(c)}</td>` : `<td><input id="rq${i}" inputmode="decimal" value="${q}" aria-label="الكمية المستلمة (${u})"><small class="muted">${u}</small></td><td><input id="rp${i}" inputmode="decimal" value="${c}" aria-label="سعر الوحدة"></td>`}<td>${m(r2(q * c))}</td></tr>`; });
  return head(`أمر شراء ${p.id}`, `${esc(p.supplier)}، ${day(p.date)}`, `<a class="btn" href="#/purchases">العودة إلى أوامر الشراء</a>${!p.got && !p.pays.length ? `<button type="button" class="btn" data-act="pocancel" data-id="${p.id}">إلغاء الأمر</button>` : ''}<button type="button" class="btn" data-act="print">طباعة</button>`) +
  `<div class="cols"><form class="card wide" data-form="receive" data-id="${p.id}"><div class="top"><h2>الأصناف</h2><span>${poChips(p)}</span></div>${table(['الصنف', p.got ? 'الكمية' : 'الكمية المستلمة', 'سعر الوحدة', 'الإجمالي'], lines, 600)}<div class="pad"><div>${p.ship ? kv('نقل ومصاريف', egp(p.ship)) : ''}${kv('الإجمالي', egp(poTotal(p)))}${p.pays.map(x => kv(`مدفوع ${x[1]}، ${day(x[2])}`, egp(x[0]))).join('')}${kv(l < 0 ? 'رصيد لك لدى المورد' : 'المتبقي للمورد', egp(Math.abs(l)))}</div>${p.got ? `<p class="muted">تم الاستلام يوم ${day(p.got)} وأُضيف إلى المخزون.</p>` : `<p class="muted noprint">إذا اختلفت الكمية أو السعر عن الأمر فعدّلهما قبل الاستلام.</p>${err()}<button class="btn black noprint">استلام البضائع وإضافتها للمخزون</button>`}</div></form>
  ${l > 0 ? `<form class="dark bill narrow noprint" data-form="popay" data-id="${p.id}"><div><h2>سداد للمورد</h2><p class="muted">المتبقي ${egp(l)}</p></div><label for="payamt">المبلغ (ج.م)<input id="payamt" inputmode="decimal" data-ui="payAmt" value="${esc(ui.payAmt)}" placeholder="${l}"></label><div class="pay" role="group" aria-label="طريقة الدفع">${METHODS.map(x => tab('payby', x, x, ui.payBy === x)).join('')}</div><button class="btn red">تسجيل الدفعة</button></form>` : ''}</div>`;
}

/* ---------- money dashboard ---------- */
const hbar = (l, v, max, sub = '') => `<div class="hbar"><div class="sp"><span>${l}</span><b>${m(Math.round(v))}</b></div><div class="track"><i style="width:${max ? Math.max(1, v / max * 100) : 0}%"></i></div>${sub ? `<small class="muted">${sub}</small>` : ''}</div>`;
function cashChart(log, from) {
  const days = []; for (let i = 0; addDay(-i) >= from; i++) days.unshift(addDay(-i));
  const d = days.map(x => { const l = log.filter(e => e.date === x); return { x, in: l.reduce((a, e) => a + Math.max(0, e.amt), 0), out: -l.reduce((a, e) => a + Math.min(0, e.amt), 0) }; });
  const mi = Math.max(...d.map(x => x.in)), mo = Math.max(...d.map(x => x.out)), raw = Math.max(mi, mo, 1) / 2, e = 10 ** Math.floor(Math.log10(raw)), step = [1, 2, 5, 10].find(k => k * e >= raw) * e;
  const up = Math.max(1, Math.ceil(mi / step)), dn = Math.max(1, Math.ceil(mo / step)), H = 260, u = H / ((up + dn) * step), zero = up * step * u, every = days.length > 10 ? 5 : 1;
  const grid = []; for (let k = -dn; k <= up; k++) grid.push(`<div class="gl ${k ? '' : 'zero'}" style="top:${zero - k * step * u}px"><span>${m(Math.abs(k * step))}</span></div>`);
  return `<div class="legend"><span><i class="cin"></i>وارد</span><span><i class="cout"></i>منصرف</span><output id="readout">مرّر على أي يوم لعرض أرقامه</output></div>
  <div class="chart" style="height:${H + 30}px">${grid.join('')}<div class="days">${d.map((x, i) => `<button type="button" class="day" data-read="${day(x.x)}: وارد ${m(x.in)}، منصرف ${m(x.out)}، الصافي ${x.in < x.out ? 'بالسالب ' : ''}${m(Math.abs(x.in - x.out))}" aria-label="${day(x.x)}: وارد ${m(x.in)}، منصرف ${m(x.out)}">${x.in ? `<i class="cin" style="bottom:${H - zero + 31}px;height:${Math.max(2, x.in * u - 1)}px"></i>` : ''}${x.out ? `<i class="cout" style="top:${zero + 1}px;height:${Math.max(2, x.out * u - 1)}px"></i>` : ''}${(d.length - 1 - i) % every ? '' : `<span>${Number(x.x.slice(8))}</span>`}</button>`).join('')}</div></div>
  <details><summary>عرض الأرقام في جدول</summary>${table(['اليوم', 'وارد', 'منصرف', 'الصافي'], d.filter(x => x.in || x.out).reverse().map(x => `<tr><td>${day(x.x)}</td><td>${m(x.in)}</td><td>${m(x.out)}</td><td><b dir="ltr">${m(x.in - x.out)}</b></td></tr>`), 420)}</details>`;
}
/* ---------- prices ---------- */
function prices() {
  return head('الأسعار', 'أسعار الخدمات والمنتجات وأجر الفني عن كل خدمة. يُحفظ التعديل عند مغادرة الخانة، وتحتفظ الفواتير السابقة بأسعارها.') +
  `<div class="cols"><section class="card wide"><div class="top"><h2>الخدمات</h2></div>${table(['الخدمة', 'السعر (ج.م)', 'أجر الفني (ج.م)', 'المدة (دقيقة)', 'الحالة', ''], db.services.map(v => `<tr><td><input id="sv-n-${v.id}" data-svc="name" data-id="${v.id}" value="${esc(v.name)}" aria-label="اسم الخدمة"></td><td><input id="sv-p-${v.id}" data-svc="price" data-id="${v.id}" inputmode="decimal" value="${v.price}" aria-label="سعر ${esc(v.name)}"></td><td><input id="sv-w-${v.id}" data-svc="wage" data-id="${v.id}" inputmode="decimal" value="${v.wage || 0}" aria-label="أجر الفني عن ${esc(v.name)}"></td><td><input id="sv-m-${v.id}" data-svc="mins" data-id="${v.id}" inputmode="numeric" value="${v.mins || 60}" aria-label="مدة ${esc(v.name)} بالدقائق"></td><td>${v.off ? chip('موقوفة') : chip('مفعّلة', 'ok')}</td><td><button type="button" class="btn nw" data-act="svctoggle" data-id="${v.id}">${v.off ? 'تفعيل' : 'إيقاف'}</button></td></tr>`), 780).replace('<th scope="col">الخدمة', '<th scope="col" style="width:32%">الخدمة')}</section>
  <form class="card pad narrow" data-form="svc"><div><h2>إضافة خدمة</h2><p class="muted">ستظهر في الاستلام والفواتير.</p></div><label for="svname">اسم الخدمة<input id="svname" name="name" autocomplete="off"></label><label for="svprice">السعر (ج.م)<input id="svprice" name="price" inputmode="decimal" autocomplete="off"></label><label for="svwage">أجر الفني (ج.م)<input id="svwage" name="wage" inputmode="decimal" autocomplete="off"></label>${err()}<button class="btn red">إضافة الخدمة</button></form></div>
  <section class="card"><div class="top"><div><h2>المنتجات</h2><p class="muted">أي صنف في المخزون له سعر بيع يظهر في الفواتير. السعر بوحدة البيع وإن اختلفت وحدة الشراء.</p></div><a href="#/item/new">صنف جديد</a></div>${table(['المنتج', 'وحدة البيع', 'وحدة الشراء', 'تكلفة وحدة البيع', 'سعر البيع (ج.م)', 'الربح'], db.stock.map(s => `<tr><th scope="row"><a href="#/item/${s.id}">${esc(s.name)}</a></th><td>${esc(s.unit)}</td><td>${s.per ? `${esc(s.pack)} = ${m(s.per)} ${esc(s.unit)}` : esc(s.unit)}</td><td>${m(s.cost)}</td><td><input id="sell-${s.id}" data-sell="${s.id}" inputmode="decimal" value="${s.sell || ''}" placeholder="غير معروض للبيع" aria-label="سعر بيع ${esc(s.name)}"></td><td>${s.sell ? `<b>${m(r2(s.sell - s.cost))}</b>${s.cost ? ` <span class="muted">(${Math.round((s.sell - s.cost) / s.sell * 100)}%)</span>` : ''}` : '<span class="muted">غير معروض للبيع</span>'}</td></tr>`), 860)}</section>`;
}
function priceChange(t) {
  const d = t.dataset, v = d.svc === 'name' ? t.value.trim() : dec(t.value);
  if (d.sell) by(db.stock, d.sell).sell = v;
  else if (!v && d.svc !== 'wage') { render(); return toast(d.svc === 'name' ? 'اسم الخدمة مطلوب' : 'أدخل رقمًا صحيحًا'); }
  else db.services.find(x => x.id === d.id)[d.svc] = v;
  commit(); toast('تم حفظ التعديل');
}

/* ---------- actions and forms ---------- */
const STOCK_ACT = {
  svctoggle: id => { const v = db.services.find(x => x.id === id); v.off = !v.off; commit(); },
  money: k => { ui.money = k; render(); },
  movetab: k => { ui.moves = k; render(); },
  polist: () => { ui.po = newPO(db.buy); go('#/new-po'); },
  poitem: id => { ui.po = newPO([Number(id)]); go('#/new-po'); },
  poadd: () => { ui.po.lines.push({ s: '', u: '', q: '', p: '' }); render(); $(`#po-s${ui.po.lines.length - 1}`).focus(); },
  podel: i => { ui.po.lines.splice(i, 1); if (!ui.po.lines.length) ui.po.lines.push({ s: '', u: '', q: '', p: '' }); render(); },
  popay: k => { ui.po.pay = k; render(); },
  pocancel: id => withUndo(`تم إلغاء أمر الشراء ${id}`, () => { db.pos = db.pos.filter(p => p.id !== Number(id)); }, '#/purchases'),
};
function poInput(t) {
  const { po: k, i } = t.dataset, v = t.type === 'checkbox' ? t.checked : t.value;
  if (i == null) ui.po[k] = v;
  else { const l = ui.po.lines[i]; l[k] = v; if (k === 's' && v) Object.assign(l, poLine(by(db.stock, v))); if (k === 'u') Object.assign(l, poLine(by(db.stock, l.s), v)); }
  ui.err = ''; render();
}
const STOCK_FORM = {
  svc(_, f) {
    const name = f.name.trim(), price = dec(f.price);
    const bad = !name ? 'أدخل اسم الخدمة.' : !price ? 'أدخل سعرًا صحيحًا.' : db.services.some(v => v.name === name) ? 'توجد خدمة بالاسم نفسه.' : '';
    if (bad) { ui.keep = f; return fail(bad); }
    withUndo(`تمت إضافة خدمة ${name}`, () => db.services.push({ id: 'v' + (db.services.length + 1), name, price, mins: 60, wage: dec(f.wage) }));
  },
  item(id, f) {
    const name = f.name.trim(), unit = f.unit.trim(), min = dec(f.min), sell = dec(f.sell), qty = dec(f.qty), cost = dec(f.cost), pack = f.pack.trim(), per = pack ? dec(f.per) : 0;
    const bad = !name ? 'أدخل اسم الصنف.' : !unit ? 'أدخل الوحدة.' : pack && !per ? `أدخل محتوى وحدة الشراء (${esc(pack)}) بوحدة ${esc(unit)}.` : !pack && dec(f.per) ? 'أدخل اسم وحدة الشراء.' : db.stock.some(s => s.name === name && String(s.id) !== id) ? 'يوجد صنف بالاسم نفسه.' : id === 'new' && qty && !cost ? 'أدخل تكلفة الوحدة لاحتساب قيمة المخزون.' : '';
    if (bad) { ui.keep = f; ui.errAt = 'item'; return fail(bad); }
    if (id !== 'new') return withUndo('تم حفظ بيانات الصنف', () => Object.assign(by(db.stock, id), { name, unit, min, sell, cat: f.cat, pack, per }));
    const n = nextId(db.stock);
    withUndo(`تمت إضافة ${name}`, () => { const s = { id: n, name, qty: 0, min, cost, unit, cat: f.cat, sell, pack, per }; db.stock.push(s); if (qty) stockMove(s, qty, 'open'); }, '#/stock');
  },
  upd(id, f) {
    const s = by(db.stock, id), q = r2(dec(f.qty) * (f.u === 'pack' ? s.per : 1)), empty = !f.qty.trim();
    const delta = f.kind === 'count' ? r2(q - s.qty) : f.kind === 'add' ? q : -q;
    const bad = empty || (f.kind !== 'count' && !q) || (!q && /[^0٠.٫\s]/.test(f.qty)) ? 'أدخل كمية صحيحة.' : s.qty + delta < 0 ? `المتوفر ${m(s.qty)} ${esc(s.unit)} فقط.` : !delta ? 'العدد مطابق للمسجَّل، لا يوجد فرق.' : '';
    if (bad) { ui.keep = f; ui.errAt = 'upd'; return fail(bad); }
    withUndo(`${s.name}: أصبح ${m(r2(s.qty + delta))} ${s.unit}`, () => stockMove(s, delta, f.kind, null, f.note.trim()));
  },
  po() {
    const d = ui.po, x = poDraft(), lines = d.lines.filter(l => l.s);
    const bad = !d.supplier.trim() ? 'أدخل اسم المورد.' : !lines.length ? 'اختر صنفًا واحدًا على الأقل.' : lines.some(l => !dec(l.q) || !dec(l.p)) ? 'أدخل الكمية والسعر لكل صنف.' : dec(d.paid) > x.t ? 'المدفوع أكبر من إجمالي الأمر.' : '';
    if (bad) return fail(bad);
    const id = nextId(db.pos), paidNow = dec(d.paid);
    withUndo(`تم حفظ أمر الشراء ${id}${d.got ? ' وأُضيفت البضائع إلى المخزون' : ''}`, () => {
      const p = { id, date: TODAY, supplier: d.supplier.trim(), lines: lines.map(l => [Number(l.s), dec(l.q), dec(l.p), l.u || '']), ship: dec(d.ship), got: null, pays: paidNow ? [[paidNow, d.pay, TODAY]] : [] };
      db.pos.push(p); db.buy = db.buy.filter(b => !p.lines.some(l => l[0] === b)); if (d.got) receivePO(p); ui.po = null;
    }, '#/po/' + id);
  },
  receive(id) {
    const p = by(db.pos, id), lines = p.lines.map((l, i) => [l[0], dec($(`#rq${i}`).value), dec($(`#rp${i}`).value), l[3] || '']);
    if (!lines.some(l => l[1]) || lines.some(l => l[1] && !l[2])) return fail('راجع الكميات والأسعار المستلمة.');
    withUndo('أُضيفت البضائع إلى المخزون وتم تحديث التكلفة', () => { p.lines = lines; receivePO(p); });
  },
  popay(id) {
    const p = by(db.pos, id), amt = Math.min(ui.payAmt ? dec(ui.payAmt) : poLeft(p), poLeft(p)); if (!amt) return;
    withUndo(`تم تسجيل دفعة ${m(amt)} ج.م للمورد`, () => { p.pays.push([amt, ui.payBy, TODAY]); ui.payAmt = ''; });
  },
  exp(_, f) {
    const amt = dec(f.amt); if (!amt) { ui.keep = f; return fail('أدخل المبلغ.'); }
    withUndo(`تم تسجيل مصروف ${m(amt)} ج.م`, () => db.expenses.push({ id: nextId(db.expenses), date: TODAY, cat: f.cat, amt, note: f.note.trim(), by: f.by }));
  },
};
