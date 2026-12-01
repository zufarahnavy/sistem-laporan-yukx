/* =====================================================================
   YukBanyuwangi — Tim Lapang & Jadwal Tugas (v2.2)
   Master Tim Lapang (TL, guide, driver, dokumentasi, korlap) + jadwal tugas
   tiap orang yang diambil dari Manifest (trip, tanggal, status manifest &
   undangan Google Calendar). Filter bulan, jumlah tugas, dan peringatan bila
   satu orang ditugaskan ke dua trip yang tanggalnya bertumpuk.
   ===================================================================== */
(function () {
  'use strict';
  var C = window.Core, Store = C.Store, esc = C.esc, ic = C.ic, U = C.U, HT = C.HT;
  var st = { bulan: '', q: '', filter: 'semua' };

  function bulan() { return st.bulan || U.hariIni().slice(0, 7); }
  function form(t) {
    t = t || {};
    UI.modal({ judul: t.ID_TL ? 'Ubah ' + t.Nama : 'Anggota Tim Lapang baru', ukuran: 'sm',
      isi: UI.form([{ name: 'Nama', label: 'Nama', wajib: true, full: true }, { name: 'Peran', label: 'Peran', ph: 'TL / Guide / Driver / Dokumentasi / Korlap', nilai: t.Peran || 'TL' }, { name: 'No_HP', label: 'No HP / WA', type: 'tel' }, { name: 'Email', label: 'Email Google (undangan Calendar)', type: 'email', full: true }]
        .concat(t.ID_TL ? [{ name: 'Status', label: 'Status', type: 'select', opsi: ['Aktif', 'Nonaktif'] }] : []).concat([{ name: 'Catatan', label: 'Catatan', full: true }]), t),
      aksi: (t.ID_TL ? [{ label: 'Hapus', kelas: 'btn--danger-ghost', ikon: 'trash-2', klik: async function (h, b) { if (!(await UI.konfirmasi({ judul: 'Hapus ' + t.Nama + '?', teks: 'Bila pernah bertugas di manifest, data dinonaktifkan saja.', ok: 'Hapus', bahaya: true }))) return false; return (await C.aksi('tl.hapus', { id: t.ID_TL }, { btn: b })).success; } }] : [])
        .concat([{ label: 'Batal' }, { label: 'Simpan', kelas: 'btn--primary', ikon: 'save', klik: async function (h, b) { if (!UI.cekWajib(h.body)) return false; var d = UI.bacaForm(h.body); if (t.ID_TL) d.ID_TL = t.ID_TL; return (await C.aksi('tl.simpan', d, { btn: b })).success; } }]) });
  }
  function hpWa(hp) { var h = U.hp62 ? U.hp62(hp) : String(hp || '').replace(/^0/, '62'); return h ? 'https://wa.me/' + h.replace(/\D/g, '') : ''; }

  function kartu(t, today) {
    var bentrok = {}; t.bentrok.forEach(function (x) { bentrok[x[0].idPesanan] = 1; bentrok[x[1].idPesanan] = 1; });
    var tugas = t.tampil.map(function (a) {
      var lewat = a.selesai && a.selesai < today, jalan = a.mulai <= today && (a.selesai || a.mulai) >= today;
      return '<a class="tl-tugas__i' + (bentrok[a.idPesanan] ? ' bentrok' : '') + (lewat ? ' lewat' : '') + '" href="#/manifest/' + esc(a.idPesanan) + '"><span class="tl-tugas__tgl">' + esc(a.jadwal || '-') + (jalan ? ' · <span class="ok">berjalan</span>' : '') + '</span>' +
        '<span class="row__text"><b class="truncate" style="display:block">' + esc(a.nama) + '</b><small class="muted truncate" style="display:block">' + esc(a.trip) + ' · ' + a.pax + ' pax · ' + esc(a.tab) + (a.peran && a.peran !== t.peran ? ' · sebagai ' + esc(a.peran) : '') + '</small></span>' +
        '<span class="row" style="gap:4px;flex-wrap:wrap;justify-content:flex-end">' + UI.badge(a.status === 'Terbit' ? 'Terbit' : a.status, null) + (a.email ? (a.diundang ? '<span class="badge ok" title="Diundang ke Google Calendar">' + ic('calendar-check', 13) + 'Diundang</span>' : '<span class="badge warn" title="Belum diundang ke event Calendar">' + ic('calendar-x', 13) + 'Belum diundang</span>') : '<span class="badge neutral" title="Tanpa email — tidak bisa diundang">' + ic('mail-x', 13) + 'Tanpa email</span>') + '</span></a>';
    }).join('');
    var wa = t.row && t.row.No_HP ? hpWa(t.row.No_HP) : '';
    return '<section class="card tl-kartu"><div class="tl-kartu__h">' + UI.avatar(t.nama, '', '') + '<div class="row__text" style="flex:1;min-width:0"><b class="truncate" style="display:block;font-size:16px">' + esc(t.nama) + '</b><small class="muted">' + esc(t.peran || 'TL') + (t.luar ? ' · belum ada di master' : '') + (!t.aktif ? ' · Nonaktif' : '') + '</small></div>' +
      '<div class="row" style="gap:6px">' + (t.bentrok.length ? '<span class="badge danger">' + ic('triangle-alert', 13) + t.bentrok.length + ' bentrok</span>' : '') + '<span class="badge ' + (t.n ? 'info' : 'neutral') + '">' + t.n + ' tugas</span>' +
      (wa ? '<a class="icon-btn" href="' + esc(wa) + '" target="_blank" rel="noopener" aria-label="WhatsApp ' + esc(t.nama) + '">' + ic('message-circle', 18) + '</a>' : '') +
      (t.row ? '<button class="icon-btn" data-act="ubah" data-id="' + esc(t.id) + '" aria-label="Ubah ' + esc(t.nama) + '">' + ic('pencil', 18) + '</button>' : '<button class="btn btn--soft btn--sm" data-act="tambahNama" data-n="' + esc(t.nama) + '">' + ic('user-plus', 15) + 'Masukkan master</button>') + '</div></div>' +
      '<div class="row wrap muted" style="gap:14px;font-size:12.5px">' + (t.row && t.row.No_HP ? '<span class="row" style="gap:4px">' + ic('phone', 14) + esc(t.row.No_HP) + '</span>' : '') + (t.row && t.row.Email ? '<span class="row" style="gap:4px">' + ic('mail', 14) + esc(t.row.Email) + '</span>' : t.row ? '<span class="warn row" style="gap:4px">' + ic('mail-x', 14) + 'Email belum diisi</span>' : '') +
      (t.berikut ? '<span class="row" style="gap:4px">' + ic('calendar-clock', 14) + 'Berikutnya: ' + esc(t.berikut.jadwal) + ' · ' + esc(t.berikut.nama) + '</span>' : '') + '</div>' +
      (t.bentrok.length ? '<div class="note danger">' + ic('triangle-alert') + '<span>' + t.bentrok.map(function (x) { return esc(x[0].nama) + ' (' + esc(x[0].jadwal) + ') bertumpuk dengan ' + esc(x[1].nama) + ' (' + esc(x[1].jadwal) + ')'; }).join('; ') + '</span></div>' : '') +
      (tugas ? '<div class="tl-tugas">' + tugas + '</div>' : '<p class="muted" style="margin:0">Tidak ada tugas pada ' + (st.bulan === 'semua' ? 'semua periode' : U.labelBulan(bulan())) + '.</p>') + '</section>';
  }

  var H = window.Halaman.tim = {
    judul: 'Tim Lapang & Jadwal',
    render: function (el, args, q) {
      if (q && (/^\d{4}-\d{2}$/.test(q.bulan || '') || q.bulan === 'semua')) st.bulan = q.bulan;
      var today = U.hariIni(), semua = st.bulan === 'semua', list = HT.jadwalTL(Store.D, Store.S, { bulan: semua ? '' : bulan(), today: today });
      var qq = st.q.toLowerCase(), tampil = list.filter(function (t) {
        if (qq && (t.nama + ' ' + t.peran).toLowerCase().indexOf(qq) < 0) return false;
        if (st.filter === 'bertugas' && !t.n) return false; if (st.filter === 'bentrok' && !t.bentrok.length) return false; if (st.filter === 'aktif' && !t.aktif) return false;
        return true;
      });
      var nTugas = U.jumlah(list, function (t) { return t.n; }), nBentrok = list.filter(function (t) { return t.bentrok.length; }).length;
      var belum = U.jumlah(list, function (t) { return t.tampil.filter(function (a) { return a.email && !a.diundang && (a.selesai || a.mulai) >= today; }).length; });
      var tanpaEmail = Store.D.Tim_Lapang.filter(function (t) { return t.Status !== 'Nonaktif' && !t.Email; }).length;
      el.innerHTML = Hal.kepala({ judul: 'Tim Lapang & Jadwal Tugas', sub: 'Siapa bertugas di trip mana, diambil dari Manifest. Klik tugas untuk membuka manifestnya.',
        aksi: Hal.bulanPilih('tl-bln', st.bulan || bulan(), { mundur: 12, maju: 6, semua: true }) + '<button class="btn btn--primary" data-act="baru">' + ic('user-plus', 18) + '<span>Tambah</span></button>' }) +
        '<div class="bento two-sm" style="margin-bottom:16px">' +
        UI.stat({ label: 'Tugas ' + (semua ? 'semua periode' : U.labelBulan(bulan())), nilai: UI.hitung(nTugas), hero: true, kaki: '<span>' + list.filter(function (t) { return t.n; }).length + ' orang bertugas</span>' }) +
        UI.stat({ label: 'Tim Lapang aktif', nilai: UI.hitung(Store.D.Tim_Lapang.filter(function (t) { return t.Status !== 'Nonaktif'; }).length), ikon: 'users-round', kaki: '<span>' + (tanpaEmail ? tanpaEmail + ' tanpa email' : 'semua punya email') + '</span>' }) +
        UI.stat({ label: 'Jadwal bentrok', nilai: UI.hitung(nBentrok), ikon: 'triangle-alert', tone: nBentrok ? 'danger' : 'ok', kaki: '<span>' + (nBentrok ? 'orang dengan trip bertumpuk' : 'tidak ada') + '</span>' }) +
        UI.stat({ label: 'Belum diundang Calendar', nilai: UI.hitung(belum), ikon: 'calendar-x', tone: belum ? 'warn' : '', kaki: '<span>tugas mendatang</span>' }) + '</div>' +
        '<div class="toolbar" style="gap:10px;margin-bottom:14px"><div class="input-ic grow" style="min-width:200px">' + ic('search', 18) + '<input class="input" id="tl-q" type="search" placeholder="Cari nama atau peran…" value="' + esc(st.q) + '"></div>' +
        '<div class="seg">' + [['semua', 'Semua'], ['bertugas', 'Bertugas'], ['bentrok', 'Bentrok'], ['aktif', 'Aktif']].map(function (f) { return '<button data-act="filter" data-f="' + f[0] + '" class="' + (st.filter === f[0] ? 'on' : '') + '">' + f[1] + '</button>'; }).join('') + '</div></div>' +
        (tampil.length ? '<div class="grid-12" style="align-items:start">' + tampil.map(function (t) { return '<div class="span-6 span-lg-12">' + kartu(t, today) + '</div>'; }).join('') + '</div>' : UI.kosong('users-round', 'Tidak ada Tim Lapang', st.filter !== 'semua' || st.q ? 'Ubah filter atau kata kunci.' : 'Tambahkan anggota Tim Lapang, lalu tugaskan lewat Manifest.'));
      el.onchange = function (e) { if (e.target.id === 'tl-bln') { st.bulan = e.target.value; history.replaceState(null, '', '#/tim?bulan=' + st.bulan); H.render(el, [], {}); UI.hitungNaik(el); } };
      el.oninput = C.debounce(function (e) { if (e.target.id === 'tl-q') { st.q = e.target.value; var p = e.target.selectionStart; H.render(el, [], {}); var i = el.querySelector('#tl-q'); if (i) { i.focus(); try { i.setSelectionRange(p, p); } catch (er) { } } } }, 200);
      Hal.aksiPeta(el, {
        baru: function () { form(null); },
        ubah: function (d) { var t = Store.get('Tim_Lapang', d.id); if (t) form(t); },
        tambahNama: function (d) { form({ Nama: d.n, Peran: 'TL' }); },
        filter: function (d) { st.filter = d.f; H.render(el, [], {}); }
      });
    },
    segarkan: function (el) { var y = scrollY; H.render(el, [], {}); window.scrollTo(0, y); UI.pasTeks(el); }
  };
})();
