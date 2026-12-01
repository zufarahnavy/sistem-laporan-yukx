/* =====================================================================
   YukBanyuwangi — dokumen.js
   · Kanvas: satu deskripsi tata letak → dua keluaran identik:
       SVG (pratinjau di layar, skala responsif) & PDF (jsPDF, A4).
   · Invoice  = model "Invoice Deposit Lunas" klien (pita biru, 15 baris,
     NOTE rekening, SISA PEMBAYARAN kuning, syarat & ketentuan, kaki kontak).
   · Manifest = model "MANIFEST TRIP" klien (DATA TIM, DATA TAMU, CHECK LIST,
     CATATAN, ITINERARY, BUDGETING) + daftar peserta; teks & logo diatur Admin.
   · Laporan (rekap lanskap, report) dengan jsPDF-AutoTable; kop & tata letak
     (kertas, arah, ukuran huruf, warna, judul, kaki) dari Pengaturan → Dokumen.
   · Laporan Penjualan YB/SB & Laba Rugi (model laporan klien) via Kanvas.
   · Excel rekap PERSIS template Rekapitulasi (ExcelJS) + Excel umum.
   Pustaka dimuat hanya saat dibutuhkan (cdnjs).
   ===================================================================== */
(function () {
  'use strict';
  var C = window.Core, Store = C.Store, esc = C.esc, ic = C.ic, U = C.U, HT = C.HT;
  var CDN = {
    xlsx: 'https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js',
    exceljs: 'https://cdnjs.cloudflare.com/ajax/libs/exceljs/4.4.0/exceljs.min.js',
    jspdf: 'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js',
    autotable: 'https://cdnjs.cloudflare.com/ajax/libs/jspdf-autotable/3.8.2/jspdf.plugin.autotable.min.js'
  };
  var dimuat = {};
  function muat(url) {
    if (dimuat[url]) return dimuat[url];
    return (dimuat[url] = new Promise(function (ok, gagal) { var s = document.createElement('script'); s.src = url; s.onload = ok; s.onerror = function () { delete dimuat[url]; gagal(new Error('Gagal memuat pustaka dokumen. Periksa koneksi internet.')); }; document.head.appendChild(s); }));
  }
  function bolehUnduh() { if (window.PRATINJAU) { UI.toast('Pratinjau ini tidak mengizinkan unduh — fitur ini berfungsi penuh di versi GitHub Pages.', 'info'); return false; } return true; }
  function qrSvg(teks, cell) { try { var q = qrcode(0, 'M'); q.addData(String(teks)); q.make(); return q.createSvgTag({ cellSize: cell || 3, margin: 0, scalable: true }); } catch (e) { return ''; } }
  function qrData(teks) { try { var q = qrcode(0, 'M'); q.addData(String(teks)); q.make(); return q.createDataURL(4, 0); } catch (e) { return ''; } }
  function verifUrl(S, kode) { var b = S.VERIF_URL || (location.href.replace(/[#?].*$/, '').replace(/[^/]*$/, '') + 'verifikasi.html'); return b + (b.indexOf('?') > -1 ? '&' : '?') + 'k=' + kode; }
  function unduhBlob(blob, nama) { var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nama; document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1500); }
  function namaFile(s) { return String(s || 'dokumen').replace(/[\\/:*?"<>|]+/g, '-').replace(/\s+/g, ' ').trim(); }

  // ---------------------------------------------------------------- gambar → dataURL (logo, tanda tangan, cap)
  var cacheGbr = {};
  function dataGambar(url) {
    if (!url) return Promise.resolve(null);
    if (/^data:image\//.test(url)) return Promise.resolve(url);
    if (cacheGbr[url]) return cacheGbr[url];
    return (cacheGbr[url] = fetch(url, { mode: 'cors', cache: 'force-cache' }).then(function (r) { if (!r.ok) throw 0; return r.blob(); }).then(function (b) {
      return new Promise(function (ok) { var f = new FileReader(); f.onload = function () { ok(f.result); }; f.onerror = function () { ok(null); }; f.readAsDataURL(b); });
    }).catch(function () {
      // Drive/lh3 tidak memberi header CORS → minta isi gambar lewat server (hanya aset aplikasi)
      if (C.DEMO || !/googleusercontent\.com|drive\.google\.com/.test(url)) return null;
      return C.api('aset.data', { url: url }, { senyap: true, tries: 2 }).then(function (r) { return r.success ? 'data:' + r.data.mime + ';base64,' + r.data.b64 : null; });
    }).then(function (d) { if (d && /^data:image\/(svg|webp)/.test(d)) return keRaster(d); return d; }).catch(function () { return null; }));
  }
  function keRaster(svgData) { return new Promise(function (ok) { var im = new Image(); im.onload = function () { var c = document.createElement('canvas'); c.width = im.width * 2 || 256; c.height = im.height * 2 || 256; c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); ok(c.toDataURL('image/png')); }; im.onerror = function () { ok(null); }; im.src = svgData; }); }
  function ukuranGambar(data) { return new Promise(function (ok) { if (!data) return ok(null); var im = new Image(); im.onload = function () { ok({ w: im.naturalWidth, h: im.naturalHeight }); }; im.onerror = function () { ok(null); }; im.src = data; }); }

  // ================================================================ KANVAS (SVG & PDF dari satu tata letak)
  var ukur = document.createElement('canvas').getContext('2d');
  function lebarTeks(s, uk, tebal, miring) { ukur.font = (miring ? 'italic ' : '') + (tebal ? 'bold ' : '') + uk + 'px Helvetica, Arial, "Liberation Sans", sans-serif'; return ukur.measureText(String(s)).width; }
  var GANTI = { '→': '->', '←': '<-', '✓': 'v', '✔': 'v', '●': '•', '≥': '>=', '≤': '<=', '×': 'x', ' ': ' ', '′': "'", '″': '"' };
  function aman(s) { s = String(s == null ? '' : s).replace(/[→←✓✔●≥≤× ′″]/g, function (c) { return GANTI[c]; }); return s.replace(/[^\x09\x0A\x0D\x20-\x7E¡-ÿ–—‘’“”•…€]/g, ''); }
  function pecah(teks, uk, tebal, maks) {
    var out = []; String(teks == null ? '' : teks).split('\n').forEach(function (par) {
      var kata = par.split(/\s+/).filter(function (x) { return x !== ''; }), baris = '';
      if (!kata.length) { out.push(''); return; }
      kata.forEach(function (k) {
        var coba = baris ? baris + ' ' + k : k;
        if (lebarTeks(coba, uk, tebal) <= maks || !baris) { if (!baris && lebarTeks(k, uk, tebal) > maks) { var pot = ''; k.split('').forEach(function (ch) { if (lebarTeks(pot + ch, uk, tebal) > maks) { out.push(pot); pot = ch; } else pot += ch; }); baris = pot; } else baris = coba; }
        else { out.push(baris); baris = k; }
      });
      out.push(baris);
    });
    return out;
  }
  function Kanvas(w, h) { this.w = w; this.h = h; this.hal = [[]]; }
  Kanvas.prototype = {
    op: function (o) { this.hal[this.hal.length - 1].push(o); return this; },
    halamanBaru: function () { this.hal.push([]); },
    kotak: function (x, y, w, h, o) { return this.op({ t: 'kotak', x: x, y: y, w: w, h: h, isi: (o || {}).isi || null, garis: (o || {}).garis || null, tebal: (o || {}).tebal || .6, r: (o || {}).r || 0 }); },
    garis: function (x1, y1, x2, y2, o) { return this.op({ t: 'garis', x1: x1, y1: y1, x2: x2, y2: y2, warna: (o || {}).warna || '#000000', tebal: (o || {}).tebal || .6 }); },
    gambar: function (data, x, y, w, h) { if (data) this.op({ t: 'gambar', d: data, x: x, y: y, w: w, h: h }); return this; },
    /** teks satu baris; o: {uk, tebal, miring, warna, rata} */
    teks: function (s, x, y, o) { o = o || {}; return this.op({ t: 'teks', s: aman(s), x: x, y: y, uk: o.uk || 9, tebal: !!o.tebal, miring: !!o.miring, warna: o.warna || '#000000', rata: o.rata || 'kiri' }); },
    /** paragraf terbungkus → tinggi yang dipakai */
    paragraf: function (s, x, y, lebar, o) { o = o || {}; var uk = o.uk || 9, lh = o.lh || uk * 1.35, b = pecah(aman(s), uk, o.tebal, lebar), self = this; b.forEach(function (l, i) { if (o.rata === 'rata' && i < b.length - 1) self.rataPenuh(l, x, y + i * lh, lebar, o); else self.teks(l, x, y + i * lh, Object.assign({}, o, { rata: o.rata === 'rata' ? 'kiri' : o.rata })); }); return b.length * lh; },
    /** satu baris rata kiri-kanan: kata diletakkan satu per satu → hasil SVG = PDF */
    rataPenuh: function (l, x, y, lebar, o) {
      var kata = String(l).split(/\s+/).filter(Boolean), uk = o.uk || 9, self = this; if (kata.length < 2) return this.teks(l, x, y, Object.assign({}, o, { rata: 'kiri' }));
      var w = kata.map(function (k) { return lebarTeks(k, uk, o.tebal); }), sisa = lebar - w.reduce(function (a, b) { return a + b; }, 0), gap = sisa / (kata.length - 1);
      if (gap > uk * 1.6) return this.teks(l, x, y, Object.assign({}, o, { rata: 'kiri' }));
      var cx = x; kata.forEach(function (k, i) { self.teks(k, cx, y, Object.assign({}, o, { rata: 'kiri' })); cx += w[i] + gap; });
    }
  };
  function svgDari(k) {
    return k.hal.map(function (ops) {
      return '<svg class="kertas-svg" viewBox="0 0 ' + k.w + ' ' + k.h + '" xmlns="http://www.w3.org/2000/svg" role="img" font-family="Helvetica, Arial, \'Liberation Sans\', sans-serif"><rect width="' + k.w + '" height="' + k.h + '" fill="#fff"/>' + ops.map(function (o) {
        if (o.t === 'kotak') return '<rect x="' + o.x + '" y="' + o.y + '" width="' + o.w + '" height="' + o.h + '"' + (o.r ? ' rx="' + o.r + '"' : '') + ' fill="' + (o.isi || 'none') + '"' + (o.garis ? ' stroke="' + o.garis + '" stroke-width="' + o.tebal + '"' : '') + '/>';
        if (o.t === 'garis') return '<line x1="' + o.x1 + '" y1="' + o.y1 + '" x2="' + o.x2 + '" y2="' + o.y2 + '" stroke="' + o.warna + '" stroke-width="' + o.tebal + '"/>';
        if (o.t === 'gambar') return '<image href="' + o.d + '" x="' + o.x + '" y="' + o.y + '" width="' + o.w + '" height="' + o.h + '" preserveAspectRatio="xMidYMid meet"/>';
        var anc = o.rata === 'kanan' ? 'end' : o.rata === 'tengah' ? 'middle' : 'start';
        return '<text x="' + o.x + '" y="' + o.y + '" font-size="' + o.uk + '"' + (o.tebal ? ' font-weight="700"' : '') + (o.miring ? ' font-style="italic"' : '') + ' fill="' + o.warna + '" text-anchor="' + anc + '" xml:space="preserve">' + esc(o.s) + '</text>';
      }).join('') + '</svg>';
    });
  }
  function hexRgb(h) { h = String(h || '#000000').replace('#', ''); if (h.length === 3) h = h.split('').map(function (c) { return c + c; }).join(''); return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)]; }
  async function pdfDari(k) {
    await muat(CDN.jspdf);
    var d = new window.jspdf.jsPDF({ unit: 'pt', format: [k.w, k.h], orientation: k.w > k.h ? 'landscape' : 'portrait', compress: true });
    k.hal.forEach(function (ops, i) {
      if (i) d.addPage([k.w, k.h], k.w > k.h ? 'landscape' : 'portrait');
      ops.forEach(function (o) {
        if (o.t === 'kotak') {
          var m = o.isi && o.garis ? 'FD' : o.isi ? 'F' : 'S'; if (o.isi) d.setFillColor.apply(d, hexRgb(o.isi)); if (o.garis) { d.setDrawColor.apply(d, hexRgb(o.garis)); d.setLineWidth(o.tebal); }
          if (!o.isi && !o.garis) return; if (o.r) d.roundedRect(o.x, o.y, o.w, o.h, o.r, o.r, m); else d.rect(o.x, o.y, o.w, o.h, m);
        } else if (o.t === 'garis') { d.setDrawColor.apply(d, hexRgb(o.warna)); d.setLineWidth(o.tebal); d.line(o.x1, o.y1, o.x2, o.y2); }
        else if (o.t === 'gambar') { try { d.addImage(o.d, /^data:image\/jpe?g/.test(o.d) ? 'JPEG' : 'PNG', o.x, o.y, o.w, o.h, undefined, 'FAST'); } catch (e) { } }
        else {
          d.setFont('helvetica', o.tebal && o.miring ? 'bolditalic' : o.tebal ? 'bold' : o.miring ? 'italic' : 'normal'); d.setFontSize(o.uk); d.setTextColor.apply(d, hexRgb(o.warna));
          d.text(o.s, o.x, o.y, { align: o.rata === 'kanan' ? 'right' : o.rata === 'tengah' ? 'center' : 'left' });
        }
      });
    });
    return d;
  }
  /** gambar dipasang pas di kotak (rasio dijaga). */
  function pas(ukr, maxW, maxH) { if (!ukr) return { w: maxW, h: maxH }; var k = Math.min(maxW / ukr.w, maxH / ukr.h); return { w: ukr.w * k, h: ukr.h * k }; }

  // ================================================================ INVOICE (model klien)
  function rpAkun(n) { n = Math.round(Number(n) || 0); return n === 0 ? '-' : U.ribuan(n); }
  async function asetInvoice(S, bank, kop, pt) {
    var logo = kop.logo ? await dataGambar(kop.logo) : null, ttd = await dataGambar(pt.ttd), cap = await dataGambar(pt.cap);
    var bl = await Promise.all((bank || []).map(function (b) { return dataGambar(b.logo); }));
    return { logo: logo, ttd: ttd, cap: cap, bank: bl, ukLogo: await ukuranGambar(logo), ukTtd: await ukuranGambar(ttd), ukCap: await ukuranGambar(cap), ukBank: await Promise.all(bl.map(ukuranGambar)) };
  }
  /** v: hasil HT.dataInvoice (atau draf dari form). Mengembalikan Kanvas A4. */
  async function tataInvoice(v, S) {
    S = S || Store.S; var W = 595.28, H = 841.89, k = new Kanvas(W, H), BIRU = S.INV_WARNA || '#0094C8', inv = v.inv;
    // kop (Pengaturan → Dokumen → Invoice; kosong = identitas aplikasi) & penanda tangan (Admin penerbit, dibekukan saat terbit)
    var KP = HT.dokSetelan(S, 'invoice').kop, pt = v.ttd || { jabatan: S.INV_TTD_LABEL || 'Finance', ttd: S.INV_TTD_URL, cap: S.INV_CAP_URL };
    var A = await asetInvoice(S, v.rekening, KP, pt), X0 = 40, X1 = 571;
    if (A.logo) { var lg = pas(A.ukLogo, 42, 42); k.gambar(A.logo, X0 + 6 + (42 - lg.w) / 2, 84 + (42 - lg.h) / 2, lg.w, lg.h); }
    var tx = 102;
    k.teks(KP.nama || '', tx, 90, { uk: 8.2, tebal: true });
    k.teks(KP.merek || '', tx, 101, { uk: 8.2, tebal: true, miring: true, warna: BIRU });
    k.teks(KP.alamat || '', tx, 112, { uk: 8 });
    k.teks(KP.telp ? 'Phone : ' + KP.telp : '', tx, 122.5, { uk: 8 });
    k.teks(KP.web ? 'Website: ' + KP.web : '', 99, 133, { uk: 8 });
    k.teks(S.INV_JUDUL || 'INVOICE', 494, 120, { uk: 21, tebal: true, warna: BIRU, rata: 'tengah' });
    // BILL TO & nomor
    k.kotak(X0, 155, 161, 10.6, { isi: BIRU }); k.teks('BILL TO', X0 + 2, 163.3, { uk: 8, tebal: true, warna: '#ffffff' });
    (v.billTo || []).slice(0, 4).forEach(function (l, i) { var u = i ? 7.8 : 8.6; k.teks(pecah(aman(l), u, i === 0, 330)[0] || '', X0 + 2, 175 + i * 9.4, { uk: u, tebal: i === 0 }); });
    [['DATE', U.tglSlash(inv.Tanggal)], ['INVOICE #', inv.No_Invoice], ['CUSTOMER ID', inv.Customer_ID]].forEach(function (r, i) {
      var y = 155 + i * 10.6; k.teks(r[0], 486, y + 8, { uk: 7.6, rata: 'kanan' }); k.kotak(487, y, 84, 10.6, { garis: '#000000', tebal: .6 }); k.teks(r[1], 529, y + 8, { uk: 7.6, rata: 'tengah' });
    });
    // tabel 15 baris
    var cols = [X0, 368, 412, 487, X1], ty = 208, rh = 11.07, nb = Math.max(1, Number(S.INV_BARIS) || 15);
    k.kotak(X0, ty, X1 - X0, 10.6, { isi: BIRU });
    [['DESCRIPTION', 204], ['Quantity', 390], ['Price', 449.5], ['Total', 529]].forEach(function (h) { k.teks(h[0], h[1], ty + 8, { uk: 8, tebal: true, warna: '#ffffff', rata: 'tengah' }); });
    var y0 = ty + 10.6;
    for (var i = 0; i < nb; i++) { if (i % 2 === 0) k.kotak(X0, y0 + i * rh, X1 - X0, rh, { isi: '#F2F2F2' }); }
    (v.items || []).slice(0, nb).forEach(function (it, i) {
      var y = y0 + i * rh + 8, tot = (Number(it.qty) || 0) * (Number(it.harga) || 0), d = pecah(aman(it.desk), 7.8, false, 322)[0] || '';
      k.teks(d, X0 + 3, y, { uk: 7.8 }); k.teks(String(it.qty || ''), 390, y, { uk: 7.8, rata: 'tengah' });
      k.teks('Rp', 415, y, { uk: 7.8 }); k.teks(rpAkun(it.harga), 484, y, { uk: 7.8, rata: 'kanan' });
      k.teks('Rp', 490, y, { uk: 7.8 }); k.teks(rpAkun(tot), 568, y, { uk: 7.8, rata: 'kanan' });
    });
    var yb = y0 + nb * rh;
    k.kotak(X0, y0, X1 - X0, yb - y0, { garis: '#000000', tebal: .7 });
    [cols[1], cols[2], cols[3]].forEach(function (x) { k.garis(x, y0, x, yb, { tebal: .7 }); });
    // ringkasan kanan (posisi & ukuran mengikuti PDF model klien)
    var ry = yb + 8.6, sisaLbl = S.INV_SISA_LABEL || 'SISA PEMBAYARAN';
    [['Subtotal', v.subtotal, true, 7.8], ['Disc', v.disc, !!v.disc, 7.8], ['TOTAL', v.total, true, 7.8], ['DP', v.dp, !!v.dp, 8.6]].forEach(function (r, i) {
      var y = ry + i * 11.05; k.teks(r[0], 413.5, y, { uk: r[3] }); if (r[2]) { k.teks('Rp', 491.7, y, { uk: 7.8 }); k.teks(rpAkun(r[1]), 558.7, y, { uk: 7.8, rata: 'kanan' }); } else if (i !== 1) k.teks('-', 558.7, y, { uk: 7.8, rata: 'kanan' });
    });
    var sy = ry + 35.9;
    k.kotak(411.8, sy, X1 + .4 - 411.8, 11.2, { isi: '#FFFF00' });
    k.garis(487.2, sy - .65, X1 + .4, sy - .65, { tebal: .7 }); k.garis(487.2, sy + .9, X1 + .4, sy + .9, { tebal: .7 });
    var ukS = 7.8; while (ukS > 6 && lebarTeks(sisaLbl, ukS, true) > 74) ukS -= .2; k.teks(sisaLbl, 413.5, sy + 8.3, { uk: ukS, tebal: true }); k.teks('Rp', 491.7, sy + 8.3, { uk: 7.8, tebal: true }); k.teks(v.sisa > 0 ? U.ribuan(v.sisa) : '-', 558.7, sy + 8.3, { uk: 7.8, tebal: true, rata: 'kanan' });
    // NOTE + rekening
    var ny = yb + 22.1, nx = X0 - .2, nw = 180.2;
    k.kotak(nx, ny, nw, 11.2, { isi: BIRU }); k.teks('NOTE :', nx + 1.6, ny + 8.7, { uk: 7.8, tebal: true, warna: '#ffffff' });
    k.teks(inv.Note_Judul || '', nx + 1.8, ny + 20, { uk: 8.6, tebal: true }); k.garis(nx, ny + 22.4, nx + nw, ny + 22.4, { tebal: .7 });
    var cy = ny + 30.7; cy += k.paragraf(inv.Note_Isi || S.INV_NOTE_TEKS || '', nx + 1.6, cy, 112, { uk: 7.8, lh: 9.3 }) - 9.3;
    (v.rekening || []).slice(0, 4).forEach(function (b, i) {
      var gb = A.bank[i]; cy += i ? 11 : 9.2;
      if (gb) { var gu = pas(A.ukBank[i], 44, 11); k.gambar(gb, nx + 3, cy - 8.6, gu.w, gu.h); } else k.teks(b.bank || '', nx + 4, cy, { uk: 7.8, tebal: true, miring: true, warna: '#1F4E9B' });
      k.teks(b.norek || '', nx + 54, cy, { uk: 7.8 });
    });
    cy += 11.1; k.teks('a.n ' + (S.INV_ATAS_NAMA || S.PT_NAMA || ''), nx + 1.7, cy, { uk: 7.8, tebal: true }); cy += 3.1;
    k.kotak(nx, ny, nw, cy - ny, { garis: '#000000', tebal: .7 });
    // tanda tangan & cap
    var sy2 = Math.max(cy + 33, sy + 70), tx0 = 432, ty0 = sy2 - 60;
    if (A.cap) { var cu = pas(A.ukCap, 48, 58); k.gambar(A.cap, tx0, ty0, cu.w, cu.h); }
    if (A.ttd) { var tu = pas(A.ukTtd, 70, 50); k.gambar(A.ttd, tx0 + 34, ty0 + 2, tu.w, tu.h); }
    k.teks(inv.Label_TTD || pt.jabatan || S.INV_TTD_LABEL || 'Finance', tx0 + 55, ty0 + 56, { uk: 7.6, rata: 'tengah' });
    if (S.INV_TTD_NAMA === 'YA' && pt.nama) k.teks(pt.nama, tx0 + 55, ty0 + 65, { uk: 6.8, rata: 'tengah', warna: '#333333' });
    if (S.INV_QR === 'YA' && inv.Kode_Verifikasi && inv.Status !== 'Draft') { var q = qrData(verifUrl(S, inv.Kode_Verifikasi)); if (q) { k.gambar(q, 520, ty0 + 6, 44, 44); k.teks(inv.Kode_Verifikasi, 542, ty0 + 56, { uk: 5.6, rata: 'tengah', warna: '#555555' }); } }
    // syarat
    k.teks('Syarat dan ketentuan:', X0 + 1.5, sy2, { uk: 7.8 }); sy2 += 11.6;
    (v.syarat || []).forEach(function (s, i) { sy2 += k.paragraf((i + 1) + '. ' + s, X0 + 1.5, sy2, 392, { uk: 7.8, lh: 9.5 }) + 2; });
    // kaki kontak
    var fy = 786; if (sy2 > fy - 14) fy = sy2 + 14;
    k.teks(S.PT_IG ? 'IG: ' + S.PT_IG : '', X0 - 3, fy, { uk: 6.8 }); k.teks(S.PT_WEB || '', W / 2 - 40, fy, { uk: 6.8, rata: 'tengah' }); k.teks(S.PT_WA ? 'WhatsApp: ' + S.PT_WA : '', 568, fy, { uk: 6.8, rata: 'kanan' });
    if (inv.Status === 'Batal') { k.teks('BATAL', W / 2, H / 2, { uk: 96, tebal: true, warna: '#F3C5C8', rata: 'tengah' }); }
    if (inv.Status === 'Draft') { k.teks('DRAFT', W / 2, 60, { uk: 10, tebal: true, warna: '#B45309', rata: 'tengah' }); }
    return k;
  }

  // ================================================================ MANIFEST (model klien)
  // Geometri diukur dari PDF klien (KISVAN SIMARMATA …_YUNUS.pdf): Helvetica 10 pt, judul 12 pt,
  // baris tabel 22,5 pt, garis 1 pt; itinerary 11 pt (jam x=72, kegiatan x=108, spasi 19 pt);
  // tabel budgeting x 100,9–494,7 baris 19,4 pt garis 0,6 pt.
  async function tataManifest(m, S) {
    S = S || Store.S; var W = 595.28, H = 841.89, k = new Kanvas(W, H), LX = 29.4, BAWAH = 768, ATAS = 82;
    var DM = HT.dokSetelan(S, 'manifest'), tampilLogo = S.MNF_LOGO === 'YA', logo = tampilLogo ? await dataGambar(S.MNF_LOGO_URL || DM.kop.logo || 'assets/logo-yb.png') : null, uk = await ukuranGambar(logo);
    var y = 82.8; // baseline berjalan
    function baru() { k.halamanBaru(); y = ATAS; }
    function cukup(h) { if (y + h > BAWAH) { baru(); return true; } return false; }
    function label(t, jarak) { y += jarak; cukup(48); k.teks(t, LX, y, { uk: 10, tebal: true }); }
    /** batas = posisi garis vertikal; kol: [{al, tebal}] ; baris pertama = kepala */
    function tabel(batas, kol, baris, o) {
      o = o || {}; var rh = o.rh || 22.5, ukf = o.uk || 10, lh = ukf * 1.15, top = y + 14.5; y = top;
      baris.forEach(function (r, ri) {
        var lines = r.map(function (v, ci) { return pecah(aman(v), ukf, ri > 0 && kol[ci].tebal, batas[ci + 1] - batas[ci] - 9); });
        var n = Math.max.apply(null, lines.map(function (l) { return l.length; })), tinggi = Math.max(rh, rh + (n - 1) * lh);
        if (y + tinggi > BAWAH + 8) { baru(); y -= 9; }
        r.forEach(function (v, ci) {
          var x0 = batas[ci], x1 = batas[ci + 1], al = ri === 0 ? 'tengah' : (kol[ci].al || 'tengah'), tx = al === 'tengah' ? (x0 + x1) / 2 : al === 'kanan' ? x1 - 4.5 : x0 + 4.8;
          var ln = lines[ci], ty = y + tinggi / 2 + ukf * 0.355 - (ln.length - 1) * lh / 2;
          ln.forEach(function (l, li) { k.teks(l, tx, ty + li * lh, { uk: ukf, tebal: ri > 0 && !!kol[ci].tebal, rata: al }); });
        });
        k.garis(batas[0], y, batas[batas.length - 1], y, { tebal: 1 }); batas.forEach(function (x) { k.garis(x, y, x, y + tinggi, { tebal: 1 }); });
        y += tinggi;
      });
      k.garis(batas[0], y, batas[batas.length - 1], y, { tebal: 1 });
    }
    if (tampilLogo) { if (logo) { var lg = pas(uk, 34, 34); k.gambar(logo, 20.3, 22, lg.w, lg.h); } var kopM = S.MNF_KOP || (DM.nama ? DM.kop.nama : ''); if (kopM) k.teks(kopM, 20.3 + (logo ? 42 : 0), 43, { uk: 10, tebal: true }); }
    k.teks(S.MNF_JUDUL || 'MANIFEST TRIP', W / 2 - .4, y, { uk: 12, tebal: true, rata: 'tengah' });
    label(S.MNF_L_TIM || 'DATA TIM', 23.4);
    tabel([20.3, 188.6, 300.2, 448.9], [{}, {}, {}], [['NAMA PIC', 'NAMA TL', 'DURASI TRIP'], [String(m.pic || '-').toUpperCase(), String(m.namaTL || '-').toUpperCase(), m.durasi || '-']]);
    label(S.MNF_L_TAMU || 'DATA TAMU', 21.1);
    tabel([20.3, 188.6, 227.6, 337, 448.9, 562.1], [{}, {}, {}, {}, {}], [['NAMA', 'PAX', 'NO HP', 'PENJEMPUTAN', 'DROP'], [String(m.tamu.nama || '').toUpperCase(), String(m.tamu.pax || ''), m.tamu.hp || '-', String(m.tamu.jemput || '-').toUpperCase(), String(m.tamu.drop || '-').toUpperCase()]]);
    if (m.peserta && m.peserta.length) {
      label(S.MNF_L_PESERTA || 'DAFTAR PESERTA', 21.1);
      tabel([20.3, 50.3, 300.2, 420.2, 562.7], [{}, { al: 'kiri' }, {}, { al: 'kiri' }], [['NO', 'NAMA', 'NO HP', 'KETERANGAN']].concat(m.peserta.map(function (p, i) { return [String(i + 1), p.nama, p.hp || '-', p.ket || '']; })), { rh: 18.5, uk: 9.5 });
    }
    if (m.cek && m.cek.length) { label(S.MNF_L_CEK || 'CHECK LIST TRIP', 21.1); tabel([20.3, 217, 253, 562.7], [{ al: 'kiri', tebal: true }, {}, { al: 'kiri', tebal: true }], [['ITEM', '•', 'DETAIL']].concat(m.cek.map(function (c) { return [c.item, '•', c.detail]; }))); }
    if (m.catatan && m.catatan.length) {
      label(S.MNF_L_CATATAN || 'CATATAN', 21.1);
      m.catatan.forEach(function (c, i) { var l = pecah(aman((i + 1) + '. ' + c), 10, false, 530); l.forEach(function (t) { y += 11.6; cukup(4); k.teks(t, LX, y, { uk: 10 }); }); });
    }
    if (m.itin && m.itin.length) {
      label(S.MNF_L_ITIN || 'ITINERARY', m.catatan && m.catatan.length ? 22.8 : 21.1);
      m.itin.forEach(function (h, hi) {
        y += hi ? 37.8 : 35.4; if (cukup(21)) y = ATAS;
        k.teks(h.judul, 72, y, { uk: 11, tebal: true });
        h.baris.forEach(function (b, bi) {
          var ln = pecah(aman(b.teks), 11, false, 415.5);
          y += bi ? 19 : 19.2; if (cukup(ln.length * 18.9 - 18.9)) y = ATAS;
          k.teks(b.jam, 72, y, { uk: 11 });
          ln.forEach(function (l, i) { if (i) { y += 18.9; if (cukup(0)) y = ATAS; } if (i < ln.length - 1) k.rataPenuh(l, 108, y, 415.5, { uk: 11 }); else k.teks(l, 108, y, { uk: 11 }); });
        });
      });
    }
    if (m.tampilBudget && m.budget && m.budget.ada) {
      var bt = [100.9, 349.4, 425.6, 494.7], rows = [['', String(m.budget.pax || ''), '']];
      (m.budget.items || []).forEach(function (it) { rows.push(it.judul ? [it.uraian, '', '', 'judul'] : [it.uraian, String(Math.round(it.budget)), String(Math.round(it.terima))]); });
      rows.push(['TOTAL', String(Math.round(m.budget.total)), String(Math.round(m.budget.terima))]);
      y += m.itin && m.itin.length ? 42 : 30; var perlu = 34 + (rows.length + 1) * 19.4; if (y + (perlu < BAWAH - ATAS ? perlu : 34 + 6 * 19.4) > BAWAH + 10) { baru(); }
      k.teks(S.MNF_L_BUDGET || 'BUDGETING', 246.5, y, { uk: 10, tebal: true });
      var ty = y + 14.3;
      function garisBaris(t, h) { k.garis(bt[0], t, bt[3], t, { tebal: .6, warna: '#7F7F7F' }); bt.forEach(function (x) { k.garis(x, t, x, t + h, { tebal: .6, warna: '#7F7F7F' }); }); }
      function kepala() { garisBaris(ty, 19.6); ['KETERANGAN', 'BUDGET', 'TERIMA TL'].forEach(function (t, i) { k.teks(t, (bt[i] + bt[i + 1]) / 2, ty + 14.6, { uk: 10, tebal: true, rata: 'tengah' }); }); ty += 19.6; }
      kepala();
      rows.forEach(function (r, ri) {
        if (ty + 19.4 > BAWAH + 10) { k.garis(bt[0], ty, bt[3], ty, { tebal: .6, warna: '#7F7F7F' }); k.halamanBaru(); ty = 60; kepala(); }
        var tebal = ri === rows.length - 1 || r[3] === 'judul'; garisBaris(ty, 19.4);
        k.teks(r[0], bt[0] + 2.6, ty + 14.4, { uk: 10, tebal: tebal }); k.teks(r[1], bt[2] - 2, ty + 14.4, { uk: 10, tebal: tebal, rata: 'kanan' }); k.teks(r[2], bt[3] - 2.2, ty + 14.4, { uk: 10, tebal: tebal, rata: 'kanan' });
        ty += 19.4;
      });
      k.garis(bt[0], ty, bt[3], ty, { tebal: .6, warna: '#7F7F7F' }); y = ty;
    }
    if (S.MNF_KAKI) k.hal.forEach(function (ops) { ops.push({ t: 'teks', s: aman(S.MNF_KAKI), x: W / 2, y: H - 24, uk: 7, tebal: false, miring: false, warna: '#555555', rata: 'tengah' }); });
    return k;
  }

  // ================================================================ PRATINJAU & TERBIT
  // ---------------------------------------------------------------- penampil halaman (slideshow layar penuh)
  /** Buka semua halaman dokumen sebagai slideshow: tombol ‹ ›, panah keyboard, usap, nomor halaman, perbesar, unduh. */
  function penampil(k, o) {
    o = o || {}; var svgs = svgDari(k), n = svgs.length, i = Math.max(0, Math.min(n - 1, o.mulai || 0)), lebar = false, asal = document.activeElement;
    var el = document.createElement('div'); el.className = 'penampil'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', o.judul || 'Pratinjau dokumen');
    var aksi = (o.aksi || []).map(function (a, j) { return '<button class="btn btn--soft btn--sm" data-pa="' + j + '">' + (a.ikon ? ic(a.ikon, 16) : '') + '<span>' + esc(a.label) + '</span></button>'; }).join('');
    el.innerHTML = '<div class="penampil__atas"><div class="penampil__judul"><b class="truncate">' + esc(o.judul || 'Pratinjau') + '</b><small class="truncate">' + esc(o.sub || (n + ' halaman A4 · sama persis dengan PDF')) + '</small></div>' +
      '<div class="penampil__alat">' + aksi + '<button class="btn btn--ghost btn--sm penampil__lebar" data-p="lebar" aria-pressed="false">' + ic('maximize-2', 16) + '<span class="hide-sm">Lebar penuh</span></button>' +
      (o.unduh === false ? '' : '<button class="btn btn--primary btn--sm" data-p="unduh">' + ic('file-down', 16) + '<span>Unduh PDF</span></button>') +
      '<button class="icon-btn penampil__tutup" data-p="tutup" aria-label="Tutup pratinjau">' + ic('x', 22) + '</button></div></div>' +
      '<div class="penampil__panggung"><button class="penampil__nav penampil__nav--kiri" data-p="prev" aria-label="Halaman sebelumnya">' + ic('chevron-left', 26) + '</button>' +
      '<div class="penampil__jendela"><div class="penampil__jalur">' + svgs.map(function (sv, j) { return '<div class="penampil__hal" aria-hidden="' + (j !== i) + '"><div class="kertas">' + sv + '</div></div>'; }).join('') + '</div></div>' +
      '<button class="penampil__nav penampil__nav--kanan" data-p="next" aria-label="Halaman berikutnya">' + ic('chevron-right', 26) + '</button></div>' +
      '<div class="penampil__bawah"><span class="penampil__no" aria-live="polite"></span>' + (n > 1 ? '<div class="penampil__mini">' + svgs.map(function (sv, j) { return '<button class="penampil__thumb" data-p="ke" data-i="' + j + '" aria-label="Halaman ' + (j + 1) + '">' + (n <= 8 ? '<span class="kertas">' + sv + '</span>' : '') + '<i>' + (j + 1) + '</i></button>'; }).join('') + '</div>' : '') + '</div>';
    document.body.appendChild(el); document.documentElement.classList.add('kunci-gulir');
    var jalur = el.querySelector('.penampil__jalur'), halEl = el.querySelectorAll('.penampil__hal');
    function ke(j, tanpaAnimasi) {
      i = Math.max(0, Math.min(n - 1, j)); jalur.style.transition = tanpaAnimasi ? 'none' : ''; jalur.style.transform = 'translateX(' + (-i * 100) + '%)';
      halEl.forEach(function (h, x) { h.setAttribute('aria-hidden', String(x !== i)); if (x === i) h.scrollTop = 0; });
      el.querySelector('.penampil__no').textContent = 'Halaman ' + (i + 1) + ' dari ' + n;
      el.querySelector('[data-p="prev"]').disabled = i === 0; el.querySelector('[data-p="next"]').disabled = i === n - 1;
      el.querySelectorAll('.penampil__thumb').forEach(function (t, x) { t.classList.toggle('on', x === i); if (x === i) t.setAttribute('aria-current', 'page'); else t.removeAttribute('aria-current'); });
      if (o.saatGanti) o.saatGanti(i);
    }
    function tutup() { document.removeEventListener('keydown', tombol, true); el.classList.remove('penampil--buka'); document.documentElement.classList.remove('kunci-gulir'); setTimeout(function () { el.remove(); }, 180); if (asal && asal.focus) try { asal.focus(); } catch (e) { } }
    function tombol(e) {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); tutup(); }
      else if (e.key === 'ArrowRight' || e.key === 'PageDown') { e.preventDefault(); ke(i + 1); }
      else if (e.key === 'ArrowLeft' || e.key === 'PageUp') { e.preventDefault(); ke(i - 1); }
      else if (e.key === 'Home') { e.preventDefault(); ke(0); } else if (e.key === 'End') { e.preventDefault(); ke(n - 1); }
      else if (e.key === 'Tab') { var f = Array.from(el.querySelectorAll('button:not([disabled])')); if (!f.length) return; var a = f.indexOf(document.activeElement); if (e.shiftKey && a <= 0) { e.preventDefault(); f[f.length - 1].focus(); } else if (!e.shiftKey && a === f.length - 1) { e.preventDefault(); f[0].focus(); } }
    }
    document.addEventListener('keydown', tombol, true);
    el.addEventListener('click', async function (e) {
      var b = e.target.closest('[data-p],[data-pa]'); if (!b) { if (!digeser && (e.target === el || e.target.classList.contains('penampil__jendela') || e.target.classList.contains('penampil__hal'))) tutup(); digeser = false; return; }
      if (b.dataset.pa != null) { var a = o.aksi[+b.dataset.pa]; if (a && a.klik) { var hasil = await a.klik(b); if (hasil !== false && a.tutup !== false) tutup(); } return; }
      var p = b.dataset.p;
      if (p === 'tutup') tutup(); else if (p === 'prev') ke(i - 1); else if (p === 'next') ke(i + 1); else if (p === 'ke') ke(+b.dataset.i);
      else if (p === 'lebar') { lebar = !lebar; el.classList.toggle('penampil--lebar', lebar); b.setAttribute('aria-pressed', String(lebar)); b.querySelector('span') && (b.querySelector('span').textContent = lebar ? 'Pas layar' : 'Lebar penuh'); }
      else if (p === 'unduh') { if (!bolehUnduh()) return; var selesai = UI.proses('Membuat PDF'); try { var d = await pdfDari(k); d.save(namaFile(o.nama || o.judul || 'dokumen') + '.pdf'); selesai(true, 'PDF diunduh'); } catch (er) { selesai(false); UI.toast(er.message, 'err'); } }
    });
    // usap kiri/kanan (ponsel & trackpad)
    var x0 = null, y0 = 0, geser = 0, digeser = false, jendela = el.querySelector('.penampil__jendela');
    jendela.addEventListener('pointerdown', function (e) { if (lebar && e.pointerType === 'mouse') return; x0 = e.clientX; y0 = e.clientY; geser = 0; });
    jendela.addEventListener('pointermove', function (e) { if (x0 === null) return; geser = e.clientX - x0; if (Math.abs(geser) > Math.abs(e.clientY - y0) && Math.abs(geser) > 8) { jalur.style.transition = 'none'; jalur.style.transform = 'translateX(calc(' + (-i * 100) + '% + ' + geser + 'px))'; } });
    function lepas() { if (x0 === null) return; var g = geser; x0 = null; digeser = Math.abs(g) > 8; jalur.style.transition = ''; if (g < -50) ke(i + 1); else if (g > 50) ke(i - 1); else ke(i); }
    jendela.addEventListener('pointerup', lepas); jendela.addEventListener('pointercancel', lepas); jendela.addEventListener('pointerleave', lepas);
    ke(i, true); requestAnimationFrame(function () { el.classList.add('penampil--buka'); var t = el.querySelector('[data-p="tutup"]'); if (t) t.focus(); });
    return { tutup: tutup, ke: ke };
  }
  /** Pratinjau ringkas di panel samping: satu halaman, ‹ › dan nomor; klik halaman → penampil layar penuh. */
  function panelHalaman(box, k, o) {
    o = o || {}; var svgs = svgDari(k), n = svgs.length, i = Math.min(n - 1, +(box.dataset.i || 0)) || 0;
    box.classList.add('lembar-panel');
    box.innerHTML = '<button class="lembar-panel__kertas" type="button" aria-label="Buka pratinjau layar penuh (' + n + ' halaman)"><span class="kertas">' + svgs[i] + '</span><span class="lembar-panel__perbesar">' + ic('maximize-2', 16) + 'Klik untuk melihat semua halaman</span></button>' +
      (n > 1 ? '<div class="lembar-panel__nav"><button class="icon-btn" data-lp="prev" aria-label="Halaman sebelumnya"' + (i === 0 ? ' disabled' : '') + '>' + ic('chevron-left', 20) + '</button><span>Halaman ' + (i + 1) + ' dari ' + n + '</span><button class="icon-btn" data-lp="next" aria-label="Halaman berikutnya"' + (i === n - 1 ? ' disabled' : '') + '>' + ic('chevron-right', 20) + '</button></div>' : '<div class="lembar-panel__nav"><span>1 halaman A4</span></div>');
    box.onclick = function (e) {
      var b = e.target.closest('[data-lp]');
      if (b) { box.dataset.i = String(Math.max(0, Math.min(n - 1, i + (b.dataset.lp === 'next' ? 1 : -1)))); panelHalaman(box, k, o); return; }
      if (e.target.closest('.lembar-panel__kertas')) penampil(k, Object.assign({}, o, { mulai: i, saatGanti: function (j) { box.dataset.i = String(j); } }));
    };
    box.dataset.i = String(i);
  }
  function pratinjauKanvas(judul, k, o) {
    o = o || {};
    return penampil(k, { judul: judul, sub: o.sub, nama: o.nama || judul, aksi: (o.aksi || []).map(function (a) { return { label: a.label, ikon: a.ikon, tutup: a.tutup, klik: function (b) { return a.klik(null, b); } }; }) });
  }
  async function pdfBase64(k) { var d = await pdfDari(k); var s = d.output('datauristring'); return s.slice(s.indexOf(',') + 1); }

  // ================================================================ PDF LAPORAN (AutoTable)
  var RGB = { teks: [14, 34, 48], muted: [74, 93, 107], garis: [220, 229, 234], tint: [232, 243, 248], tint2: [246, 249, 250], gelap: [11, 59, 90], ok: [19, 119, 79], bahaya: [184, 32, 43], bahayaT: [253, 236, 238], warnT: [254, 243, 226] };
  /** o: {judul, sub, dok (HT.dokSetelan), logo (dataURL)} — kertas, arah, huruf, warna & kop mengikuti Pengaturan → Dokumen. */
  function Pdf(o) {
    var J = window.jspdf.jsPDF, dk = o.dok || HT.dokSetelan(Store.S, o.jenis || 'report'); o.dok = dk;
    this.doc = new J({ orientation: dk.lanskap ? 'landscape' : 'portrait', unit: 'pt', format: dk.ukuran ? [Math.min(dk.ukuran[0], dk.ukuran[1]), Math.max(dk.ukuran[0], dk.ukuran[1])] : 'a4', compress: true });
    this.o = o; this.S = Store.S; this.k = dk.skala || 1; this.W = this.doc.internal.pageSize.getWidth(); this.H = this.doc.internal.pageSize.getHeight(); this.M = 34; this.L = this.W - 68;
    this.P = hexRgb(dk.warna || U.paletAktif(this.S).primary); this.y = 0; this.kop();
  }
  Pdf.prototype = {
    warna: function (c, f) { this.doc[f === 'f' ? 'setFillColor' : f === 'd' ? 'setDrawColor' : 'setTextColor'](c[0], c[1], c[2]); },
    huruf: function (uk, tebal, c, miring) { this.doc.setFont('helvetica', tebal && miring ? 'bolditalic' : tebal ? 'bold' : miring ? 'italic' : 'normal'); this.doc.setFontSize(uk * (this.k || 1)); this.warna(c || RGB.teks); },
    /** Kop gaya invoice: logo, nama perusahaan, merek (miring berwarna), alamat & kontak; judul dokumen di kanan. */
    kop: function () {
      var d = this.doc, M = this.M, o = this.o, dk = o.dok, kp = dk.kop || {}, kanan = this.W - M, tengah = kp.posisi === 'tengah';
      if (dk.tampilKop === false) { this.huruf(o.lanskap ? 15 : 14, true, this.P); d.text(aman((o.judul || '').toUpperCase()), M, M + 11); if (o.sub) { this.huruf(9, true, RGB.muted); d.text(aman(o.sub), M, M + 24); } this.y = M + 38; return; }
      var lw = o.logo ? 40 : 0;
      if (o.logo) { try { var lx = tengah ? this.W / 2 - 20 : kp.posisi === 'kanan' ? kanan - 40 : M; d.addImage(o.logo, 'PNG', lx, M - 4, 40, 40, undefined, 'FAST'); } catch (e) { } }
      var tx = tengah ? this.W / 2 : kp.posisi === 'kanan' ? kanan - lw - 8 : M + (lw ? lw + 8 : 0), al = tengah ? 'center' : kp.posisi === 'kanan' ? 'right' : 'left', y0 = tengah ? M + 46 : M + 6;
      this.huruf(10.5, true); d.text(aman(kp.nama || ''), tx, y0 + 4, { align: al });
      if (kp.merek) { this.huruf(9, true, this.P, true); d.text(aman(kp.merek), tx, y0 + 15, { align: al }); }
      this.huruf(7.6, false, RGB.muted); d.text(aman([kp.alamat, kp.kontak].filter(Boolean).join('  ·  ')), tx, y0 + (kp.merek ? 26 : 16), { align: al });
      var yJ = tengah ? y0 + 46 : M + 11;
      this.huruf(o.lanskap ? 15 : 14, true, this.P); d.text(aman((o.judul || '').toUpperCase()), tengah ? this.W / 2 : kp.posisi === 'kanan' ? M : kanan, yJ, { align: tengah ? 'center' : kp.posisi === 'kanan' ? 'left' : 'right' });
      if (o.sub) { this.huruf(9, true, RGB.muted); d.text(aman(o.sub), tengah ? this.W / 2 : kp.posisi === 'kanan' ? M : kanan, yJ + 13, { align: tengah ? 'center' : kp.posisi === 'kanan' ? 'left' : 'right' }); }
      var yg = tengah ? yJ + 22 : M + 40;
      if (kp.garis !== false) { this.warna(this.P, 'd'); d.setLineWidth(1.4); d.line(M, yg, kanan, yg); d.setLineWidth(.5); }
      this.y = yg + 14;
    },
    baru: function () { this.doc.addPage(); this.y = 46; },
    cukup: function (h) { if (this.y + h > this.H - 50) this.baru(); },
    kpi: function (list) {
      var d = this.doc, gap = 6, n = list.length, w = (this.L - gap * (n - 1)) / n, h = 42, self = this; this.cukup(h + 8);
      list.forEach(function (k, i) {
        var x = self.M + i * (w + gap), utama = i === 0, c = k.tone === 'bahaya' ? RGB.bahaya : k.tone === 'ok' ? RGB.ok : utama ? [255, 255, 255] : RGB.teks;
        if (utama) self.warna(self.P, 'f'); else self.warna(k.tone === 'bahaya' ? RGB.bahayaT : RGB.tint2, 'f');
        self.warna(RGB.garis, 'd'); d.roundedRect(x, self.y, w, h, 6, 6, utama ? 'F' : 'FD');
        self.huruf(7, true, utama ? [220, 240, 248] : RGB.muted); d.text(aman(k.label), x + 8, self.y + 13);
        var uk = 12.5; self.huruf(uk, true, c); while (uk > 7.5 && d.getTextWidth(aman(k.nilai)) > w - 16) { uk -= .5; d.setFontSize(uk); }
        d.text(aman(k.nilai), x + 8, self.y + 31);
      });
      this.y += h + 12;
    },
    bagian: function (judul, sub) { this.cukup(40); this.huruf(10.5, true, RGB.gelap); this.doc.text(aman(judul), this.M, this.y + 8); if (sub) { this.huruf(7.8, false, RGB.muted); this.doc.text(aman(sub), this.W - this.M, this.y + 8, { align: 'right' }); } this.y += 15; },
    /** kolom [{judul, w, kanan, tengah}] · baris array (r.__grup/__alert/__redup/__total) · o.kepala2 = baris kepala tambahan */
    tabel: function (kolom, baris, kaki, o) {
      o = o || {}; var self = this, cs = {}, sisa = this.L, tanpaW = 0; self.k = self.k || 1;
      kolom.forEach(function (k) { if (k.w) sisa -= k.w; else tanpaW++; });
      kolom.forEach(function (k, i) { cs[i] = { cellWidth: k.w || Math.max(36, sisa / Math.max(1, tanpaW)), halign: k.kanan ? 'right' : k.tengah ? 'center' : 'left' }; });
      this.cukup(48);
      var head = o.head || [kolom.map(function (k) { return aman(k.judul); })];
      this.doc.autoTable({
        startY: this.y, head: head, body: baris.map(function (r) { var a = r.map(function (c) { return c && typeof c === 'object' ? Object.assign({}, c, { content: aman(c.content) }) : aman(c); }); a.__grup = r.__grup; a.__alert = r.__alert; a.__redup = r.__redup; a.__total = r.__total; a.__kosong = r.__kosong; a.__man = r.__man; return a; }),
        foot: kaki ? [kaki.map(function (c) { return c && typeof c === 'object' ? Object.assign({}, c, { content: aman(c.content) }) : aman(c); })] : undefined, showFoot: 'lastPage', showHead: 'everyPage',
        theme: 'grid', margin: { top: 40, bottom: 48, left: this.M, right: this.M }, tableWidth: this.L, rowPageBreak: 'avoid',
        styles: { font: 'helvetica', fontSize: (o.mini ? (typeof o.mini === 'number' ? o.mini : 6.4) : o.kecil ? 7 : 8.2) * self.k, cellPadding: o.mini ? { top: 3, bottom: 3, left: 2.5, right: 2.5 } : { top: 3.5, bottom: 3.5, left: 4, right: 4 }, lineColor: RGB.garis, lineWidth: .5, textColor: RGB.teks, overflow: 'linebreak', valign: 'middle' },
        headStyles: { fillColor: RGB.tint, textColor: RGB.gelap, fontStyle: 'bold', fontSize: (o.mini ? (typeof o.mini === 'number' ? o.mini - 0.2 : 6.2) : o.kecil ? 6.8 : 7.8) * self.k, valign: 'middle', halign: 'center' },
        footStyles: { fillColor: this.P, textColor: 255, fontStyle: 'bold' }, alternateRowStyles: { fillColor: [250, 252, 253] }, columnStyles: cs,
        didParseCell: function (dc) {
          if (dc.section !== 'body') return; var raw = dc.row.raw || {};
          if (raw.__grup) { dc.cell.styles.fillColor = [236, 244, 248]; dc.cell.styles.fontStyle = 'bold'; dc.cell.styles.textColor = RGB.gelap; }
          if (raw.__total) { dc.cell.styles.fontStyle = 'bold'; dc.cell.styles.fillColor = [217, 217, 217]; }
          if (raw.__kosong) { dc.cell.styles.fillColor = [255, 255, 255]; dc.cell.styles.minCellHeight = 8; dc.cell.styles.cellPadding = 1; }
          if (raw.__man && raw.__man.indexOf(dc.column.index) > -1) dc.cell.styles.fillColor = [253, 240, 214];
          if (raw.__alert) { dc.cell.styles.fillColor = RGB.bahayaT; if (dc.column.index > 0) dc.cell.styles.textColor = RGB.bahaya; }
          if (raw.__redup) { dc.cell.styles.textColor = [140, 152, 162]; dc.cell.styles.fontStyle = 'italic'; }
        }
      });
      this.y = this.doc.lastAutoTable.finalY + 12;
    },
    teks: function (label, isi) {
      if (!isi) return; var d = this.doc; this.huruf(8.2, false); var l = d.splitTextToSize(aman(isi), this.L); this.cukup(16 + l.length * 10.5);
      if (label) { this.huruf(8, true, RGB.muted); d.text(aman(label), this.M, this.y + 8); this.y += 12; }
      this.huruf(8.2, false); d.text(l, this.M, this.y + 8); this.y += l.length * 10.5 + 8;
    },
    selesai: function (nama) {
      var d = this.doc, n = d.internal.getNumberOfPages(), M = this.M, me = Store.me || {}, cetak = U.tglId(U.hariIni()) + ' ' + U.nowIso().slice(11, 16) + ' WIB', kaki = (this.o.dok || {}).kaki;
      for (var i = 1; i <= n; i++) {
        d.setPage(i); this.warna(RGB.garis, 'd'); d.line(M, this.H - 32, this.W - M, this.H - 32);
        this.huruf(7, false, RGB.muted); d.text(aman(kaki || ('Dicetak ' + cetak + (me.nama ? ' oleh ' + me.nama : '') + ' · ' + (this.S.APP_NAMA || ''))), M, this.H - 20);
        d.text('Halaman ' + i + ' dari ' + n, this.W - M, this.H - 20, { align: 'right' });
      }
      d.save(namaFile(nama) + '.pdf');
    }
  };
  async function siapPdf() { if (!bolehUnduh()) return false; await muat(CDN.jspdf); await muat(CDN.autotable); return true; }
  async function logoKop(dk) { var url = dk ? (dk.kop || {}).logo : (Store.S.LOGO_URL || 'assets/logo-yb.png'); if (!url) return null; var d = await dataGambar(url); return d && /^data:image\/(png|jpe?g)/.test(d) ? d : (d ? await keRaster(d) : null); }

  /** Rekap per bulan: bagian YUKBANYUWANGI & SUNRISE BOAT, tiap bagian satu tabel; antar tab 1 baris kosong; 1 baris TOTAL per bagian. data = HT.dataRekapSheet(). */
  async function laporanRekap(data, label, judulPeriode) {
    if (!(await siapPdf())) return; var dk = HT.dokSetelan(Store.S, 'rekap');
    var p = new Pdf({ judul: dk.judul || 'Rekapitulasi Trip', sub: 'Rekapitulasi ' + judulPeriode, dok: dk, lanskap: dk.lanskap, logo: dk.tampilKop ? await logoKop(dk) : null });
    var adaDraft = false, adaMan = false, adaRugi = false;
    (data.bagian || []).forEach(function (bg, bi) {
      var b = bg.bagian, L = label[b].L, kol = bg.kolom && bg.kolom.length ? bg.kolom : label[b].kolom, semua = [];
      bg.grup.forEach(function (g) { semua = semua.concat(g.rk || []); });
      if (!semua.length) return;
      p.cukup(130); p.bagian(L.JUDUL, dk.meta === 'TIDAK' ? '' : semua.length + ' baris · ' + bg.grup.filter(function (g) { return (g.rk || []).length; }).map(function (g) { return g.tab; }).join(', '));
      var head = [[{ content: L.NO, rowSpan: 2 }, { content: L.KODE, rowSpan: 2 }, { content: L.QTY, rowSpan: 2 }, { content: L.PIC, rowSpan: 2 }, { content: L.PRICE, rowSpan: 2 }, { content: L.PENJUALAN, rowSpan: 2 }].concat(L.HPP ? [{ content: L.HPP, colSpan: kol.length }] : kol.map(function (k) { return { content: k.l, rowSpan: 2 }; })).concat([{ content: L.PENGELUARAN, rowSpan: 2 }, { content: L.LABA, rowSpan: 2 }, L.MARGIN_A, L.RATAAN_A]),
        (L.HPP ? kol.map(function (k) { return k.l; }) : []).concat([L.MARGIN_B, L.RATAAN_B])].map(function (r) { return r.map(function (c) { return typeof c === 'object' ? Object.assign({}, c, { content: aman(c.content) }) : aman(c); }); });
      var body = [], no = 0, nKol = 10 + kol.length, pertama = true;
      bg.grup.forEach(function (g) {
        if (!(g.rk || []).length) return;
        if (!pertama) { var kosong = []; for (var z = 0; z < nKol; z++) kosong.push(''); kosong.__kosong = true; body.push(kosong); }
        pertama = false;
        g.rk.forEach(function (r) {
          no++; if (!r.kunci) adaDraft = true;
          var man = []; kol.forEach(function (k, j) { if (r.manual && r.manual[k.k] != null) man.push(6 + j); });
          var a = [String(no), r.kode + (r.kunci ? '' : '  (draft)'), String(r.qty), b === 'SB' ? (r.kapal || r.pic) : r.pic, r.price ? U.ribuan(r.price) : '', U.ribuan(r.penjualan)].concat(kol.map(function (k) { return r.kol[k.k] ? U.ribuan(r.kol[k.k]) : ''; })).concat([U.ribuan(r.pengeluaran), U.ribuan(r.laba), U.ribuan(r.laba), (Math.round(r.margin * 10000) / 100).toFixed(2).replace('.', ',') + '%']);
          if (r.rugi) adaRugi = true; if (r.rugi && dk.warnaRugi !== 'TIDAK') a.__alert = true; if (man.length && dk.warnaManual !== 'TIDAK') { a.__man = man; adaMan = true; } body.push(a);
        });
      });
      var t = HT.totalRekap(semua), tk = {}; semua.forEach(function (r) { kol.forEach(function (k) { tk[k.k] = (tk[k.k] || 0) + (r.kol[k.k] || 0); }); });
      var tot = ['', 'TOTAL', String(t.pax), '', '', U.ribuan(t.penjualan)].concat(kol.map(function (k) { return tk[k.k] ? U.ribuan(tk[k.k]) : ''; })).concat([U.ribuan(t.pengeluaran), U.ribuan(t.laba), U.ribuan(t.laba), (Math.round(t.margin * 10000) / 100).toFixed(2).replace('.', ',') + '%']);
      tot.__total = true; body.push(tot);
      var nK = kol.length, w = [16, nK > 10 ? Math.max(56, 92 - (nK - 10) * 12) : 92, 20, 30, 40, 50]; kol.forEach(function () { w.push(39); }); w.push(50, 48, 48, 32);
      var jml = w.reduce(function (x, y2) { return x + y2; }, 0), kk = p.L / jml;
      p.tabel(w.map(function (x, i) { return { judul: '', w: x * kk, kanan: i > 3 && i !== 1, tengah: i === 0 || i === 2 }; }), body, null, { head: head, kecil: true, mini: nK > 11 ? 5.8 : 6.4 });
    });
    if (dk.catatan !== 'TIDAK') p.teks('Catatan', (adaDraft ? 'Baris "(draft)" belum difinalisasi. ' : '') + (adaMan ? 'Sel berwarna kuning = HPP diisi manual. ' : '') + (dk.warnaRugi !== 'TIDAK' && adaRugi ? 'Baris merah = laba kotor minus. ' : '') + 'Laporan keuangan hanya memakai rekap yang sudah final. TWS tidak termasuk rekap.');
    p.selesai('Rekapitulasi ' + judulPeriode);
  }
  // ---------------------------------------------------------------- Laporan Penjualan & Laba Rugi (Kanvas → pratinjau = PDF)
  function rpLap(v) { v = Math.round(Number(v) || 0); return v < 0 ? '(Rp ' + U.ribuan(-v) + ')' : 'Rp ' + U.ribuan(v); }
  /** Kop gaya invoice di Kanvas. Mengembalikan y setelah kop. */
  async function kopKanvas(k, dk, X0, X1, y) {
    var kp = dk.kop || {}, warna = dk.warna || '#0076A8', sk = dk.skala || 1;
    if (!dk.tampilKop) return y;
    var logo = kp.logo ? await dataGambar(kp.logo) : null, uk = await ukuranGambar(logo), tengah = kp.posisi === 'tengah', kanan = kp.posisi === 'kanan';
    var lgW = 0;
    if (logo) { var lg = pas(uk, 46, 46); lgW = 46; var lx = tengah ? (X0 + X1) / 2 - lg.w / 2 : kanan ? X1 - lg.w : X0 + (46 - lg.w) / 2; k.gambar(logo, lx, y + (46 - lg.h) / 2, lg.w, lg.h); }
    var tx = tengah ? (X0 + X1) / 2 : kanan ? X1 - (lgW ? lgW + 10 : 0) : X0 + (lgW ? lgW + 10 : 0), al = tengah ? 'tengah' : kanan ? 'kanan' : 'kiri', ty = tengah ? y + (lgW ? 58 : 8) : y + 10;
    k.teks(kp.nama || '', tx, ty, { uk: 10.5 * sk, tebal: true, rata: al });
    if (kp.merek) { ty += 12 * sk; k.teks(kp.merek, tx, ty, { uk: 9 * sk, tebal: true, miring: true, warna: warna, rata: al }); }
    if (kp.alamat) { ty += 11 * sk; k.teks(kp.alamat, tx, ty, { uk: 7.8 * sk, rata: al }); }
    var kt = [kp.telp ? 'Phone : ' + kp.telp : '', kp.web ? 'Website: ' + kp.web : '', kp.email].filter(Boolean).join('   ');
    if (kt) { ty += 10.5 * sk; k.teks(kt, tx, ty, { uk: 7.8 * sk, rata: al }); }
    var yb = Math.max(ty + 8, y + (tengah ? 0 : 50));
    if (kp.garis !== false) { k.garis(X0, yb, X1, yb, { warna: warna, tebal: 1.6 }); k.garis(X0, yb + 2.4, X1, yb + 2.4, { warna: warna, tebal: .5 }); }
    return yb + 18;
  }
  /** list = [HT.barisLaporan(...)] → satu Kanvas, tiap laporan mulai di halaman baru. */
  async function tataLaporanKeuangan(list) {
    var dk0 = list[0].dok, uk0 = dk0.ukuran || [595.28, 841.89], W = uk0[0], H = uk0[1], k = new Kanvas(W, H);
    for (var li = 0; li < list.length; li++) {
      var lap = list[li], dk = lap.dok, sk = dk.skala || 1, warna = dk.warna || '#0076A8', X0 = 56, X1 = W - 56, CA = X1 - 128, rh = 17.5 * sk, BAWAH = H - 60;
      if (li) k.halamanBaru();
      var y = await kopKanvas(k, dk, X0, X1, 40);
      if (lap.unit) { k.teks(lap.unit, W / 2, y, { uk: 11.5 * sk, tebal: true, warna: warna, rata: 'tengah' }); y += 16 * sk; }
      k.teks(lap.judul, W / 2, y, { uk: 14 * sk, tebal: true, rata: 'tengah' }); y += 14 * sk;
      k.teks(lap.sub, W / 2, y, { uk: 9.5 * sk, rata: 'tengah', warna: '#444444' }); y += 26 * sk;
      lap.baris.forEach(function (b) {
        if (y + rh > BAWAH) { k.halamanBaru(); y = 60; }
        var by = y + rh * 0.68, ind = b.t === 'i' || b.t === 'sub' ? 18 : 0;
        if (b.t === 'hl') k.kotak(X0 - 6, y + 1, X1 - X0 + 12, rh, { isi: '#EAF4F9' });
        if (b.t === 'h') by += 2 * sk;
        var tebal = b.t === 'h' || b.t === 'hl' || b.t === 'tot', lbl = b.t === 'sub' ? b.l : b.l;
        k.teks(lbl, X0 + ind + (b.t === 'sub' ? 120 : 0), by, { uk: (b.t === 'h' ? 10 : 9.5) * sk, tebal: tebal || b.t === 'sub', warna: b.t === 'h' ? '#111111' : '#000000' });
        if (b.a != null) k.teks(rpLap(b.a), CA - 14, by, { uk: 9.5 * sk, rata: 'kanan', warna: b.a < 0 ? '#B8202B' : '#000000' });
        if (b.b != null) {
          if (b.t === 'sub' || b.t === 'tot') k.garis(CA + 6, y + 2, X1, y + 2, { tebal: .7 });
          k.teks(rpLap(b.b), X1, by, { uk: 9.5 * sk, tebal: tebal || b.t === 'sub', rata: 'kanan', warna: b.b < 0 ? '#B8202B' : '#000000' });
          if (b.t === 'tot') { k.garis(CA + 6, y + rh + 1, X1, y + rh + 1, { tebal: .6 }); k.garis(CA + 6, y + rh + 3, X1, y + rh + 3, { tebal: .6 }); }
        }
        y += rh + (b.t === 'h' ? 2 : 0) + (b.t === 'sub' || b.t === 'hl' || b.t === 'tot' ? 4 : 0);
      });
      if (lap.ttd) {
        if (y + 130 > BAWAH) { k.halamanBaru(); y = 60; }
        y += 26; k.teks(lap.ttd.kota + ', ' + lap.ttd.tanggal, X1, y, { uk: 9.5 * sk, rata: 'kanan' });
        y += 20; var cx1 = X0 + (X1 - X0) * 0.22, cx2 = X0 + (X1 - X0) * 0.78;
        k.teks(lap.ttd.diketahui, (X0 + X1) / 2, y, { uk: 9.5 * sk, tebal: true, rata: 'tengah' });
        y += 16; k.teks(lap.ttd.kiri.jab, cx1, y, { uk: 9.5 * sk, tebal: true, rata: 'tengah' }); k.teks(lap.ttd.kanan.jab, cx2, y, { uk: 9.5 * sk, tebal: true, rata: 'tengah' });
        y += 62;
        [[cx1, lap.ttd.kiri.nama], [cx2, lap.ttd.kanan.nama]].forEach(function (x) { var nm = x[1] || ''; k.teks(nm || ' ', x[0], y, { uk: 9.5 * sk, tebal: true, rata: 'tengah' }); var lw = Math.max(110, lebarTeks(nm, 9.5 * sk, true) + 10); k.garis(x[0] - lw / 2, y + 3, x[0] + lw / 2, y + 3, { tebal: .6 }); });
      }
      if (lap.catatan) k.teks(lap.catatan, X0, H - 46, { uk: 7 * sk, miring: true, warna: '#666666' });
      if (dk.kaki) k.teks(dk.kaki, W / 2, H - 30, { uk: 7 * sk, rata: 'tengah', warna: '#555555' });
    }
    return k;
  }
  async function laporanKeuangan(list, nama) {
    if (!bolehUnduh()) return; var selesai = UI.proses('Membuat PDF laporan');
    try { var k = await tataLaporanKeuangan(list), d = await pdfDari(k); d.save(namaFile(nama || 'Laporan Keuangan') + '.pdf'); selesai(true, 'PDF diunduh'); }
    catch (e) { selesai(false); UI.toast(e.message, 'err'); }
  }
  async function laporanReport(r) {
    if (!(await siapPdf())) return; var dk = HT.dokSetelan(Store.S, 'report'), p = new Pdf({ judul: dk.judul || 'Report & Analitik', sub: r.label, dok: dk, logo: dk.tampilKop ? await logoKop(dk) : null });
    p.kpi([{ label: 'Pax' + (r.jenis && r.jenis !== 'bulan' ? ' periode ini' : ' bulan ini'), nilai: String(r.pax.total) }, { label: 'Pemesanan masuk', nilai: String(r.frekuensi.total) }, { label: 'Trip berangkat', nilai: String(r.pax.trip) }, { label: 'Penjualan', nilai: U.rpRingkas(r.pax.penjualan) }]);
    function tb(judul, rows, k1) { if (!rows.length) return; p.bagian(judul); p.tabel([{ judul: k1 }, { judul: 'Pemesanan', w: 80, tengah: true }, { judul: 'Pax', w: 60, tengah: true }], rows.map(function (x) { return [x.label, String(x.n), String(x.pax)]; })); }
    tb('Top 10 kota asal tamu', r.kota, 'Kota'); tb('Sumber info', r.sumber, 'Sumber'); tb('Durasi paket terlaris', r.durasi, 'Durasi'); tb('Paket Open Trip paling banyak dipesan', r.paket, 'Paket');
    if (r.margin) {
      var M = r.margin, pc = function (x) { return (Math.round(x * 1000) / 10).toString().replace('.', ',') + '%'; };
      p.bagian('Margin YUKBANYUWANGI vs SUNRISE BOAT', M.periode.label + (M.draft ? ' · termasuk estimasi draft' : ' · rekap final'));
      p.tabel([{ judul: 'Unit' }, { judul: 'Baris trip', w: 60, tengah: true }, { judul: 'Pax', w: 50, tengah: true }, { judul: 'Penjualan', kanan: true }, { judul: 'Pengeluaran', kanan: true }, { judul: 'Laba kotor', kanan: true }, { judul: 'Margin', w: 56, kanan: true }],
        M.bagian.map(function (x) { return [x.judul, String(x.n), String(x.pax), U.ribuan(x.penjualan), U.ribuan(x.pengeluaran), U.ribuan(x.laba), pc(x.margin)]; }), ['Total', String(M.total.n), String(M.total.pax), U.ribuan(M.total.penjualan), U.ribuan(M.total.pengeluaran), U.ribuan(M.total.laba), pc(M.total.margin)]);
      p.bagian('Margin per kategori (sheet)');
      p.tabel([{ judul: 'Kategori' }, { judul: 'Unit', w: 50, tengah: true }, { judul: 'Baris', w: 46, tengah: true }, { judul: 'Penjualan', kanan: true }, { judul: 'Laba kotor', kanan: true }, { judul: 'Margin', w: 56, kanan: true }],
        M.perTab.map(function (x) { return [x.tab, x.bagian, String(x.n), U.ribuan(x.penjualan), U.ribuan(x.laba), pc(x.margin)]; }));
      p.bagian('Margin per bulan · ' + (M.deretLabel || M.tahun));
      p.tabel([{ judul: 'Bulan' }].concat(M.perTab.map(function (t) { return { judul: t.tab, kanan: true }; })).concat([{ judul: 'YB', kanan: true }, { judul: 'SB', kanan: true }, { judul: 'Total', kanan: true }]),
        M.bulan.map(function (x) { return [U.labelBulan(x.bulan)].concat(M.perTab.map(function (t) { var v = x.tab[t.tab]; return v && v.n ? U.ribuan(v.laba) : '-'; })).concat([x.YB.n ? U.ribuan(x.YB.laba) : '-', x.SB.n ? U.ribuan(x.SB.laba) : '-', x.total.n ? U.ribuan(x.total.laba) : '-']); }), null, { kecil: true });
      p.bagian('Pemesanan per kategori', M.pemesanan + ' pemesanan · ' + M.paxPesan + ' pax');
      p.tabel([{ judul: 'Kategori' }, { judul: 'Pemesanan', w: 70, tengah: true }, { judul: 'Pax', w: 50, tengah: true }, { judul: 'Nilai penjualan', kanan: true }, { judul: 'Ikut margin', w: 70, tengah: true }], M.kategori.map(function (x) { return [x.tab, String(x.n), String(x.pax), U.ribuan(x.total), x.rekap ? 'Ya' : 'Tidak (operasional)']; }));
      p.bagian('Pemesan terbanyak', M.pelangganJumlah + ' pelanggan · ' + M.repeat + ' repeat order');
      p.tabel([{ judul: 'Pelanggan' }, { judul: 'No HP', w: 90 }, { judul: 'Pemesanan', w: 60, tengah: true }, { judul: 'Pax', w: 40, tengah: true }, { judul: 'Nilai', w: 80, kanan: true }, { judul: 'Kategori' }], M.pelanggan.map(function (x) { return [x.label, x.hp || '-', String(x.n), String(x.pax), U.ribuan(x.total), x.kategori.join(', ')]; }));
      p.bagian('CS / PIC dengan pemesanan terbanyak');
      p.tabel([{ judul: 'CS (PIC)' }, { judul: 'Pemesanan', w: 70, tengah: true }, { judul: 'Pax', w: 50, tengah: true }, { judul: 'Nilai', w: 100, kanan: true }, { judul: 'Kategori' }], M.cs.map(function (x) { return [x.label, String(x.n), String(x.pax), U.ribuan(x.total), x.kategori.join(', ')]; }));
    }
    p.bagian(!r.jenis || r.jenis === 'bulan' ? 'Tren 12 bulan' : 'Per bulan · ' + r.label); p.tabel([{ judul: 'Bulan' }, { judul: 'Trip', w: 60, tengah: true }, { judul: 'Pax', w: 60, tengah: true }, { judul: 'Pemesanan masuk', w: 100, tengah: true }, { judul: 'Penjualan', w: 110, kanan: true }], r.tren.map(function (x) { return [U.labelBulan(x.bulan), String(x.trip), String(x.pax), String(x.pesan), U.ribuan(x.penjualan)]; }));
    p.selesai('Report ' + r.label);
  }

  // ================================================================ EXCEL
  async function excel(nama, sheets) {
    if (!bolehUnduh()) return; await muat(CDN.xlsx);
    var wb = XLSX.utils.book_new();
    sheets.forEach(function (s) { var ws = XLSX.utils.aoa_to_sheet(s.rows); ws['!cols'] = (s.lebar || s.rows[0].map(function () { return 18; })).map(function (w) { return { wch: w }; }); XLSX.utils.book_append_sheet(wb, ws, s.nama.slice(0, 31)); });
    XLSX.writeFile(wb, namaFile(nama) + '.xlsx');
  }
  var WARNA_X = { kO: 'FFFABF8F', kP: 'FFF9CB9C', kH: 'FF76933C', kG: 'FF70AD47', kK: 'FFFFFF00', kM: 'FFFF0000', kW: 'FFFFFFFF', uangH: 'FF76933C', total: 'FFD9D9D9', totalUang: 'FFD9D9D9', totalPersen: 'FFD9D9D9' };
  /** Excel rekap mengikuti template Dummy Rekapitulasi (sama dengan yang ditulis ke Google Sheet): judul + satu tabel per tab. bulanData: [HT.dataRekapSheet()] */
  async function excelRekap(nama, bulanData, label) {
    if (!bolehUnduh()) return; await muat(CDN.exceljs);
    var wb = new window.ExcelJS.Workbook(); wb.creator = Store.S.APP_NAMA || 'YukBanyuwangi';
    bulanData.forEach(function (b) {
      var ws = wb.addWorksheet(String(b.label).slice(0, 31)), t = HT.tataRekap(b, label);
      t.lebar.forEach(function (w, i) { ws.getColumn(i + 1).width = w; });
      t.sel.forEach(function (s) {
        var c = ws.getCell(s.r + 1, s.c + 1);
        c.value = s.f ? { formula: s.f.replace(/^=/, ''), result: s.v } : (s.v === '' ? null : s.v);
        c.font = { name: 'Calibri', size: s.g === 'judul' ? 28 : s.g === 'sub' ? 14 : 11, bold: /^k[A-Z]|judul|^sub$|^total/.test(s.g), italic: s.g === 'kosong', color: s.g === 'kosong' ? { argb: 'FF8A9AA5' } : undefined };
        if (WARNA_X[s.g]) c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: WARNA_X[s.g] } };
        if (/^(uang|uangH|totalUang)$/.test(s.g)) c.numFmt = '#,##0'; if (/^(persen|totalPersen)$/.test(s.g)) c.numFmt = '0.00%';
        c.alignment = { vertical: 'middle', horizontal: /^k[A-Z]|^no$|angka|ersen/.test(s.g) || (s.g === 'total' && s.c === 2) ? 'center' : (/^(uang|uangH|totalUang)$/.test(s.g) ? 'right' : 'left'), wrapText: /^k[A-Z]/.test(s.g) };
      });
      t.blok.forEach(function (bk) { for (var r = bk[0]; r <= bk[1]; r++) for (var c2 = 0; c2 < (bk[2] || t.kolom); c2++) ws.getCell(r + 1, c2 + 1).border = { top: { style: 'thin' }, left: { style: 'thin' }, bottom: { style: 'thin' }, right: { style: 'thin' } }; });
      t.gabung.forEach(function (m) { ws.mergeCells(m[0] + 1, m[1] + 1, m[2] + 1, m[3] + 1); });
    });
    var buf = await wb.xlsx.writeBuffer();
    unduhBlob(new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), namaFile(nama) + '.xlsx');
  }

  window.Dok = { muat: muat, CDN: CDN, bolehUnduh: bolehUnduh, qrSvg: qrSvg, verifUrl: verifUrl, dataGambar: dataGambar, Kanvas: Kanvas, svgDari: svgDari, pdfDari: pdfDari, pdfBase64: pdfBase64,
    tataInvoice: tataInvoice, tataManifest: tataManifest, pratinjauKanvas: pratinjauKanvas, penampil: penampil, panelHalaman: panelHalaman, laporanRekap: laporanRekap, laporanReport: laporanReport,
    tataLaporanKeuangan: tataLaporanKeuangan, laporanKeuangan: laporanKeuangan, kopKanvas: kopKanvas, Pdf: Pdf, siapPdf: siapPdf, logoKop: logoKop, excel: excel, excelRekap: excelRekap, namaFile: namaFile, unduhBlob: unduhBlob };
})();
