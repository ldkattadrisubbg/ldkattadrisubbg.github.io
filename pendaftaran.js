/* URL_SCRIPT diambil dari file config.js */


/* ---------- Membaca status + jadwal pendaftaran ---------- */
async function ambilInfoStatus() {
  try {
    const respon = await fetch(URL_SCRIPT);
    const data = await respon.json();
    return {
      status: data.status === "BUKA" ? "BUKA" : "TUTUP",
      mulai: data.mulai ? new Date(data.mulai) : null,
      selesai: data.selesai ? new Date(data.selesai) : null,
      // selisih jam HP dengan jam server, supaya hitung mundur tetap tepat
      selisih: data.sekarang ? new Date(data.sekarang).getTime() - Date.now() : 0
    };
  } catch (err) {
    return { status: "GAGAL", mulai: null, selesai: null, selisih: 0 };
  }
}

async function cekStatusPendaftaran() {
  return (await ambilInfoStatus()).status;
}

function formatTanggal(tanggal) {
  return tanggal.toLocaleString("id-ID", {
    timeZone: "Asia/Jakarta", weekday: "long", day: "numeric", month: "long",
    year: "numeric", hour: "2-digit", minute: "2-digit"
  }) + " WIB";
}

// Menjalankan hitung mundur, lalu memuat ulang halaman saat waktunya habis
function jalankanHitungMundur(kotak, target, awalan, selisih) {
  function perbarui() {
    let sisa = Math.floor((target.getTime() - (Date.now() + selisih)) / 1000);
    if (sisa <= 0) {
      kotak.textContent = awalan + " sekarang...";
      clearInterval(jam);
      setTimeout(function () { location.reload(); }, 2000);
      return;
    }
    const hari = Math.floor(sisa / 86400); sisa %= 86400;
    const j = String(Math.floor(sisa / 3600)).padStart(2, "0"); sisa %= 3600;
    const m = String(Math.floor(sisa / 60)).padStart(2, "0");
    const d = String(sisa % 60).padStart(2, "0");
    kotak.textContent = awalan + " " + (hari > 0 ? hari + " hari " : "") + j + ":" + m + ":" + d;
  }
  kotak.hidden = false;
  const jam = setInterval(perbarui, 1000);
  perbarui();
}


/* ---------- Tombol "Daftar Sekarang" di Beranda ---------- */
async function aturTombolDaftar() {
  const tombol = document.getElementById("tombolDaftar");
  if (!tombol) return;
  const hitung = document.getElementById("hitungBeranda");

  const info = await ambilInfoStatus();
  const kini = Date.now() + info.selisih;

  if (info.status === "TUTUP") {
    tombol.classList.add("tombol-mati");
    tombol.removeAttribute("href");
    if (info.mulai && info.mulai.getTime() > kini) {
      tombol.textContent = "Pendaftaran Segera Dibuka";
      if (hitung) jalankanHitungMundur(hitung, info.mulai, "Dibuka dalam", info.selisih);
    } else {
      tombol.textContent = "Pendaftaran Ditutup";
    }
  } else if (info.status === "BUKA" && info.selesai && hitung) {
    jalankanHitungMundur(hitung, info.selesai, "Ditutup dalam", info.selisih);
  }
}


/* ---------- Formulir di halaman Pendaftaran ---------- */
async function aturFormulir() {
  const form = document.getElementById("formDaftar");
  if (!form) return;

  const kotakInfo = document.getElementById("infoPendaftaran");
  const tombolKirim = document.getElementById("tombolKirim");

  const hitung = document.getElementById("hitungMundur");
  const info = await ambilInfoStatus();
  const status = info.status;
  const kini = Date.now() + info.selisih;

  if (status === "TUTUP") {
    form.hidden = true;
    if (info.mulai && info.mulai.getTime() > kini) {
      tampilkanPesan(kotakInfo, "tutup",
        "Pendaftaran dibuka pada " + formatTanggal(info.mulai) +
        " sampai " + formatTanggal(info.selesai) + ".");
      jalankanHitungMundur(hitung, info.mulai, "Dibuka dalam", info.selisih);
    } else {
      tampilkanPesan(kotakInfo, "tutup",
        "Pendaftaran sedang ditutup. Pantau Instagram @attadris_ldkubbg untuk info pembukaan berikutnya.");
    }
    return;
  }
  if (status === "BUKA" && info.selesai) {
    jalankanHitungMundur(hitung, info.selesai, "Pendaftaran ditutup dalam", info.selisih);
  }
  if (status === "GAGAL") {
    tampilkanPesan(kotakInfo, "gagal",
      "Status pendaftaran tidak bisa dimuat. Periksa koneksi internet, lalu muat ulang halaman ini.");
  }

  form.addEventListener("submit", async function (e) {
    e.preventDefault();
    tombolKirim.disabled = true;
    tombolKirim.textContent = "Mengirim...";

    const fileBukti = document.getElementById("bukti").files[0];
    if (!fileBukti || !fileBukti.type.startsWith("image/")) {
      const pesanBukti = jenisTerpilih() === "Pengurus"
        ? "Lampirkan screenshot bukti sudah bergabung di grup WA LDK dulu ya."
        : "Lampirkan foto/screenshot bukti transfer infak dulu ya.";
      tampilkanPesan(kotakInfo, "gagal", pesanBukti);
      tombolKirim.disabled = false;
      tombolKirim.textContent = "Kirim Pendaftaran";
      return;
    }

    const data = new URLSearchParams(new FormData(form));
    data.append("aksi", "daftar");

    try {
      data.append("bukti", await kecilkanGambar(fileBukti));
    } catch (err) {
      tampilkanPesan(kotakInfo, "gagal", "Foto bukti tidak bisa dibaca. Coba pakai screenshot lain.");
      tombolKirim.disabled = false;
      tombolKirim.textContent = "Kirim Pendaftaran";
      return;
    }

    try {
      const respon = await fetch(URL_SCRIPT, { method: "POST", body: data });
      const hasil = await respon.json();

      if (hasil.ok) {
        form.reset();
        document.getElementById("pratinjauBukti").hidden = true;
        sesuaikanBukti();
        form.hidden = true;
        tampilkanPesan(kotakInfo, "sukses",
          "Alhamdulillah, pendaftaranmu sudah kami terima. Setelah seleksi, pengurus BPSDM akan mengirim link grup WhatsApp ke nomormu. Pastikan nomor WA yang kamu isi aktif ya.");
      } else {
        tampilkanPesan(kotakInfo, "gagal", hasil.pesan || "Pendaftaran gagal dikirim. Coba lagi.");
      }
    } catch (err) {
      tampilkanPesan(kotakInfo, "gagal",
        "Pendaftaran gagal dikirim. Periksa koneksi internet, lalu coba lagi.");
    }

    tombolKirim.disabled = false;
    tombolKirim.textContent = "Kirim Pendaftaran";
  });
}


/* ---------- Bukti transfer infak ---------- */
// Foto diperkecil (maks 1280 px) supaya cepat terkirim dari HP
function kecilkanGambar(file) {
  return new Promise(function (berhasil, gagal) {
    const gambar = new Image();
    const alamat = URL.createObjectURL(file);
    gambar.onload = function () {
      const skala = Math.min(1, 1280 / Math.max(gambar.width, gambar.height));
      const kanvas = document.createElement("canvas");
      kanvas.width = Math.round(gambar.width * skala);
      kanvas.height = Math.round(gambar.height * skala);
      kanvas.getContext("2d").drawImage(gambar, 0, 0, kanvas.width, kanvas.height);
      URL.revokeObjectURL(alamat);
      berhasil(kanvas.toDataURL("image/jpeg", 0.8));
    };
    gambar.onerror = function () { URL.revokeObjectURL(alamat); gagal(); };
    gambar.src = alamat;
  });
}

// Anggota: bukti transfer infak. Pengurus: screenshot sudah masuk grup WA LDK
function jenisTerpilih() {
  const pilihan = document.querySelector('input[name="jenis"]:checked');
  return pilihan ? pilihan.value : "";
}

function sesuaikanBukti() {
  const jenis = jenisTerpilih();
  const pengurus = jenis === "Pengurus";
  document.getElementById("isiFormulir").hidden = jenis === "";
  document.getElementById("bagianDivisi").hidden = !pengurus;
  document.getElementById("divisi").required = pengurus;
  if (!pengurus) document.getElementById("divisi").value = "";
  document.getElementById("kotakInfak").hidden = pengurus;
  document.getElementById("kotakPengurus").hidden = !pengurus;
  document.getElementById("labelBukti").textContent = pengurus
    ? "Screenshot Bukti Sudah Masuk Grup WA LDK"
    : "Bukti Transfer Infak (foto / screenshot)";
  document.querySelectorAll(".kartu-jenis").forEach(function (kartu) {
    kartu.classList.toggle("terpilih", kartu.querySelector("input").checked);
  });
}

function aturBukti() {
  const input = document.getElementById("bukti");
  const pratinjau = document.getElementById("pratinjauBukti");
  const salin = document.getElementById("salinRekening");
  if (!input) return;

  document.querySelectorAll('input[name="jenis"]').forEach(function (r) {
    r.addEventListener("change", sesuaikanBukti);
  });
  sesuaikanBukti();

  input.addEventListener("change", function () {
    const file = input.files[0];
    if (file && file.type.startsWith("image/")) {
      pratinjau.src = URL.createObjectURL(file);
      pratinjau.hidden = false;
    } else {
      pratinjau.hidden = true;
    }
  });

  salin.addEventListener("click", async function () {
    const nomor = document.getElementById("noRekening").textContent;
    try {
      await navigator.clipboard.writeText(nomor);
      salin.textContent = "Tersalin \u2713";
    } catch (err) {
      salin.textContent = "Salin manual: " + nomor;
    }
    setTimeout(function () { salin.textContent = "Salin No. Rekening"; }, 2500);
  });
}


function tampilkanPesan(kotak, jenis, teks) {
  if (!kotak) return;
  kotak.className = "pesan pesan-" + jenis;
  kotak.textContent = teks;
  kotak.hidden = false;
}


aturTombolDaftar();
aturFormulir();
aturBukti();
