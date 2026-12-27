'use strict';
/* المالية: ما لا تعرضه بقية الشاشات — المركز المالي، قائمة الدخل، أرصدة الحسابات والتحويلات، الذمم، وربحية الخدمات. */
const OWNER = 'المالك';
const FIN_TABS = [['day', 'اليوم'], ['week', 'آخر 7 أيام'], ['month', 'هذا الشهر'], ['all', 'كل الفترات']];
const finFrom = () => ({ day: TODAY, week: addDay(-6), month: CASH_START })[ui.money] || '';
const neg = n => n ? `(${m(Math.round(n))})` : '0';
const pct = (a, b) => b ? Math.round(a / b * 100) + '%' : '';
const sumBy = (l, f) => l.reduce((a, x) => a + f(x), 0);

/* رصيد كل حساب = رصيد أول المدة + التحصيلات − المصروفات − مدفوعات الموردين ± التحويلات */
function accounts(from) {
  db.transfers ||= []; const open = db.settings.open ||= { [METHODS[0]]: CASH_OPEN };
  const ev = [...db.invoices.flatMap(i => i.pays.map(p => ({ a: p[1], d: p[2], v: p[0] }))), ...db.pos.flatMap(o => o.pays.map(p => ({ a: p[1], d: p[2], v: -p[0] }))),
    ...db.expenses.map(e => ({ a: e.by, d: e.date, v: -e.amt })), ...db.transfers.flatMap(t => [{ a: t.from, d: t.date, v: -t.amt }, { a: t.to, d: t.date, v: t.amt }])].filter(x => x.d >= CASH_START);
  return METHODS.map(a => { const l = ev.filter(x => x.a === a), p = l.filter(x => x.d >= from);
    return { a, open: open[a] || 0, in: sumBy(p, x => Math.max(0, x.v)), out: -sumBy(p, x => Math.min(0, x.v)), bal: (open[a] || 0) + sumBy(l, x => x.v) }; });
}
/* قائمة الدخل على أساس الاستحقاق: الفواتير الصادرة، وأجور الفنيين عند استحقاقها لا عند دفعها */
function pnl(from, to) {
  const inR = d => d >= from && d <= to, inv = db.invoices.filter(i => inR(i.date)), isSvc = k => db.services.some(s => s.id === k);
  const line = f => sumBy(inv, i => sumBy(i.items.filter(([k]) => f(k)), ([k, q, p]) => q * (p ?? cat(k).price)));
  const svc = line(isSvc), prod = line(k => !isSvc(k)), disc = sumBy(inv, i => i.disc || 0), rev = svc + prod - disc;
  const mv = db.moves.filter(x => inR(x.date)), cogs = used(mv.filter(x => x.kind === 'sale')), mats = used(mv.filter(x => x.kind === 'job')), other = used(mv) - cogs - mats;
  const wages = sumBy(db.techs.flatMap(works).filter(x => x.due && inR(x.on)), x => x.wage);
  const ex = db.expenses.filter(e => inR(e.date) && !e.tech), cats = Object.entries(ex.reduce((o, e) => { o[e.cat] = (o[e.cat] || 0) + e.amt; return o; }, {})).sort((a, b) => b[1] - a[1]), opex = sumBy(ex, e => e.amt);
  const gross = rev - cogs - mats - other - wages;
  return { inv, svc, prod, disc, rev, cogs, mats, other, wages, cats, opex, gross, net: gross - opex };
}
/* ربحية كل خدمة: الإيراد − أجر الفني − خامات أمر العمل موزَّعة بنسبة السعر */
function svcProfit(from) {
  const o = {};
  db.jobs.filter(j => j.inv && (j.out || j.in).slice(0, 10) >= from).forEach(j => {
    const inv = by(db.invoices, j.inv), price = k => inv?.items.find(i => i[0] === k)?.[2] ?? cat(k).price, all = sumBy(j.items, price) || 1, cost = jobCost(j);
    j.items.forEach(k => { const r = o[k] ||= { k, n: 0, rev: 0, wage: 0, mat: 0 }; r.n++; r.rev += price(k); r.mat += cost * price(k) / all; r.wage += j.stage >= 3 ? wageOf(j, k) : j.by[k] ? cat(k).wage || 0 : 0; });
  });
  return Object.values(o).map(r => ({ ...r, p: r.rev - r.wage - r.mat })).sort((a, b) => b.p - a.p);
}

function money() {
  const from = finFrom(), P = pnl(from, TODAY), A = accounts(from), cash = sumBy(A, x => x.bal);
  const openInv = db.invoices.filter(i => left(i) > 0), recv = sumBy(openInv, left), stockV = value(db.stock);
  const sup = db.pos.filter(p => p.got && poLeft(p) > 0), supOwe = sumBy(sup, poLeft), techs = db.techs.map(t => [t, techSum(t).bal]).filter(x => x[1] > 0), techOwe = sumBy(techs, x => x[1]);
  const worth = cash + recv + stockV - supOwe - techOwe;
  const prevR = ui.money === 'day' ? [addDay(-1), addDay(-1)] : ui.money === 'week' ? [addDay(-13), addDay(-7)] : null, prev = prevR && pnl(...prevR);
  const delta = (a, b) => prev && b ? ` <small class="muted nw">${a >= b ? '+' : '−'}${Math.abs(Math.round((a - b) / Math.abs(b) * 100))}% عن الفترة السابقة</small>` : '';
  const row = (l, v, c = '') => `<div class="kv ${c}"><span>${l}</span><b>${v}</b></div>`;
  const debt = db.customers.map(c => { const l = openInv.filter(i => i.cust === c.id); return l.length && { c, l, amt: sumBy(l, left), age: daysSince(l.map(i => i.date).sort()[0]) }; }).filter(Boolean).sort((a, b) => b.age - a.age);
  const ageChip = d => d > 30 ? chip(`${d} يومًا`, 'bad') : d > 7 ? chip(`${d} يومًا`, 'warn') : chip(d ? `${d} يومًا` : 'اليوم');
  const S = svcProfit(from), xf = [...db.transfers].filter(t => t.date >= from).reverse(), all = [...METHODS, OWNER];
  return head('المالية', `الأرباح والأرصدة والذمم، ${from ? `من ${day(from)} إلى ${day(TODAY)}` : 'منذ بداية التشغيل'}`, FIN_TABS.map(([k, l]) => tab('money', k, l, ui.money === k)).join('')) +
  `<section class="dark stack"><div><span class="muted">صافي المركز المالي الآن</span><div class="num big">${worth < 0 ? 'سالب ' : ''}${rnd(Math.abs(worth))}</div></div><div class="figs"><div><div class="num">${rnd(cash)}</div><span class="muted">نقدية في الحسابات</span></div><div><div class="num">${rnd(recv)}</div><span class="muted">لنا عند العملاء</span></div><div><div class="num">${rnd(stockV)}</div><span class="muted">قيمة المخزون</span></div><div><div class="num">${rnd(supOwe + techOwe)}</div><span class="muted">علينا للموردين والفنيين</span></div></div></section>
  <div class="cols"><section class="card pad wide pl"><div><h2>قائمة الدخل</h2><p class="muted">على الفواتير الصادرة في الفترة. أجور الفنيين تُحتسب عند استحقاقها لا عند دفعها.</p></div><div>
    ${row('إيراد الخدمات', m(P.svc))}${row('إيراد المنتجات', m(P.prod))}${P.disc ? row('خصومات', neg(P.disc)) : ''}${row('صافي الإيراد', m(P.rev) + delta(P.rev, prev?.rev), 'total')}
    ${row('تكلفة المنتجات المباعة', neg(P.cogs))}${row('خامات مصروفة على السيارات', neg(P.mats))}${row('استهلاك عام وتسويات مخزون', neg(P.other))}${row('أجور الفنيين المستحقة', neg(P.wages))}${row(`مجمل الربح <small class="muted">${pct(P.gross, P.rev)}</small>`, m(Math.round(P.gross)), 'total')}
    ${P.cats.map(([l, v]) => row(esc(l), neg(v))).join('') || row('مصروفات التشغيل', '0')}${row(`${P.net < 0 ? 'صافي الخسارة' : 'صافي الربح'} <small class="muted">${pct(P.net, P.rev)}</small>`, `<span class="num">${rnd(Math.abs(P.net))}</span>` + delta(P.net, prev?.net), 'total net')}
  </div><p class="muted">مصروف غير مسجَّل؟ <a href="#/close">سجّله من تقفيل اليوم</a>.</p></section>
  <section class="card pad narrow"><div><h2>أين النقدية</h2><p class="muted">رصيد كل حساب. عدّل رصيد أول المدة ليطابق الواقع.</p></div>${A.map(x => `<div class="acct"><div class="sp"><b>${x.a}</b><span class="num">${rnd(x.bal)}</span></div><div class="sp muted"><span>وارد ${m(Math.round(x.in))}</span><span>منصرف ${m(Math.round(x.out))}</span></div><label for="op-${x.a}">رصيد أول المدة (ج.م)<input id="op-${x.a}" data-open="${x.a}" inputmode="decimal" value="${x.open}"></label></div>`).join('')}</section></div>
  <div class="cols"><section class="card wide"><div class="top"><div><h2>التحويلات والمسحوبات</h2><p class="muted">تحويل بين الحسابات، إيداع من المالك، أو مسحوبات للمالك. لا تدخل في الأرباح.</p></div></div>${xf.length ? table(['التاريخ', 'من', 'إلى', 'البيان', 'المبلغ'], xf.map(t => `<tr><td class="nw">${day(t.date)}</td><td>${t.from}</td><td>${t.to}</td><th scope="row">${t.to === OWNER ? 'مسحوبات المالك' : t.from === OWNER ? 'إيداع من المالك' : 'تحويل'}${t.note ? `<br><small class="muted">${esc(t.note)}</small>` : ''}</th><td><b>${m(t.amt)}</b></td></tr>`), 520) : '<p class="empty">لا توجد تحويلات في هذه الفترة.</p>'}</section>
  <form class="card pad narrow" data-form="xfer"><h2>تسجيل تحويل</h2><div class="fields"><label for="xf-from">من<select id="xf-from" name="from">${opts(all.map(c => [c, c]))}</select></label><label for="xf-to">إلى<select id="xf-to" name="to">${opts(all.map(c => [c, c]), all[1])}</select></label></div><label for="xf-amt">المبلغ (ج.م)<input id="xf-amt" name="amt" inputmode="decimal" autocomplete="off"></label><label for="xf-note">ملاحظة<input id="xf-note" name="note" autocomplete="off"></label>${ui.errAt === 'xfer' ? err() : ''}<button class="btn black">تسجيل التحويل</button></form></div>
  <div class="cols"><section class="card half"><div class="top"><div><h2>لنا عند العملاء</h2><p class="muted">الأقدم أولًا. الإجمالي ${rnd(recv)}.</p></div></div>${debt.length ? table(['العميل', 'فواتير', 'أقدم فاتورة', 'المتبقي', ''], debt.map(x => `<tr><th scope="row"><a href="#/customer/${x.c.id}">${esc(x.c.name)}</a></th><td>${x.l.map(i => `<a href="#/invoice/${i.id}">${i.id}</a>`).join('، ')}</td><td>${ageChip(x.age)}</td><td><b>${m(x.amt)}</b></td><td>${x.c.phone ? waBtn(x.c, `أهلاً ${x.c.name}، نذكّر حضرتك بمبلغ ${m(x.amt)} ج.م متبقٍ لدى Dr.Detailing. شكرًا لك.`, 'تذكير') : ''}</td></tr>`), 560) : '<p class="empty">لا توجد مبالغ مستحقة على العملاء.</p>'}</section>
  <section class="card half"><div class="top"><div><h2>علينا</h2><p class="muted">الإجمالي ${rnd(supOwe + techOwe)}.</p></div></div>${sup.length || techs.length ? table(['الجهة', 'البيان', 'المستحق'], [...sup.map(p => `<tr><th scope="row">${esc(p.supplier)}</th><td><a href="#/po/${p.id}">أمر شراء ${p.id}</a>، ${day(p.date)}</td><td><b>${m(poLeft(p))}</b></td></tr>`), ...techs.map(([t, b]) => `<tr><th scope="row">${esc(t)}</th><td><a href="${tlink(t)}">أجور فني مستحقة</a></td><td><b>${m(b)}</b></td></tr>`)], 420) : '<p class="empty">لا توجد مستحقات على المركز.</p>'}</section></div>
  <section class="card"><div class="top"><div><h2>ربحية كل خدمة</h2><p class="muted">الإيراد ناقص أجر الفني وخامات أمر العمل. منتجات الغسيل الاستهلاكية والخصومات غير موزَّعة على الخدمات.</p></div></div>${S.length || P.prod ? table(['الخدمة', 'العدد', 'الإيراد', 'أجر الفني', 'الخامات', 'الربح', 'الهامش'], [...S.map(r => `<tr><th scope="row">${cname(r.k)}</th><td>${m(r.n)}</td><td>${m(r.rev)}</td><td>${m(Math.round(r.wage))}</td><td>${m(Math.round(r.mat))}</td><td><b>${m(Math.round(r.p))}</b></td><td>${pct(r.p, r.rev)}</td></tr>`), P.prod ? `<tr><th scope="row">منتجات مباعة</th><td></td><td>${m(P.prod)}</td><td>0</td><td>${m(Math.round(P.cogs))}</td><td><b>${m(Math.round(P.prod - P.cogs))}</b></td><td>${pct(P.prod - P.cogs, P.prod)}</td></tr>` : ''], 720) : '<p class="empty">لا توجد أعمال في هذه الفترة.</p>'}</section>
  ${ui.money === 'day' ? '' : `<section class="card pad"><h2>حركة النقدية اليومية</h2>${cashChart(cashLog(), from || CASH_START)}</section>`}`;
}

const FIN_FORM = {
  xfer(_, f) {
    const amt = dec(f.amt), src = accounts('').find(x => x.a === f.from);
    const bad = f.from === f.to ? 'اختر حسابين مختلفين.' : !amt ? 'أدخل المبلغ.' : src && amt > src.bal ? `رصيد ${f.from} ${m(Math.round(src.bal))} ج.م فقط.` : '';
    if (bad) { ui.err = bad; ui.errAt = 'xfer'; ui.keep = f; return render(); }
    withUndo(`تم تسجيل ${f.to === OWNER ? 'مسحوبات المالك' : f.from === OWNER ? 'إيداع من المالك' : 'تحويل'} ${m(amt)} ج.م`, () => db.transfers.push({ id: nextId(db.transfers), date: TODAY, from: f.from, to: f.to, amt, note: f.note.trim() }));
  },
};
document.addEventListener('change', e => { const k = e.target.dataset.open; if (!k) return; db.settings.open[k] = dec(e.target.value); persist(); render(); toast(`تم تعديل رصيد أول المدة لحساب ${k}`); });
