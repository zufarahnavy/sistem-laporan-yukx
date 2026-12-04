/* =====================================================================
   YukBanyuwangi — Kirim manual lewat WhatsApp (v2.2.2)
   Tanpa layanan pihak ketiga: aplikasi menyusun pesan dari template,
   lalu membuka WhatsApp resmi (link wa.me) dengan pesan sudah terisi —
   admin tinggal menekan Kirim di WhatsApp.
   PDF invoice: link Google Drive di dalam pesan + "Bagikan PDF" (HP,
   file langsung terlampir di chat) atau "Unduh PDF" (laptop).
   Dipakai di: Invoice, Tagihan (per tamu & banyak tamu), WhatsApp & CRM.
   ===================================================================== */
(function () {
  'use strict';
  var C = window.Core, Store = C.Store, esc = C.esc, ic = C.ic, U = C.U, HT = C.HT;
  var CONTOH = {
    INVOICE: { nama: 'Anggi Novita', noInvoice: '01092026', judul: 'Tagihan DP', customerId: 'P/001/IX/2026', trip: 'Private Trip 3D2N Banyuwangi', tglTrip: '3–5 Sep 2026', total: 'Rp 30.000.000', dp: 'Rp 10.000.000', sisa: 'Rp 20.000.000', link: 'https://drive.google.com/file/d/…/view' },
    PENGINGAT: { nama: 'Anggi Novita', trip: 'Private Trip 3D2N Banyuwangi', tglTrip: '3–5 Sep 2026', total: 'Rp 30.000.000', terbayar: 'Rp 10.000.000', sisa: 'Rp 20.000.000', jatuhTempo: '3 September 2026', noInvoice: '01092026', linkInvoice: 'https://drive.google.com/file/d/…/view' }
  };

  function hariIni() { return U.hariIni(); }
  function w(jenis) { return YX.WA_MANUAL[jenis]; }
  /** Gelembung pratinjau gaya WhatsApp (*tebal*, _miring_, tautan). */
  function gelembung(txt) {
    var h = esc(txt || '').replace(/\*([^*\n]+)\*/g, '<b>$1</b>').replace(/(^|[\s(])_([^_\n]+)_(?=[\s).,!?]|$)/g, '$1<i>$2</i>').replace(/(https?:\/\/[^\s<]+)/g, '<span class="wa-tautan">$1</span>');
    return '<div class="wa-bubble">' + (h || '<span style="opacity:.6">(pesan kosong)</span>') + '<div class="wa-bubble__jam">' + C.F.jam(U.nowIso()) + ' ✓✓</div></div>';
  }
  function bisaBagikanFile() {
    try { return !!(navigator.share && navigator.canShare && navigator.canShare({ files: [new File(['x'], 'cek.pdf', { type: 'application/pdf' })] })); } catch (e) { return false; }
  }
  async function salinTeks(teks) {
    try { await navigator.clipboard.writeText(teks); UI.toast('Pesan disalin — tempel di chat WhatsApp.', 'ok'); return true; } catch (e) { }
    try {
      var t = document.createElement('textarea'); t.value = teks; t.setAttribute('readonly', ''); t.style.cssText = 'position:fixed;top:0;left:0;opacity:0';
      document.body.appendChild(t); t.select(); var ok = document.execCommand('copy'); t.remove();
      if (ok) { UI.toast('Pesan disalin — tempel di chat WhatsApp.', 'ok'); return true; }
    } catch (e2) { }
    UI.toast('Browser menolak menyalin otomatis. Tekan lama isi pesan lalu pilih Salin.', 'warn', 6000); return false;
  }
  /** Nomor dari isian: kosong → pilih kontak sendiri di WhatsApp; tidak valid → null. */
  function nomorDari(v) { v = String(v || '').trim(); if (!v) return ''; return U.hpValid(v) ? U.hp08(v) : null; }
  function linkBuka(hp, teks) { return hp ? HT.linkWa(hp, teks) : 'https://wa.me/?text=' + encodeURIComponent(teks); }
  function bukaWa(hp, teks) { var w2 = window.open(linkBuka(hp, teks), '_blank', 'noopener'); if (w2) try { w2.opener = null; } catch (e) { } }
  function catat(jenis, id, cara) { C.aksi('wa.catatManual', { jenis: jenis, id: id, cara: cara }, { diam: true, diamProses: true }); }

  // ---------------------------------------------------------------- PDF invoice (dibuat di browser — sama persis dengan pratinjau)
  async function pdfInvoice(idInv) {
    var v = HT.dataInvoice(Store.D, idInv, Store.S, Store.me.id); if (!v) throw new Error('Invoice tidak ditemukan.');
    var k = await Dok.tataInvoice(v), doc = await Dok.pdfDari(k), nama = Dok.namaFile(v.namaFile) + '.pdf';
    return { doc: doc, nama: nama, file: new File([doc.output('blob')], nama, { type: 'application/pdf' }) };
  }
  /** Pengelola PDF satu invoice: disiapkan sekali, lalu dibagikan / diunduh. */
  function PdfInv(idInv) {
    var janji = null, hasil = null;
    return {
      siapkan: function () { if (!janji) janji = pdfInvoice(idInv).then(function (r) { hasil = r; return r; }, function (e) { janji = null; throw e; }); return janji; },
      siap: function () { return hasil; },
      /** Bagikan file (HP). Bila izin klik kedaluwarsa karena PDF baru selesai dibuat → minta klik sekali lagi. */
      bagikan: async function (btn) {
        if (!Dok.bolehUnduh()) return false;
        var r = hasil;
        if (!r) { var l = btn.innerHTML; btn.innerHTML = UI.putar(16) + '<span>Menyiapkan PDF…</span>'; try { r = await this.siapkan(); } catch (e) { btn.innerHTML = l; UI.toast(e.message, 'err'); return false; } btn.innerHTML = l; }
        try { await navigator.share({ files: [r.file], title: r.nama }); return true; }
        catch (e) {
          if (e && e.name === 'AbortError') return false;
          if (e && e.name === 'NotAllowedError') { btn.classList.add('btn--siap'); UI.toast('PDF siap — ketuk "Bagikan PDF" sekali lagi.', 'info'); return false; }
          UI.toast('Gagal membagikan: ' + (e && e.message ? e.message : e) + ' Gunakan Unduh PDF.', 'err', 6000); return false;
        }
      },
      unduh: async function () {
        if (!Dok.bolehUnduh()) return false;
        var selesai = UI.proses('Membuat PDF');
        try { var r = hasil || await this.siapkan(); r.doc.save(r.nama); selesai(true, 'PDF diunduh'); return true; } catch (e) { selesai(false); UI.toast(e.message, 'err'); return false; }
      }
    };
  }

  // ---------------------------------------------------------------- pop-up satu penerima (invoice / pengingat per tamu)
  function kartuPdf(inv, jenis) {
    var bagi = bisaBagikanFile(), ada = !!(inv.Link_PDF && /^https?:/.test(inv.Link_PDF));
    return '<div class="card card--tight stack wam-pdf" style="gap:10px"><div class="between" style="gap:8px"><b class="row" style="gap:8px">' + ic('file-text', 18, 'primary') + 'PDF invoice ' + esc(inv.No_Invoice) + '</b>' + (jenis === 'PENGINGAT' ? '<span class="badge neutral">opsional</span>' : '') + '</div>' +
      '<small class="muted">' + (ada ? 'Link PDF (Google Drive) sudah ada di dalam pesan.' : 'Link PDF belum tersedia di pesan — lampirkan file PDF-nya.') + ' Agar file PDF ikut terkirim di chat:</small>' +
      '<div class="row wrap" style="gap:8px">' + (bagi ? '<button type="button" class="btn btn--soft btn--sm" data-wam="bagikan">' + ic('share-2', 16) + '<span>Bagikan PDF</span></button>' : '') + '<button type="button" class="btn btn--ghost btn--sm" data-wam="unduh">' + ic('file-down', 16) + '<span>Unduh PDF</span></button></div>' +
      '<ol class="langkah-mini">' + (bagi ? '<li><b>HP:</b> Bagikan PDF → pilih WhatsApp → pilih chat pemesan → Kirim.</li>' : '') + '<li><b>Laptop:</b> Unduh PDF → seret file ke chat pemesan di WhatsApp Web / Desktop (atau klik 📎 → Dokumen).</li></ol></div>';
  }
  function bukaSatu(jenis, id) {
    var m = HT.pesanManual(Store.D, Store.S, jenis, id, hariIni());
    if (!m) { UI.toast(jenis === 'INVOICE' ? 'Invoice tidak ditemukan.' : 'Pesanan tidak ditemukan.', 'err'); return; }
    if (m.alasan) { UI.toast(m.alasan, 'warn'); return; }
    var inv = m.inv, pdf = inv ? PdfInv(inv.ID_Invoice) : null, dicatat = false, dasar = m.pesan;
    var isi = '<div class="wam">' +
      '<div class="stack" style="gap:12px;min-width:0">' +
      '<div class="field"><label for="wam-hp">Nomor WhatsApp ' + esc(m.nama) + '</label><input class="input mono" id="wam-hp" type="tel" inputmode="tel" value="' + esc(m.hp || m.hpMentah) + '" placeholder="08… atau 62…"><div class="help" id="wam-hp-help">' + (m.hp ? 'Dari Database Pemesanan.' : 'Nomor di Database Pemesanan kosong / tidak valid. Isi di sini, atau kosongkan untuk memilih kontak sendiri di WhatsApp.') + '</div></div>' +
      '<div class="field"><label for="wam-pesan"><span>Pesan (draf — bisa diubah sebelum dikirim)</span></label><textarea class="textarea" id="wam-pesan" rows="11">' + esc(m.pesan) + '</textarea>' +
      '<div class="row wrap" style="gap:6px;margin-top:6px"><button type="button" class="btn btn--plain btn--sm" data-wam="tpl">' + ic('pencil', 15) + '<span>Atur template</span></button><button type="button" class="btn btn--plain btn--sm" data-wam="ulang">' + ic('rotate-ccw', 15) + '<span>Kembalikan ke template</span></button></div></div></div>' +
      '<div class="stack" style="gap:12px;min-width:0"><span class="label">Pratinjau di WhatsApp</span><div class="wam-prev" id="wam-prev">' + gelembung(m.pesan) + '</div>' + (inv ? kartuPdf(inv, jenis) : '') + '</div></div>' +
      '<div class="note" style="margin-top:14px">' + ic('info') + '<span>Tanpa layanan pihak ketiga: <b>Buka WhatsApp</b> membuka chat pemesan dengan pesan sudah terisi, lalu tekan <b>Kirim</b> di WhatsApp. Kiriman tercatat di Log Aktivitas' + (jenis === 'PENGINGAT' ? ' dan jumlah pengingat tagihan' : '') + '.</span></div>';
    var h = UI.modal({ judul: jenis === 'INVOICE' ? 'Kirim invoice manual lewat WhatsApp' : 'Kirim pengingat manual lewat WhatsApp', sub: esc(m.nama) + (jenis === 'INVOICE' ? ' · Invoice ' + esc(inv.No_Invoice) : ' · sisa ' + esc(m.vars.sisa)), ukuran: 'lg', isi: isi,
      aksi: [{ label: 'Salin pesan', ikon: 'copy', tutup: false, klik: function (hh) { salinTeks(hh.body.querySelector('#wam-pesan').value); } },
        { label: 'Buka WhatsApp', kelas: 'btn--wa', ikon: 'message-circle', tutup: false, klik: function (hh) {
          var teks = hh.body.querySelector('#wam-pesan').value.trim(), hp = nomorDari(hh.body.querySelector('#wam-hp').value);
          if (!teks) { UI.toast('Pesan masih kosong.', 'warn'); return false; }
          if (hp === null) { UI.toast('Nomor WhatsApp tidak valid. Contoh: 0812xxxxxxx atau 62812xxxxxxx.', 'err'); hh.body.querySelector('#wam-hp').focus(); return false; }
          bukaWa(hp, teks);
          if (!hp) UI.toast('Pilih kontak pemesan di WhatsApp, lalu Kirim.', 'info', 5000);
          if (!dicatat) { dicatat = true; catat(jenis, id, 'buka'); }
          if (inv) UI.toast('Jangan lupa lampirkan PDF invoice (Bagikan / Unduh PDF).', 'info', 5000);
          return false;
        } }] });
    var ta = h.body.querySelector('#wam-pesan'), prev = h.body.querySelector('#wam-prev');
    ta.addEventListener('input', function () { prev.innerHTML = gelembung(ta.value); });
    if (pdf && bisaBagikanFile()) pdf.siapkan().catch(function () { });   // siapkan lebih dulu agar "Bagikan" langsung jalan
    h.body.addEventListener('click', async function (e) {
      var b = e.target.closest('[data-wam]'); if (!b) return; var x = b.dataset.wam;
      if (x === 'ulang') { var baru = HT.pesanManual(Store.D, Store.S, jenis, id, hariIni()); if (baru) { ta.value = dasar = baru.pesan; prev.innerHTML = gelembung(ta.value); } }
      if (x === 'tpl') aturTemplate(jenis, function () { var baru = HT.pesanManual(Store.D, Store.S, jenis, id, hariIni()); if (!baru) return; if (ta.value === dasar) { ta.value = baru.pesan; prev.innerHTML = gelembung(ta.value); UI.toast('Draf diperbarui dari template baru.', 'ok'); } dasar = baru.pesan; });
      if (x === 'bagikan' && pdf) { if (await pdf.bagikan(b)) { b.classList.remove('btn--siap'); if (!dicatat) { dicatat = true; catat(jenis, id, 'pdf'); } } }
      if (x === 'unduh' && pdf) pdf.unduh();
    });
    return h;
  }

  // ---------------------------------------------------------------- pop-up banyak tamu (pengingat; WA dibuka satu per satu)
  function pengingatBanyak(ids) {
    var rows = (ids || []).map(function (id) { return HT.pesanManual(Store.D, Store.S, 'PENGINGAT', id, hariIni()); }).filter(function (m) { return m && !m.alasan; });
    if (!rows.length) { UI.toast('Tidak ada tagihan belum lunas yang dipilih.', 'warn'); return; }
    var selesai = {}, pdfs = {}, bagi = bisaBagikanFile();
    function baris(m, i) {
      var tanpaNo = !m.hp;
      return '<li class="wam-baris" data-i="' + i + '"><div class="wam-baris__info"><b class="truncate">' + esc(m.nama) + '</b><span class="sub">' + (m.hp ? '<span class="mono">' + esc(m.hp) + '</span>' : '<span class="warn">nomor kosong</span>') + ' · sisa <b>' + esc(m.vars.sisa) + '</b>' + (m.vars.jatuhTempo ? ' · ' + esc(m.vars.jatuhTempo) : '') + '</span></div>' +
        '<div class="wam-baris__aksi"><span class="badge neutral" data-st>Belum</span>' +
        '<button type="button" class="btn btn--ghost btn--sm" data-x="salin" aria-label="Salin pesan ' + esc(m.nama) + '">' + ic('copy', 15) + '<span>Salin</span></button>' +
        (m.inv ? '<button type="button" class="btn btn--ghost btn--sm" data-x="pdf" title="PDF invoice ' + esc(m.inv.No_Invoice) + '">' + ic(bagi ? 'share-2' : 'file-down', 15) + '<span>' + (bagi ? 'Bagikan PDF' : 'Unduh PDF') + '</span></button>' : '') +
        '<button type="button" class="btn btn--wa btn--sm" data-x="buka">' + ic('message-circle', 15) + '<span>' + (tanpaNo ? 'Pilih kontak' : 'Buka WA') + '</span></button></div>' +
        '<details class="wam-baris__pesan"><summary>Lihat / ubah pesan</summary><textarea class="textarea" rows="7" data-ps="' + i + '">' + esc(m.pesan) + '</textarea></details></li>';
    }
    function kemajuan(hh) { var n = Object.keys(selesai).length; hh.body.querySelector('#wam-prog').innerHTML = '<b>' + n + '</b> dari ' + rows.length + ' sudah dibuka di WhatsApp'; hh.body.querySelector('#wam-bar > i').style.width = Math.round(n / rows.length * 100) + '%'; }
    var h = UI.modal({ judul: 'Kirim pengingat manual · ' + rows.length + ' tamu', sub: 'Klik <b>Buka WA</b> satu per satu, lalu tekan Kirim di WhatsApp. Kirim manual tidak bisa massal sekaligus.', ukuran: 'lg',
      isi: '<div class="between wrap" style="gap:8px;margin-bottom:8px"><span class="muted" id="wam-prog"></span><span class="row" style="gap:6px"><button type="button" class="btn btn--plain btn--sm" data-x="tpl">' + ic('pencil', 15) + '<span>Atur template</span></button></span></div>' +
        '<div class="progress thin ok" id="wam-bar" style="margin-bottom:12px"><i style="width:0%"></i></div><ul class="wam-daftar">' + rows.map(baris).join('') + '</ul>' +
        (rows.some(function (m) { return m.inv; }) ? '<p class="help muted" style="margin-top:10px">' + (bagi ? 'Bagikan PDF: pilih WhatsApp → chat pemesan.' : 'Unduh PDF lalu lampirkan di chat pemesan (WhatsApp Web / Desktop).') + '</p>' : ''),
      aksi: [{ label: 'Selesai', kelas: 'btn--primary' }] });
    kemajuan(h);
    function teksBaris(i) { var t = h.body.querySelector('[data-ps="' + i + '"]'); return t ? t.value.trim() : rows[i].pesan; }
    h.body.addEventListener('click', async function (e) {
      var b = e.target.closest('[data-x]'); if (!b) return; var li = b.closest('.wam-baris'), i = li ? +li.dataset.i : -1, m = rows[i], x = b.dataset.x;
      if (x === 'tpl') { aturTemplate('PENGINGAT', function () { rows.forEach(function (r, j) { var t = h.body.querySelector('[data-ps="' + j + '"]'), baru = HT.pesanManual(Store.D, Store.S, 'PENGINGAT', r.id, hariIni()); if (baru && t && t.value === r.pesan) { t.value = baru.pesan; r.pesan = baru.pesan; } }); UI.toast('Pesan yang belum diubah ikut template baru.', 'ok'); }); return; }
      if (!m) return;
      if (x === 'salin') salinTeks(teksBaris(i));
      if (x === 'buka') {
        var teks = teksBaris(i); if (!teks) { UI.toast('Pesan masih kosong.', 'warn'); return; }
        bukaWa(m.hp, teks); if (!m.hp) UI.toast('Pilih kontak ' + m.nama + ' di WhatsApp, lalu Kirim.', 'info', 5000);
        if (!selesai[i]) { selesai[i] = 1; catat('PENGINGAT', m.id, 'buka'); }
        li.classList.add('selesai'); var s = li.querySelector('[data-st]'); s.className = 'badge ok'; s.textContent = '✓ Dibuka';
        kemajuan(h);
        var lanjut = h.body.querySelector('.wam-baris:not(.selesai) [data-x="buka"]'); if (lanjut) setTimeout(function () { lanjut.focus({ preventScroll: false }); }, 300);
      }
      if (x === 'pdf' && m.inv) {
        var p = pdfs[i] = pdfs[i] || PdfInv(m.inv.ID_Invoice);
        if (bagi) { if (await p.bagikan(b)) { b.classList.remove('btn--siap'); if (!selesai[i]) { selesai[i] = 1; catat('PENGINGAT', m.id, 'pdf'); li.classList.add('selesai'); var s2 = li.querySelector('[data-st]'); s2.className = 'badge ok'; s2.textContent = '✓ Dibuka'; kemajuan(h); } } }
        else p.unduh();
      }
    });
    return h;
  }

  // ---------------------------------------------------------------- isian template
  function contohVars(jenis) {
    var m = null, S = Store.S;
    if (jenis === 'INVOICE') { var inv = (Store.D.Invoice || []).filter(function (i) { return i.Status === 'Terbit'; })[0]; if (inv) m = HT.pesanManual(Store.D, S, 'INVOICE', inv.ID_Invoice, hariIni()); }
    else { var t = HT.tagihanDaftar(Store.D, S, hariIni()).filter(function (x) { return !x.lunas && x.sisa > 0; })[0]; if (t) m = HT.pesanManual(Store.D, S, 'PENGINGAT', t.id, hariIni()); }
    var v = Object.assign({}, CONTOH[jenis], { rekening: HT.rekeningDari(S).map(function (r) { return r.bank + ' ' + r.norek; }).join(' / ') + (S.INV_ATAS_NAMA ? ' a.n ' + S.INV_ATAS_NAMA : ''), perusahaan: S.PT_NAMA || '' });
    if (m) Object.keys(m.vars).forEach(function (k) { if (String(m.vars[k] || '') !== '') v[k] = m.vars[k]; });
    return v;
  }
  function chipsVar(jenis) { return '<div class="wam-var">' + w(jenis).vars.map(function (x) { return '<button type="button" class="chip" data-v="{' + x[0] + '}" title="' + esc(x[1]) + '">{' + x[0] + '}</button>'; }).join('') + '</div>'; }
  function aturTemplate(jenis, selesai) {
    var d = w(jenis), v = contohVars(jenis), nilai = HT.templateManual(Store.S, jenis);
    var h = UI.modal({ judul: 'Template: ' + d.label + ' (kirim manual WhatsApp)', ukuran: 'lg',
      sub: 'Klik variabel untuk menyisipkan. Baris yang variabelnya kosong (mis. belum ada invoice / link) otomatis tidak ikut. <b>*teks*</b> = tebal di WhatsApp.',
      isi: '<div class="wam"><div class="stack" style="gap:10px;min-width:0">' + chipsVar(jenis) + '<textarea class="textarea" id="wt-isi" rows="13" maxlength="2000">' + esc(nilai) + '</textarea><small class="muted" id="wt-n"></small></div>' +
        '<div class="stack" style="gap:10px;min-width:0"><span class="label">Pratinjau (contoh data)</span><div class="wam-prev" id="wt-prev"></div><dl class="kv wam-kv">' + d.vars.map(function (x) { return '<dt class="mono">{' + x[0] + '}</dt><dd>' + esc(x[1]) + '</dd>'; }).join('') + '</dl></div></div>',
      aksi: [{ label: 'Kembalikan bawaan', kelas: 'btn--plain', ikon: 'rotate-ccw', tutup: false, klik: function (hh) { var t = hh.body.querySelector('#wt-isi'); t.value = d.bawaan; t.dispatchEvent(new Event('input')); UI.toast('Isi bawaan dimuat — klik Simpan template.', 'info'); } },
        { label: 'Batal' },
        { label: 'Simpan template', kelas: 'btn--primary', ikon: 'save', klik: async function (hh, b) {
          var t = hh.body.querySelector('#wt-isi').value; if (!t.trim()) { UI.toast('Template tidak boleh kosong.', 'err'); return false; }
          var kv = {}; kv[d.kunci] = t; var r = await C.aksi('pengaturan.simpan', { kv: kv }, { btn: b, diam: true });
          if (!r.success) { UI.toast(r.message, 'err'); return false; }
          UI.toast('Template "' + d.label + '" tersimpan.', 'ok'); if (selesai) selesai(); return true;
        } }] });
    var ta = h.body.querySelector('#wt-isi'), prev = h.body.querySelector('#wt-prev'), n = h.body.querySelector('#wt-n');
    function segar() { prev.innerHTML = gelembung(HT.isiPesanManual(ta.value, v)); n.textContent = ta.value.length + ' / 2.000 karakter'; }
    ta.addEventListener('input', segar); segar();
    h.body.addEventListener('click', function (e) {
      var c = e.target.closest('[data-v]'); if (!c) return;
      var p = ta.selectionStart != null ? ta.selectionStart : ta.value.length, q = ta.selectionEnd != null ? ta.selectionEnd : p;
      ta.value = ta.value.slice(0, p) + c.dataset.v + ta.value.slice(q); ta.focus(); ta.setSelectionRange(p + c.dataset.v.length, p + c.dataset.v.length); segar();
    });
    return h;
  }

  // ---------------------------------------------------------------- tab "Kirim manual" di menu WhatsApp & CRM
  function tabHTML() {
    return '<div class="note" style="margin-bottom:16px">' + ic('message-circle', 18, 'ok') + '<span><b>Kirim manual lewat WhatsApp</b> — tanpa layanan pihak ketiga & tanpa token. Tombolnya ada di <a href="#/invoice">Invoice</a> (invoice terbit) dan <a href="#/tagihan">Tagihan</a> (per tamu atau centang beberapa tamu). Aplikasi membuka WhatsApp dengan pesan dari template di bawah; Anda tinggal menekan Kirim.</span></div>' +
      '<div class="grid-12" style="align-items:start">' + ['INVOICE', 'PENGINGAT'].map(function (j) {
        var d = w(j), v = contohVars(j), ubah = HT.templateManual(Store.S, j) !== d.bawaan;
        return '<div class="span-6 span-lg-12 card stack" style="gap:12px"><div class="between wrap" style="gap:8px"><h3 class="row" style="gap:8px">' + ic(d.ikon, 20, 'primary') + 'Template ' + esc(d.label.toLowerCase()) + '</h3><span class="badge ' + (ubah ? 'info' : 'neutral') + '">' + (ubah ? 'Diubah' : 'Bawaan') + '</span></div>' +
          '<div class="wam-prev">' + gelembung(HT.isiPesanManual(HT.templateManual(Store.S, j), v)) + '</div><small class="muted">Pratinjau memakai contoh data. ' + (j === 'INVOICE' ? 'PDF invoice: link Google Drive di pesan + tombol Bagikan PDF (HP) / Unduh PDF (laptop).' : 'Baris invoice otomatis hilang bila pesanan belum punya invoice terbit.') + '</small>' +
          '<button class="btn btn--primary btn--sm" style="width:max-content" data-act="tplManual" data-j="' + j + '">' + ic('pencil', 16) + 'Ubah template</button></div>';
      }).join('') + '</div>';
  }

  window.KirimWA = {
    invoice: function (id) { return bukaSatu('INVOICE', id); },
    pengingat: function (id) { return bukaSatu('PENGINGAT', id); },
    pengingatBanyak: pengingatBanyak,
    aturTemplate: aturTemplate,
    tabHTML: tabHTML,
    _uji: { gelembung: gelembung, bisaBagikanFile: bisaBagikanFile }
  };
})();
