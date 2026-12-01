/* =====================================================================
   YukBanyuwangi — Audit Log (v2.2)
   Rekam jejak per akun: setiap akun bisa membaca log miliknya dan log akun
   lain (login, login gagal, keluar, ubah data, finalisasi rekap, terbit
   invoice, ubah pengaturan…). Data awal = log terbaru dari data boot;
   "Muat riwayat lengkap" mengambil seluruh log akun/periode dari server.
   ===================================================================== */
(function () {
  'use strict';
  var C = window.Core, Store = C.Store, esc = C.esc, ic = C.ic, F = C.F, U = C.U;
  var st = { q: '', user: '', kat: '', hal: 1, pilih: '', dari: '', sampai: '', server: null, muat: false }, PER = 25;
  var KAT = { 'Keamanan': ['shield-check', 'danger'], 'Pesanan': ['table-2', ''], 'Kalkulasi': ['calculator', 'warn'], 'Manifest': ['clipboard-list', 'ok'], 'Rekap': ['chart-column', 'warn'], 'Invoice': ['receipt', ''], 'Tagihan': ['hand-coins', 'ok'], 'Laba Rugi': ['trending-up', ''], 'Laporan': ['file-down', 'neutral'], 'CRM': ['contact', 'neutral'], 'Sistem': ['settings', 'neutral'] };

  function milik(r, u) { return r.ID_Pengguna ? r.ID_Pengguna === u.ID_Pengguna : r.Pengguna === u.Nama; }
  function sumber() { return st.server || Store.D.Log_Aktivitas || []; }
  function saring() {
    var q = st.q.toLowerCase(), u = st.user ? Store.get('Pengguna', st.user) : null;
    return U.urutkan(sumber().filter(function (r) {
      if (u && !milik(r, u)) return false; if (st.user === 'SYS' && r.Pengguna !== 'Sistem' && r.Pengguna !== 'Sistem (darurat)') return false;
      if (st.kat && r.Kategori !== st.kat) return false;
      var t = String(r.Waktu || '').slice(0, 10); if (st.dari && t < st.dari) return false; if (st.sampai && t > st.sampai) return false;
      return !q || (r.Aksi + ' ' + r.Objek + ' ' + r.Detail + ' ' + r.Pengguna).toLowerCase().indexOf(q) > -1;
    }), function (r) { return r.Waktu + r.ID_Log; }, true);
  }
  async function muatServer(el, btn) {
    var u = st.user && st.user !== 'SYS' ? Store.get('Pengguna', st.user) : null;
    var selesai = UI.proses('Memuat riwayat log dari server'); if (btn) btn.classList.add('loading');
    var r = await C.api('log.baca', { id: u ? u.ID_Pengguna : '', nama: u ? u.Nama : '', dari: st.dari, sampai: st.sampai, kategori: st.kat });
    selesai(r.success); if (btn && btn.isConnected) btn.classList.remove('loading');
    if (!r.success) { UI.toast(r.message, 'err'); return; }
    st.server = r.data.rows; st.hal = 1; H.isi(el);
    UI.toast(r.data.total + ' log dimuat' + (r.data.terpotong ? ' (3.000 terbaru ditampilkan — persempit periode)' : '') + '.', 'ok');
  }

  var H = {
    judul: 'Audit Log',
    render: function (el, args, q) {
      if (q && q.u) { st.user = q.u; st.hal = 1; st.server = null; }
      el.innerHTML = Hal.kepala({ crumbs: ['Sistem & keamanan'], judul: 'Audit Log', sub: 'Siapa melakukan apa dan kapan — per akun. Semua akun bisa melihat log miliknya maupun akun lain. PIN, token & rahasia tidak pernah dicatat.',
        aksi: '<button class="btn btn--ghost" data-act="ekspor">' + ic('download', 18) + '<span>CSV</span></button>' }) +
        '<div class="log-akun" id="lg-akun"></div>' +
        '<div class="grid-12" style="align-items:start"><div class="span-8 span-lg-12"><div class="card card--pad0"><div class="stack" style="padding:16px;gap:12px">' +
        '<div class="toolbar" style="gap:10px"><div class="input-ic grow" style="min-width:200px">' + ic('search', 18) + '<input class="input" id="lg-q" type="search" placeholder="Cari aksi, objek, detail…" value="' + esc(st.q) + '"></div>' +
        '<input class="input" type="date" id="lg-dari" value="' + esc(st.dari) + '" aria-label="Dari tanggal" style="width:auto"><input class="input" type="date" id="lg-sampai" value="' + esc(st.sampai) + '" aria-label="Sampai tanggal" style="width:auto">' +
        '<button class="btn btn--soft" data-act="server">' + ic('history', 18) + '<span>Muat riwayat lengkap</span></button></div><div class="chips-scroll" id="lg-kat"></div><div id="lg-info"></div></div><div id="lg-list"></div></div></div>' +
        '<div class="span-4 span-lg-12 stack" style="gap:16px" id="lg-side"></div></div>';
      el.querySelector('#lg-q').addEventListener('input', C.debounce(function (e) { st.q = e.target.value; st.hal = 1; H.isi(el); }, 200));
      el.onchange = function (e) { if (e.target.id === 'lg-dari' || e.target.id === 'lg-sampai') { st[e.target.id === 'lg-dari' ? 'dari' : 'sampai'] = e.target.value; st.hal = 1; H.isi(el); } };
      el.querySelector('#lg-kat').onclick = function (e) { var b = e.target.closest('[data-k]'); if (b) { st.kat = b.dataset.k; st.hal = 1; H.isi(el); } };
      el.querySelector('#lg-akun').onclick = function (e) { var b = e.target.closest('[data-u]'); if (!b) return; st.user = b.dataset.u; st.hal = 1; st.pilih = ''; if (st.server) st.server = null; history.replaceState(null, '', '#/log' + (st.user ? '?u=' + encodeURIComponent(st.user) : '')); H.isi(el); };
      Hal.aksiPeta(el, {
        hal: function (d) { st.hal = +d.n; H.isi(el); },
        server: function (d, b) { muatServer(el, b); },
        lokal: function () { st.server = null; H.isi(el); },
        ekspor: function () { var rows = saring(); var csv = [['Waktu', 'Pengguna', 'ID Pengguna', 'Peran', 'Kategori', 'Aksi', 'Objek', 'Detail']].concat(rows.map(function (r) { return [r.Waktu, r.Pengguna, r.ID_Pengguna, r.Peran, r.Kategori, r.Aksi, r.Objek, r.Detail]; })).map(function (r) { return r.map(function (x) { return '"' + String(x || '').replace(/"/g, '""') + '"'; }).join(','); }).join('\n'); var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' })); a.download = 'audit-log-' + U.hariIni() + '.csv'; a.click(); UI.toast(rows.length + ' baris log diekspor.', 'ok'); }
      });
      H.isi(el);
    },
    navigasi: function (el, args, q) { if (q && q.u !== undefined && q.u !== st.user) { st.user = q.u || ''; st.server = null; st.hal = 1; } H.isi(el); },
    segarkan: function (el) { if (el.querySelector('#lg-list')) H.isi(el); else H.render(el, [], {}); },
    isi: function (el) {
      var D = Store.D, logs = sumber(), today = U.hariIni();
      // kartu akun
      var akun = U.urutkan(D.Pengguna, function (u) { return (u.Status === 'Aktif' ? '0' : '1') + (YX.normalPeran(u.Peran) === 'Superadmin' ? '0' : '1') + u.Nama; });
      el.querySelector('#lg-akun').innerHTML = '<button data-u="" aria-pressed="' + (!st.user) + '"><span class="ic-box" style="width:40px;height:40px;border-radius:12px">' + ic('users', 18) + '</span><span class="row__text"><b style="display:block">Semua akun</b><small>' + logs.length + ' log dimuat</small></span></button>' +
        akun.map(function (u) { var n = logs.filter(function (r) { return milik(r, u); }).length; return '<button data-u="' + esc(u.ID_Pengguna) + '" aria-pressed="' + (st.user === u.ID_Pengguna) + '">' + UI.avatar(u.Nama, u.Foto_URL, 'sm') + '<span class="row__text"><b class="truncate" style="display:block">' + esc(u.Nama) + '</b><small class="truncate">' + esc(YX.normalPeran(u.Peran)) + (u.Status !== 'Aktif' ? ' · nonaktif' : '') + ' · ' + n + ' log</small><small class="truncate">Login ' + esc(F.relatif(u.Terakhir_Login)) + '</small></span></button>'; }).join('') +
        '<button data-u="SYS" aria-pressed="' + (st.user === 'SYS') + '"><span class="ic-box" style="width:40px;height:40px;border-radius:12px">' + ic('settings', 18) + '</span><span class="row__text"><b style="display:block">Sistem</b><small>Proses otomatis</small></span></button>';
      var nk = {}; logs.forEach(function (r) { nk[r.Kategori] = (nk[r.Kategori] || 0) + 1; });
      el.querySelector('#lg-kat').innerHTML = '<button class="chip ' + (!st.kat ? 'on' : '') + '" data-k="">Semua <span class="n">' + logs.length + '</span></button>' + Object.keys(KAT).filter(function (k) { return nk[k]; }).map(function (k) { return '<button class="chip ' + (st.kat === k ? 'on' : '') + '" data-k="' + esc(k) + '">' + ic(KAT[k][0], 15) + esc(k) + ' <span class="n">' + (nk[k] || 0) + '</span></button>'; }).join('');
      el.querySelector('#lg-info').innerHTML = st.server ? '<div class="note info between">' + ic('database') + '<span>Menampilkan riwayat lengkap dari server (' + st.server.length + ' log).</span><button class="link-btn" data-act="lokal">Kembali ke log terbaru</button></div>' : '<small class="muted">Menampilkan ' + logs.length + ' log terbaru. Pilih akun/periode lalu <b>Muat riwayat lengkap</b> untuk log yang lebih lama.</small>';
      var rows = saring(), maxHal = Math.max(1, Math.ceil(rows.length / PER)); st.hal = Math.min(st.hal, maxHal);
      var pot = rows.slice((st.hal - 1) * PER, st.hal * PER); if (!pot.some(function (r) { return r.ID_Log === st.pilih; })) st.pilih = pot[0] ? pot[0].ID_Log : '';
      el.querySelector('#lg-list').innerHTML = UI.tabel({ kolom: [
        { label: 'Waktu', render: function (r) { return '<b class="num">' + F.jam(r.Waktu) + ' WIB</b><span class="sub">' + U.tglId(r.Waktu) + ' · ' + F.relatif(r.Waktu) + '</span>'; } },
        { label: 'Akun', render: function (r) { return '<div class="cell-main">' + UI.avatar(r.Pengguna, '', 'sm') + '<div class="row__text"><b class="truncate" style="font-size:13.5px">' + esc(r.Pengguna) + '</b><span class="sub">' + esc(r.Peran) + '</span></div></div>'; } },
        { label: 'Aksi', render: function (r) { var k = KAT[r.Kategori] || ['circle', 'neutral'], gagal = /gagal/i.test(r.Aksi); return '<span class="badge ' + (gagal ? 'danger' : k[1]) + '">' + ic(k[0], 13) + esc(r.Aksi) + '</span>'; } },
        { label: 'Objek / detail', render: function (r) { return '<span class="mono truncate" style="display:block;max-width:220px;font-weight:700">' + esc(r.Objek) + '</span><span class="sub truncate" style="max-width:260px">' + esc(r.Detail) + '</span>'; } }
      ], baris: pot, klik: function (r) { return r.ID_Log; }, tanpaMain: true, kosong: 'Tidak ada log', kosongIkon: 'history', kosongTeks: st.server ? '' : 'Coba "Muat riwayat lengkap" untuk periode lebih lama.' }) +
        '<div class="between wrap" style="padding:14px 16px;border-top:1px solid var(--c-border);gap:8px"><small class="muted">Menampilkan ' + (rows.length ? (st.hal - 1) * PER + 1 : 0) + '–' + Math.min(rows.length, st.hal * PER) + ' dari ' + rows.length + ' aktivitas</small><div class="row" style="gap:6px"><button class="btn btn--ghost btn--sm btn--icon" data-act="hal" data-n="' + Math.max(1, st.hal - 1) + '"' + (st.hal === 1 ? ' disabled' : '') + ' aria-label="Sebelumnya">' + ic('chevron-left', 16) + '</button><span class="badge solid">' + st.hal + ' / ' + maxHal + '</span><button class="btn btn--ghost btn--sm btn--icon" data-act="hal" data-n="' + Math.min(maxHal, st.hal + 1) + '"' + (st.hal === maxHal ? ' disabled' : '') + ' aria-label="Berikutnya">' + ic('chevron-right', 16) + '</button></div></div>';
      el.querySelectorAll('#lg-list tr[data-row]').forEach(function (tr) { tr.onclick = function () { st.pilih = tr.dataset.row; H.samping(el, rows); }; });
      H.samping(el, rows);
    },
    samping: function (el, rows) {
      var r = sumber().find(function (x) { return x.ID_Log === st.pilih; }), u = st.user && st.user !== 'SYS' ? Store.get('Pengguna', st.user) : null, today = U.hariIni();
      var ringkas = '';
      if (u) {
        var milikU = sumber().filter(function (x) { return milik(x, u); }), login = milikU.filter(function (x) { return x.Aksi === 'Login'; }), gagal = milikU.filter(function (x) { return /Login gagal/.test(x.Aksi); });
        var aktifHari = {}; milikU.forEach(function (x) { aktifHari[String(x.Waktu).slice(0, 10)] = 1; });
        ringkas = '<div class="card"><div class="card__head"><div class="card__title"><span class="label">Ringkasan akun</span><h3>' + esc(u.Nama) + '</h3></div>' + UI.badge(YX.normalPeran(u.Peran)) + '</div><dl class="kv" style="grid-template-columns:auto 1fr">' +
          '<dt>Username</dt><dd>' + esc(u.Username ? '@' + u.Username : '-') + '</dd><dt>Email</dt><dd class="truncate">' + esc(u.Email || '-') + '</dd><dt>Login terakhir</dt><dd>' + esc(F.waktu(u.Terakhir_Login)) + '</dd>' +
          '<dt>Aktivitas</dt><dd>' + milikU.length + ' log · ' + Object.keys(aktifHari).length + ' hari aktif</dd><dt>Login</dt><dd>' + login.length + ' berhasil · <span class="' + (gagal.length ? 'danger' : '') + '">' + gagal.length + ' gagal</span></dd>' +
          '<dt>Hari ini</dt><dd>' + milikU.filter(function (x) { return String(x.Waktu).slice(0, 10) === today; }).length + ' aktivitas</dd></dl></div>';
      }
      var detail = r ? '<div class="card"><div class="card__head"><div class="card__title"><span class="label">Detail aktivitas</span><h3 class="row" style="gap:8px">' + ic('braces', 18, 'primary') + esc(r.Aksi) + '</h3></div><span class="badge neutral mono">' + esc(String(r.ID_Log).slice(-8)) + '</span></div><dl class="kv" style="grid-template-columns:auto 1fr"><dt>Waktu</dt><dd>' + F.waktu(r.Waktu) + ' WIB</dd><dt>Akun</dt><dd class="truncate">' + esc(r.Pengguna) + ' (' + esc(r.Peran) + ')</dd><dt>Kategori</dt><dd>' + esc(r.Kategori) + '</dd><dt>Objek</dt><dd class="mono" style="white-space:normal">' + esc(r.Objek) + '</dd></dl>' + (r.Detail ? '<div class="quote mono" style="margin-top:10px;word-break:break-word">' + esc(r.Detail) + '</div>' : '') + '<small class="muted row" style="margin-top:10px;gap:6px">' + ic('shield-check', 15, 'ok') + 'PIN, token & rahasia tidak pernah dicatat di log.</small></div>' : '';
      var beban = {}; sumber().forEach(function (x) { var k = x.ID_Pengguna || x.Pengguna; beban[k] = (beban[k] || 0) + 1; });
      var wl = '<div class="card"><div class="card__head"><div class="card__title"><span class="label">Aktivitas per akun</span><h3>' + Store.D.Pengguna.filter(function (x) { return x.Status === 'Aktif'; }).length + ' akun aktif</h3></div></div><div class="stack" style="gap:6px">' +
        U.urutkan(Store.D.Pengguna, function (x) { return -((beban[x.ID_Pengguna] || 0) + (beban[x.Nama] || 0)); }).map(function (x) { var n = (beban[x.ID_Pengguna] || 0) + (beban[x.Nama] || 0); return '<div class="row" style="padding:4px 0">' + UI.avatar(x.Nama, x.Foto_URL, 'sm') + '<div class="row__text"><b class="truncate" style="display:block;font-size:13.5px">' + esc(x.Nama) + '</b><small class="muted">' + esc(YX.normalPeran(x.Peran)) + ' · login ' + F.relatif(x.Terakhir_Login) + '</small></div><b class="num">' + n + '</b></div>'; }).join('') + '</div></div>';
      el.querySelector('#lg-side').innerHTML = ringkas + detail + wl;
    }
  };
  window.Halaman.log = H;
})();
