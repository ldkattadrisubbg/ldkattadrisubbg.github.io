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

    const data = new URLSearchParams(new FormData(form));
    data.append("aksi", "daftar");

    try {
      const respon = await fetch(URL_SCRIPT, { method: "POST", body: data });
      const hasil = await respon.json();

      if (hasil.ok) {
        form.reset();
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


function tampilkanPesan(kotak, jenis, teks) {
  if (!kotak) return;
  kotak.className = "pesan pesan-" + jenis;
  kotak.textContent = teks;
  kotak.hidden = false;
}


aturTombolDaftar();
aturFormulir();
