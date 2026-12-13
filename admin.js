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