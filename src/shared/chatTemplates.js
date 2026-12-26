export const CHAT_TEMPLATE_GROUPS = [
  {
    id: 'otomatis',
    title: 'Pesan Otomatis',
    subtitle: 'Pesan yang dikirim otomatis oleh bot tanpa dipicu perintah.'
  },
  {
    id: 'notifikasi',
    title: 'Notifikasi Pesanan & Saldo',
    subtitle: 'Pesan yang dikirim saat status pesanan atau saldo berubah.'
  },
  {
    id: 'percakapan',
    title: 'Balasan Perintah & Percakapan',
    subtitle: 'Panduan, sapaan, dan alur utama percakapan dengan bot.'
  },
  {
    id: 'pesanan',
    title: 'Status & Hasil Pesanan',
    subtitle: 'Balasan saat pesanan dibuat, diubah, dibatalkan, atau dicek.'
  },
  {
    id: 'kesalahan',
    title: 'Pesan Kesalahan',
    subtitle: 'Pesan saat input tidak valid atau terjadi kendala.'
  }
];

export const CHAT_TEMPLATES = [
  {
    id: 'sambutan',
    group: 'otomatis',
    title: 'Sambutan karyawan baru',
    subtitle: 'Dikirim ke karyawan baru yang belum pernah disambut.',
    placeholders: ['jam_tutup', 'jam_pengingat', 'lokasi'],
    default: `📢 *Bot Pemesanan Makan Siang LUI*

Halo Bapak/Ibu,

Pemesanan makan siang sekarang dapat dilakukan melalui WhatsApp bot di nomor ini.

Cara pesan:
1. Langsung tulis pesanan seperti biasa, contoh: "nasi goreng pedas 2, es teh"
2. Jumlah tidak wajib—kalau tidak ditulis dihitung 1
3. Cek ringkasan, lalu ketik *EDIT*, *BATAL*, atau *GAS* untuk menyimpan

Perintah lain:
• *SALDO* — cek saldo
• *PESANAN* — lihat pesanan hari ini
• *BATAL* — batalkan pesanan
• *BANTU* — panduan lengkap

Pemesanan ditutup pukul *{{jam_tutup}} WIB*.

Terima kasih.`
  },
  {
    id: 'pengingat',
    group: 'otomatis',
    title: 'Pengingat harian',
    subtitle: 'Dikirim ke karyawan yang belum memesan pada jam pengingat.',
    placeholders: ['jam_tutup', 'jam_pengingat', 'lokasi'],
    default: `🍱 *Pemesanan Makan Siang LUI*

Pemesanan makan siang hari ini sudah dibuka.
Langsung balas chat ini dengan pesanan kamu, contoh:
nasi goreng pedas 2, es teh
Jumlah tidak wajib—kalau tidak ditulis, dihitung 1.
Pemesanan ditutup pukul *{{jam_tutup}} WIB*.

• *SALDO* — cek saldo
• *PESANAN* — lihat pesanan hari ini
• *BANTU* — panduan lengkap`
  },
  {
    id: 'pesanan_selesai',
    group: 'notifikasi',
    title: 'Pesanan siap diambil',
    subtitle: 'Dikirim saat admin menyelesaikan pesanan.',
    placeholders: ['nama', 'pesanan', 'harga', 'sisa_saldo', 'lokasi'],
    default: `✅ *Pesanan Siap Diambil*

Halo {{nama}}, pesanan makan siang kamu sudah selesai dan bisa diambil di *{{lokasi}}*.

{{pesanan}}

*Total harga:* {{harga}}
*Sisa saldo:* {{sisa_saldo}}

Terima kasih.`
  },
  {
    id: 'saldo_kurang',
    group: 'notifikasi',
    title: 'Saldo kurang',
    subtitle: 'Dikirim saat saldo karyawan tidak cukup untuk pesanan.',
    placeholders: ['nama', 'saldo', 'harga', 'kekurangan', 'lokasi'],
    default: `⚠️ *Saldo Tidak Cukup*

Halo {{nama}}, pesanan kamu belum bisa diproses karena saldo kurang *{{kekurangan}}*.

*Total harga:* {{harga}}
*Saldo kamu:* {{saldo}}

Silakan top up ke admin terlebih dahulu.`
  },
  {
    id: 'ping',
    group: 'percakapan',
    title: 'Balasan PING',
    subtitle: 'Dipakai untuk mengecek apakah bot aktif.',
    placeholders: [],
    default: `🏓 *Pong!*
Bot LUI Lunch Assistant aktif dan siap menerima pesan.`
  },
  {
    id: 'bantuan',
    group: 'percakapan',
    title: 'Panduan BANTU',
    subtitle: 'Dikirim saat karyawan mengetik BANTU, HELP, atau MENU.',
    placeholders: ['catatan_alur'],
    default: `🤖 *LUI Lunch Assistant*

Langsung tulis pesanan untuk memesan, contoh:
"nasi goreng pedas 2, es teh"
Jumlah tidak wajib—kalau tidak ditulis, dihitung 1.
Setelah itu ketik *GAS* untuk menyimpan, *EDIT* untuk mengubah, atau *BATAL* untuk membatalkan.

Perintah yang tersedia:
• *TAMBAH* — tambah menu ke pesanan yang menunggu harga
• *PESANAN* — lihat status pesanan hari ini
• *BATAL* — batalkan pesanan
• *SALDO* — cek saldo kamu
• *BANTU* — tampilkan panduan ini

{{catatan_alur}}`
  },
  {
    id: 'salam',
    group: 'percakapan',
    title: 'Sapaan',
    subtitle: 'Dikirim saat karyawan menyapa bot.',
    placeholders: ['bantuan'],
    default: `👋 *Halo!* Langsung tulis pesanan kalau mau pesan makan siang.

{{bantuan}}`
  },
  {
    id: 'mulai_pesan',
    group: 'percakapan',
    title: 'Balasan perintah PESAN',
    subtitle: 'Dikirim saat karyawan mengetik PESAN.',
    placeholders: [],
    default: `🍱 *Pesan Makan Siang*

Langsung tulis pesanan kamu, contoh: "nasi goreng pedas 2, es teh".
Jumlah tidak wajib—kalau tidak ditulis, dihitung 1.

Ketik *BANTU* untuk melihat perintah lain.`
  },
  {
    id: 'pesanan_ditutup',
    group: 'percakapan',
    title: 'Pesanan sudah ditutup',
    subtitle: 'Dikirim saat pemesanan berada di luar jadwal buka.',
    placeholders: ['jam_tutup'],
    default: `⏰ *Pemesanan Sudah Ditutup*

Pemesanan makan siang hari ini ditutup pukul *{{jam_tutup}} WIB*.
Silakan coba lagi besok.`
  },
  {
    id: 'ringkasan_pesanan',
    group: 'percakapan',
    title: 'Ringkasan konfirmasi pesanan',
    subtitle: 'Ditampilkan sebelum karyawan mengetik GAS untuk menyimpan.',
    placeholders: ['judul', 'perubahan', 'ringkasan', 'label_edit'],
    default: `{{judul}}

{{perubahan}}
{{ringkasan}}

Ada yang mau diubah?
• Ketik *EDIT* untuk {{label_edit}}
• Ketik *BATAL* untuk membatalkan
• Ketik *GAS* untuk menyimpan`
  },
  {
    id: 'ubah_pesanan',
    group: 'percakapan',
    title: 'Prompt ubah pesanan',
    subtitle: 'Dikirim saat karyawan mengetik EDIT pada ringkasan pesanan.',
    placeholders: ['judul', 'target', 'lainnya'],
    default: `{{judul}}

Tulis {{target}} saja. {{lainnya}} tetap dipertahankan.

• Ganti nama: contoh "nasi ayam goreng"
• Ubah jumlah: contoh "ayam goreng 2"
• Tambah menu: contoh "kerupuk"
• Hapus menu: contoh "HAPUS es teh"

Kalau jumlah tidak ditulis, jumlah sebelumnya tetap dipakai.
Ketik *BATAL* untuk membatalkan.`
  },
  {
    id: 'tambah_prompt',
    group: 'percakapan',
    title: 'Prompt perintah TAMBAH',
    subtitle: 'Dikirim saat karyawan menambah menu ke pesanan yang menunggu harga.',
    placeholders: ['id', 'pesanan'],
    default: `🧾 *Tambah Menu — Pesanan #{{id}}*

Isi pesanan saat ini:
{{pesanan}}

Kirim menu tambahan seperti biasa. Jumlah tidak wajib—kalau tidak ditulis, dihitung 1.
Contoh:
air putih, kerupuk 2

Setelah itu bot akan menampilkan ringkasan tambahan untuk dicek. Ketik *BATAL* untuk membatalkan proses.`
  },
  {
    id: 'konfirmasi_tidak_dikenal',
    group: 'percakapan',
    title: 'Balasan konfirmasi tidak dikenal',
    subtitle: 'Dikirim saat karyawan mengetik selain GAS, EDIT, atau BATAL.',
    placeholders: [],
    default: 'Ketik *GAS* untuk menyimpan, *EDIT* untuk mengubah, atau *BATAL* untuk membatalkan.'
  },
  {
    id: 'nomor_belum_terdaftar',
    group: 'percakapan',
    title: 'Nomor belum terdaftar',
    subtitle: 'Dikirim saat nomor WhatsApp belum ada di data karyawan.',
    placeholders: [],
    default: `❌ *Nomor Belum Terdaftar*

Nomor WhatsApp ini belum terdaftar sebagai karyawan.
Silakan hubungi admin untuk mendaftarkan nomor kamu.`
  },
  {
    id: 'belum_hadir',
    group: 'percakapan',
    title: 'Belum tercatat hadir',
    subtitle: 'Dikirim saat absensi karyawan hari ini belum berstatus Hadir.',
    placeholders: [],
    default: `⚠️ *Belum Bisa Memesan*

Status kehadiran kamu hari ini belum tercatat *Hadir*.
Silakan hubungi admin terlebih dahulu.`
  },
  {
    id: 'pesanan_aktif',
    group: 'pesanan',
    title: 'Masih ada pesanan aktif',
    subtitle: 'Dikirim saat karyawan membuat pesanan baru tetapi masih punya pesanan menunggu harga.',
    placeholders: ['pesanan'],
    default: `⏳ *Masih Ada Pesanan Aktif*

Kamu masih punya pesanan hari ini yang menunggu konfirmasi harga:

{{pesanan}}

Pilihan:
• Ketik *TAMBAH* untuk menambah menu
• Ketik *BATAL* untuk membatalkan pesanan
• Ketik *PESANAN* untuk melihat status`
  },
  {
    id: 'pesanan_diproses',
    group: 'pesanan',
    title: 'Pesanan sedang diproses',
    subtitle: 'Dikirim saat karyawan membuat pesanan baru tetapi pesanan lama masih diproses.',
    placeholders: ['id', 'pesanan'],
    default: `🍳 *Pesanan Sedang Diproses*

Pesanan #{{id}} sudah dikonfirmasi dan sedang diproses.

{{pesanan}}

Ketik *PESANAN* untuk melihat detail.`
  },
  {
    id: 'pesanan_selesai_hari_ini',
    group: 'pesanan',
    title: 'Sudah ada pesanan selesai',
    subtitle: 'Dikirim saat karyawan ingin memesan lagi setelah pesanannya selesai hari ini.',
    placeholders: [],
    default: `✅ Kamu sudah punya pesanan selesai hari ini.

Hubungi admin jika perlu perubahan atau pesanan tambahan.`
  },
  {
    id: 'proses_dibatalkan',
    group: 'pesanan',
    title: 'Proses pesanan dibatalkan',
    subtitle: 'Dikirim saat karyawan mengetik BATAL di tengah alur pesanan.',
    placeholders: [],
    default: `✅ *Proses pesanan dibatalkan.*

Tidak ada perubahan yang disimpan.
Langsung tulis pesanan baru jika ingin mulai lagi.`
  },
  {
    id: 'tambahan_tersimpan',
    group: 'pesanan',
    title: 'Menu tambahan tersimpan',
    subtitle: 'Dikirim setelah menu tambahan berhasil disimpan.',
    placeholders: ['id'],
    default: `✅ *Menu Tambahan Tersimpan*

Menu tambahan sudah ditambahkan ke pesanan #{{id}}.
Total harga akan dikonfirmasi oleh admin.

Ketik *PESANAN* untuk melihat status pesanan.`
  },
  {
    id: 'pesanan_aktif_lain',
    group: 'pesanan',
    title: 'Masih ada pesanan menunggu harga',
    subtitle: 'Dikirim saat penyimpanan ditolak karena masih ada pesanan aktif.',
    placeholders: [],
    default: `⏳ Kamu masih punya pesanan yang menunggu harga.

Ketik *TAMBAH* untuk menambah menu atau *BATAL* untuk membatalkan.`
  },
  {
    id: 'pesanan_tersimpan',
    group: 'pesanan',
    title: 'Pesanan berhasil disimpan',
    subtitle: 'Dikirim setelah karyawan mengetik GAS dan pesanan tersimpan.',
    placeholders: ['nomor'],
    default: `✅ *Pesanan Berhasil Disimpan*{{nomor}}

Admin akan mengonfirmasi harga pesanan kamu.
Ketik *PESANAN* untuk memeriksa status.`
  },
  {
    id: 'tambah_sedang_diproses',
    group: 'pesanan',
    title: 'Tidak bisa tambah menu',
    subtitle: 'Dikirim saat pesanan sudah diproses sehingga tidak bisa ditambah.',
    placeholders: ['id'],
    default: `⚠️ Pesanan #{{id}} sudah diproses dan tidak bisa ditambah menu.

Ketik *PESANAN* untuk melihat status.`
  },
  {
    id: 'tidak_ada_pesanan_aktif',
    group: 'pesanan',
    title: 'Tidak ada pesanan aktif',
    subtitle: 'Dikirim saat perintah TAMBAH dipakai tetapi tidak ada pesanan menunggu harga.',
    placeholders: [],
    default: `ℹ️ Tidak ada pesanan aktif yang menunggu harga.

Langsung tulis pesanan untuk membuat pesanan baru.`
  },
  {
    id: 'batal_sedang_diproses',
    group: 'pesanan',
    title: 'Tidak bisa dibatalkan',
    subtitle: 'Dikirim saat pesanan sudah diproses dan saldo sudah dipotong.',
    placeholders: ['id'],
    default: `❌ Pesanan #{{id}} sudah diproses, saldo sudah dipotong, dan tidak bisa dibatalkan.

Hubungi admin jika perlu bantuan.`
  },
  {
    id: 'tidak_ada_pesanan_dibatalkan',
    group: 'pesanan',
    title: 'Tidak ada yang bisa dibatalkan',
    subtitle: 'Dikirim saat perintah BATAL dipakai tanpa pesanan menunggu harga.',
    placeholders: [],
    default: `ℹ️ Tidak ada pesanan yang menunggu harga untuk dibatalkan.

Ketik *PESANAN* untuk melihat status pesanan hari ini.`
  },
  {
    id: 'batal_berhasil',
    group: 'pesanan',
    title: 'Pesanan berhasil dibatalkan',
    subtitle: 'Dikirim setelah pesanan menunggu harga berhasil dibatalkan.',
    placeholders: ['id'],
    default: `✅ *Pesanan #{{id}} Berhasil Dibatalkan*

Langsung tulis pesanan baru jika ingin memesan lagi.`
  },
  {
    id: 'info_saldo',
    group: 'pesanan',
    title: 'Info saldo',
    subtitle: 'Dikirim saat karyawan mengetik SALDO.',
    placeholders: ['nama', 'saldo'],
    default: `💰 *Info Saldo*

Nama: *{{nama}}*
Saldo saat ini: *{{saldo}}*

Langsung tulis pesanan untuk memesan atau ketik *PESANAN* untuk melihat pesanan hari ini.`
  },
  {
    id: 'belum_ada_pesanan',
    group: 'pesanan',
    title: 'Belum ada pesanan hari ini',
    subtitle: 'Dikirim saat perintah PESANAN dipakai tetapi belum ada pesanan.',
    placeholders: [],
    default: `📋 Belum ada pesanan hari ini.

Langsung tulis pesanan untuk mulai memesan.`
  },
  {
    id: 'daftar_pesanan',
    group: 'pesanan',
    title: 'Daftar pesanan hari ini',
    subtitle: 'Dikirim saat karyawan mengetik PESANAN dan sudah punya pesanan.',
    placeholders: ['daftar_pesanan'],
    default: `📋 *Pesanan Kamu Hari Ini*

{{daftar_pesanan}}

Ketik *BANTU* untuk melihat semua perintah.`
  },
  {
    id: 'pesanan_tidak_terbaca',
    group: 'kesalahan',
    title: 'Pesanan tidak terbaca',
    subtitle: 'Dikirim saat teks pesanan pertama kali tidak bisa dipahami.',
    placeholders: ['error'],
    default: `❌ *Pesanan belum bisa dibaca*

{{error}}

Langsung tulis pesanan seperti biasa, misalnya "nasi goreng pedas 2, es teh". Jumlah tidak wajib—kalau tidak ditulis, dihitung 1.

Perintah lain:
• *SALDO* — cek saldo
• *PESANAN* — lihat pesanan hari ini
• *BANTU* — panduan lengkap`
  },
  {
    id: 'tambahan_tidak_terbaca',
    group: 'kesalahan',
    title: 'Tambahan tidak terbaca',
    subtitle: 'Dikirim saat menu tambahan pada alur TAMBAH tidak bisa dipahami.',
    placeholders: ['error'],
    default: `❌ *Pesanan belum bisa dibaca*

{{error}}

Tulis pesanan seperti biasa, misalnya "nasi goreng pedas 2, es teh". Jumlah tidak wajib—kalau tidak ditulis, dihitung 1.

Catatan opsional setelah tanda |:
nasi goreng 2 | tanpa sambal

Ketik *BATAL* untuk membatalkan.`
  },
  {
    id: 'ubah_tidak_valid',
    group: 'kesalahan',
    title: 'Perubahan pesanan tidak valid',
    subtitle: 'Dikirim saat perintah ubah pesanan tidak bisa diterapkan.',
    placeholders: ['error'],
    default: `❌ *Perubahan belum bisa diterapkan*

{{error}}

Tulis menu yang mau diubah, menu baru untuk ditambah, atau HAPUS <menu>. Contoh: "nasi ayam goreng" atau "HAPUS es teh".

Ketik *BATAL* untuk membatalkan.`
  },
  {
    id: 'gagal_simpan_pesanan',
    group: 'kesalahan',
    title: 'Gagal menyimpan pesanan',
    subtitle: 'Dikirim saat pesanan gagal disimpan ke Google Sheets.',
    placeholders: [],
    default: `❌ Maaf, pesanan gagal disimpan ke Google Sheets.

Silakan ketik *GAS* untuk mencoba lagi atau hubungi admin.`
  },
  {
    id: 'error_umum',
    group: 'kesalahan',
    title: 'Kendala umum',
    subtitle: 'Dikirim saat bot mengalami kesalahan tak terduga.',
    placeholders: [],
    default: `⚠️ Maaf, terjadi kendala saat memproses permintaan.

Silakan coba lagi atau hubungi admin.`
  }
];

export const DEFAULT_CHAT_TEMPLATES = Object.fromEntries(
  CHAT_TEMPLATES.map(template => [template.id, template.default])
);

export const CHAT_TEMPLATE_BY_ID = Object.fromEntries(
  CHAT_TEMPLATES.map(template => [template.id, template])
);
