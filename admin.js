/* ============================================================
   HALAMAN ADMIN LDK ATTADRIS
   Semua data diambil dari Google Apps Script (URL di config.js).
   Kata sandi diperiksa di Google, bukan di file ini.
   ============================================================ */

let sandiAdmin = "";
let penggunaAdmin = "";
let dataTerakhir = null;
let barisSiapUnggah = [];

const $ = (id) => document.getElementById(id);


/* ---------- Kirim permintaan ke Google Apps Script ---------- */
async function kirim(aksi, isian) {
  const data = new URLSearchParams(Object.assign({ aksi: aksi, pengguna: penggunaAdmin, sandi: sandiAdmin }, isian || {}));
  try {
    const respon = await fetch(URL_SCRIPT, { method: "POST", body: data });
    return await respon.json();
  } catch (err) {
    return { ok: false, pesan: "Tidak bisa terhubung. Periksa internet atau URL di config.js." };
  }
}

function pesan(kotak, jenis, teks) {
  kotak.className = "pesan pesan-" + jenis;
  kotak.textContent = teks;
  kotak.hidden = false;
  if (jenis === "sukses") setTimeout(() => { kotak.hidden = true; }, 4000);
}

// Sesi login disimpan selama tab browser masih terbuka
function simpanSesi(pengguna, sandi) {
  try {
    if (sandi) sessionStorage.setItem("sesiAdminLdk", JSON.stringify({ p: pengguna, s: sandi }));
    else sessionStorage.removeItem("sesiAdminLdk");
    sessionStorage.removeItem("sandiAdminLdk");
  } catch (err) { /* browser menolak penyimpanan: abaikan */ }
}

function bacaSesi() {
  try {
    const sesi = JSON.parse(sessionStorage.getItem("sesiAdminLdk") || "null");
    return sesi && sesi.s ? sesi : null;
  } catch (err) { return null; }
}

function tampilkanPengguna() {
  $("infoPengguna").textContent = penggunaAdmin ? "Masuk sebagai: " + penggunaAdmin : "";
  $("infoPengguna").hidden = !penggunaAdmin;
}

/* Tombol mata: tampilkan / sembunyikan kata sandi */
$("lihatSandi").addEventListener("click", () => {
  const kolom = $("sandi");
  const tampil = kolom.type === "password";
  kolom.type = tampil ? "text" : "password";
  $("lihatSandi").setAttribute("aria-pressed", tampil ? "true" : "false");
  $("lihatSandi").setAttribute("aria-label", tampil ? "Sembunyikan kata sandi" : "Tampilkan kata sandi");
  $("teksMata").textContent = tampil ? "Sembunyikan" : "Lihat";
  kolom.focus();
});

function sembunyikanSandi() {
  $("sandi").type = "password";
  $("lihatSandi").setAttribute("aria-pressed", "false");
  $("lihatSandi").setAttribute("aria-label", "Tampilkan kata sandi");
  $("teksMata").textContent = "Lihat";
}


/* ---------- 1. LOGIN & KELUAR ---------- */
$("formLogin").addEventListener("submit", async (e) => {
  e.preventDefault();
  $("tombolMasuk").disabled = true;
  $("tombolMasuk").textContent = "Memeriksa...";
  penggunaAdmin = $("pengguna").value.trim().toLowerCase();
  sandiAdmin = $("sandi").value;

  const hasil = await kirim("login");
  $("tombolMasuk").disabled = false;
  $("tombolMasuk").textContent = "Masuk";

  if (hasil.ok) {
    simpanSesi(penggunaAdmin, sandiAdmin);
    $("sandi").value = "";
    sembunyikanSandi();
    bukaPanel();
  } else {
    sandiAdmin = "";
    penggunaAdmin = "";
    pesan($("pesanLogin"), "gagal", hasil.pesan || "Gagal masuk.");
  }
});

$("tombolKeluar").addEventListener("click", (e) => {
  e.preventDefault();
  sandiAdmin = "";
  penggunaAdmin = "";
  simpanSesi("", "");
  tampilkanPengguna();
  $("panelAdmin").hidden = true;
  $("tombolKeluar").hidden = true;
  $("layarLogin").hidden = false;
});

async function bukaPanel() {
  $("layarLogin").hidden = true;
  $("panelAdmin").hidden = false;
  $("tombolKeluar").hidden = false;
  tampilkanPengguna();
  await muatData();
}


/* ---------- Ambil semua data lalu tampilkan ---------- */
async function muatData() {
  const hasil = await kirim("data");
  if (!hasil.ok) {
    pesan($("pesanPanel"), "gagal", hasil.pesan || "Data gagal dimuat.");
    if ((hasil.pesan || "").indexOf("sandi") >= 0) $("tombolKeluar").click();
    return;
  }
  dataTerakhir = hasil;
  tampilkanStatus(hasil.status);
  muatJadwal();
  $("linkAnggota").value = hasil.linkAnggota || "";
  $("linkPengurus").value = hasil.linkPengurus || "";
  tampilkanPendaftar(hasil.pendaftar || []);
  tampilkanAnggotaBaru(hasil.anggotaBaru || []);
}


/* ---------- 2. STATUS BUKA / TUTUP ---------- */
function tampilkanStatus(status) {
  const buka = status === "BUKA";
  $("teksStatus").textContent = buka ? "BUKA" : "TUTUP";
  $("teksStatus").className = buka ? "teks-buka" : "teks-tutup";
  $("tombolStatus").textContent = buka ? "Tutup Pendaftaran" : "Buka Pendaftaran";
  $("tombolStatus").dataset.ke = buka ? "TUTUP" : "BUKA";
}

$("tombolStatus").addEventListener("click", async () => {
  const tombol = $("tombolStatus");
  if (jadwalAktif) {
    if (!confirm("Jadwal otomatis sedang aktif. Hapus jadwal dan atur status secara manual?")) return;
    const hapus = await kirim("jadwal", { mulai: "", selesai: "" });
    if (!hapus.ok) { pesan($("pesanPanel"), "gagal", hapus.pesan); return; }
    tampilkanJadwal("", "");
  }
  tombol.disabled = true;
  const hasil = await kirim("status", { status: tombol.dataset.ke });
  tombol.disabled = false;
  if (hasil.ok) {
    tampilkanStatus(hasil.status);
    pesan($("pesanPanel"), "sukses", "Pendaftaran sekarang " + hasil.status + ".");
  } else {
    pesan($("pesanPanel"), "gagal", hasil.pesan);
  }
});


/* ---------- 2b. JADWAL OTOMATIS ---------- */
let jadwalAktif = false;

// "2026-12-20T08:00" (WIB) <-> objek Date
function dariTeksWib(teks) { return new Date(teks + ":00+07:00"); }
function keTeksWib(tanggal) { return new Date(tanggal.getTime() + 7 * 3600000).toISOString().slice(0, 16); }

function tulisWib(teks) {
  return dariTeksWib(teks).toLocaleString("id-ID", {
    timeZone: "Asia/Jakarta", weekday: "long", day: "numeric", month: "long",
    year: "numeric", hour: "2-digit", minute: "2-digit"
  }) + " WIB";
}

function tampilkanJadwal(mulai, selesai) {
  jadwalAktif = Boolean(mulai && selesai);
  $("jadwalMulai").value = mulai;
  $("jadwalSelesai").value = selesai;
  $("infoJadwal").textContent = jadwalAktif
    ? "Jadwal aktif: " + tulisWib(mulai) + " sampai " + tulisWib(selesai) + "."
    : "Belum ada jadwal. Status diatur manual dengan tombol di atas.";
  $("infoJadwal").className = jadwalAktif ? "info-jadwal aktif" : "info-jadwal";
}

async function muatJadwal() {
  try {
    const data = await (await fetch(URL_SCRIPT)).json();
    tampilkanJadwal((data.mulai || "").slice(0, 16), (data.selesai || "").slice(0, 16));
  } catch (err) {
    $("infoJadwal").textContent = "Jadwal tidak bisa dimuat.";
  }
}

function hitungSelesai() {
  const mulai = $("jadwalMulai").value;
  const lama = Number($("lamaAngka").value);
  if (!mulai || !(lama > 0)) return;
  const jam = lama * Number($("lamaSatuan").value);
  $("jadwalSelesai").value = keTeksWib(new Date(dariTeksWib(mulai).getTime() + jam * 3600000));
}
["jadwalMulai", "lamaAngka", "lamaSatuan"].forEach((id) => $(id).addEventListener("input", hitungSelesai));
$("lamaSatuan").addEventListener("change", hitungSelesai);

$("formJadwal").addEventListener("submit", async (e) => {
  e.preventDefault();
  const mulai = $("jadwalMulai").value;
  const selesai = $("jadwalSelesai").value;
  if (dariTeksWib(selesai) <= dariTeksWib(mulai)) {
    pesan($("pesanPanel"), "gagal", "Waktu selesai harus setelah waktu mulai.");
    return;
  }
  const hasil = await kirim("jadwal", { mulai: mulai, selesai: selesai });
  if (hasil.ok) {
    tampilkanJadwal(mulai, selesai);
    tampilkanStatus(hasil.status);
    pesan($("pesanPanel"), "sukses", "Jadwal tersimpan. Pendaftaran sekarang " + hasil.status + ".");
  } else {
    pesan($("pesanPanel"), "gagal", hasil.pesan || "Jadwal gagal disimpan.");
  }
});

$("hapusJadwal").addEventListener("click", async () => {
  if (!confirm("Hapus jadwal otomatis? Setelah itu status diatur manual.")) return;
  const hasil = await kirim("jadwal", { mulai: "", selesai: "" });
  if (hasil.ok) {
    tampilkanJadwal("", "");
    tampilkanStatus(hasil.status);
    pesan($("pesanPanel"), "sukses", "Jadwal dihapus.");
  } else {
    pesan($("pesanPanel"), "gagal", hasil.pesan || "Jadwal gagal dihapus.");
  }
});


/* ---------- 3. LINK GRUP WA ---------- */
$("formLink").addEventListener("submit", async (e) => {
  e.preventDefault();
  const hasil = await kirim("link", {
    anggota: $("linkAnggota").value.trim(),
    pengurus: $("linkPengurus").value.trim()
  });
  if (hasil.ok) {
    dataTerakhir.linkAnggota = $("linkAnggota").value.trim();
    dataTerakhir.linkPengurus = $("linkPengurus").value.trim();
    pesan($("pesanPanel"), "sukses", "Link grup tersimpan.");
  } else {
    pesan($("pesanPanel"), "gagal", hasil.pesan);
  }
});


/* ---------- 4. TABEL PENDAFTAR ---------- */
function isiSel(tr, teks) {
  const td = document.createElement("td");
  td.textContent = teks == null ? "" : String(teks);
  tr.appendChild(td);
  return td;
}

function tampilkanPendaftar(daftar) {
  const tbody = $("tabelPendaftar").querySelector("tbody");
  tbody.innerHTML = "";
  $("jumlahPendaftar").textContent = daftar.length;
  if (daftar.length === 0) {
    const tr = document.createElement("tr");
    isiSel(tr, "Belum ada pendaftar.").colSpan = 10;
    tbody.appendChild(tr);
    return;
  }
  daftar.forEach((d) => {
    const tr = document.createElement("tr");
    [d.waktu, d.nama, d.nim, d.prodi, d.leting, d.hp, d.jenis, d.divisi, d.alasan]
      .forEach((nilai) => isiSel(tr, nilai));
    const selBukti = isiSel(tr, "");
    if (/^https:\/\/drive\.google\.com\//.test(d.bukti || "")) {
      const link = document.createElement("a");
      link.href = d.bukti;
      link.target = "_blank";
      link.rel = "noopener";
      link.textContent = "Lihat";
      selBukti.appendChild(link);
    } else {
      selBukti.textContent = "Belum ada";
    }
    tbody.appendChild(tr);
  });
}


/* ---------- 5. UNGGAH FILE EXCEL / CSV ---------- */
$("pilihFile").addEventListener("change", async (e) => {
  const file = e.target.files[0];
  $("pratinjau").hidden = true;
  barisSiapUnggah = [];
  if (!file) return;

  let tabel;
  try {
    tabel = file.name.toLowerCase().endsWith(".csv") ? bacaCsv(await file.text()) : await bacaExcel(file);
  } catch (err) {
    pesan($("pesanPanel"), "gagal", err.message || "File tidak bisa dibaca.");
    return;
  }

  const semua = susunData(tabel);
  barisSiapUnggah = semua.filter((d) => nomorHpValid(d.hp));
  const salahNomor = semua.length - barisSiapUnggah.length;
  if (barisSiapUnggah.length === 0) {
    pesan($("pesanPanel"), "gagal", salahNomor > 0
      ? "Kolom No WA tidak berisi nomor HP (harus diawali 08 atau 628). Periksa judul dan isi kolom No WA."
      : "Tidak ada data yang terbaca. Pastikan ada kolom Nama dan No WA.");
    return;
  }
  if (salahNomor > 0) {
    pesan($("pesanPanel"), "gagal", salahNomor + " baris dilewati karena No WA bukan nomor HP (harus diawali 08 atau 628).");
  }

  const tbody = $("tabelPratinjau").querySelector("tbody");
  tbody.innerHTML = "";
  barisSiapUnggah.slice(0, 10).forEach((d) => {
    const tr = document.createElement("tr");
    [d.nama, d.hp, d.jenis, d.divisi].forEach((n) => isiSel(tr, n));
    tbody.appendChild(tr);
  });
  $("infoPratinjau").textContent = "Terbaca " + barisSiapUnggah.length + " orang" +
    (barisSiapUnggah.length > 10 ? " (10 pertama ditampilkan)" : "") + ". Periksa dulu, lalu klik Unggah.";
  $("tombolUnggah").textContent = "Unggah " + barisSiapUnggah.length + " Data";
  $("pratinjau").hidden = false;
});

async function bacaExcel(file) {
  if (typeof XLSX === "undefined") {
    throw new Error("Pembaca Excel gagal dimuat. Periksa internet, atau simpan file sebagai CSV.");
  }
  const buku = XLSX.read(await file.arrayBuffer(), { type: "array" });
  const lembar = buku.Sheets[buku.SheetNames[0]];
  return XLSX.utils.sheet_to_json(lembar, { header: 1, raw: false, defval: "" });
}

// Pembaca CSV sederhana: mendukung pemisah koma atau titik koma, dan tanda kutip
function bacaCsv(teks) {
  teks = teks.replace(/^\uFEFF/, "");
  const barisPertama = teks.split(/\r?\n/)[0] || "";
  const pemisah = (barisPertama.split(";").length > barisPertama.split(",").length) ? ";" : ",";
  const hasil = [];
  let baris = [], sel = "", dalamKutip = false;
  for (let i = 0; i < teks.length; i++) {
    const c = teks[i];
    if (dalamKutip) {
      if (c === '"' && teks[i + 1] === '"') { sel += '"'; i++; }
      else if (c === '"') dalamKutip = false;
      else sel += c;
    } else if (c === '"') dalamKutip = true;
    else if (c === pemisah) { baris.push(sel); sel = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && teks[i + 1] === "\n") i++;
      baris.push(sel); hasil.push(baris); baris = []; sel = "";
    } else sel += c;
  }
  if (sel !== "" || baris.length) { baris.push(sel); hasil.push(baris); }
  return hasil;
}

// Cari kolom berdasarkan judulnya, supaya urutan kolom di file bebas
function susunData(tabel) {
  if (!tabel || tabel.length < 2) return [];
  const judul = tabel[0].map((j) => String(j).toLowerCase().trim());
  // Cocokkan per kata, supaya "Waktu" tidak dikira kolom "WA"
  const cari = (kata) => judul.findIndex((j) => {
    const kataJudul = j.split(/[^a-z0-9]+/).filter(Boolean);
    return kata.some((k) => kataJudul.indexOf(k) >= 0);
  });
  let iNama = cari(["nama"]);
  let iHp = cari(["wa", "whatsapp", "hp", "telepon", "telp", "nomor"]);
  let iJenis = cari(["jenis", "sebagai", "status", "jabatan"]);
  let iDivisi = cari(["divisi", "bidang"]);
  if (iNama < 0 || iHp < 0) { iNama = 0; iHp = 1; iJenis = 2; iDivisi = 3; }

  return tabel.slice(1)
    .map((r) => ({
      nama: String(r[iNama] || "").trim(),
      hp: String(r[iHp] || "").trim(),
      jenis: /pengurus/i.test(String(r[iJenis] || "")) ? "Pengurus" : "Anggota",
      divisi: iDivisi >= 0 ? String(r[iDivisi] || "").trim() || "-" : "-"
    }))
    .filter((d) => d.nama && d.hp);
}

// Nomor HP Indonesia: 08..., 628..., atau 8... (10-15 angka)
function nomorHpValid(hp) {
  const angka = String(hp).replace(/[^0-9]/g, "");
  return /^(08|628|8)[0-9]{7,13}$/.test(angka);
}

$("tombolUnggah").addEventListener("click", async () => {
  const tombol = $("tombolUnggah");
  tombol.disabled = true;
  tombol.textContent = "Mengunggah...";
  const hasil = await kirim("unggah", { data: JSON.stringify(barisSiapUnggah) });
  tombol.disabled = false;
  if (hasil.ok) {
    pesan($("pesanPanel"), "sukses", hasil.jumlah + " data berhasil diunggah" +
      (hasil.dilewati ? ", " + hasil.dilewati + " dilewati karena nomor WA tidak valid." : "."));
    $("pratinjau").hidden = true;
    $("pilihFile").value = "";
    await muatData();
  } else {
    tombol.textContent = "Unggah " + barisSiapUnggah.length + " Data";
    pesan($("pesanPanel"), "gagal", hasil.pesan);
  }
});

$("unduhContoh").addEventListener("click", (e) => {
  e.preventDefault();
  const isi = "\uFEFFNama;No WA;Jenis;Divisi\r\nContoh Nama Anggota;081234567890;Anggota;-\r\nContoh Nama Pengurus;082345678901;Pengurus;Infokom\r\n";
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([isi], { type: "text/csv" }));
  a.download = "Contoh Daftar Anggota Baru.csv";
  a.click();
});


/* ---------- 6. UNDANG KE GRUP WA ---------- */
function rapikanNomor(nomor) {
  let n = String(nomor || "").replace(/[^0-9]/g, "");
  if (n.startsWith("0")) n = "62" + n.slice(1);
  else if (n.startsWith("8")) n = "62" + n;
  return n;
}

function tampilkanAnggotaBaru(daftar) {
  const tbody = $("tabelBaru").querySelector("tbody");
  tbody.innerHTML = "";
  $("jumlahBaru").textContent = daftar.length;
  if (daftar.length === 0) {
    const tr = document.createElement("tr");
    isiSel(tr, "Belum ada data. Unggah daftar di bagian 4.").colSpan = 5;
    tbody.appendChild(tr);
    return;
  }
  daftar.forEach((d) => {
    const tr = document.createElement("tr");
    [d.nama, d.hp, d.jenis, d.divisi].forEach((n) => isiSel(tr, n));
    const td = document.createElement("td");
    const tombol = document.createElement("button");
    tombol.className = "tombol tombol-undang";
    tombol.textContent = d.diundang ? "Undang lagi" : "Undang";
    tombol.addEventListener("click", () => undang(d, tombol, keterangan));
    const keterangan = document.createElement("div");
    keterangan.className = "kecil";
    keterangan.textContent = d.diundang ? "Diundang " + d.diundang : "";
    td.appendChild(tombol);
    td.appendChild(keterangan);
    tr.appendChild(td);
    tbody.appendChild(tr);
  });
}

async function undang(d, tombol, keterangan) {
  const pengurus = d.jenis === "Pengurus";
  const link = pengurus ? dataTerakhir.linkPengurus : dataTerakhir.linkAnggota;
  if (!link) {
    pesan($("pesanPanel"), "gagal", "Isi dulu link grup " + (pengurus ? "pengurus" : "anggota") + " di bagian 2.");
    return;
  }
  const teks = "Assalamu'alaikum " + d.nama + ", selamat! Kamu diterima sebagai " +
    (pengurus ? "pengurus" + (d.divisi && d.divisi !== "-" ? " divisi " + d.divisi : "") : "anggota") +
    " LDK Attadris UBBG. Silakan bergabung ke grup WhatsApp melalui link berikut:\n" + link;
  window.open("https://wa.me/" + rapikanNomor(d.hp) + "?text=" + encodeURIComponent(teks), "_blank");

  const hasil = await kirim("tandai", { baris: d.baris });
  if (hasil.ok) {
    tombol.textContent = "Undang lagi";
    keterangan.textContent = "Baru saja diundang";
  }
}

$("tombolKosongkan").addEventListener("click", async () => {
  if (!confirm("Hapus semua nama di daftar undangan? Data pendaftar di bagian 3 tidak ikut terhapus.")) return;
  const hasil = await kirim("kosongkan");
  if (hasil.ok) {
    pesan($("pesanPanel"), "sukses", "Daftar undangan dikosongkan.");
    await muatData();
  } else {
    pesan($("pesanPanel"), "gagal", hasil.pesan);
  }
});


/* ---------- Saat halaman dibuka: lanjutkan sesi bila ada ---------- */
(function mulai() {
  if (URL_SCRIPT.indexOf("script.google.com") < 0) {
    pesan($("pesanLogin"), "gagal", "URL Google Apps Script belum diisi di file config.js.");
  }
  const tersimpan = bacaSesi();
  if (tersimpan) {
    penggunaAdmin = tersimpan.p || "";
    sandiAdmin = tersimpan.s;
    bukaPanel();
  }
})();
