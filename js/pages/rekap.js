/* =====================================================================
   YukBanyuwangi — Rekapitulasi (v2.2)
   Mengikuti template Rekapitulasi klien: bagian YUKBANYUWANGI (OT Darat, KLB,
   Private YB …) lalu SUNRISE BOAT (OT Sunrise Boat, Private SB …). TWS tidak
   ikut rekap. Pesanan dengan jenis trip & tanggal berangkat sama = satu baris
   (kloter). Baris diurutkan per tab lalu tanggal; antar tab dipisah 1 baris
   kosong; satu baris TOTAL per bagian. HPP otomatis = jumlah kalkulasi pesanan
   di kloter; Admin bisa mengisi angka manual per kolom untuk cek ulang/revisi,
   lalu FINALISASI (angka dibekukan & masuk laporan keuangan).
   ===================================================================== */
(function () {
  'use strict';
  var C = window.Core, Store = C.Store, esc = C.esc, ic = C.ic, F = C.F, U = C.U, HT = C.HT;
  var st = { bulan: '', ed: null, drawer: null };

  function bulan() { return st.bulan || U.hariIni().slice(0, 7); }
  function data() {
    var per = HT.rentangPeriode(bulan(), U.hariIni()), sh = HT.dataRekapSheet(Store.D, Store.S, U.hariIni(), bulan()), rows = [];
    sh.bagian.forEach(function (b) { b.grup.forEach(function (g) { rows = rows.concat(g.rk); }); });
    return { per: per, rows: rows, sheet: sh, L: HT.labelRekap(Store.S) };
  }
  function persen(x) { return (Math.round(x * 10000) / 100).toFixed(2).replace('.', ',') + '%'; }
  function u(v) { return v ? U.ribuan(v) : ''; }
  function stLabel(r) { return r.kunci ? ic('lock', 12) + 'Final' : r.selesai ? 'Draft · perlu cek & finalisasi' : 'Estimasi · trip belum selesai'; }

  // ---------------------------------------------------------------- tabel per bagian (YB / SB)
  function tabelBagian(bg, L) {
    var b = bg.bagian, lb = L[b].L, kol = bg.kolom && bg.kolom.length ? bg.kolom : L[b].kolom, adaHpp = !!String(lb.HPP || '').trim(), semua = [];
    bg.grup.forEach(function (g) { semua = semua.concat(g.rk); });
    var nKol = 10 + kol.length;
    var h1 = '<tr><th rowspan="2" class="num">' + esc(lb.NO) + '</th><th rowspan="2" class="rk__kode">' + esc(lb.KODE) + '</th><th rowspan="2" class="num">' + esc(lb.QTY) + '</th><th rowspan="2">' + esc(lb.PIC) + '</th><th rowspan="2" class="num">' + esc(lb.PRICE) + '</th><th rowspan="2" class="num rk__jual">' + esc(lb.PENJUALAN) + '</th>' +
      (adaHpp ? '<th colspan="' + kol.length + '" class="center rk__hpp">' + esc(lb.HPP) + '</th>' : kol.map(function (k) { return '<th rowspan="2" class="num">' + esc(k.l) + '</th>'; }).join('')) +
      '<th rowspan="2" class="num rk__peng">' + esc(lb.PENGELUARAN) + '</th><th rowspan="2" class="num">' + esc(lb.LABA) + '</th><th class="num">' + esc(lb.MARGIN_A) + '</th><th class="num">' + esc(lb.RATAAN_A) + '</th></tr>';
    var h2 = '<tr>' + (adaHpp ? kol.map(function (k) { return '<th class="num">' + esc(k.l) + '</th>'; }).join('') : '') + '<th class="num">' + esc(lb.MARGIN_B) + '</th><th class="num">' + esc(lb.RATAAN_B) + '</th></tr>';
    if (!semua.length) return '<section class="card rk-bagian rk-bagian--kosong"><div class="rk-bagian__h"><h2>' + esc(lb.JUDUL) + '</h2><span class="muted">Belum ada trip di bulan ini</span></div></section>';
    var no = 0, body = '';
    bg.grup.forEach(function (g, gi) {
      if (!g.rk.length) return;
      // 1 baris pemisah antar tab (di Sheet/Excel/PDF berupa baris kosong; di layar diberi nama tab)
      body += '<tr class="rk-pisah"><td colspan="' + nKol + '"><span>' + esc(g.tab) + '</span><small>' + g.rk.length + ' baris · ' + g.rk.reduce(function (a, r) { return a + r.anggota.length; }, 0) + ' pesanan</small></td></tr>';
      g.rk.forEach(function (r) {
        no++;
        var cls = 'rk-' + (r.kunci ? 'kunci' : 'draft') + (r.rugi ? ' rk-rugi' : '') + (!r.selesai && !r.kunci ? ' rk-estimasi' : '');
        body += '<tr class="click ' + cls + '" data-id="' + esc(r.id) + '" tabindex="0"><td class="num">' + no + '</td><td class="rk__kode"><b class="truncate" style="display:block" title="' + esc(r.kode) + '">' + esc(r.kode) + '</b><span class="rk__st">' + stLabel(r) +
          (r.anggota.length > 1 ? ' · ' + r.anggota.length + ' pesanan' : '') + (!r.kunci && r.tanpaKalkulasi ? ' · ' + r.tanpaKalkulasi + ' tanpa kalkulasi' : '') + (r.kunci && r.anggotaBaru && r.anggotaBaru.length ? ' · <span class="warn">' + r.anggotaBaru.length + ' pesanan baru</span>' : '') + '</span></td>' +
          '<td class="num">' + r.qty + '</td><td>' + esc(b === 'SB' ? (r.kapal || r.pic) : r.pic) + '</td><td class="num">' + u(r.price) + '</td><td class="num rk__jual">' + u(r.penjualan) + '</td>' +
          kol.map(function (k) { var man = r.manual && r.manual[k.k] != null, a = r.asal && r.asal[k.k]; return '<td class="num' + (man ? ' rk__man' : '') + '"' + (man ? ' title="Diisi manual' + (a ? ' · otomatis ' + U.rp(a.otomatis) : '') + '"' : '') + '>' + u(r.kol[k.k]) + '</td>'; }).join('') +
          '<td class="num rk__peng">' + u(r.pengeluaran) + '</td><td class="num ' + (r.rugi ? 'danger' : '') + '">' + U.ribuan(r.laba) + '</td><td class="num ' + (r.rugi ? 'danger' : '') + '">' + U.ribuan(r.laba) + '</td><td class="num">' + persen(r.margin) + '</td></tr>';
      });
    });
    var t = HT.totalRekap(semua), tk = {}; semua.forEach(function (r) { kol.forEach(function (k) { tk[k.k] = (tk[k.k] || 0) + (r.kol[k.k] || 0); }); });
    var foot = '<tfoot><tr><td></td><td><b>TOTAL</b></td><td class="num">' + t.pax + '</td><td></td><td></td><td class="num">' + u(t.penjualan) + '</td>' + kol.map(function (k) { return '<td class="num">' + u(tk[k.k]) + '</td>'; }).join('') + '<td class="num">' + u(t.pengeluaran) + '</td><td class="num">' + U.ribuan(t.laba) + '</td><td class="num">' + U.ribuan(t.laba) + '</td><td class="num">' + persen(t.margin) + '</td></tr></tfoot>';
    return '<section class="card card--pad0 rk-bagian"><div class="rk-bagian__h"><h2>' + esc(lb.JUDUL) + '</h2><span class="muted">' + t.n + ' baris · ' + t.final + ' final · margin ' + persen(t.margin) + '</span><span class="badge ' + (b === 'SB' ? 'info' : 'neutral') + '" style="margin-left:auto">' + bg.grup.filter(function (g) { return g.rk.length; }).map(function (g) { return esc(g.tab); }).join(' · ') + '</span></div>' +
      '<div class="lembar-wrap"><table class="lembar rk"><thead>' + h1 + h2 + '</thead><tbody>' + body + '</tbody>' + foot + '</table></div></section>';
  }

  // ---------------------------------------------------------------- editor (pop-up tengah)
  function cari(id, D) { return HT.rekapDaftar(D || Store.D, { S: Store.S, today: U.hariIni() }).find(function (r) { return r.id === id; }) || null; }
  /** Rekap dengan isian editor (angka manual) yang belum disimpan → pratinjau langsung. */
  function rkDraft(id) {
    var r0 = cari(id); if (!r0 || r0.kunci || !st.ed || st.ed.id !== id) return r0;
    var man = {}; Object.keys(st.ed.manual).forEach(function (k) { var v = String(st.ed.manual[k]).replace(/\D/g, ''); if (v !== '') man[k] = Number(v); });
    var lama = Store.get('Rekap_Kloter', id), row = Object.assign({ ID_Kloter: id, Status: 'Draft', Riwayat: '[]', Tab: r0.tab, Trip: r0.trip, Tgl_Mulai: r0.inf.mulai, Bagian: r0.bagian }, lama || {}, { Manual: JSON.stringify(man), Kode_Trip: st.ed.kode === r0.kodeAuto ? '' : st.ed.kode, Kapal: st.ed.kapal });
    var D = Object.assign({}, Store.D, { Rekap_Kloter: (Store.D.Rekap_Kloter || []).filter(function (r) { return r.ID_Kloter !== id; }).concat([row]) });
    return cari(id, D);
  }
  function mulaiEdit(id) {
    var r = cari(id); if (!r) { st.ed = null; return; }
    var row = Store.get('Rekap_Kloter', id) || {}, man = {}; Object.keys(r.manual || {}).forEach(function (k) { man[k] = String(r.manual[k]); });
    st.ed = { id: id, manual: man, kode: r.kode, kapal: row.Kapal || r.kapal || '', catatan: row.Catatan || '', kotor: false, tambahKol: [] };
  }
  function isiEditor(id) {
    var r = rkDraft(id); if (!r) return UI.kosong('search', 'Data rekap tidak ditemukan', 'Pesanannya mungkin sudah dipindah tanggal/jenis trip atau dihapus.');
    var LA = HT.labelRekap(Store.S), L = LA[r.bagian], ro = r.kunci, ed = st.ed || { manual: {}, tambahKol: [] };
    var kunciKol = Object.keys(r.kol || {}).concat(ed.tambahKol || []), kolRinci = HT.kolomDenganKustom(LA, r.bagian, kunciKol);
    var riw = (U.parseJson(r.row && r.row.Riwayat, []) || []).slice().reverse();
    var anggota = r.anggota || [];
    var html = '<div class="card card--tight rk-ed-kpi"><div class="mini-kpi"><div><span class="label">Penjualan</span><b class="num">' + U.rp(r.penjualan) + '</b></div><div><span class="label">Pengeluaran (HPP)</span><b class="num">' + U.rp(r.pengeluaran) + '</b></div><div><span class="label">Laba kotor</span><b class="num ' + (r.rugi ? 'danger' : 'ok') + '">' + U.rp(r.laba) + '</b></div><div><span class="label">Margin</span><b class="num">' + persen(r.margin) + '</b></div></div>' +
      (!ro && r.budgetKalkulasi ? '<p class="help muted" style="margin-top:8px">Total kalkulasi pesanan: ' + U.rp(r.budgetKalkulasi) + (r.pengeluaran !== r.budgetKalkulasi ? ' · setelah koreksi manual: ' + U.rp(r.pengeluaran) : '') + '</p>' : '') +
      (!ro && r.tanpaKalkulasi ? '<div class="note warn" style="margin-top:8px">' + ic('triangle-alert') + '<span>' + r.tanpaKalkulasi + ' dari ' + anggota.length + ' pesanan belum punya kalkulasi — isi kalkulasinya atau isi HPP manual di bawah.</span></div>' : '') + '</div>';
    var kiri = '', kanan = '';
    // anggota kloter
    kiri += '<div class="card card--tight rk-ed-anggota"><div class="between" style="margin-bottom:8px"><b>' + (anggota.length > 1 ? 'Kloter · ' + anggota.length + ' pesanan' : 'Pesanan') + '</b><span class="muted" style="font-size:12.5px">' + esc(r.inf.jadwal || '') + ' · ' + r.qty + ' pax</span></div><div class="stack" style="gap:4px">' +
      anggota.map(function (a) {
        var ada = !!Store.get('Pesanan', a.id);
        return '<div class="row rk-anggota" style="gap:10px"><div class="row__text"><b class="truncate" style="display:block">' + esc(a.nama) + '</b><small class="muted">' + a.pax + ' pax · ' + U.rp(a.penjualan) + (a.pic ? ' · ' + esc(a.pic) : '') + '</small></div>' +
          (ro ? (ada ? '' : '<span class="badge warn">dihapus di sheet</span>') : (a.adaKalkulasi ? '<span class="badge ok">RAB ' + U.rpRingkas(a.kalTotal) + '</span>' : '<span class="badge warn">tanpa kalkulasi</span>')) +
          (ada ? '<a class="icon-btn" href="#/kalkulasi/' + esc(a.id) + '" aria-label="Kalkulasi ' + esc(a.nama) + '" title="Kalkulasi">' + ic('calculator', 17) + '</a>' : '') + '</div>';
      }).join('') + '</div>' +
      (r.kunci && r.anggotaBaru && r.anggotaBaru.length ? '<div class="note warn" style="margin-top:8px">' + ic('info') + '<span><b>' + r.anggotaBaru.length + ' pesanan baru</b> (' + r.anggotaBaru.map(function (a) { return esc(a.nama); }).join(', ') + ') masuk ke trip ini setelah difinalisasi dan belum terhitung. Buka finalisasi lalu finalisasi ulang.</span></div>' : '') + '</div>';
    // kode & kapal
    kiri += '<div class="card card--tight rk-ed-kode"><div class="form">' +
      '<div class="field field--full"><label for="rk-kode">' + esc(L.L.KODE) + '</label><input class="input" id="rk-kode" data-e="kode" value="' + esc(ro ? r.kode : ed.kode) + '"' + (ro ? ' disabled' : '') + ' placeholder="' + esc(r.kodeAuto) + '"><small class="help muted">Otomatis dari kode trip di database' + (anggota.length > 1 ? ' (jenis trip + tanggal)' : '') + '. Boleh diubah.</small></div>' +
      (r.bagian === 'SB' ? '<div class="field field--full"><label for="rk-kapal">' + esc(L.L.PIC) + ' (kapal)</label><input class="input" id="rk-kapal" data-e="kapal" value="' + esc(ro ? r.kapal : ed.kapal) + '"' + (ro ? ' disabled' : '') + ' placeholder="Nama kapal"></div>' : '') + '</div></div>';
    // HPP per kolom: otomatis vs manual
    kanan += '<div class="card card--tight rk-ed-hpp"><div class="between" style="margin-bottom:6px"><b>HPP per kolom</b>' + (ed.kotor ? '<span class="badge warn">Belum disimpan</span>' : '') + '</div>' +
      (ro ? '' : '<p class="help muted" style="margin-bottom:10px">Kolom <b>Otomatis</b> = jumlah kalkulasi semua pesanan di baris ini. Isi kolom <b>Manual</b> bila angka nota/realisasi berbeda — kosongkan untuk kembali otomatis.</p>') +
      '<div class="lembar-wrap"><table class="rk-rinci"><thead><tr><th>Kolom</th><th class="num">Otomatis</th>' + (ro ? '' : '<th class="num">Manual</th>') + '<th class="num">Dipakai</th></tr></thead><tbody>' +
      kolRinci.map(function (k) {
        var a = r.asal && r.asal[k.k], oto = a ? a.otomatis : (r.kolAuto ? r.kolAuto[k.k] || 0 : 0), pakai = r.kol[k.k] || 0, man = r.manual && r.manual[k.k] != null;
        var nilai = ed.manual[k.k] != null && ed.manual[k.k] !== '' ? Number(String(ed.manual[k.k]).replace(/\D/g, '')).toLocaleString('id-ID') : '';
        return '<tr' + (man ? ' class="rk-man"' : '') + '><td>' + esc(k.l) + '</td><td class="num">' + u(oto) + '</td>' +
          (ro ? '' : '<td class="num"><input class="input input--sm num" data-m="' + esc(k.k) + '" inputmode="numeric" value="' + nilai + '" placeholder="—" aria-label="Manual ' + esc(k.l) + '"></td>') +
          '<td class="num"><b>' + U.ribuan(pakai) + '</b></td></tr>';
      }).join('') + '</tbody><tfoot><tr><td><b>Total</b></td><td class="num">' + U.ribuan(r.budgetKalkulasi || Object.keys(r.kolAuto || {}).reduce(function (s, k) { return s + (r.kolAuto[k] || 0); }, 0)) + '</td>' + (ro ? '' : '<td></td>') + '<td class="num"><b>' + U.ribuan(r.pengeluaran) + '</b></td></tr></tfoot></table></div>' +
      (ro ? '' : '<div class="row wrap" style="gap:6px;margin-top:10px"><button class="btn btn--ghost btn--sm" data-x="kolLain">' + ic('plus', 16) + 'Kolom lain</button><button class="btn btn--ghost btn--sm" data-x="kosongkan">' + ic('rotate-ccw', 16) + 'Semua otomatis</button></div>') + '</div>';
    kiri += '<div class="card card--tight rk-ed-cat"><label for="rk-cat" style="font-weight:700;display:block;margin-bottom:6px">Catatan</label><textarea class="textarea" id="rk-cat" data-e="catatan" rows="2"' + (ro ? ' disabled' : '') + ' placeholder="mis. Nota konsumsi tambahan hari ke-2">' + esc(ro ? (r.row && r.row.Catatan || '') : ed.catatan) + '</textarea></div>';
    if (riw.length) kiri += '<div class="card card--tight rk-ed-riw"><b style="display:block;margin-bottom:10px">Riwayat</b><div class="timeline">' + riw.slice(0, 10).map(function (h) { return '<div class="tl ' + (/Finalisasi/.test(h.a) && !/Buka/.test(h.a) ? 'on' : /Buka/.test(h.a) ? 'bad' : '') + '"><b>' + esc(h.a) + '</b><small>' + esc(h.o) + ' · ' + esc(F.waktu(h.w)) + '</small>' + (h.k ? '<div class="quote">' + esc(h.k) + '</div>' : '') + '</div>'; }).join('') + '</div></div>';
    html += '<div class="rk-ed"><div class="rk-ed__kiri">' + kiri + '</div><div class="rk-ed__kanan">' + kanan + '</div></div>';
    if (r.hilangDiSheet) html += '<div class="note warn">' + ic('info') + '<span>Pesanan kloter ini sudah tidak ada di sheet — rekap final dipertahankan sebagai arsip.</span></div>';
    return html;
  }
  function kakiEditor(id) {
    var r = rkDraft(id); if (!r) return '';
    if (r.kunci) return r.hilangDiSheet ? '' : '<button class="btn btn--ghost" data-x="buka">' + ic('lock-open', 18) + 'Buka finalisasi</button>';
    return '<button class="btn btn--ghost" data-x="simpan">' + ic('save', 18) + 'Simpan</button><button class="btn btn--ok" data-x="final">' + ic('lock', 18) + 'Finalisasi</button>';
  }
  async function simpan(id, btn, diam) {
    var man = {}; Object.keys(st.ed.manual).forEach(function (k) { var v = String(st.ed.manual[k]).replace(/\D/g, ''); if (v !== '') man[k] = Number(v); });
    var r = await C.aksi('rekap.simpan', { ID_Kloter: id, Manual: man, Kode_Trip: st.ed.kode, Kapal: st.ed.kapal, Catatan: st.ed.catatan }, { btn: btn, diam: diam });
    if (r.success) st.ed.kotor = false; else if (diam) UI.toast(r.message, 'err');
    return r.success;
  }
  function bukaEditor(id) {
    var r = cari(id); if (!r) { UI.toast('Data rekap tidak ditemukan — mungkin pesanannya sudah dipindah tanggal.', 'warn'); return; }
    if (st.drawer && !st.drawer.h.ditutup) (st.drawer.h.paksa || st.drawer.h.tutup)();
    mulaiEdit(id);
    var kepala = '<div class="between"><span class="label">Rekap · ' + esc(r.tab) + '</span><div class="row" style="gap:6px">' + UI.badge(r.kunci ? 'Final' : 'Draft') + '<button class="icon-btn" data-tutup aria-label="Tutup">' + ic('x') + '</button></div></div>' +
      '<div class="psn-kartu"><div class="psn-kartu__ava ' + (r.bagian === 'SB' ? 'sb' : '') + '">' + ic(r.bagian === 'SB' ? 'sailboat' : 'mountain', 22) + '</div><div class="row__text"><b class="truncate" style="display:block;font-size:16px">' + esc(r.kode) + '</b><small class="muted truncate" style="display:block">' + esc(r.trip) + '</small></div>' +
      '<div class="psn-kartu__meta"><span>' + ic('calendar-days', 15) + esc(r.inf.jadwal || '-') + '</span><span>' + ic('users', 15) + r.qty + ' pax</span><span>' + ic('layers', 15) + r.anggota.length + ' pesanan</span></div></div>';
    var h = UI.drawer({ tengah: true, lebar: 'xl', label: 'Edit rekap ' + r.kode, kepala: kepala, isi: isiEditor(id), kaki: kakiEditor(id),
      sebelumTutup: function () { if (!st.ed || !st.ed.kotor) return true; return UI.konfirmasi({ judul: 'Tutup tanpa menyimpan?', teks: 'HPP manual, kode trip, atau catatan yang baru diubah belum disimpan dan akan hilang.', ok: 'Tutup tanpa simpan', batal: 'Kembali', bahaya: true }); },
      onTutup: function () { st.drawer = null; st.ed = null; if (/[?&]id=/.test(location.hash)) history.replaceState(null, '', '#/rekap?bulan=' + bulan()); } });
    st.drawer = { h: h, id: id };
    function segar(semua) {
      var b = h.el.querySelector('.drawer__body'), y = b.scrollTop, fokus = document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.m : null, pos = fokus ? document.activeElement.selectionStart : 0;
      if (semua) b.innerHTML = isiEditor(id);
      else {
        var tmp = document.createElement('div'); tmp.innerHTML = isiEditor(id);
        var kb = b.querySelector('.rk-ed-kpi'), kt = tmp.querySelector('.rk-ed-kpi'), hb = b.querySelector('.rk-ed-hpp'), ht = tmp.querySelector('.rk-ed-hpp');
        var trB = hb ? hb.querySelectorAll('tbody tr') : [], trT = ht ? ht.querySelectorAll('tbody tr') : [];
        if (!kb || !kt || !hb || !ht || trB.length !== trT.length) b.innerHTML = tmp.innerHTML;
        else {
          kb.replaceWith(kt);
          trB.forEach(function (tr, i) { var baru = trT[i]; tr.className = baru.className; tr.lastElementChild.innerHTML = baru.lastElementChild.innerHTML; });
          var tf = hb.querySelector('tfoot'), tfb = ht.querySelector('tfoot'); if (tf && tfb) tf.innerHTML = tfb.innerHTML;
          hb.querySelector('.between').innerHTML = ht.querySelector('.between').innerHTML;
        }
      }
      b.scrollTop = y;
      if (semua) { var f = h.el.querySelector('.drawer__foot'); if (f) f.innerHTML = kakiEditor(id); if (fokus) { var inp = b.querySelector('[data-m="' + fokus + '"]'); if (inp) { inp.focus(); try { inp.setSelectionRange(pos, pos); } catch (e) { } } } }
    }
    h.segar = segar;
    h.el.addEventListener('input', function (e) {
      var t = e.target; if (!st.ed) return;
      if (t.dataset.e) { st.ed[t.dataset.e] = t.value; st.ed.kotor = true; return; }
      if (t.dataset.m) { var v = t.value.replace(/\D/g, ''); t.value = v ? Number(v).toLocaleString('id-ID') : ''; st.ed.manual[t.dataset.m] = v; st.ed.kotor = true; segar(false); }
    });
    h.el.addEventListener('click', async function (e) {
      var b = e.target.closest('[data-x]'); if (!b) return; var x = b.dataset.x, rr = rkDraft(id);
      if (x === 'kolLain') { var k = await Hal.tanyaKolomLain(rr.bagian); if (!k) return; if (st.ed.tambahKol.indexOf(k) < 0) st.ed.tambahKol.push(k); if (st.ed.manual[k] == null) st.ed.manual[k] = ''; segar(true); var inp = h.el.querySelector('[data-m="' + k + '"]'); if (inp) inp.focus(); }
      if (x === 'kosongkan') { st.ed.manual = {}; st.ed.kotor = true; segar(true); }
      if (x === 'simpan') { if (await simpan(id, b)) { mulaiEdit(id); segar(true); } }
      if (x === 'final') {
        if (rr.tanpaKalkulasi && !Object.keys(rr.manual || {}).length && !(await UI.konfirmasi({ judul: 'Ada pesanan tanpa kalkulasi', teks: rr.tanpaKalkulasi + ' pesanan di baris ini belum punya kalkulasi dan HPP manual belum diisi — pengeluaran bisa terlalu kecil. Tetap finalisasi?', ok: 'Tetap finalisasi', bahaya: true }))) return;
        var cat = await UI.konfirmasi({ judul: 'Finalisasi rekap ini?', teks: 'Angka penjualan & HPP dibekukan dan masuk Laporan Penjualan serta Laba Rugi ' + U.labelBulan(rr.inf.bulan) + '. Bisa dibuka lagi dengan alasan.', ok: 'Finalisasi', ikon: 'lock', input: { label: 'Catatan (opsional)', placeholder: 'mis. Sesuai nota' } });
        if (cat === false) return;
        if (st.ed.kotor && !(await simpan(id, null, true))) return;
        var r3 = await C.aksi('rekap.final', { ID_Kloter: id, catatan: cat === true ? '' : cat }, { btn: b, proses: 'Memfinalisasi rekap' });
        if (r3.success) { C.Pekerja.jalan(); mulaiEdit(id); segar(true); }
      }
      if (x === 'buka') { var a = await UI.konfirmasi({ judul: 'Buka finalisasi?', teks: 'Rekap bisa diperbaiki lagi; laporan keuangan bulan ini menganggapnya "tertunda" sampai difinalisasi ulang.', ok: 'Buka finalisasi', bahaya: true, input: { label: 'Alasan (min. 5 karakter)', wajib: true } }); if (!a) return; var r4 = await C.aksi('rekap.buka', { ID_Kloter: id, alasan: a }, { btn: b }); if (r4.success) { C.Pekerja.jalan(); mulaiEdit(id); segar(true); } }
    });
  }

  function unduhExcel(btn) {
    var y = bulan().slice(0, 4), L = HT.labelRekap(Store.S);
    UI.popover(btn, '<button class="menu-item" data-x="bln">' + ic('file-spreadsheet') + 'Bulan ' + esc(U.labelBulan(bulan())) + '</button><button class="menu-item" data-x="thn">' + ic('files') + 'Tahun ' + y + ' (satu tab per bulan)</button>', async function (e) {
      var b = e.target.closest('[data-x]'); if (!b) return; UI.tutupPopover();
      var selesai = UI.proses('Membuat Excel rekap'), list = [];
      try {
        if (b.dataset.x === 'bln') list = [HT.dataRekapSheet(Store.D, Store.S, U.hariIni(), bulan())];
        else for (var m = 1; m <= 12; m++) { var d = HT.dataRekapSheet(Store.D, Store.S, U.hariIni(), y + '-' + U.pad(m, 2)); if (d.n) list.push(d); }
        if (!list.length || !list.some(function (x) { return x.n; })) { selesai(false); UI.toast('Tidak ada data rekap.', 'warn'); return; }
        await Dok.excelRekap('Rekapitulasi ' + (b.dataset.x === 'bln' ? U.labelBulan(bulan()) : y), list, L); selesai(true, 'Excel diunduh');
      } catch (err) { selesai(false); UI.toast(err.message, 'err'); }
    });
  }

  var H = window.Halaman.rekap = {
    render: function (el, args, q) {
      if (q && /^\d{4}-\d{2}$/.test(q.bulan || '')) st.bulan = q.bulan;
      var d = data(), t = HT.totalRekap(d.rows), siap = d.rows.filter(function (r) { return !r.kunci && r.selesai; }), lengkap = siap.filter(function (r) { return !r.tanpaKalkulasi || Object.keys(r.manual || {}).length; });
      var baru = d.rows.filter(function (r) { return r.kunci && r.anggotaBaru && r.anggotaBaru.length; });
      el.innerHTML = Hal.kepala({ judul: 'Rekapitulasi', sub: 'Format template rekap — YUKBANYUWANGI lalu SUNRISE BOAT, per tab master data, per tanggal berangkat. Pesanan dengan jenis trip & tanggal sama digabung satu baris. TWS tidak ikut rekap.',
        aksi: Hal.bulanPilih('rk-bln', bulan(), { maju: 6, mundur: 18 }) + '<button class="btn btn--ghost" data-act="excel">' + ic('file-spreadsheet', 18) + '<span>Excel</span></button><button class="btn btn--ghost" data-act="pdf">' + ic('file-down', 18) + '<span>PDF</span></button>' +
          (Store.S.REKAP_SHEET_AKTIF === 'YA' ? '<button class="btn btn--soft" data-act="sheet" title="Tulis ulang tab rekap bulan ini di file Google Sheets Rekapitulasi">' + ic('table-2', 18) + '<span class="hide-sm">Tulis ke Google Sheet</span></button>' : '') }) +
        '<div class="bento two-sm" style="margin-bottom:16px">' +
        UI.stat({ label: 'Laba kotor ' + U.labelBulan(bulan()), nilai: UI.hitung(t.laba, 'rp'), hero: true, kaki: '<span>Margin ' + persen(t.margin) + ' · ' + t.n + ' baris trip</span>' }) +
        UI.stat({ label: 'Penjualan', nilai: UI.hitung(t.penjualan, 'rp'), ikon: 'trending-up', kaki: '<span>' + t.pax + ' pax</span>' }) +
        UI.stat({ label: 'Pengeluaran (HPP)', nilai: UI.hitung(t.pengeluaran, 'rp'), ikon: 'wallet', tone: 'warn', kaki: '<span>' + d.rows.filter(function (r) { return Object.keys(r.manual || {}).length; }).length + ' baris dikoreksi manual</span>' }) +
        UI.stat({ label: 'Final', nilai: t.final + '<small> / ' + t.n + '</small>', ikon: 'lock', tone: t.final === t.n && t.n ? 'ok' : '', kaki: '<span>' + siap.length + ' perlu finalisasi' + (t.rugi ? ' · ' + t.rugi + ' rugi' : '') + '</span>' }) + '</div>' +
        (siap.length ? '<div class="note warn between" style="margin-bottom:16px;flex-wrap:wrap;gap:10px"><span class="row" style="gap:8px">' + ic('clock') + '<span><b>' + siap.length + ' trip selesai</b> belum difinalisasi' + (lengkap.length < siap.length ? ' (' + (siap.length - lengkap.length) + ' masih ada pesanan tanpa kalkulasi)' : '') + '. Cek angka HPP lalu finalisasi.</span></span>' + (lengkap.length ? '<button class="btn btn--ok btn--sm" data-act="finalSemua">' + ic('lock', 16) + 'Finalisasi yang lengkap (' + lengkap.length + ')</button>' : '') + '</div>' : '') +
        (baru.length ? '<div class="note info" style="margin-bottom:16px">' + ic('info') + '<span>' + baru.length + ' rekap final mendapat pesanan baru setelah difinalisasi — buka baris bertanda untuk memperbarui.</span></div>' : '') +
        '<div class="legend" style="margin-bottom:12px"><span><i class="rk-leg draft"></i>Draft / estimasi</span><span><i class="rk-leg kunci"></i>Final</span><span><i class="rk-leg man"></i>Diisi manual</span></div>' +
        '<div class="stack" style="gap:16px" id="rk-isi">' + d.sheet.bagian.map(function (bg) { return tabelBagian(bg, d.L); }).join('') + '</div>';
      el.onchange = function (e) { if (e.target.id === 'rk-bln') { st.bulan = e.target.value; history.replaceState(null, '', '#/rekap?bulan=' + st.bulan); H.render(el, [], {}); UI.hitungNaik(el); } };
      Hal.aksiPeta(el, {
        excel: function (dd, b) { unduhExcel(b); },
        pdf: async function () { var x = data(); if (!x.rows.length) { UI.toast('Tidak ada data rekap bulan ini.', 'warn'); return; } await Dok.laporanRekap(x.sheet, x.L, x.per.label); },
        sheet: async function (dd, b) { var r = await C.aksi('rekap.tulisSheet', { bulan: bulan() }, { btn: b, proses: 'Menjadwalkan tulis rekap ke Google Sheet', loadingText: 'Menulis…' }); if (r.success) C.Pekerja.jalan(); },
        finalSemua: async function (dd, b) {
          var ids = data().rows.filter(function (r) { return !r.kunci && r.selesai && (!r.tanpaKalkulasi || Object.keys(r.manual || {}).length); }).map(function (r) { return r.id; });
          if (!(await UI.konfirmasi({ judul: 'Finalisasi ' + ids.length + ' rekap sekaligus?', teks: 'Angka dibekukan & masuk laporan keuangan. Baris yang masih punya pesanan tanpa kalkulasi tidak ikut.', ok: 'Finalisasi', ikon: 'lock' }))) return;
          var r = await C.aksi('rekap.final', { ids: ids, catatan: 'Finalisasi massal' }, { btn: b, proses: 'Memfinalisasi rekap' }); if (r.success) C.Pekerja.jalan();
        }
      }, function (e) { var r = e.target.closest('tr[data-id]'); if (r) bukaEditor(r.dataset.id); });
      el.onkeydown = function (e) { if (e.key === 'Enter') { var r = e.target.closest('tr[data-id]'); if (r) bukaEditor(r.dataset.id); } };
      if (q && q.id) setTimeout(function () { H.bukaId(q.id); }, 60);
    },
    /** id boleh ID kloter (KL-…) atau ID pesanan (tautan lama) */
    bukaId: function (id) { if (!/^KL-/.test(id)) { var r = HT.rekapUntukPesanan(Store.D, id, Store.S, U.hariIni()); if (r) id = r.id; } bukaEditor(id); },
    navigasi: function (el, args, q) { var bl = q && q.bulan; if (bl && bl !== bulan()) { st.bulan = bl; H.render(el, [], q); UI.hitungNaik(el); return; } if (q && q.id) H.bukaId(q.id); },
    segarkan: function (el) {
      var y = scrollY; H.render(el, [], {}); window.scrollTo(0, y); UI.pasTeks(el);
      if (st.drawer && !st.drawer.h.ditutup && st.drawer.h.segar) { if (st.ed && !st.ed.kotor) mulaiEdit(st.drawer.id); st.drawer.h.segar(true); }
    }
  };
})();
