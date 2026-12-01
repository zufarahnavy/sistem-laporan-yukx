/* =====================================================================
   YukBanyuwangi — ui.js : komponen UI (toast, modal/bottom-sheet, drawer, popover,
   konfirmasi, form, tabel→kartu, stat, count-up, unggah gambar) + animasi proses
   bermotif garis kontur (garis atas, pil proses, langkah, kerangka muat)
   ===================================================================== */
(function () {
  'use strict';
  var C = window.Core, esc = C.esc, ic = C.ic, F = C.F, U = C.U;
  var lapisan = [];

  function el(html) { var t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; }

  // ---------------------------------------------------------------- toast
  function toast(msg, tone, ms) {
    if (!msg) return; tone = tone || 'ok';
    var box = document.getElementById('toasts');
    var ikon = { ok: 'circle-check', err: 'circle-alert', warn: 'triangle-alert', info: 'info' }[tone] || 'info';
    var t = el('<div class="toast ' + tone + '" role="status">' + ic(ikon, 20) + '<div>' + esc(msg) + '</div></div>');
    box.appendChild(t);
    while (box.children.length > 3) box.removeChild(box.firstChild);
    setTimeout(function () { t.classList.add('out'); setTimeout(function () { t.remove(); }, 260); }, ms || (tone === 'err' ? 5200 : 3200));
  }

  // ---------------------------------------------------------------- lapisan (modal/drawer)
  function scrim(onClick) { var s = el('<div class="scrim"></div>'); document.body.appendChild(s); requestAnimationFrame(function () { s.classList.add('show'); }); s.addEventListener('click', onClick); return s; }
  function kunciScroll(on) { document.documentElement.style.overflow = on ? 'hidden' : ''; }
  function fokusPertama(box) { var f = box.querySelector('[autofocus],input:not([type=hidden]):not([disabled]),select,textarea,button.btn--primary'); if (f && window.innerWidth > 720) setTimeout(function () { f.focus({ preventScroll: true }); }, 60); }

  function modal(o) {
    var prevFocus = document.activeElement;
    var aksi = (o.aksi || []).map(function (a, i) { return '<button type="button" class="btn ' + (a.kelas || 'btn--ghost') + '" data-i="' + i + '">' + (a.ikon ? ic(a.ikon, 18) : '') + '<span>' + esc(a.label) + '</span></button>'; }).join('');
    var m = el('<div class="modal modal--' + (o.ukuran || 'md') + '" role="dialog" aria-modal="true" aria-label="' + esc(o.judul) + '"><div class="grabber"></div>' +
      '<div class="modal__head"><div class="grow"><h2>' + esc(o.judul) + '</h2>' + (o.sub ? '<p>' + o.sub + '</p>' : '') + '</div><button class="icon-btn" data-tutup aria-label="Tutup">' + ic('x') + '</button></div>' +
      '<div class="modal__body">' + (o.isi || '') + '</div>' + (aksi ? '<div class="modal__foot">' + aksi + '</div>' : '') + '</div>');
    var h = { el: m, body: m.querySelector('.modal__body'), tutup: tutup, ditutup: false };
    var s = scrim(function () { if (!o.wajib) tutup(); });
    document.body.appendChild(m); kunciScroll(true);
    requestAnimationFrame(function () { m.classList.add('show'); });
    m.querySelector('[data-tutup]').onclick = tutup;
    m.querySelectorAll('.modal__foot [data-i]').forEach(function (b) {
      b.onclick = async function () { var a = o.aksi[+b.dataset.i]; if (a.klik) { var r = await a.klik(h, b); if (r === false) return; } if (a.tutup !== false) tutup(); };
    });
    // geser turun untuk menutup (bottom sheet ponsel)
    var gr = m.querySelector('.grabber'), y0 = null;
    gr.addEventListener('touchstart', function (e) { y0 = e.touches[0].clientY; }, { passive: true });
    gr.addEventListener('touchmove', function (e) { if (y0 == null) return; var dy = Math.max(0, e.touches[0].clientY - y0); m.style.transform = 'translateY(' + dy + 'px)'; }, { passive: true });
    gr.addEventListener('touchend', function (e) { var dy = parseFloat((m.style.transform.match(/\d+/) || [0])[0]); m.style.transform = ''; if (dy > 90) tutup(); y0 = null; });
    function tutup() {
      if (h.ditutup) return; h.ditutup = true;
      m.classList.remove('show'); s.classList.remove('show');
      setTimeout(function () { m.remove(); s.remove(); }, 300);
      lapisan = lapisan.filter(function (x) { return x !== h; }); if (!lapisan.length) kunciScroll(false);
      if (o.onTutup) o.onTutup(); if (prevFocus && prevFocus.focus) prevFocus.focus({ preventScroll: true });
    }
    lapisan.push(h);
    if (o.onBuka) o.onBuka(h);
    fokusPertama(m);
    return h;
  }

  /** Panel kanan (bawaan) atau o.tengah = pop-up lebar di tengah layar (layar penuh di ponsel).
   *  o.sebelumTutup() → true/false/Promise: dipanggil saat ditutup lewat tombol ×, Esc, atau klik di luar (mis. tanya bila ada isian belum disimpan). */
  function drawer(o) {
    var d = el('<aside class="drawer' + (o.tengah ? ' drawer--tengah' + (o.lebar ? ' drawer--' + o.lebar : '') : '') + '" role="dialog" aria-modal="true"' + (o.label ? ' aria-label="' + esc(o.label) + '"' : '') + '><div class="drawer__head">' + (o.kepala || '') + '</div><div class="drawer__body">' + (o.isi || '') + '</div>' + (o.kaki ? '<div class="drawer__foot">' + o.kaki + '</div>' : '') + '</aside>');
    var h = { el: d, tutup: minta, paksa: tutup, ditutup: false }, bertanya = false;
    var s = scrim(minta); document.body.appendChild(d); kunciScroll(true);
    requestAnimationFrame(function () { d.classList.add('show'); });
    function tutup() { if (h.ditutup) return; h.ditutup = true; d.classList.remove('show'); s.classList.remove('show'); setTimeout(function () { d.remove(); s.remove(); }, 350); lapisan = lapisan.filter(function (x) { return x !== h; }); if (!lapisan.length) kunciScroll(false); if (o.onTutup) o.onTutup(); }
    function minta() {
      if (h.ditutup || bertanya) return; if (!o.sebelumTutup) { tutup(); return; }
      bertanya = true; Promise.resolve(o.sebelumTutup()).then(function (ok) { bertanya = false; if (ok) tutup(); }, function () { bertanya = false; });
    }
    d.addEventListener('click', function (e) { if (e.target.closest('[data-tutup]')) minta(); });
    lapisan.push(h); if (o.onBuka) o.onBuka(h);
    if (o.tengah) { d.setAttribute('tabindex', '-1'); setTimeout(function () { if (!d.contains(document.activeElement)) d.focus({ preventScroll: true }); }, 60); }
    return h;
  }
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && lapisan.length) { lapisan[lapisan.length - 1].tutup(); } });
  function tutupSemua() { lapisan.slice().forEach(function (h) { (h.paksa || h.tutup)(); }); }

  function konfirmasi(o) {
    return new Promise(function (res) {
      var isi = '<p class="muted" style="margin-bottom:12px">' + (o.teks || '') + '</p>' + (o.input ? '<div class="field"><label>' + esc(o.input.label) + (o.input.wajib ? ' <span class="req">*</span>' : '') + '</label>' + (o.input.area ? '<textarea class="textarea" id="kf-in" placeholder="' + esc(o.input.placeholder || '') + '"></textarea>' : '<input class="input" id="kf-in" placeholder="' + esc(o.input.placeholder || '') + '" value="' + esc(o.input.nilai || '') + '">') + '<div class="err" id="kf-err"></div></div>' : '');
      var selesai = false;
      modal({ judul: o.judul, isi: isi, ukuran: 'sm', onTutup: function () { if (!selesai) res(false); },
        aksi: [{ label: o.batal || 'Batal', kelas: 'btn--ghost' }, { label: o.ok || 'Ya, lanjutkan', kelas: o.bahaya ? 'btn--danger' : 'btn--primary', ikon: o.ikon, klik: function (h) {
          var v = true; if (o.input) { v = h.el.querySelector('#kf-in').value.trim(); if (o.input.wajib && !v) { h.el.querySelector('#kf-err').textContent = 'Wajib diisi.'; h.el.querySelector('#kf-in').classList.add('is-err'); return false; } }
          selesai = true; res(v);
        } }] });
    });
  }

  function popover(anchor, html, onClick) {
    tutupPopover();
    var p = el('<div class="popover">' + html + '</div>'); document.body.appendChild(p);
    var r = anchor.getBoundingClientRect(), w = p.offsetWidth;
    var left = Math.min(Math.max(12, r.right - w), window.innerWidth - w - 12), top = r.bottom + 8;
    if (top + p.offsetHeight > window.innerHeight - 12) top = Math.max(12, r.top - p.offsetHeight - 8);
    p.style.left = left + 'px'; p.style.top = top + 'px';
    requestAnimationFrame(function () { p.classList.add('show'); });
    p.addEventListener('click', function (e) { if (onClick) onClick(e, p); });
    setTimeout(function () { document.addEventListener('click', luar, true); }, 0);
    function luar(e) { if (!p.contains(e.target)) { tutupPopover(); } }
    UI._pop = { el: p, luar: luar };
    return p;
  }
  function tutupPopover() { if (UI._pop) { var p = UI._pop; document.removeEventListener('click', p.luar, true); p.el.classList.remove('show'); setTimeout(function () { p.el.remove(); }, 200); UI._pop = null; } }

  // ---------------------------------------------------------------- form
  function rupiahKetik(inp) {
    inp.addEventListener('input', function () { var n = inp.value.replace(/[^0-9]/g, ''); inp.value = n ? Number(n).toLocaleString('id-ID') : ''; inp.dispatchEvent(new Event('rupiah')); });
  }
  function form(fields, v) {
    v = v || {};
    return '<div class="form">' + fields.map(function (f) {
      if (f.html) return '<div class="field ' + (f.full ? 'field--full' : '') + '">' + f.html + '</div>';
      var val = v[f.name] != null ? v[f.name] : (f.nilai != null ? f.nilai : ''), id = 'f-' + f.name, inp;
      var attrs = ' id="' + id + '" name="' + f.name + '"' + (f.wajib ? ' required' : '') + (f.ph ? ' placeholder="' + esc(f.ph) + '"' : '') + (f.disabled ? ' disabled' : '') + (f.attr || '');
      if (f.type === 'select') inp = '<select class="select"' + attrs + '>' + (f.kosong ? '<option value="">' + esc(f.kosong) + '</option>' : '') + (f.opsi || []).map(function (o) {
        if (o.grup) return '<optgroup label="' + esc(o.grup) + '">' + o.opsi.map(function (x) { return '<option value="' + esc(x.v) + '"' + (String(x.v) === String(val) ? ' selected' : '') + '>' + esc(x.l) + '</option>'; }).join('') + '</optgroup>';
        var ov = typeof o === 'object' ? o.v : o, ol = typeof o === 'object' ? o.l : o; return '<option value="' + esc(ov) + '"' + (String(ov) === String(val) ? ' selected' : '') + '>' + esc(ol) + '</option>'; }).join('') + '</select>';
      else if (f.type === 'textarea') inp = '<textarea class="textarea" rows="' + (f.rows || 3) + '"' + attrs + '>' + esc(val) + '</textarea>';
      else if (f.type === 'rupiah') inp = '<div class="input-group"><span class="addon">Rp</span><input class="input num" inputmode="numeric" data-rupiah' + attrs + ' value="' + (val !== '' ? Number(val).toLocaleString('id-ID') : '') + '"></div>';
      else if (f.type === 'switch') inp = '<label class="switch"><input type="checkbox"' + attrs + (val === true || val === 'YA' ? ' checked' : '') + '><span class="track"></span><span>' + esc(f.teks || '') + '</span></label>';
      else inp = (f.ikon ? '<div class="input-ic">' + ic(f.ikon, 18) : '') + '<input class="input" type="' + (f.type || 'text') + '"' + attrs + ' value="' + esc(val) + '"' + (f.type === 'tel' ? ' inputmode="tel"' : '') + '>' + (f.ikon ? '</div>' : '');
      return '<div class="field ' + (f.full ? 'field--full' : '') + '"><label for="' + id + '"><span>' + esc(f.label) + (f.wajib ? ' <span class="req">*</span>' : '') + '</span>' + (f.labelKanan || '') + '</label>' + inp + (f.help ? '<div class="help">' + f.help + '</div>' : '') + '<div class="err" data-err="' + f.name + '"></div></div>';
    }).join('') + '</div>';
  }
  function siapkanForm(root) { root.querySelectorAll('[data-rupiah]').forEach(rupiahKetik); }
  function bacaForm(root) {
    var o = {};
    root.querySelectorAll('[name]').forEach(function (i) {
      if (i.type === 'checkbox') o[i.name] = i.checked;
      else if (i.hasAttribute('data-rupiah')) o[i.name] = Number(String(i.value).replace(/[^0-9]/g, '')) || 0;
      else o[i.name] = i.value;
    });
    return o;
  }
  function cekWajib(root) {
    var ok = true;
    root.querySelectorAll('[required]').forEach(function (i) {
      var e = root.querySelector('[data-err="' + i.name + '"]'), kosong = !String(i.value).trim();
      i.classList.toggle('is-err', kosong); if (e) e.textContent = kosong ? 'Wajib diisi.' : '';
      if (kosong && ok) { ok = false; i.focus(); }
    });
    return ok;
  }

  // ---------------------------------------------------------------- tabel & potongan UI
  function tabel(o) {
    if (!o.baris.length) return kosong(o.kosongIkon || 'inbox', o.kosong || 'Belum ada data', o.kosongTeks || '');
    var head = '<thead><tr>' + o.kolom.map(function (k) { return '<th class="' + (k.num ? 'num' : '') + (k.center ? ' center' : '') + '">' + esc(k.label) + '</th>'; }).join('') + '</tr></thead>';
    var body = '<tbody>' + o.baris.map(function (r, i) {
      if (r.__grup) return '<tr class="row-group"><td colspan="' + o.kolom.length + '" data-label="">' + r.__grup + '</td></tr>';
      var kelas = [o.klik ? 'click' : '', o.kelasBaris ? o.kelasBaris(r) || '' : ''].join(' ').trim();
      return '<tr' + (kelas ? ' class="' + kelas + '"' : '') + (o.klik ? ' data-row="' + esc(o.klik(r)) + '" tabindex="0"' : '') + '>' + o.kolom.map(function (k, j) {
        var v = k.render ? k.render(r, i) : esc(r[k.key]); return '<td class="' + (k.num ? 'num' : '') + (k.center ? ' center' : '') + (j === 0 && !o.tanpaMain ? ' main' : '') + (k.cls ? ' ' + k.cls : '') + '" data-label="' + esc(k.mlabel != null ? k.mlabel : k.label) + '">' + v + '</td>';
      }).join('') + '</tr>';
    }).join('') + '</tbody>';
    return '<div class="table-wrap"><table>' + head + body + (o.foot || '') + '</table></div>';
  }
  function kosong(ikon, judul, teks, aksi) { return '<div class="empty fade"><div class="ic-box">' + ic(ikon, 26) + '</div><b>' + esc(judul) + '</b>' + (teks ? '<p>' + teks + '</p>' : '') + (aksi || '') + '</div>'; }
  function avatar(nama, foto, ukuran) {
    var cls = 'avatar ' + (ukuran || '') + ' ' + F.av(nama);
    if (foto) return '<span class="' + cls + '"><img src="' + esc(foto) + '" alt="" width="36" height="36" loading="lazy" onerror="this.parentNode.textContent=\'' + esc(U.inisial(nama)) + '\'"></span>';
    return '<span class="' + cls + '">' + esc(U.inisial(nama)) + '</span>';
  }
  var TONE = { 'Terkunci': 'ok', 'Siap Dicek': 'warn', 'Belum Lunas': 'warn', 'Terbit': 'ok', 'Berubah': 'warn', 'Belum Dibuat': 'neutral', 'Akan Datang': 'info', 'Tanpa Tanggal': 'neutral', 'OK': 'ok', 'Lunas': 'ok', 'Terverifikasi': 'ok', 'Final': 'ok', 'Superadmin': 'solid', 'Admin': 'info', 'Aktif': 'ok', 'Terkirim': 'ok', 'Selesai': 'ok', 'Open': 'info', 'Berjalan': 'solid', 'DP': 'info', 'Booking': 'warn', 'Menunggu': 'warn', 'Menunggu Audit': 'warn', 'Perlu Audit Ulang': 'warn', 'Draft': 'neutral', 'Antri': 'neutral', 'Proses': 'info', 'Digantikan': 'neutral', 'Batal': 'danger', 'Ditolak': 'danger', 'Gagal': 'danger', 'Perlu Revisi': 'danger', 'Dihapus': 'danger', 'Nonaktif': 'neutral', 'Belum Ada Realisasi': 'neutral', 'Jatuh Tempo': 'danger', 'Dihentikan': 'neutral' };
  var IKON_STATUS = { ok: 'circle-check', warn: 'clock', danger: 'circle-x', info: 'circle', neutral: 'circle', solid: 'activity' };
  function badge(teks, tone, ikon) { tone = tone || TONE[teks] || 'info'; return '<span class="badge ' + tone + '">' + (ikon !== false ? ic(ikon || IKON_STATUS[tone] || 'circle', 14) : '') + esc(teks) + '</span>'; }
  function stat(o) {
    return '<div class="card stat lift press ' + (o.hero ? 'stat--hero' : '') + (o.ink ? ' stat--ink' : '') + ' ' + (o.cls || '') + '"' + (o.go ? ' data-go="' + o.go + '" role="link" tabindex="0" style="cursor:pointer"' : '') + '>' +
      '<div class="stat__top"><div class="stat__title"><span class="label">' + esc(o.label) + '</span>' + (o.judul ? '<b>' + esc(o.judul) + '</b>' : '') + '</div>' +
      (o.hero ? '<span class="round-ic">' + ic('arrow-up-right', 20) + '</span>' : (o.ikon ? '<span class="ic-box ' + (o.tone || '') + '">' + ic(o.ikon, 22) + '</span>' : '')) + '</div>' +
      '<div class="stat__val' + (o.valCls ? ' ' + o.valCls : '') + '"' + (o.valTitle ? ' title="' + esc(o.valTitle) + '"' : '') + '>' + o.nilai + '</div>' +
      (o.kaki ? '<div class="stat__foot">' + o.kaki + '</div>' : '') + '</div>';
  }
  function hitung(n, fmt) { return '<span class="count num" data-to="' + n + '" data-fmt="' + (fmt || 'n') + '">' + formatAngka(n, fmt) + '</span>'; }
  function formatAngka(n, fmt) { return fmt === 'rp' ? U.rp(n) : fmt === 'rpS' ? U.rpRingkas(n) : fmt === 'pct' ? F.persen(n) : Math.round(n).toLocaleString('id-ID'); }
  // Angka besar (Rp ratusan juta) tetap utuh: font diperkecil sampai muat, bukan dipotong "…"
  function pasTeks(root) {
    (root || document).querySelectorAll('.stat__val').forEach(function (e) {
      if (e.querySelector('.count[data-jalan]')) return; // sedang animasi hitung naik → ukuran sudah diukur dari nilai akhir
      e.style.fontSize = ''; var w = e.clientWidth, s = e.scrollWidth;
      if (w && s > w + 1) { var f = parseFloat(getComputedStyle(e).fontSize); e.style.fontSize = Math.max(f * 0.6, Math.floor(f * w / s * 0.98)) + 'px'; }
    });
  }
  var _pasT; window.addEventListener('resize', function () { clearTimeout(_pasT); _pasT = setTimeout(function () { pasTeks(document.getElementById('view')); }, 150); });
  function hitungNaik(root) {
    pasTeks(root);
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    (root || document).querySelectorAll('.count[data-to]').forEach(function (e) {
      var to = Number(e.dataset.to), fmt = e.dataset.fmt, t0 = performance.now(), dur = 900;
      if (!to || e.dataset.jalan) return; e.dataset.jalan = '1';
      (function step(t) { var p = Math.min(1, (t - t0) / dur), k = 1 - Math.pow(1 - p, 3); e.textContent = formatAngka(to * k, fmt); if (p < 1 && e.isConnected) requestAnimationFrame(step); else { e.textContent = formatAngka(to, fmt); delete e.dataset.jalan; } })(t0);
    });
  }

  // ---------------------------------------------------------------- unggah gambar (diperkecil di browser)
  function toB64(b) { return new Promise(function (r) { var f = new FileReader(); f.onload = function () { r(f.result.split(',')[1]); }; f.readAsDataURL(b); }); }
  async function perkecil(file, max, type, q) {
    if (file.type === 'image/svg+xml') return { name: file.name, mime: file.type, b64: await toB64(file) };
    var bmp = await createImageBitmap(file), k = Math.min(1, max / Math.max(bmp.width, bmp.height));
    var c = document.createElement('canvas'); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
    c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
    var blob = await new Promise(function (r) { c.toBlob(r, type || 'image/webp', q || 0.85); });
    return { name: file.name.replace(/\.\w+$/, '.webp'), mime: type || 'image/webp', b64: await toB64(blob), w: c.width, h: c.height };
  }
  function pilihGambar(o) {
    o = o || {};
    return new Promise(function (res) {
      var inp = document.createElement('input'); inp.type = 'file'; inp.accept = o.svg ? 'image/png,image/jpeg,image/webp,image/svg+xml' : 'image/png,image/jpeg,image/webp';
      inp.onchange = async function () {
        var f = inp.files[0]; if (!f) return res(null);
        if (!/^image\/(png|jpeg|webp|svg\+xml)$/.test(f.type) || (f.type === 'image/svg+xml' && !o.svg)) { toast('Format tidak didukung. Pakai PNG, JPG' + (o.svg ? ', WebP, atau SVG.' : ', atau WebP.'), 'err'); return res(null); }
        try { var r = await perkecil(f, o.max || 512, o.mime, o.q); if (r.b64.length > 2.8 * 1024 * 1024) { toast('Gambar masih lebih dari 2 MB setelah diperkecil.', 'err'); return res(null); } res(r); }
        catch (e) { toast('Gagal membaca gambar: ' + e.message, 'err'); res(null); }
      };
      inp.click();
    });
  }


  // ---------------------------------------------------------------- animasi proses (motif garis kontur)
  var KONTUR = ['M24 6c9 0 17 7 17 17s-7 19-17 19S6 34 7 23 15 6 24 6Z', 'M24 12c6 0 11 5 11 11s-5 13-11 13-12-6-11-13 5-11 11-11Z', 'M24 18c3 0 5 2 5 5s-2 7-5 7-6-3-5-7 2-5 5-5Z'];
  function putar(ukuran, kelas) {
    return '<svg class="kontur ' + (kelas || '') + '" width="' + (ukuran || 18) + '" height="' + (ukuran || 18) + '" viewBox="0 0 48 48" aria-hidden="true">' + KONTUR.map(function (d, i) { return '<path class="k' + (i + 1) + '" d="' + d + '" pathLength="100"/>'; }).join('') + '</svg>';
  }
  var CENTANG = '<svg class="centang" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.2 4.2L19 7" pathLength="100"/></svg>';
  var SILANG = '<svg class="centang silang" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 7l10 10M17 7 7 17" pathLength="100"/></svg>';
  // Garis tipis di atas layar untuk setiap panggilan server (muncul setelah 140 ms agar yang cepat tidak berkedip)
  var nGaris = 0, tGaris = null;
  function garis() {
    var g = document.getElementById('garis'); if (!g) { g = el('<div id="garis" aria-hidden="true"><i></i></div>'); document.body.appendChild(g); }
    nGaris++; clearTimeout(tGaris); if (nGaris === 1) tGaris = setTimeout(function () { if (nGaris > 0) g.classList.add('on'); }, 140);
    var selesai = false;
    return function () { if (selesai) return; selesai = true; nGaris = Math.max(0, nGaris - 1); if (!nGaris) { clearTimeout(tGaris); g.classList.remove('on'); } };
  }
  // Pil proses di bawah layar untuk setiap tulis data
  var antre = [];
  function proses(label, jenis) {
    var box = document.getElementById('proses'); if (!box) { box = el('<div id="proses" role="status" aria-live="polite"></div>'); document.body.appendChild(box); }
    var it = { label: label, jenis: jenis || '', t0: Date.now(), selesai: false };
    antre.push(it); gambar();
    function gambar() {
      var aktif = antre.filter(function (x) { return !x.selesai; }), top = aktif[aktif.length - 1];
      if (!top) return;
      box.className = 'on'; box.innerHTML = '<span class="proses__ik">' + putar(22) + '</span><span class="proses__t"><b>' + esc(top.label) + '…</b>' + (aktif.length > 1 ? '<small>' + aktif.length + ' proses berjalan</small>' : '<small>Jangan tutup halaman ini</small>') + '</span>';
    }
    return function (ok, teks) {
      if (it.selesai) return; it.selesai = true;
      var sisa = antre.filter(function (x) { return !x.selesai; });
      if (sisa.length) { gambar(); return; }
      var lama = Date.now() - it.t0;
      box.className = 'on ' + (ok ? 'sukses' : 'gagal');
      box.innerHTML = '<span class="proses__ik">' + (ok ? CENTANG : SILANG) + '</span><span class="proses__t"><b>' + esc(teks || (ok ? (it.jenis === 'hapus' ? 'Dihapus' : 'Tersimpan') : 'Belum berhasil')) + '</b><small>' + (ok ? (lama < 1000 ? lama + ' ms' : (lama / 1000).toFixed(1).replace('.', ',') + ' detik') : 'Lihat pesan di atas') + '</small></span>';
      setTimeout(function () { if (antre.every(function (x) { return x.selesai; })) { box.className = 'keluar'; antre = []; } }, ok ? 1100 : 1900);
    };
  }
  // Kabar kecil sinkron (tanpa menutupi kerja pengguna)
  function kilat(teks) {
    var k = document.getElementById('kilat'); if (!k) { k = el('<div id="kilat" role="status" aria-live="polite"></div>'); document.body.appendChild(k); }
    k.innerHTML = putar(14, 'diam') + '<span>' + esc(teks) + '</span>'; k.classList.remove('on'); void k.offsetWidth; k.classList.add('on');
    clearTimeout(k._t); k._t = setTimeout(function () { k.classList.remove('on'); }, 2600);
  }
  /** Proses bertahap (mis. terbitkan manifest): kartu langkah dengan status tiap tahap. */
  function langkah(judul, daftar) {
    var s = scrim(function () { }), box = el('<div class="langkah" role="dialog" aria-modal="true" aria-label="' + esc(judul) + '"><div class="langkah__ik">' + putar(44, 'besar') + '</div><b class="langkah__j">' + esc(judul) + '</b><ol>' +
      daftar.map(function (t) { return '<li data-st="tunggu"><span class="titik"></span><span>' + esc(t) + '</span></li>'; }).join('') + '</ol><p class="langkah__p muted"></p></div>');
    document.body.appendChild(box); kunciScroll(true); requestAnimationFrame(function () { box.classList.add('show'); });
    var li = box.querySelectorAll('li');
    var h = {
      aktif: function (i) { li.forEach(function (x, j) { if (j < i && x.dataset.st !== 'gagal') x.dataset.st = 'ok'; if (j === i) x.dataset.st = 'jalan'; }); },
      ok: function (i) { if (li[i]) li[i].dataset.st = 'ok'; },
      gagal: function (i, pesan) { if (li[i]) li[i].dataset.st = 'gagal'; box.querySelector('.langkah__p').textContent = pesan || ''; box.classList.add('error'); box.querySelector('.langkah__ik').innerHTML = SILANG; },
      lewati: function (i) { if (li[i]) li[i].dataset.st = 'lewat'; },
      tutup: function (ok, pesan) {
        if (ok) { li.forEach(function (x) { if (x.dataset.st === 'jalan' || x.dataset.st === 'tunggu') x.dataset.st = 'ok'; }); box.querySelector('.langkah__ik').innerHTML = CENTANG; box.classList.add('sukses'); if (pesan) box.querySelector('.langkah__p').textContent = pesan; }
        setTimeout(function () { box.classList.remove('show'); s.classList.remove('show'); setTimeout(function () { box.remove(); s.remove(); if (!lapisan.length) kunciScroll(false); }, 280); }, ok ? 900 : 2600);
      }
    };
    return h;
  }
  /** Kerangka muat (shimmer) untuk tabel/kartu saat data sumber belum datang. */
  function kerangka(baris, kolom) {
    var b = []; for (var i = 0; i < (baris || 6); i++) { var c = []; for (var j = 0; j < (kolom || 5); j++) c.push('<span class="sk" style="width:' + (j === 0 ? 70 : 40 + ((i * 7 + j * 13) % 45)) + '%"></span>'); b.push('<div class="kerangka__b">' + c.join('') + '</div>'); }
    return '<div class="kerangka" aria-busy="true" aria-label="Memuat data">' + b.join('') + '</div>';
  }

  // ---------------------------------------------------------------- baris pilihan yang bisa digeser (v2.2.1)
  // Tab, chip, segmen, dan tab sheet: roda mouse & seret mouse menggeser ke samping, bayangan di tepi menandai masih ada isi,
  // tombol ‹ › untuk pembungkus .geser-wrap. Di laptop chip & tab turun baris (CSS) sehingga semua terlihat.
  var GESER = '.chips-scroll,.tabs,.seg,.tab-sheet,.penampil__mini,.rk-contoh > div';
  function perbaruiGeser(e) {
    var max = e.scrollWidth - e.clientWidth, bisa = max > 2, kiri = bisa && e.scrollLeft > 2, kanan = bisa && e.scrollLeft < max - 2;
    e.classList.toggle('geser-kiri', kiri); e.classList.toggle('geser-kanan', kanan);
    var w = e.parentElement; if (w && w.classList.contains('geser-wrap')) { w.classList.toggle('bisa-kiri', kiri); w.classList.toggle('bisa-kanan', kanan); }
  }
  function segarGeser(root) {
    (root || document).querySelectorAll(GESER).forEach(function (e) {
      if (!e._geserAwal) {
        e._geserAwal = 1; var on = e.querySelector('.on,[aria-selected="true"]');
        if (on && !e.scrollLeft && e.scrollWidth - e.clientWidth > 2 && on.offsetLeft + on.offsetWidth > e.clientWidth) e.scrollLeft = Math.max(0, on.offsetLeft - (e.clientWidth - on.offsetWidth) / 2);
      }
      perbaruiGeser(e);
    });
  }
  document.addEventListener('scroll', function (ev) { var t = ev.target; if (t && t.matches && t.matches(GESER)) perbaruiGeser(t); }, true);
  var tResize = 0; window.addEventListener('resize', function () { clearTimeout(tResize); tResize = setTimeout(function () { segarGeser(); }, 150); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { segarGeser(); });
  document.addEventListener('wheel', function (ev) {
    var e = ev.target.closest && ev.target.closest(GESER); if (!e || ev.ctrlKey) return;
    var max = e.scrollWidth - e.clientWidth; if (max <= 2) return;
    var d = Math.abs(ev.deltaX) > Math.abs(ev.deltaY) ? ev.deltaX : ev.deltaY; if (!d) return;
    if ((d < 0 && e.scrollLeft <= 0) || (d > 0 && e.scrollLeft >= max - 1)) return;
    e.scrollLeft += d * (ev.deltaMode === 1 ? 32 : 1); ev.preventDefault();
  }, { passive: false });
  var seret = null;
  document.addEventListener('pointerdown', function (ev) {
    if (ev.pointerType !== 'mouse' || ev.button !== 0) return;
    var e = ev.target.closest && ev.target.closest(GESER); if (!e || e.scrollWidth - e.clientWidth <= 2) return;
    seret = { e: e, x: ev.clientX, l: e.scrollLeft, gerak: false };
  });
  document.addEventListener('pointermove', function (ev) {
    if (!seret) return; var dx = ev.clientX - seret.x;
    if (!seret.gerak && Math.abs(dx) > 6) { seret.gerak = true; seret.e.classList.add('diseret'); }
    if (seret.gerak) { seret.e.scrollLeft = seret.l - dx; ev.preventDefault(); }
  });
  document.addEventListener('pointerup', function () {
    if (!seret) return; var s = seret; seret = null; s.e.classList.remove('diseret');
    if (s.gerak) { var blok = function (ev) { ev.stopPropagation(); ev.preventDefault(); }; document.addEventListener('click', blok, true); setTimeout(function () { document.removeEventListener('click', blok, true); }, 60); }
  });
  document.addEventListener('click', function (ev) {
    var b = ev.target.closest && ev.target.closest('[data-geser]'); if (!b) return;
    var e = b.parentElement && b.parentElement.querySelector(GESER); if (!e) return;
    e.scrollBy({ left: Number(b.dataset.geser) * Math.max(120, e.clientWidth * 0.7), behavior: 'smooth' });
  });
  /** Pembungkus dengan tombol ‹ › untuk baris tab panjang (mis. tab sheet). */
  function bungkusGeser(isi) { return '<div class="geser-wrap"><button type="button" class="geser-panah kiri" data-geser="-1" aria-label="Geser ke kiri" tabindex="-1">' + ic('chevron-left', 18) + '</button>' + isi + '<button type="button" class="geser-panah kanan" data-geser="1" aria-label="Geser ke kanan" tabindex="-1">' + ic('chevron-right', 18) + '</button></div>'; }

  window.UI = { el: el, segarGeser: segarGeser, bungkusGeser: bungkusGeser, toast: toast, modal: modal, drawer: drawer, konfirmasi: konfirmasi, popover: popover, tutupPopover: tutupPopover, tutupSemua: tutupSemua, form: form, siapkanForm: siapkanForm, bacaForm: bacaForm, cekWajib: cekWajib,
    tabel: tabel, kosong: kosong, avatar: avatar, badge: badge, TONE: TONE, stat: stat, hitung: hitung, hitungNaik: hitungNaik, pasTeks: pasTeks, pilihGambar: pilihGambar, perkecil: perkecil,
    putar: putar, garis: garis, proses: proses, kilat: kilat, langkah: langkah, kerangka: kerangka };
})();
