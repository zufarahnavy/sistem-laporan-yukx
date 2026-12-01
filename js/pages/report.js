/* =====================================================================
   YukBanyuwangi — Report & Analitik
   1) Pax per bulan  2) Frekuensi pemesanan bulan X (per hari, dari kolom
   TANGGAL PESAN)  3) Top 10 kota asal  4) Sumber info (lingkaran)
   5) Durasi paket terlaris  6) Paket Open Trip paling banyak dipesan.
   v2.2: margin YUKBANYUWANGI vs SUNRISE BOAT, margin per kategori (sheet)
   per bulan/tahun, pemesanan per kategori (TWS ikut dihitung, tidak ikut
   margin), pemesan & CS (PIC) terbanyak — semuanya ikut di PDF.
   Grafik SVG/HTML ringan: satu seri = satu warna, batang ≤ 24 px berujung
   bulat 4 px, garis bantu tipis, tooltip saat disorot, tabel di tiap grafik.
   ===================================================================== */
(function () {
  'use strict';
  var C = window.Core, Store = C.Store, esc = C.esc, ic = C.ic, U = C.U, HT = C.HT;
  var st = { mode: 'bulan', bulan: '', tahun: '', dari: '', sampai: '', basis: 'trip', tab: '', draft: false };
  /** Kode periode untuk engine: 'YYYY-MM' | 'YYYY' | 'YYYY-MM..YYYY-MM' (v2.2.1) */
  function kodePeriode() {
    var ini = U.hariIni().slice(0, 7);
    if (st.mode === 'tahun') return st.tahun || ini.slice(0, 4);
    if (st.mode === 'rentang') return (st.dari || HT.geserBulan(ini, -5)) + '..' + (st.sampai || ini);
    return st.bulan || ini;
  }
  function daftarTahun() {
    var ini = +U.hariIni().slice(0, 4), min = ini - 2;
    (Store.D.Pesanan || []).forEach(function (p) { var i = HT.infoPesanan(p, Store.S), y = +String(i.mulai || i.tglPesan || '').slice(0, 4); if (y > 2000 && y < min) min = y; });
    var out = []; for (var y = ini + 1; y >= min; y--) out.push(String(y)); return out;
  }
  function labelSumbu(b, banyakTahun) { return U.BLN[+b.slice(5, 7) - 1] + (banyakTahun ? ' ' + b.slice(2, 4) : ''); }
  function barPeriode(r) {
    var kontrol;
    if (st.mode === 'tahun') { var th = st.tahun || r.kode; kontrol = '<select class="select" id="rp-thn" style="width:auto" aria-label="Tahun">' + daftarTahun().map(function (y) { return '<option' + (y === th ? ' selected' : '') + '>' + y + '</option>'; }).join('') + '</select>'; }
    else if (st.mode === 'rentang') { var b = r.bulanList; kontrol = '<label class="row" style="gap:6px"><span class="muted">Dari</span>' + Hal.bulanPilih('rp-dari', b[0], { mundur: 47, maju: 6 }) + '</label><label class="row" style="gap:6px"><span class="muted">sampai</span>' + Hal.bulanPilih('rp-sampai', b[b.length - 1], { mundur: 47, maju: 6 }) + '</label>'; }
    else kontrol = Hal.bulanPilih('rp-bln', r.bulan, { mundur: 35, maju: 6 });
    return '<div class="card card--tight rp-periode"><div class="seg" role="tablist" aria-label="Jenis periode">' + [['bulan', 'Bulanan'], ['tahun', 'Tahunan'], ['rentang', 'Rentang bulan']].map(function (m) { return '<button role="tab" data-act="mode" data-m="' + m[0] + '" class="' + (st.mode === m[0] ? 'on' : '') + '" aria-selected="' + (st.mode === m[0]) + '">' + m[1] + '</button>'; }).join('') + '</div>' +
      '<div class="row wrap rp-periode__isi" style="gap:8px">' + kontrol + '</div><span class="rp-periode__lbl">' + ic('calendar-days', 16) + '<b>' + esc(r.label) + '</b>' + (st.mode === 'rentang' ? '<small class="muted">' + r.bulanList.length + ' bulan · maks. 24</small>' : '') + '</span></div>';
  }
  function niceMax(v) { if (v <= 0) return 4; var p = Math.pow(10, Math.floor(Math.log10(v))), n = v / p; return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * p; }
  function fmt(n) { return Math.round(n).toLocaleString('id-ID'); }

  /** Kolom satu seri. rows: [{label, v, tip, kini}] */
  function kolom(rows, o) {
    o = o || {}; var W = 640, H = o.tinggi || 240, padL = 40, padB = 28, padT = 14, mx = niceMax(Math.max.apply(null, rows.map(function (r) { return r.v; }).concat([1])));
    var n = Math.max(rows.length, 1), gw = (W - padL - 6) / n, bw = Math.min(24, gw * 0.62), y = function (v) { return H - padB - (v / mx) * (H - padB - padT); }, g = '';
    for (var i = 0; i <= 4; i++) { var v = mx * i / 4, yy = y(v); g += '<line x1="' + padL + '" x2="' + W + '" y1="' + yy + '" y2="' + yy + '" stroke="var(--c-border)" stroke-width="1"/><text x="' + (padL - 8) + '" y="' + (yy + 4) + '" text-anchor="end" font-size="11" fill="var(--c-text-muted)">' + fmt(v) + '</text>'; }
    var tiapLabel = n > 16 ? Math.ceil(n / 10) : 1;
    var bars = rows.map(function (r, i) {
      var cx = padL + gw * i + gw / 2, x = cx - bw / 2, top = y(r.v), h = H - padB - top, rr = Math.min(4, h, bw / 2);
      var d = h > 0 ? 'M' + x + ' ' + (H - padB) + 'V' + (top + rr) + 'Q' + x + ' ' + top + ' ' + (x + rr) + ' ' + top + 'H' + (x + bw - rr) + 'Q' + (x + bw) + ' ' + top + ' ' + (x + bw) + ' ' + (top + rr) + 'V' + (H - padB) + 'Z' : '';
      return '<g data-tip="' + esc(r.tip || ('<b>' + esc(r.label) + '</b><br>' + fmt(r.v))) + '"><rect x="' + (cx - gw / 2) + '" y="' + padT + '" width="' + gw + '" height="' + (H - padB - padT) + '" fill="transparent"/>' +
        (d ? '<path class="bar-grow" style="animation-delay:' + (i * 0.025).toFixed(3) + 's" d="' + d + '" fill="' + (o.sorot == null || r.kini ? 'var(--viz-1)' : 'var(--viz-1-redup)') + '"/>' : '') +
        (r.kini && r.v ? '<text x="' + cx + '" y="' + (top - 6) + '" text-anchor="middle" font-size="12" font-weight="700" fill="var(--c-text)">' + fmt(r.v) + '</text>' : '') +
        (i % tiapLabel === 0 || r.kini ? '<text x="' + cx + '" y="' + (H - 9) + '" text-anchor="middle" font-size="11" font-weight="' + (r.kini ? 700 : 500) + '" fill="' + (r.kini ? 'var(--c-text)' : 'var(--c-text-muted)') + '">' + esc(r.label) + '</text>' : '') + '</g>';
    }).join('');
    return '<div class="chart-box" style="aspect-ratio:' + W + '/' + H + '"><svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(o.aria || '') + '">' + g + bars + '</svg><div class="chart-tip"></div></div>';
  }
  /** Batang horizontal berperingkat (satu warna; nilai di ujung batang). */
  function peringkat(rows, o) {
    o = o || {}; if (!rows.length) return UI.kosong('chart-column', 'Belum ada data', o.kosong || '');
    var mx = Math.max.apply(null, rows.map(function (r) { return r[o.ukur || 'pax']; }).concat([1]));
    return '<ol class="rank">' + rows.map(function (r) {
      var v = r[o.ukur || 'pax'], p = Math.max(1.5, v / mx * 100);
      return '<li data-tip="' + esc('<b>' + esc(r.label) + '</b><br>' + r.n + ' pemesanan · ' + r.pax + ' pax' + (r.total ? '<br>' + U.rp(r.total) : '')) + '"><span class="rank__l truncate" title="' + esc(r.label) + '">' + esc(r.label) + '</span><span class="rank__trek"><i style="width:' + p + '%"></i></span><span class="rank__v num">' + fmt(v) + ' <small>' + (o.ukur === 'n' ? 'pesanan' : 'pax') + '</small></span></li>';
    }).join('') + '</ol>';
  }
  /** Lingkaran (donut) sumber info — maks. 6 potong, sisanya "Lainnya"; celah 2 px. */
  function donut(rows) {
    if (!rows.length) return UI.kosong('chart-pie', 'Belum ada data');
    var utama = rows.filter(function (r) { return r.label !== 'Tidak diisi'; }), kosong = rows.filter(function (r) { return r.label === 'Tidak diisi'; })[0];
    var seg = utama.slice(0, 5), sisa = utama.slice(5);
    if (sisa.length) seg.push({ label: 'Lainnya (' + sisa.length + ')', n: U.jumlah(sisa, function (r) { return r.n; }), pax: U.jumlah(sisa, function (r) { return r.pax; }), lain: true });
    if (kosong) seg.push({ label: 'Tidak diisi', n: kosong.n, pax: kosong.pax, lain: true });
    var tot = U.jumlah(seg, function (r) { return r.n; }) || 1, R = 70, L = 2 * Math.PI * R, ofs = 0, warna = function (i, r) { return r.lain ? 'var(--viz-lain)' : 'var(--viz-' + (i + 1) + ')'; };
    var arcs = seg.map(function (r, i) {
      var pj = r.n / tot * L, gap = seg.length > 1 ? Math.min(2.2, pj * 0.4) : 0, a = '<circle class="donut__s" cx="90" cy="90" r="' + R + '" fill="none" stroke="' + warna(i, r) + '" stroke-width="26" stroke-dasharray="' + Math.max(0.01, pj - gap) + ' ' + (L - pj + gap) + '" stroke-dashoffset="' + (-ofs) + '" data-tip="' + esc('<b>' + esc(r.label) + '</b><br>' + r.n + ' pemesanan (' + Math.round(r.n / tot * 100) + '%) · ' + r.pax + ' pax') + '"/>';
      ofs += pj; return a;
    }).join('');
    return '<div class="donut"><div class="chart-box donut__box"><svg viewBox="0 0 180 180" role="img" aria-label="Proporsi sumber info"><g transform="rotate(-90 90 90)">' + arcs + '</g><text x="90" y="86" text-anchor="middle" font-size="26" font-weight="800" fill="var(--c-text)">' + fmt(tot) + '</text><text x="90" y="106" text-anchor="middle" font-size="11" fill="var(--c-text-muted)">pemesanan</text></svg><div class="chart-tip"></div></div>' +
      '<ul class="donut__legenda">' + seg.map(function (r, i) { return '<li><i style="background:' + warna(i, r) + '"></i><span class="truncate">' + esc(r.label) + '</span><b class="num">' + Math.round(r.n / tot * 100) + '%</b><small class="muted num">' + r.n + '</small></li>'; }).join('') + '</ul></div>';
  }
  function tabel(rows, kol) { return '<details class="tabel-lihat"><summary>Lihat sebagai tabel</summary><div class="tabel-geser"><table class="lr-mini"><thead><tr>' + kol.map(function (k) { return '<th class="' + (k.num ? 'num' : '') + '">' + esc(k.l) + '</th>'; }).join('') + '</tr></thead><tbody>' + rows.map(function (r) { return '<tr>' + kol.map(function (k) { return '<td class="' + (k.num ? 'num' : '') + '">' + k.f(r) + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table></div></details>'; }
  function pc(x) { return (Math.round(x * 1000) / 10).toString().replace('.', ',') + '%'; }
  function dataMargin(kode) { return HT.reportMargin(Store.D, { periode: kode, draft: st.draft, S: Store.S, today: U.hariIni() }); }
  /** Bagian v2.2: margin & pemesanan */
  function bagianMargin(kode, bln) {
    var M = dataMargin(kode), bulanan = HT.jenisPeriode(kode) === 'bulan', duaTahun = M.bulan.length && M.bulan[0].bulan.slice(0, 4) !== M.bulan[M.bulan.length - 1].bulan.slice(0, 4), lbl = M.periode.label, maxJ = Math.max.apply(null, M.bagian.map(function (b) { return b.penjualan; }).concat([1]));
    var unit = M.bagian.map(function (b) {
      return '<div class="span-6 span-lg-12"><div class="card card--tight" style="box-shadow:inset 4px 0 0 ' + (b.bagian === 'SB' ? 'var(--c-sb)' : 'var(--c-primary)') + '"><div class="between"><b>' + esc(b.judul) + '</b><span class="badge ' + (b.margin < 0 ? 'danger' : 'ok') + '">' + ic('percent', 13) + pc(b.margin) + '</span></div>' +
        '<div class="mini-kpi" style="margin-top:10px"><div><span class="label">Penjualan</span><b class="num">' + U.rpRingkas(b.penjualan) + '</b></div><div><span class="label">Pengeluaran</span><b class="num">' + U.rpRingkas(b.pengeluaran) + '</b></div><div><span class="label">Laba kotor</span><b class="num ' + (b.laba < 0 ? 'danger' : 'ok') + '">' + U.rpRingkas(b.laba) + '</b></div></div>' +
        '<div class="progress thin" style="margin-top:10px" title="Porsi penjualan"><i style="width:' + Math.max(2, b.penjualan / maxJ * 100) + '%"></i></div><small class="muted">' + b.n + ' baris trip · ' + b.pax + ' pax</small></div></div>';
    }).join('');
    var perTab = M.perTab.filter(function (t) { return t.n; });
    var bulanRows = M.bulan.map(function (x) { return { label: labelSumbu(x.bulan, duaTahun), v: Math.max(0, x.total.laba), kini: bulanan && x.bulan === bln, tip: '<b>' + esc(U.labelBulan(x.bulan)) + '</b><br>Laba kotor ' + U.rp(x.total.laba) + '<br>Margin ' + (x.total.penjualan ? pc(x.total.margin) : '-') + '<br>YB ' + U.rpRingkas(x.YB.laba) + ' · SB ' + U.rpRingkas(x.SB.laba) }; });
    return '<section class="card span-12" id="rp-margin"><div class="between wrap" style="gap:10px;margin-bottom:12px"><div class="card__title"><h2>Margin YUKBANYUWANGI vs SUNRISE BOAT</h2><p>' + esc(lbl) + ' · ' + (st.draft ? 'termasuk estimasi rekap draft' : 'hanya rekap final') + ' (' + M.nFinal + ' final, ' + M.nDraft + ' draft)</p></div>' +
      '<div class="row wrap" style="gap:8px"><label class="check"><input type="checkbox" id="rp-draft"' + (st.draft ? ' checked' : '') + '><span>Ikut draft</span></label></div></div>' +
      '<div class="grid-12">' + unit + '</div>' +
      '<div class="grid-12" style="margin-top:16px;align-items:start"><div class="span-6 span-lg-12"><h3 class="card-h">Margin per kategori (sheet)</h3>' +
      (perTab.length ? '<div class="tabel-geser"><table class="lr-mini"><thead><tr><th>Kategori</th><th class="num">Baris</th><th class="num">Penjualan</th><th class="num">Laba kotor</th><th class="num">Margin</th></tr></thead><tbody>' + perTab.map(function (t) { return '<tr><td>' + esc(t.tab) + ' <span class="muted">' + t.bagian + '</span></td><td class="num">' + t.n + '</td><td class="num">' + U.ribuan(t.penjualan) + '</td><td class="num ' + (t.laba < 0 ? 'danger' : '') + '">' + U.ribuan(t.laba) + '</td><td class="num"><b>' + pc(t.margin) + '</b></td></tr>'; }).join('') + '</tbody></table></div>' : UI.kosong('chart-column', 'Belum ada rekap ' + (st.draft ? '' : 'final ') + 'di periode ini')) + '</div>' +
      '<div class="span-6 span-lg-12"><h3 class="card-h">Laba kotor per bulan · ' + esc(M.deretLabel) + '</h3>' + kolom(bulanRows, { tinggi: 200, sorot: bulanan ? true : null, aria: 'Laba kotor per bulan' }) +
      tabel(M.bulan, [{ l: 'Bulan', f: function (x) { return U.labelBulan(x.bulan); } }].concat(M.perTab.map(function (t) { return { l: t.tab, num: true, f: function (x) { var v = x.tab[t.tab]; return v && v.n ? U.ribuan(v.laba) + ' <small class="muted">' + pc(v.margin) + '</small>' : '-'; } }; })).concat([{ l: 'Total', num: true, f: function (x) { return x.total.n ? '<b>' + U.ribuan(x.total.laba) + '</b> <small class="muted">' + pc(x.total.margin) + '</small>' : '-'; } }])) + '</div></div>' +
      '<div class="grid-12" style="margin-top:16px;align-items:start"><div class="span-4 span-lg-12"><h3 class="card-h">Pemesanan per kategori <small class="muted">' + M.pemesanan + ' pesanan</small></h3><div class="chart-box chart-box--html">' + peringkat(M.kategori.filter(function (k) { return k.n; }).map(function (k) { return { label: k.tab + (k.rekap ? '' : ' (tanpa margin)'), n: k.n, pax: k.pax, total: k.total }; }), { ukur: 'n' }) + '<div class="chart-tip"></div></div><p class="help muted">Termasuk TWS (tidak dihitung di margin & laporan keuangan).</p></div>' +
      '<div class="span-4 span-lg-12"><h3 class="card-h">Pemesan terbanyak <small class="muted">' + M.repeat + ' repeat order</small></h3><div class="chart-box chart-box--html">' + peringkat(M.pelanggan.map(function (x) { return { label: x.label + (x.hp ? ' · ' + x.hp : ''), n: x.n, pax: x.pax, total: x.total }; }), { ukur: 'n', kosong: 'Belum ada pemesanan.' }) + '<div class="chart-tip"></div></div></div>' +
      '<div class="span-4 span-lg-12"><h3 class="card-h">CS (PIC) terbanyak</h3><div class="chart-box chart-box--html">' + peringkat(M.cs.map(function (x) { return { label: x.label, n: x.n, pax: x.pax, total: x.total }; }), { ukur: 'n', kosong: 'Kolom PIC belum terisi.' }) + '<div class="chart-tip"></div></div></div></div></section>';
  }
  function selisih(a, b, satuan, banding) { banding = banding || 'bulan lalu'; if (!b) return a ? banding.charAt(0).toUpperCase() + banding.slice(1) + ' 0' : 'Sama dengan ' + banding + ' (0)'; var p = Math.round((a - b) / b * 100); return ic(p >= 0 ? 'trending-up' : 'trending-down', 14) + ' ' + (p > 0 ? '+' : '') + p + '% dari ' + banding + ' (' + fmt(b) + (satuan ? ' ' + satuan : '') + ')'; }

  var H = window.Halaman.report = {
    render: function (el) {
      var kode = kodePeriode(), r = HT.report(Store.D, { periode: kode, basis: st.basis, tab: st.tab, S: Store.S, today: U.hariIni() }), lb = r.label, bln = r.bulan, bulanan = r.jenis === 'bulan';
      var duaTahun = r.tren.length && r.tren[0].bulan.slice(0, 4) !== r.tren[r.tren.length - 1].bulan.slice(0, 4);
      var tabs = U.urutkan(Store.D.Sumber_Tab, function (t) { return Number(t.Urutan); });
      var hari = bulanan ? r.frekuensi.perHari : r.frekuensi.perBulan, sibuk = hari.slice().sort(function (a, b) { return b.n - a.n; })[0];
      el.innerHTML = Hal.kepala({ judul: 'Report & Analitik', sub: 'Dihitung langsung dari Database Pemesanan. Pax & trip memakai tanggal trip; frekuensi pemesanan memakai kolom TANGGAL PESAN.',
        aksi: '<select class="select" id="rp-tab" style="width:auto" aria-label="Kategori"><option value="">Semua kategori</option>' + tabs.map(function (t) { return '<option' + (st.tab === t.Nama ? ' selected' : '') + '>' + esc(t.Nama) + '</option>'; }).join('') + '</select><button class="btn btn--ghost" data-act="pdf">' + ic('file-down', 18) + '<span>PDF</span></button>' }) +
        barPeriode(r) +
        '<div class="bento two-sm" style="margin-bottom:16px">' +
        UI.stat({ label: 'Pax · ' + lb, nilai: UI.hitung(r.pax.total), hero: true, kaki: '<span>' + selisih(r.pax.total, r.pax.lalu, 'pax', r.banding) + '</span>' }) +
        UI.stat({ label: 'Pemesanan masuk', nilai: UI.hitung(r.frekuensi.total), ikon: 'inbox', kaki: '<span>' + selisih(r.frekuensi.total, r.frekuensi.lalu, '', r.banding) + '</span>' }) +
        UI.stat({ label: 'Trip berangkat', nilai: UI.hitung(r.pax.trip), ikon: 'route', kaki: '<span>' + (r.pax.trip ? 'rata-rata ' + (Math.round(r.pax.total / r.pax.trip * 10) / 10).toString().replace('.', ',') + ' pax/pesanan' : '—') + '</span>' }) +
        UI.stat({ label: 'Penjualan', nilai: UI.hitung(r.pax.penjualan, 'rpS'), ikon: 'trending-up', kaki: '<span>nilai TOTAL di sheet</span>' }) + '</div>' +
        '<div class="grid-12" style="align-items:start">' +
        '<section class="card span-8 span-lg-12"><div class="card__head"><div class="card__title"><h2>Pax per bulan</h2><p>' + (bulanan ? '12 bulan sampai ' + esc(lb) : esc(lb)) + ' · berdasarkan tanggal trip</p></div></div>' +
        kolom(r.tren.map(function (t) { return { label: labelSumbu(t.bulan, duaTahun), v: t.pax, kini: bulanan && t.bulan === bln, tip: '<b>' + esc(U.labelBulan(t.bulan)) + '</b><br>' + fmt(t.pax) + ' pax · ' + t.trip + ' pemesanan<br>' + U.rp(t.penjualan) }; }), { sorot: bulanan ? true : null, aria: 'Pax per bulan' }) +
        tabel(r.tren, [{ l: 'Bulan', f: function (t) { return U.labelBulan(t.bulan); } }, { l: 'Pax', num: true, f: function (t) { return fmt(t.pax); } }, { l: 'Pemesanan', num: true, f: function (t) { return t.trip; } }, { l: 'Penjualan', num: true, f: function (t) { return U.ribuan(t.penjualan); } }]) + '</section>' +
        '<section class="card span-4 span-lg-12"><div class="card__head"><div class="card__title"><h2>Pax per kategori</h2><p>' + esc(lb) + '</p></div></div><div class="chart-box chart-box--html">' + peringkat(r.pax.perTab) + '<div class="chart-tip"></div></div></section>' +
        '<section class="card span-8 span-lg-12"><div class="card__head"><div class="card__title"><h2>Frekuensi pemesanan · ' + esc(lb) + '</h2><p>' + r.frekuensi.total + ' pemesanan masuk (' + r.frekuensi.pax + ' pax)' + (sibuk && sibuk.n ? (bulanan ? ' · tersibuk tanggal ' + sibuk.hari : ' · tersibuk ' + esc(U.labelBulan(sibuk.bulan))) + ' (' + sibuk.n + ')' : '') + ' · ' + (bulanan ? 'per hari' : 'per bulan') + '</p></div></div>' +
        (bulanan ? kolom(hari.map(function (h) { return { label: String(h.hari), v: h.n, tip: '<b>' + h.hari + ' ' + esc(lb) + '</b><br>' + h.n + ' pemesanan · ' + h.pax + ' pax' }; }), { tinggi: 200, aria: 'Pemesanan per hari' })
          : kolom(hari.map(function (h) { return { label: labelSumbu(h.bulan, duaTahun), v: h.n, tip: '<b>' + esc(U.labelBulan(h.bulan)) + '</b><br>' + h.n + ' pemesanan · ' + h.pax + ' pax' }; }), { tinggi: 200, aria: 'Pemesanan per bulan' })) +
        (r.frekuensi.tanpaTanggal ? '<p class="help muted" style="margin-top:8px">' + ic('info', 14) + ' ' + r.frekuensi.tanpaTanggal + ' baris belum punya TANGGAL PESAN (data lama) dan tidak dihitung di sini.</p>' : '') + '</section>' +
        '<section class="card span-4 span-lg-12"><div class="card__head"><div class="card__title"><h2>Sumber info</h2><p>' + (st.basis === 'pesan' ? 'Pemesanan masuk' : 'Trip') + ' ' + esc(lb) + '</p></div></div>' + donut(r.sumber) + '</section>' +
        '<section class="card span-12"><div class="between wrap" style="gap:10px;margin-bottom:6px"><div class="card__title"><h2>Asal, durasi & paket</h2><p>' + esc(lb) + ' · dasar perhitungan:</p></div><div class="seg"><button data-act="basis" data-b="trip" class="' + (st.basis === 'trip' ? 'on' : '') + '">Tanggal trip</button><button data-act="basis" data-b="pesan" class="' + (st.basis === 'pesan' ? 'on' : '') + '">Tanggal pesan</button></div></div>' +
        '<div class="grid-12" style="margin-top:12px"><div class="span-6 span-lg-12"><h3 class="card-h">Top 10 kota asal tamu <small class="muted">' + r.kotaJumlah + ' kota</small></h3><div class="chart-box chart-box--html">' + peringkat(r.kota, { kosong: 'Kolom ASAL belum terisi.' }) + '<div class="chart-tip"></div></div></div>' +
        '<div class="span-6 span-lg-12"><h3 class="card-h">Durasi paket terlaris</h3><div class="chart-box chart-box--html">' + peringkat(r.durasi, { ukur: 'n' }) + '<div class="chart-tip"></div></div></div>' +
        '<div class="span-12"><h3 class="card-h">Paket Open Trip paling banyak dipesan</h3><div class="chart-box chart-box--html">' + peringkat(r.paket, { ukur: 'n', kosong: 'Tidak ada pemesanan Open Trip pada periode ini. Jenis trip per tab diatur di Pengaturan → Sumber Data.' }) + '<div class="chart-tip"></div></div></div></div></section>' + bagianMargin(kode, bln) + '</div>';
      el.onchange = function (e) {
        var id = e.target.id, v = e.target.value;
        if (id === 'rp-bln') st.bulan = v; if (id === 'rp-thn') st.tahun = v; if (id === 'rp-tab') st.tab = v; if (id === 'rp-draft') st.draft = e.target.checked;
        if (id === 'rp-dari' || id === 'rp-sampai') { var b = r.bulanList; st.dari = id === 'rp-dari' ? v : b[0]; st.sampai = id === 'rp-sampai' ? v : b[b.length - 1]; if (st.dari > st.sampai) { var t = st.dari; st.dari = st.sampai; st.sampai = t; } }
        if (/^rp-/.test(id)) { var y = scrollY; H.render(el); UI.hitungNaik(el); Grafik.hidupkan(el); window.scrollTo(0, y); }
      };
      Hal.aksiPeta(el, {
        basis: function (d) { st.basis = d.b; H.render(el); Grafik.hidupkan(el); },
        mode: function (d) {
          if (st.mode === d.m) return;
          if (d.m === 'tahun' && !st.tahun) st.tahun = r.bulan.slice(0, 4);
          if (d.m === 'rentang' && !st.dari) { st.sampai = r.bulan; st.dari = HT.geserBulan(r.bulan, -5); }
          if (d.m === 'bulan' && !st.bulan) st.bulan = r.bulan;
          st.mode = d.m; var y = scrollY; H.render(el); UI.hitungNaik(el); Grafik.hidupkan(el); window.scrollTo(0, y);
        },
        pdf: async function () { var k = kodePeriode(), x = HT.report(Store.D, { periode: k, basis: st.basis, tab: st.tab, S: Store.S, today: U.hariIni() }); x.margin = dataMargin(k); await Dok.laporanReport(x); C.api('laporan.catat', { jenis: 'report', periode: x.kode, format: 'pdf' }, { senyap: true }); }
      });
    },
    segarkan: function (el) { var y = scrollY; H.render(el); window.scrollTo(0, y); UI.pasTeks(el); }
  };
})();
