'use strict';
/* الفنيون: قائمة بالأرصدة، وكشف حساب لكل فني يبيّن ما له، ما دُفع له وعن أي عمل، وما أنجزه. */
const works = t => db.jobs.flatMap(j => j.items.filter(k => j.by[k] === t).map(k => ({ j, k, key: j.id + ':' + k, on: (j.out || j.in).slice(0, 10), wage: wageOf(j, k), due: j.stage >= 3 })));
const paidKeys = t => new Map(payouts(t).flatMap(e => (e.items || []).map(i => [i[0] + ':' + i[1], e])));
const techSum = t => { const w = works(t), p = payouts(t), e = w.reduce((a, x) => a + x.wage, 0), paid = p.reduce((a, x) => a + x.amt, 0); return { w, p, e, paid, adv: p.filter(x => !(x.items || []).length).reduce((a, x) => a + x.amt, 0), bal: e - paid, now: w.filter(x => x.j.stage < 3) }; };
const tlink = t => '#/tech/' + encodeURIComponent(t);
const carLine = j => `${esc(carOf(j).name)} <span class="muted nw">${esc(carOf(j).letters)} ${esc(carOf(j).digits)}</span>`;
const balance = n => n < 0 ? `<b class="err">${m(-n)}</b> <small class="muted">مدفوع مقدمًا</small>` : `<b>${m(n)}</b>`;

function team() {
  const S = db.techs.map(t => [t, techSum(t)]), owed = S.reduce((a, [, s]) => a + Math.max(0, s.bal), 0);
  const month = payouts().filter(e => e.date >= CASH_START).reduce((a, e) => a + e.amt, 0), busy = S.reduce((a, [, s]) => a + s.now.length, 0);
  const none = db.jobs.filter(j => j.stage < 4).flatMap(j => j.items.filter(k => !j.by[k]).map(k => ({ j, k })));
  return head('الفنيون', 'حساب كل فني: ما له، ما دُفع له، وما أنجزه') +
  `<section class="dark figs"><div><div class="num">${egp(owed)}</div><span class="muted">مستحق للفنيين الآن</span></div><div><div class="num">${egp(month)}</div><span class="muted">دُفع لهم هذا الشهر</span></div><div><div class="num">${m(busy)}</div><span class="muted">خدمات قيد التنفيذ</span></div></section>
  <section class="card"><div class="top"><div><h2>الفنيون</h2><p class="muted">الأجر يُستحق عند جاهزية السيارة، حسب أجر الخدمة في شاشة الأسعار.</p></div></div>${table(['الفني', 'يعمل الآن على', 'خدمات منجزة', 'إجمالي أجره', 'المدفوع له', 'الرصيد له', ''], S.map(([t, s]) => `<tr><th scope="row"><a href="${tlink(t)}">${esc(t)}</a></th><td>${s.now.map(x => `${cname(x.k)}: <a href="#/job/${x.j.id}">${esc(carOf(x.j).name)}</a>`).join('<br>') || '<span class="muted">لا يعمل على سيارة الآن</span>'}</td><td>${m(s.w.filter(x => x.due).length)}</td><td>${m(s.e)}</td><td>${m(s.paid)}</td><td>${balance(s.bal)}</td><td><a class="btn nw" href="${tlink(t)}">كشف الحساب</a></td></tr>`), 860)}</section>
  <div class="cols"><section class="card wide"><div class="top"><div><h2>خدمات بدون فني</h2><p class="muted">حدد الفني حتى يُحتسب له الأجر.</p></div></div>${none.length ? table(['الخدمة', 'السيارة', 'الحالة', ''], none.map(({ j, k }) => `<tr><th scope="row">${cname(k)}</th><td>${carLine(j)}</td><td>${chip(STAGES[j.stage].name, STAGES[j.stage].cls)}</td><td><a href="#/job/${j.id}">فتح أمر العمل</a></td></tr>`), 560) : '<p class="empty">كل الخدمات الحالية لها فني.</p>'}</section>
  <form class="card pad narrow" data-form="tech"><h2>إضافة فني</h2><label for="techname">الاسم<input id="techname" autocomplete="off"></label><button class="btn">إضافة</button></form></div>`;
}

function tech(id) {
  const t = decodeURIComponent(id || ''); if (!db.techs.includes(t)) return missing();
  const s = techSum(t), pk = paidKeys(t), unpaid = s.w.filter(x => x.due && x.wage && !pk.has(x.key)).sort((a, b) => a.on.localeCompare(b.on));
  if (ui.tpayFor !== t) { ui.tpayFor = t; ui.tpay = { kind: 'work', sel: [] }; }
  const p = ui.tpay; p.sel = p.sel.filter(k => unpaid.some(x => x.key === k));
  const pick = unpaid.filter(x => p.sel.includes(x.key)), sum = pick.reduce((a, x) => a + x.wage, 0);
  /* كشف الحساب: كل أجر مستحق وكل دفعة، مع الرصيد بعد كل حركة */
  const why = e => (e.items || []).length ? `عن ${e.items.length} خدمة: ${e.items.map(i => `${cname(i[1])} #${i[0]}`).join('، ')}` : esc(e.reason || e.note || 'دفعة');
  let run = 0;
  const ledger = [...s.w.filter(x => x.due && x.wage).map(x => ({ d: x.on, o: 0, text: `أجر ${cname(x.k)}، ${esc(carOf(x.j).name)} <a href="#/job/${x.j.id}">#${x.j.id}</a>`, cr: x.wage })),
    ...s.p.map(e => ({ d: e.date, o: 1, text: `<b>${(e.items || []).length ? 'دفعة عن أعمال' : 'سلفة أو دفعة عامة'}</b> (${e.by})<br><small class="muted">${why(e)}</small>`, dr: e.amt }))]
    .sort((a, b) => a.d.localeCompare(b.d) || a.o - b.o).map(x => ({ ...x, bal: run += (x.cr || 0) - (x.dr || 0) })).reverse();
  const from = ui.period ? addDay(1 - ui.period) : '', list = s.w.filter(x => !x.due || x.on >= from).sort((a, b) => b.on.localeCompare(a.on) || b.j.id - a.j.id);
  const pay = x => !x.due ? `<span class="muted">يُستحق عند الجاهزية (${m(cat(x.k).wage || 0)})</span>` : !x.wage ? '<span class="muted">بدون أجر</span>' : pk.has(x.key) ? `${chip('مدفوع', 'ok')} <small class="muted nw">${day(pk.get(x.key).date)}</small>` : chip('غير مدفوع', 'warn');
  return head(esc(t), 'كشف حساب الفني', '<a class="btn" href="#/team">العودة إلى الفنيين</a><button type="button" class="btn" data-act="print">طباعة</button>') +
  `<section class="dark figs"><div><div class="num">${egp(s.e)}</div><span class="muted">إجمالي أجره عن ${m(s.w.filter(x => x.due).length)} خدمة</span></div><div><div class="num">${egp(s.paid - s.adv)}</div><span class="muted">مدفوع عن أعمال</span></div><div><div class="num">${egp(s.adv)}</div><span class="muted">سلف ودفعات عامة</span></div><div><div class="num">${egp(Math.abs(s.bal))}</div><span class="muted">${s.bal < 0 ? 'مدفوع له مقدمًا' : 'الرصيد المستحق له'}</span></div></section>
  <div class="cols"><div class="wide stack">
  ${s.now.length ? `<section class="card"><div class="top"><h2>يعمل الآن على</h2></div>${table(['الخدمة', 'السيارة', 'الحالة', 'الأجر عند الجاهزية'], s.now.map(x => `<tr><th scope="row">${cname(x.k)}</th><td><a href="#/job/${x.j.id}">${esc(carOf(x.j).name)}</a></td><td>${chip(STAGES[x.j.stage].name, STAGES[x.j.stage].cls)}</td><td>${m(cat(x.k).wage || 0)}</td></tr>`), 520)}</section>` : ''}
  <section class="card"><div class="top"><div><h2>ما أنجزه</h2><p class="muted">كل خدمة عمل عليها، وأجرها، وهل دُفعت.</p></div><div class="row noprint">${[[7, 'آخر 7 أيام'], [30, 'آخر 30 يومًا'], [0, 'كل الفترات']].map(([k, l]) => tab('period', k, l, ui.period === k)).join('')}</div></div>${list.length ? table(['التاريخ', 'الخدمة', 'السيارة', 'العميل', 'الحالة', 'الأجر', 'السداد'], list.map(x => `<tr><td class="nw">${day(x.on)}</td><th scope="row">${cname(x.k)}</th><td>${carLine(x.j)}</td><td>${esc(cust(x.j.cust).name)}</td><td>${x.j.stage > 3 ? chip('تم التسليم') : chip(STAGES[x.j.stage].name, STAGES[x.j.stage].cls)}</td><td><b>${x.due ? m(x.wage) : ''}</b></td><td>${pay(x)}</td></tr>`), 900) : '<p class="empty">لا توجد أعمال في هذه الفترة.</p>'}</section>
  <section class="card"><div class="top"><div><h2>كشف الحساب</h2><p class="muted">كل أجر استحقه وكل دفعة أخذها، والرصيد بعد كل حركة.</p></div></div>${ledger.length ? table(['التاريخ', 'البيان', 'له', 'دُفع له', 'الرصيد'], ledger.map(x => `<tr><td class="nw">${day(x.d)}</td><td>${x.text}</td><td>${x.cr ? m(x.cr) : ''}</td><td>${x.dr ? m(x.dr) : ''}</td><td>${balance(x.bal)}</td></tr>`), 720) : '<p class="empty">لا توجد حركات بعد.</p>'}</section></div>
  <form class="card pad narrow noprint" data-form="tpay" data-id="${esc(t)}"><div><h2>تسجيل دفعة</h2><p class="muted">حدد الدفعة عن ماذا، حتى يظهر ذلك في كشف الحساب.</p></div>
  <div class="row">${tab('tkind', 'work', 'عن أعمال محددة', p.kind === 'work')}${tab('tkind', 'adv', 'سلفة أو دفعة عامة', p.kind === 'adv')}</div>
  ${p.kind === 'work' ? (unpaid.length ? `<div class="sp"><span class="lbl" style="margin:0">أعمال غير مدفوعة (${unpaid.length})</span><button type="button" class="btn" data-act="tall">${pick.length === unpaid.length ? 'إلغاء التحديد' : 'تحديد الكل'}</button></div><div class="picks">${unpaid.map(x => `<button type="button" class="pickrow" data-act="tsel" data-id="${x.key}" aria-pressed="${p.sel.includes(x.key)}"><span><b>${cname(x.k)}</b><br><small>${esc(carOf(x.j).name)}، ${day(x.on)}</small></span><b>${m(x.wage)}</b></button>`).join('')}</div><div class="kv total"><span>مبلغ الدفعة عن ${pick.length} خدمة</span><b>${egp(sum)}</b></div>` : '<p class="muted">لا توجد أعمال غير مدفوعة.</p>')
    : `<label for="tp-amt">المبلغ (ج.م)<input id="tp-amt" name="amt" inputmode="decimal" autocomplete="off"></label><label for="tp-why">الدفعة عن ماذا<input id="tp-why" name="reason" autocomplete="off" placeholder="مثال: سلفة تُخصم من أجر الأسبوع"></label>`}
  <label for="tp-by">طريقة الدفع<select id="tp-by" name="by">${opts(METHODS.map(c => [c, c]))}</select></label>${ui.errAt === 'tpay' ? err() : ''}<button class="btn red">تسجيل الدفعة</button><p class="muted">تُسجَّل مصروفًا في بند أجور وسلف وتظهر في تقفيل اليوم.</p></form></div>`;
}

const TEAM_ACT = {
  tkind: id => { ui.tpay.kind = id; ui.err = ''; render(); },
  tsel: id => { ui.tpay.sel = flip(ui.tpay.sel, id); render(); },
  tall: () => { const t = ui.tpayFor, pk = paidKeys(t), all = works(t).filter(x => x.due && x.wage && !pk.has(x.key)).map(x => x.key); ui.tpay.sel = ui.tpay.sel.length === all.length ? [] : all; render(); },
};
const TEAM_FORM = {
  tpay(t, f) {
    const p = ui.tpay, work = p.kind === 'work', pick = work ? works(t).filter(x => p.sel.includes(x.key)) : [], amt = work ? pick.reduce((a, x) => a + x.wage, 0) : dec(f.amt), reason = work ? '' : f.reason.trim();
    const bad = work && !pick.length ? 'حدد خدمة واحدة على الأقل.' : !amt ? 'أدخل مبلغ الدفعة.' : !work && !reason ? 'اكتب الدفعة عن ماذا.' : '';
    if (bad) { ui.err = bad; ui.errAt = 'tpay'; ui.keep = f; return render(); }
    ui.tpay = { kind: p.kind, sel: [] };
    withUndo(`تم تسجيل ${m(amt)} ج.م للفني ${t}`, () => db.expenses.push({ id: nextId(db.expenses), date: TODAY, cat: 'أجور وسلف', amt, by: f.by, tech: t, reason, items: pick.map(x => [x.j.id, x.k, x.wage]), note: `${t}: ${work ? `أجر ${pick.length} خدمة` : reason}` }));
  },
};
