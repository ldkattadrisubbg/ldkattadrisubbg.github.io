/* URL_SCRIPT diambil dari file config.js */


/* ---------- Membaca status BUKA / TUTUP ---------- */
async function cekStatusPendaftaran() {
  try {
    const respon = await fetch(URL_SCRIPT);
    const data = await respon.json();
    return data.status === "BUKA" ? "BUKA" : "TUTUP";
  } catch (err) {
    return "GAGAL";
  }
}


/* ---------- Tombol "Daftar Sekarang" di Beranda ---------- */
async function aturTombolDaftar() {
  const tombol = document.getElementById("tombolDaftar");
  if (!tombol) return;

  const status = await cekStatusPendaftaran();
  if (status === "TUTUP") {
    tombol.textContent = "Pendaftaran Ditutup";
    tombol.classList.add("tombol-mati");
    tombol.removeAttribute("href");
  }
}


/* ---------- Formulir di halaman Pendaftaran ---------- */
async function aturFormulir() {
  const form = document.getElementById("formDaftar");
  if (!form) return;

  const kotakInfo = document.getElementById("infoPendaftaran");
  const tombolKirim = document.getElementById("tombolKirim");

  const status = await cekStatusPendaftaran();
  if (status === "TUTUP") {
    form.hidden = true;
    tampilkanPesan(kotakInfo, "tutup",
      "Pendaftaran sedang ditutup. Pantau Instagram @attadris_ldkubbg untuk info pembukaan berikutnya.");
    return;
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
      const pesanBukti = document.getElementById("jenis").value === "Pengurus"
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
function sesuaikanBukti() {
  const jenis = document.getElementById("jenis");
  if (!jenis) return;
  const pengurus = jenis.value === "Pengurus";
  document.getElementById("kotakInfak").hidden = pengurus;
  document.getElementById("kotakPengurus").hidden = !pengurus;
  document.getElementById("labelBukti").textContent = pengurus
    ? "Screenshot Bukti Sudah Masuk Grup WA LDK"
    : "Bukti Transfer Infak (foto / screenshot)";
}

function aturBukti() {
  const input = document.getElementById("bukti");
  const pratinjau = document.getElementById("pratinjauBukti");
  const salin = document.getElementById("salinRekening");
  if (!input) return;

  document.getElementById("jenis").addEventListener("change", sesuaikanBukti);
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
