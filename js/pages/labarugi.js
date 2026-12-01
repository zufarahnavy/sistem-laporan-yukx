/* =====================================================================
   YukBanyuwangi — Laporan Keuangan (v2.2)
   · Laporan Penjualan YUKBANYUWANGI & SUNRISE BOAT (model laporan klien):
     PENJUALAN − HARGA POKOK PENJUALAN per kolom rekap = Laba Bulan Berjalan.
   · Laba Rugi gabungan: penjualan & HPP per unit → Laba Kotor Berjalan →
     Operasional (rincian biaya, tampil 1 baris) + Insentif x% → Tax y% →
     EAIT → Dividen z% & Laba Ditahan untuk Kas w%. Persen & penanda tangan
     (Direktur, Finance) diatur Admin per bulan.
   Hanya rekap yang sudah FINAL; sisanya tampil sebagai "tertunda".
   ===================================================================== */
(function () {
  'use strict';
  var C = window.Core, Store = C.Store, esc = C.esc, ic = C.ic, F = C.F, U = C.U, HT = C.HT;
  var st = { mode: 'bulan', periode: '', tab: 'LR' };
  var TAB = [['YB', 'Penjualan YUKBANYUWANGI', 'mountain'], ['SB', 'Penjualan SUNRISE BOAT', 'sailboat'], ['LR', 'Laba Rugi', 'trending-up'], ['OPS', 'Biaya operasional', 'wallet']];

  function periode() { if (st.periode) return st.periode; var t = U.hariIni(); return st.mode === 'tahun' ? t.slice(0, 4) : st.mode === 'kuartal' ? 'Q' + Math.ceil(+t.slice(5, 7) / 3) + '-' + t.slice(0, 4) : HT.geserBulan(t.slice(0, 7), t.slice(8, 10) < '10' ? -1 : 0); }
  function pilihPeriode() {
    var t = U.hariIni(), y = +t.slice(0, 4), o = [];
    if (st.mode === 'bulan') for (var k = -1; k < 18; k++) { var b = HT.geserBulan(t.slice(0, 7), -k); o.push([b, U.labelBulan(b)]); }
    if (st.mode === 'kuartal') for (var yy = y; yy >= y - 2; yy--) for (var q = 4; q >= 1; q--) o.push(['Q' + q + '-' + yy, 'Kuartal ' + q + ' ' + yy]);
    if (st.mode === 'tahun') for (var z = y; z >= y - 4; z--) o.push([String(z), 'Tahun ' + z]);
    return '<select class="select" id="lr-per" style="width:auto" aria-label="Periode">' + o.map(function (x) { return '<option value="' + x[0] + '"' + (x[0] === periode() ? ' selected' : '') + '>' + x[1] + '</option>'; }).join('') + '</select>';
  }
  function persen(x) { return (Math.round(x * 1000) / 10).toString().replace('.', ',') + '%'; }
  function lr() { return HT.labaRugi(Store.D, { periode: periode(), S: Store.S, today: U.hariIni() }); }
  function rpL(v) { if (v === undefined || v === null) return ''; return v < 0 ? '(' + U.rp(-v) + ')' : U.rp(v); }

  // ---------------------------------------------------------------- "kertas" laporan (HTML) — sama dengan PDF
  function kertas(lap) {
    var k = lap.kop, d = lap.dok, logo = d.tampilKop && k.logo ? '<img src="' + esc(k.logo) + '" alt="" onerror="this.remove()">' : '';
    var kop = d.tampilKop ? '<div class="lk-kop' + (k.posisi === 'tengah' ? ' lk-kop--tengah' : '') + '" style="--lk-warna:' + esc(d.warna) + '">' + logo + '<div class="lk-kop__t"><b>' + esc(k.nama) + '</b>' + (k.merek ? '<i>' + esc(k.merek) + '</i>' : '') + '<small>' + esc([k.alamat, k.kontak].filter(Boolean).join(' · ')) + '</small></div></div>' : '';
    var body = lap.baris.map(function (b) {
      var cls = 'lk-' + b.t, neg = function (v) { return v < 0 ? ' neg' : ''; };
      return '<tr class="' + cls + '"><td>' + esc(b.l) + '</td><td class="num' + neg(b.a) + '">' + (b.a != null ? rpL(b.a) : '') + '</td><td class="num' + neg(b.b) + '">' + (b.b != null ? rpL(b.b) : '') + '</td></tr>';
    }).join('');
    var ttd = lap.ttd ? '<div class="lk-ttd"><div class="lk-ttd__tgl">' + esc(lap.ttd.kota) + ', ' + esc(lap.ttd.tanggal) + '</div><div class="lk-ttd__kt">' + esc(lap.ttd.diketahui) + '</div>' +
      '<div><small>' + esc(lap.ttd.kiri.jab) + '</small><b>' + (esc(lap.ttd.kiri.nama) || '&nbsp;') + '</b></div><div><small>' + esc(lap.ttd.kanan.jab) + '</small><b>' + (esc(lap.ttd.kanan.nama) || '&nbsp;') + '</b></div></div>' : '';
    return '<article class="lk-kertas" style="--lk-warna:' + esc(d.warna) + '">' + kop + '<div class="lk-judul">' + (lap.unit ? '<p style="font-weight:800;color:var(--lk-warna);letter-spacing:.06em">' + esc(lap.unit) + '</p>' : '') + '<h2>' + esc(lap.judul) + '</h2><p>' + esc(lap.sub) + '</p></div>' +
      '<table class="lk"><tbody>' + body + '</tbody></table>' + ttd + (lap.catatan ? '<p class="muted" style="font-size:12px;margin:18px 0 0">' + esc(lap.catatan) + '</p>' : '') + '</article>';
  }

  // ---------------------------------------------------------------- biaya operasional (rincian)
  function tabelOps(L) {
    return UI.tabel({ baris: L.ops, kosong: 'Belum ada biaya operasional', kosongIkon: 'wallet', kosongTeks: 'Catat gaji, sewa kantor, iklan, dan biaya rutin lainnya. Di Laba Rugi tampil sebagai satu baris "Operasional".', klik: function (o) { return o.ID_Biaya; }, kolom: [
      { label: 'Bulan', render: function (o) { return U.labelBulan(o.Bulan) + (o.Tanggal ? '<span class="sub">' + U.tglId(o.Tanggal) + '</span>' : ''); } },
      { label: 'Kategori', render: function (o) { return UI.badge(o.Kategori, 'neutral', false); } },
      { label: 'Uraian', render: function (o) { return esc(o.Uraian) + (o.Catatan ? '<span class="sub">' + esc(o.Catatan) + '</span>' : ''); } },
      { label: 'Nominal', num: true, render: function (o) { return U.ribuan(o.Nominal); } },
      { label: 'Dicatat', render: function (o) { return esc(o.Dibuat_Oleh || '-'); } }] });
  }
  function formBiaya(o) {
    var bln = o ? o.Bulan : (st.mode === 'bulan' ? periode() : U.hariIni().slice(0, 7));
    UI.modal({ judul: o ? 'Ubah biaya operasional' : 'Catat biaya operasional', ukuran: 'sm',
      isi: UI.form([{ name: 'Bulan', label: 'Bulan', type: 'month', wajib: true, nilai: bln }, { name: 'Tanggal', label: 'Tanggal (opsional)', type: 'date' }, { name: 'Kategori', label: 'Kategori', type: 'select', opsi: YX.BIAYA_OPS_KATEGORI, nilai: 'Lain-lain' }, { name: 'Nominal', label: 'Nominal', type: 'rupiah', wajib: true }, { name: 'Uraian', label: 'Uraian', wajib: true, full: true, ph: 'Gaji staf kantor Oktober' }, { name: 'Catatan', label: 'Catatan', full: true }], o || {}),
      onBuka: function (h) { UI.siapkanForm(h.body); },
      aksi: (o ? [{ label: 'Hapus', kelas: 'btn--danger-ghost', ikon: 'trash-2', klik: async function (h, b) { if (!(await UI.konfirmasi({ judul: 'Hapus biaya ini?', ok: 'Hapus', bahaya: true }))) return false; return (await C.aksi('biaya.hapus', { id: o.ID_Biaya }, { btn: b })).success; } }] : []).concat([{ label: 'Batal' }, { label: 'Simpan', kelas: 'btn--primary', ikon: 'save', klik: async function (h, b) { if (!UI.cekWajib(h.body)) return false; var d = UI.bacaForm(h.body); if (o) d.ID_Biaya = o.ID_Biaya; return (await C.aksi('biaya.simpan', d, { btn: b })).success; } }]) });
  }

  // ---------------------------------------------------------------- atur persen & penanda tangan per bulan
  function aturLaporan() {
    var ym = periode(); if (!/^\d{4}-\d{2}$/.test(ym)) { UI.toast('Persentase & penanda tangan diatur per bulan — pilih mode Bulanan.', 'info'); return; }
    var S = Store.S, row = Store.get('Laporan_Periode', ym) || {}, set = HT.setelanLaporan(Store.D, S, ym);
    function f(name, label, def, ph) { return { name: name, label: label, nilai: row[name] != null ? row[name] : '', attr: ' inputmode="decimal" placeholder="' + esc(ph || def) + '"' }; }
    UI.modal({ judul: 'Atur Laba Rugi ' + U.labelBulan(ym), sub: 'Kosongkan persentase untuk memakai bawaan (Pengaturan → Dokumen → Laporan).', ukuran: 'md',
      isi: UI.form([f('Insentif_Persen', 'Insentif bulanan (% laba kotor)', S.LR_INSENTIF), f('Tax_Persen', 'Tax (% laba kotor)', S.LR_TAX), f('Dividen_Persen', 'Dividen (% EAIT)', S.LR_DIVIDEN), f('Ditahan_Persen', 'Laba ditahan untuk kas (% EAIT)', S.LR_DITAHAN),
        { name: 'Direktur', label: 'Nama Direktur (diketahui oleh)', nilai: row.Direktur || '', attr: ' placeholder="' + esc(S.LR_DIREKTUR || 'Nama direktur') + '"' }, { name: 'Finance', label: 'Nama Finance', nilai: row.Finance || '', attr: ' placeholder="' + esc(S.LR_FINANCE || 'Nama finance') + '"' },
        { name: 'Kota', label: 'Kota tanda tangan', nilai: row.Kota || '', attr: ' placeholder="Banyuwangi"' }, { name: 'Tanggal_TTD', label: 'Tanggal laporan ("Per …")', type: 'date', nilai: row.Tanggal_TTD || set.tanggal },
        { name: 'Catatan', label: 'Catatan internal', full: true, nilai: row.Catatan || '' }]) +
        '<p class="help muted" style="margin-top:10px">Insentif & Tax dihitung dari Laba Kotor Berjalan. <b>EAIT = Laba Kotor Berjalan − Total Biaya Operasional (Operasional + Insentif) − Tax.</b> Dividen & Laba Ditahan dihitung dari EAIT; bila EAIT minus: dividen 0 dan laba ditahan = EAIT.</p>',
      aksi: [{ label: 'Batal' }, { label: 'Simpan', kelas: 'btn--primary', ikon: 'save', klik: async function (h, b) { var d = UI.bacaForm(h.body); d.Periode = ym; return (await C.aksi('laporan.atur', d, { btn: b })).success; } }] });
  }

  async function unduhPdf(jenis) {
    var L = lr();
    if (jenis === 'semua') { await Dok.laporanKeuangan(['YB', 'SB', 'LR'].map(function (j) { return HT.barisLaporan(L, Store.S, j); }), 'Laporan Keuangan ' + L.periode.label); }
    else await Dok.laporanKeuangan([HT.barisLaporan(L, Store.S, jenis)], (jenis === 'LR' ? 'Laba Rugi ' : 'Laporan Penjualan ' + (jenis === 'SB' ? 'Sunrise Boat ' : 'Yukbanyuwangi ')) + L.periode.label);
    C.api('laporan.catat', { jenis: jenis === 'LR' ? 'laba rugi' : jenis === 'semua' ? 'laporan keuangan' : 'penjualan ' + jenis, periode: periode(), format: 'pdf' }, { senyap: true });
  }
  async function unduhExcel() {
    var L = lr(), sheets = ['YB', 'SB', 'LR'].map(function (j) {
      var lap = HT.barisLaporan(L, Store.S, j), rows = [[lap.kop.nama], [lap.unit || ''], [lap.judul], [lap.sub], []];
      lap.baris.forEach(function (b) { rows.push([(b.t === 'i' ? '   ' : '') + b.l, b.a != null ? b.a : '', b.b != null ? b.b : '']); });
      if (lap.ttd) rows.push([], ['', '', lap.ttd.kota + ', ' + lap.ttd.tanggal], [lap.ttd.diketahui], [lap.ttd.kiri.jab, '', lap.ttd.kanan.jab], [], [], [lap.ttd.kiri.nama, '', lap.ttd.kanan.nama]);
      return { nama: j === 'LR' ? 'Laba Rugi' : 'Penjualan ' + (j === 'SB' ? 'Sunrise Boat' : 'Yukbanyuwangi'), rows: rows, lebar: [44, 18, 18] };
    });
    sheets.push({ nama: 'Rincian Operasional', rows: [['Bulan', 'Tanggal', 'Kategori', 'Uraian', 'Nominal']].concat(L.ops.map(function (o) { return [U.labelBulan(o.Bulan), o.Tanggal || '', o.Kategori, o.Uraian, Number(o.Nominal) || 0]; })), lebar: [16, 12, 22, 40, 16] });
    await Dok.excel('Laporan Keuangan ' + L.periode.label, sheets);
  }

  var H = window.Halaman.labarugi = {
    render: function (el, args, q) {
      if (q && q.tab && TAB.some(function (t) { return t[0] === q.tab; })) st.tab = q.tab;
      var L = lr(), G = L.gabung, bulanan = /^\d{4}-\d{2}$/.test(periode()), lap = st.tab === 'OPS' ? null : HT.barisLaporan(L, Store.S, st.tab), set = bulanan ? HT.setelanLaporan(Store.D, Store.S, periode()) : null;
      el.innerHTML = Hal.kepala({ judul: 'Laporan Keuangan', sub: 'Laporan Penjualan per unit & Laba Rugi gabungan dari rekap yang sudah <b>final</b>.',
        aksi: '<div class="seg">' + [['bulan', 'Bulanan'], ['kuartal', 'Kuartal'], ['tahun', 'Tahunan']].map(function (m) { return '<button data-act="mode" data-m="' + m[0] + '" class="' + (st.mode === m[0] ? 'on' : '') + '">' + m[1] + '</button>'; }).join('') + '</div>' + pilihPeriode() +
          '<button class="btn btn--ghost" data-act="unduh">' + ic('file-down', 18) + '<span>Unduh</span></button>' + (bulanan ? '<button class="btn btn--soft" data-act="atur">' + ic('sliders-horizontal', 18) + '<span class="hide-sm">Atur % & TTD</span></button>' : '') }) +
        '<div class="bento two-sm" style="margin-bottom:16px">' +
        UI.stat({ label: 'EAIT · ' + L.periode.label, nilai: UI.hitung(G.eait, 'rp'), hero: true, kaki: '<span>Dividen ' + U.rpRingkas(G.dividen) + ' · ditahan ' + U.rpRingkas(G.ditahan) + '</span>' }) +
        UI.stat({ label: 'Penjualan (final)', nilai: UI.hitung(G.penjualan, 'rpS'), ikon: 'trending-up', kaki: '<span>YB ' + U.rpRingkas(G.YB.penjualan) + ' · SB ' + U.rpRingkas(G.SB.penjualan) + '</span>' }) +
        UI.stat({ label: 'Laba kotor berjalan', nilai: UI.hitung(G.labaKotor, 'rpS'), ikon: 'chart-column', tone: G.labaKotor < 0 ? 'danger' : 'ok', kaki: '<span>Margin ' + persen(G.marginKotor) + ' · ' + G.trip + ' baris trip</span>' }) +
        UI.stat({ label: 'Operasional + insentif', nilai: UI.hitung(G.totalOps, 'rpS'), ikon: 'wallet', tone: 'warn', kaki: '<span>' + L.ops.length + ' rincian · tax ' + U.rpRingkas(G.tax) + '</span>' }) + '</div>' +
        (L.tertunda.length ? '<div class="note warn lk-tertunda" style="max-width:none;margin-bottom:16px">' + ic('clock') + '<span><b>' + L.tertunda.length + ' trip tertunda</b> — rekapnya belum difinalisasi (estimasi laba ' + U.rp(L.totalTertunda.laba) + ') dan belum masuk laporan. <a href="#/rekap' + (bulanan ? '?bulan=' + periode() : '') + '">Buka rekap</a></span></div>' : '') +
        (set && !set.ada && st.tab === 'LR' ? '<div class="note info" style="margin-bottom:16px">' + ic('info') + '<span>Bulan ini memakai persentase bawaan (insentif ' + set.insentif + '%, tax ' + set.tax + '%, dividen ' + set.dividen + '%, ditahan ' + set.ditahan + '%). Klik <b>Atur % & TTD</b> untuk mengubah atau mengisi nama Direktur & Finance.</span></div>' : '') +
        '<div class="lk-tab seg" role="tablist">' + TAB.map(function (t) { return '<button role="tab" data-act="tab" data-t="' + t[0] + '" class="' + (st.tab === t[0] ? 'on' : '') + '" aria-selected="' + (st.tab === t[0]) + '">' + ic(t[2], 16) + '<span>' + t[1] + '</span></button>'; }).join('') + '</div>' +
        (st.tab === 'OPS'
          ? '<section class="card card--pad0"><div class="between" style="padding:20px 20px 12px;flex-wrap:wrap;gap:10px"><div class="card__title"><h2>Rincian biaya operasional</h2><p>' + esc(L.periode.label) + ' · total ' + U.rp(G.operasional) + ' · tampil sebagai satu baris "Operasional" di Laba Rugi</p></div><button class="btn btn--primary btn--sm" data-act="biaya">' + ic('plus', 16) + 'Catat biaya</button></div>' + tabelOps(L) +
            (Object.keys(L.opsKat).length ? '<div style="padding:12px 20px 20px"><b style="display:block;margin-bottom:8px">Per kategori</b><table class="lr-mini"><tbody>' + Object.keys(L.opsKat).sort().map(function (k) { return '<tr><td>' + esc(k) + '</td><td class="num">' + U.rp(L.opsKat[k]) + '</td></tr>'; }).join('') + '</tbody></table></div>' : '') + '</section>'
          : kertas(lap) + '<div class="row wrap" style="justify-content:center;gap:8px;margin-top:14px"><button class="btn btn--primary" data-act="pdf" data-j="' + st.tab + '">' + ic('file-down', 18) + 'Unduh PDF</button><button class="btn btn--ghost" data-act="lihat" data-j="' + st.tab + '">' + ic('eye', 18) + 'Pratinjau PDF</button><a class="btn btn--ghost" href="#/pengaturan/dokumen">' + ic('layout-template', 18) + 'Atur kop & label</a></div>' +
            (L.perBulan.length > 1 ? '<section class="card" style="margin-top:16px"><div class="card__head"><div class="card__title"><h2>Per bulan</h2><p>' + esc(L.periode.label) + '</p></div></div><div class="lembar-wrap"><table class="lr-mini"><thead><tr><th>Bulan</th><th class="num">Penjualan</th><th class="num">Laba kotor</th><th class="num">Operasional</th><th class="num">Tax</th><th class="num">EAIT</th></tr></thead><tbody>' +
              L.perBulan.map(function (x) { return '<tr><td>' + U.labelBulan(x.bulan) + ' <span class="muted">(' + x.trip + ')</span></td><td class="num">' + U.ribuan(x.penjualan) + '</td><td class="num">' + U.ribuan(x.labaKotor) + '</td><td class="num">' + U.ribuan(x.totalOps) + '</td><td class="num">' + U.ribuan(x.tax) + '</td><td class="num ' + (x.eait < 0 ? 'danger' : '') + '">' + U.ribuan(x.eait) + '</td></tr>'; }).join('') + '</tbody></table></div></section>' : ''));
      el.onchange = function (e) { if (e.target.id === 'lr-per') { st.periode = e.target.value; H.render(el, [], {}); UI.hitungNaik(el); } };
      Hal.aksiPeta(el, {
        mode: function (d) { st.mode = d.m; st.periode = ''; H.render(el, [], {}); UI.hitungNaik(el); },
        tab: function (d) { st.tab = d.t; H.render(el, [], {}); },
        atur: aturLaporan,
        unduh: function (d, b) {
          UI.popover(b, '<button class="menu-item" data-x="semua">' + ic('files') + 'PDF lengkap (3 laporan)</button><button class="menu-item" data-x="YB">' + ic('file-down') + 'PDF Penjualan Yukbanyuwangi</button><button class="menu-item" data-x="SB">' + ic('file-down') + 'PDF Penjualan Sunrise Boat</button><button class="menu-item" data-x="LR">' + ic('file-down') + 'PDF Laba Rugi</button><button class="menu-item" data-x="xls">' + ic('file-spreadsheet') + 'Excel (semua + rincian operasional)</button>', async function (e) {
            var x = e.target.closest('[data-x]'); if (!x) return; UI.tutupPopover();
            try { if (x.dataset.x === 'xls') await unduhExcel(); else await unduhPdf(x.dataset.x); } catch (er) { UI.toast(er.message, 'err'); }
          });
        },
        pdf: async function (d) { try { await unduhPdf(d.j); } catch (er) { UI.toast(er.message, 'err'); } },
        lihat: async function (d) { var lp = HT.barisLaporan(lr(), Store.S, d.j), k = await Dok.tataLaporanKeuangan([lp]); Dok.penampil(k, { judul: lp.judul + (lp.unit ? ' · ' + lp.unit : ''), nama: (d.j === 'LR' ? 'Laba Rugi ' : 'Laporan Penjualan ' + lp.unit + ' ') + lp.periode.label }); },
        biaya: function () { formBiaya(null); }
      }, function (e) { var r = e.target.closest('tr[data-row]'); if (r && st.tab === 'OPS') formBiaya(Store.get('Biaya_Operasional', r.dataset.row)); });
    },
    segarkan: function (el) { var y = scrollY; H.render(el, [], {}); window.scrollTo(0, y); UI.pasTeks(el); }
  };
})();
