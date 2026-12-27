/* بيانات تجريبية للـ prototype. "اليوم" ثابت عشان المواعيد تفضل منطقية. */
const STORE_KEY = 'drdetailing-prototype-14';
const TODAY = '2026-12-27';

const PANELS = {
  fb: ['المصد الأمامي', 'M52 40Q120 4 188 40L184 62Q120 34 56 62Z'],
  hood: ['غطاء المحرك', 'M62 68Q120 42 178 68L172 148Q120 134 68 148Z'],
  ffr: ['الرفرف الأمامي الأيمن', 'M190 66L183 66 177 150 196 158Q202 110 190 66Z'],
  ffl: ['الرفرف الأمامي الأيسر', 'M50 66L57 66 63 150 44 158Q38 110 50 66Z'],
  fdr: ['الباب الأمامي الأيمن', 'M197 164L176 156 164 200 164 250 198 250Z'],
  fdl: ['الباب الأمامي الأيسر', 'M43 164L64 156 76 200 76 250 42 250Z'],
  rdr: ['الباب الخلفي الأيمن', 'M198 255L164 255 164 308 174 342 198 336Z'],
  rdl: ['الباب الخلفي الأيسر', 'M42 255L76 255 76 308 66 342 42 336Z'],
  rfr: ['الرفرف الخلفي الأيمن', 'M198 341L176 347 180 410 190 412Q198 380 198 341Z'],
  rfl: ['الرفرف الخلفي الأيسر', 'M42 341L64 347 60 410 50 412Q42 380 42 341Z'],
  roof: ['السقف', 'M82 202Q120 193 158 202L158 306Q120 314 82 306Z'],
  trunk: ['صندوق الأمتعة', 'M70 354Q120 364 170 354L175 408Q120 422 65 408Z'],
  rb: ['المصد الخلفي', 'M50 418L62 414Q120 430 178 414L190 418Q186 446 120 450 54 446 50 418Z'],
};

const STAGES = [
  { name: 'بانتظار البدء', hint: 'لم يبدأ العمل بعد', next: 'بدء العمل', cls: '' },
  { name: 'قيد التنفيذ', hint: 'لدى الفنيين الآن', next: 'إرسال للمراجعة', cls: 'work' },
  { name: 'مراجعة الجودة', hint: 'قبل التسليم', next: 'جاهزة للتسليم', cls: 'warn' },
  { name: 'جاهزة للتسليم', hint: 'بانتظار العميل', next: 'تسليم السيارة', cls: 'ok' },
];
const METHODS = ['نقدي', 'إنستاباي', 'فودافون كاش'];

/* الخدمات وأسعارها المبدئية (بتتعدل من شاشة الأسعار). المنتجات بتيجي من أصناف المخزون اللي ليها سعر بيع. */
const CATALOG = [
  { id: 'wash', name: 'غسيل عادي (خارجي وداخلي)', price: 150, mins: 30, wage: 30 },
  { id: 'inn', name: 'غسيل Detailing', price: 300, mins: 60, wage: 60 },
  { id: 'chem', name: 'غسيل كيماوي للسيارة بالكامل', price: 1000, mins: 180, wage: 200 },
  { id: 'pol', name: 'تلميع بوليش', price: 3200, mins: 240, wage: 500 },
  { id: 'nano', name: 'نانو سيراميك', price: 8500, mins: 480, wage: 1000 },
  { id: 'ppff', name: 'PPF أمامي', price: 14000, mins: 600, wage: 1500, ppf: true },
  { id: 'ppf', name: 'PPF كامل', price: 42000, mins: 1800, wage: 4000, ppf: true },
  { id: 'heat', name: 'عزل حراري', price: 6500, mins: 300, wage: 700 },
];

/* زيارات قديمة تم التسليم: [أمر الشغل، العميل، السيارة، {الخدمة: الفني}، التاريخ، الفاتورة] */
const PAST = [
  [120, 1, 2, { wash: 'حسن' }, '2026-05-30', 964],
  [135, 1, 2, { nano: 'إسلام' }, '2026-06-12', 981],
  [221, 5, 6, { wash: 'حسن' }, '2026-09-28', 991],
  [225, 3, 4, { wash: 'حسن' }, '2026-10-01', 994],
  [241, 5, 6, { wash: 'إسلام' }, '2026-10-20', 1002],
  [244, 3, 4, { wash: 'حسن' }, '2026-10-22', 1004],
  [262, 7, 8, { wash: 'حسن' }, '2026-11-09', 1011],
  [265, 5, 6, { wash: 'حسن' }, '2026-11-12', 1014],
  [268, 3, 4, { wash: 'محمود' }, '2026-11-15', 1016],
  [271, 8, 9, { wash: 'حسن' }, '2026-11-18', 1019],
  [288, 5, 6, { wash: 'حسن' }, '2026-12-03', 1027],
  [291, 7, 8, { wash: 'إسلام' }, '2026-12-05', 1030],
  [294, 3, 4, { wash: 'حسن' }, '2026-12-08', 1033],
  [297, 8, 9, { wash: 'حسن' }, '2026-12-10', 1036],
  [300, 10, 11, { wash: 'حسن' }, '2026-12-11', 1037],
  [303, 9, 10, { wash: 'إسلام' }, '2026-12-19', 1040],
  [306, 7, 8, { wash: 'حسن' }, '2026-12-23', 1042],
];
const pastJobs = () => PAST.map(([id, cust, car, by, d, inv]) => ({ id, cust, car, items: Object.keys(by), stage: 4, by: { ...by }, in: d + 'T11:00', due: d + 'T17:00', out: d + 'T17:00', inv, damage: [], done: [], mats: [], note: '' }));
const pastInvoices = () => PAST.filter(p => p[5] > 981 && p[5] < 1042).reverse().map(([, cust, , , date, id]) => ({ id, date, cust, items: [['wash', 1]], disc: 0, tax: 0, pays: [[450, 'نقدي', date]] }));

/* رصيد النقدي التجريبي أول الشهر، ومنه بيتحسب الرصيد الحالي */
const CASH_START = '2026-12-01', CASH_OPEN = 40000;

/* [التاريخ، الصنف، الكمية، التكلفة، السبب، المرجع، ملاحظة] */
const seedMoves = () => [
  ...[[1, 5, 900], [2, 3, 1400], [3, 7, 260], [4, 3, 650], [5, 22, 35], [6, 1, 220], [7, 9, 80], [8, 2, 1100], [9, 4, 130]].map(([s, q, c]) => ['12-01', s, q, c, 'open']),
  ['12-06', 1, 15, 900, 'buy', 41, 'مورد أفلام الحماية'], ['12-06', 3, 20, 260, 'buy', 41, 'مورد أفلام الحماية'],
  ['12-15', 2, 4, 1400, 'buy', 42, 'مورد الخامات'], ['12-15', 5, 30, 35, 'buy', 42, 'مورد الخامات'],
  ['12-18', 9, -1, 130, 'waste', null, 'كُسر أثناء العرض'],
  ['12-20', 7, 10, 80, 'buy', 43, 'مورد الإكسسوارات'], ['12-20', 8, 4, 1100, 'buy', 43, 'مورد الإكسسوارات'],
  ['12-22', 6, -1, 220, 'use', null, 'غسيل'],
  ['12-24', 8, -1, 1100, 'sale', 1043], ['12-24', 7, -1, 80, 'sale', 1043],
  ['12-25', 1, -11, 900, 'job', 310], ['12-25', 5, -4, 35, 'job', 310],
  ['12-26', 2, -1, 1400, 'job', 309], ['12-26', 4, -1, 650, 'job', 311],
  ['12-27', 3, -5, 260, 'job', 313], ['12-27', 7, -1, 80, 'sale', 1048],
].map(([d, stock, qty, cost, kind, ref = null, note = ''], i) => ({ id: i + 1, date: '2026-' + d, stock, qty, cost, kind, ref, note }));
/* lines: [الصنف، الكمية، سعر الوحدة، 'pack' لو الكمية بوحدة الشراء] */
const seedPOs = () => [
  { id: 41, date: '2026-12-06', supplier: 'مورد أفلام الحماية', lines: [[1, 1, 13500, 'pack'], [3, 1, 5200, 'pack']], ship: 0, got: '2026-12-06', pays: [[18700, 'إنستاباي', '2026-12-06']] },
  { id: 42, date: '2026-12-15', supplier: 'مورد الخامات', lines: [[2, 4, 1400], [5, 30, 35]], ship: 0, got: '2026-12-15', pays: [[6650, 'نقدي', '2026-12-15']] },
  { id: 43, date: '2026-12-20', supplier: 'مورد الإكسسوارات', lines: [[7, 10, 80], [8, 4, 1100]], ship: 0, got: '2026-12-20', pays: [[3000, 'نقدي', '2026-12-20']] },
  { id: 44, date: '2026-12-27', supplier: 'مورد أفلام الحماية', lines: [[1, 1, 13800, 'pack'], [6, 4, 220]], ship: 300, got: null, pays: [] },
];
const seedExpenses = () => [
  { id: 1, date: '2026-12-01', cat: 'إيجار', amt: 8000, note: 'إيجار ديسمبر', by: 'نقدي' },
  { id: 2, date: '2026-12-10', cat: 'كهرباء ومياه', amt: 2000, note: '', by: 'نقدي' },
  { id: 3, date: '2026-12-15', cat: 'أجور وسلف', amt: 6000, note: 'منتصف الشهر', by: 'نقدي' },
  { id: 4, date: '2026-12-20', cat: 'إعلانات', amt: 1000, note: 'إعلان إنستجرام', by: 'فودافون كاش' },
  { id: 7, date: '2026-12-24', cat: 'أجور وسلف', amt: 300, note: 'دفعة للفني حسن', by: 'نقدي', tech: 'حسن' },
  { id: 5, date: '2026-12-27', cat: 'أكل ومشروبات', amt: 180, note: 'غداء الفنيين', by: 'نقدي' },
  { id: 6, date: '2026-12-27', cat: 'طوارئ ونثريات', amt: 250, note: 'إصلاح خرطوم الضغط', by: 'نقدي' },
];

const RAW = () => ({
  techs: ['محمود', 'إسلام', 'حسن'],
  customers: [
    { id: 1, name: 'أحمد سمير', phone: '0100 555 0121', prev: 0, cars: [{ id: 1, name: 'بي إم دبليو 320i', letters: 'س ط ر', digits: '4821' }, { id: 2, name: 'كيا سبورتاج', letters: 'ل ب م', digits: '6702', warranty: 'نانو سيراميك، الضمان حتى 12 يونيو 2028' }] },
    { id: 2, name: 'منى عبد الله', phone: '0100 555 0133', prev: 0, cars: [{ id: 3, name: 'هيونداي توسان', letters: 'ط ل ن', digits: '5538' }] },
    { id: 3, name: 'كريم الشناوي', phone: '0100 555 0109', prev: 0, cars: [{ id: 4, name: 'مرسيدس C180', letters: 'ر ف ه', digits: '2290' }] },
    { id: 4, name: 'نورهان عادل', phone: '0100 555 0176', prev: 0, cars: [{ id: 5, name: 'MG ZS', letters: 'ق ص و', digits: '7413' }] },
    { id: 5, name: 'ياسر فؤاد', phone: '0100 555 0192', prev: 0, cars: [{ id: 6, name: 'تويوتا كورولا', letters: 'ج م س', digits: '1946' }] },
    { id: 6, name: 'سارة نبيل', phone: '0100 555 0115', prev: 0, cars: [{ id: 7, name: 'نيسان صني', letters: 'ه و ي', digits: '3380' }] },
    { id: 7, name: 'عمر حسني', phone: '0100 555 0148', prev: 0, cars: [{ id: 8, name: 'جيب جراند شيروكي', letters: 'م د ق', digits: '8064' }] },
    { id: 8, name: 'هالة منصور', phone: '0100 555 0164', prev: 0, cars: [{ id: 9, name: 'سكودا أوكتافيا', letters: 'ن ج ل', digits: '3157' }] },
    { id: 9, name: 'طارق جمال', phone: '0100 555 0137', prev: 0, cars: [{ id: 10, name: 'هوندا سيفيك', letters: 'ب ر ع', digits: '5521' }] },
    { id: 10, name: 'دينا رأفت', phone: '0100 555 0158', prev: 0, cars: [{ id: 11, name: 'شيري تيجو', letters: 'ك ف ط', digits: '9034' }] },
    { id: 11, name: 'خالد يوسف', phone: '0100 555 0181', prev: 0, cars: [{ id: 12, name: 'كيا سيراتو', letters: 'د س ع', digits: '4410' }] },
    { id: 12, name: 'ريم أشرف', phone: '0100 555 0126', prev: 0, cars: [{ id: 13, name: 'هيونداي إلنترا', letters: 'ص ب ن', digits: '2675' }] },
  ],
  jobs: [
    ...pastJobs(),
    { id: 316, cust: 5, car: 6, items: ['wash'], stage: 3, by: { wash: 'حسن' }, in: '2026-12-27T11:15', due: '2026-12-27T14:00', inv: 1048, damage: [], done: [], mats: [], note: '' },
    { id: 309, cust: 2, car: 3, items: ['nano'], stage: 2, by: { nano: 'إسلام' }, in: '2026-12-26T10:00', due: '2026-12-27T17:00', inv: 1046, damage: ['fb'], done: [], mats: [[2, 1]], note: '' },
    { id: 311, cust: 3, car: 4, items: ['pol'], stage: 1, by: { pol: 'إسلام' }, in: '2026-12-26T13:30', due: '2026-12-27T18:30', inv: 1045, damage: ['hood', 'fdr'], done: [], mats: [[4, 1]], note: 'آثار غسيل دائرية على غطاء المحرك.' },
    { id: 313, cust: 4, car: 5, items: ['heat'], stage: 1, by: { heat: 'حسن' }, in: '2026-12-27T10:30', due: '2026-12-27T20:00', inv: 1047, damage: [], done: [], mats: [[3, 5]], note: '' },
    { id: 315, cust: 8, car: 9, items: ['wash', 'inn'], stage: 0, by: {  }, in: '2026-12-27T12:40', due: '2026-12-28T12:00', inv: null, damage: [], done: [], mats: [], note: '' },
    { id: 317, cust: 6, car: 7, items: ['wash'], stage: 1, by: { wash: 'حسن' }, in: '2026-12-27T12:50', due: '2026-12-27T23:00', inv: null, damage: [], done: [], mats: [], note: '' },
    { id: 318, cust: 11, car: 12, items: ['inn'], stage: 0, by: {  }, in: '2026-12-27T12:55', due: '2026-12-27T23:00', inv: null, damage: [], done: [], mats: [], note: '' },
    { id: 319, cust: 12, car: 13, items: ['wash'], stage: 0, by: {  }, in: '2026-12-27T13:05', due: '2026-12-27T23:00', inv: null, damage: [], done: [], mats: [], note: '' },
    { id: 310, cust: 1, car: 1, items: ['ppf'], stage: 1, by: { ppf: 'محمود' }, in: '2026-12-25T11:00', due: '2026-12-28T16:00', inv: 1044, damage: ['rdl'], done: ['fb', 'hood', 'ffr', 'ffl', 'fdr', 'fdl', 'roof', 'rdr'], mats: [[1, 11], [5, 4]], note: 'خدش قديم في الباب الخلفي الأيسر.' },
    { id: 314, cust: 7, car: 8, items: ['ppff'], stage: 0, by: { ppff: 'محمود' }, in: '2026-12-27T12:10', due: '2026-12-29T15:00', inv: null, damage: ['fb'], done: [], mats: [], note: '' },
  ],
  invoices: [
    { id: 1048, date: '2026-12-27', cust: 5, items: [['wash', 1], ['per', 1]], disc: 0, tax: 0, pays: [[600, 'نقدي', '2026-12-27']] },
    { id: 1047, date: '2026-12-27', cust: 4, items: [['heat', 1]], disc: 0, tax: 0, pays: [[6500, 'إنستاباي', '2026-12-27']] },
    { id: 1046, date: '2026-12-26', cust: 2, items: [['nano', 1]], disc: 0, tax: 0, pays: [[5000, 'نقدي', '2026-12-26']] },
    { id: 1045, date: '2026-12-26', cust: 3, items: [['pol', 1]], disc: 0, tax: 0, pays: [] },
    { id: 1044, date: '2026-12-25', cust: 1, items: [['ppf', 1]], disc: 0, tax: 0, pays: [[20000, 'إنستاباي', '2026-12-25']] },
    { id: 1043, date: '2026-12-24', cust: 6, items: [['mat', 1], ['per', 1]], disc: 0, tax: 0, pays: [[1850, 'فودافون كاش', '2026-12-24']] },
    { id: 1042, date: '2026-12-23', cust: 7, items: [['wash', 1]], disc: 0, tax: 0, pays: [[450, 'نقدي', '2026-12-23']] },
    ...pastInvoices(),
    { id: 981, date: '2026-06-12', cust: 1, items: [['nano', 1]], disc: 2000, tax: 0, pays: [[6500, 'نقدي', '2026-06-12']] },
    { id: 964, date: '2026-05-30', cust: 1, items: [['wash', 1]], disc: 0, tax: 0, pays: [[450, 'نقدي', '2026-05-30']] },
  ],
  stock: [
    { id: 1, name: 'فيلم PPF لامع، عرض 1.52 م', qty: 9, min: 15, cost: 900, unit: 'متر', cat: 'p', pack: 'رول', per: 15, code: 'film', sell: 1400 },
    { id: 2, name: 'نانو سيراميك 50 مل', qty: 6, min: 4, cost: 1400, unit: 'عبوة', cat: 'p' },
    { id: 3, name: 'فيلم عزل حراري', qty: 22, min: 10, cost: 260, unit: 'متر', cat: 'p', pack: 'رول', per: 20 },
    { id: 4, name: 'كومباوند تلميع 1 كجم', qty: 2, min: 3, cost: 650, unit: 'عبوة', cat: 'w' },
    { id: 5, name: 'فوط مايكروفايبر', qty: 48, min: 30, cost: 35, unit: 'فوطة', cat: 'w' },
    { id: 6, name: 'شامبو سيارات 5 لتر', qty: 0, min: 2, cost: 220, unit: 'جالون', cat: 'w' },
    { id: 7, name: 'معطر سيارة', qty: 17, min: 10, cost: 80, unit: 'قطعة', cat: 'a', code: 'per', sell: 150 },
    { id: 8, name: 'دواسات أرضية جلدية', qty: 5, min: 3, cost: 1100, unit: 'طقم', cat: 'a', code: 'mat', sell: 1700 },
    { id: 9, name: 'حامل هاتف مغناطيسي', qty: 3, min: 5, cost: 130, unit: 'قطعة', cat: 'a', code: 'hold', sell: 250 },
  ],
  buy: [4, 9],
  moves: seedMoves(),
  pos: seedPOs(),
  expenses: seedExpenses(),
});

/* كل فاتورة بتحتفظ بالسعر اللي اتباعت بيه، فتعديل الأسعار مش بيغير القديم */
const SEED = () => {
  const d = RAW();
  d.services = CATALOG.map(c => ({ ...c }));
  const po = d.expenses.find(e => e.tech);
  po.items = d.jobs.filter(j => j.stage === 4 && Object.values(j.by).includes(po.tech)).slice(0, 10).map(j => { const k = Object.keys(j.by).find(x => j.by[x] === po.tech); return [j.id, k, d.services.find(s => s.id === k).wage]; });
  po.amt = po.items.reduce((a, i) => a + i[2], 0); po.note = `${po.tech}: أجر ${po.items.length} خدمة`;
  d.flows = seedFlows(); d.msgs = []; d.settings = { bays: 2 };
  d.closes = [{ date: '2026-12-26', open: 1500, cashIn: 5000, cashOut: 0, expected: 6500, counted: 6500, diff: 0, inn: 5000, out: 0, note: '' }];
  d.bookings = [
    { id: 1, phone: '0100 555 0115', name: 'سارة نبيل', car: 'نيسان صني', items: ['inn'], at: '2026-12-27T23:30', status: 'booked' },
    { id: 2, phone: '0100 555 0203', name: 'مصطفى كامل', car: 'تويوتا يارس', items: ['wash'], at: '2026-12-28T11:00', status: 'booked' },
    { id: 3, phone: '0100 555 0219', name: 'نهى سليم', car: 'بيجو 3008', items: ['chem'], at: '2026-12-28T13:00', status: 'booked' },
  ];
  const price = k => (d.services.find(c => c.id === k) || { price: d.stock.find(s => s.code === k).sell }).price;
  d.invoices.forEach(i => {
    i.items = i.items.map(([k, q]) => [k, q, price(k)]);
    const t = i.items.reduce((a, l) => a + l[1] * l[2], 0) - i.disc + i.tax, p = i.pays.reduce((a, x) => a + x[0], 0);
    if (p > t) i.pays = [[t, i.pays[0][1], i.pays[0][2]]];
  });
  return d;
};
