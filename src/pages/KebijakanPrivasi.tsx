import { LegalList, LegalPage, LegalSection } from '@/components/LegalPage';
import { SITE_INFO } from '@/lib/siteInfo';

// Every statement here must match what the app actually does. When a feature changes what data
// is collected or where it goes (for example the planned recitation recordings), update this
// page and legalEffectiveDate in src/lib/siteInfo.ts before the feature ships.
export default function KebijakanPrivasi() {
  return (
    <LegalPage
      title="Kebijakan Privasi"
      intro={
        <p>
          Kebijakan ini menjelaskan data apa yang dikumpulkan oleh situs dan aplikasi {SITE_INFO.name} di{' '}
          {SITE_INFO.url.replace('https://', '')} (termasuk Qiraati, Doa, Game, dan Belajar Mengaji), untuk apa data
          itu dipakai, dan hak Anda atas data tersebut. Pengelolanya adalah {SITE_INFO.operator}. Singkatnya: tidak ada
          iklan, tidak ada pelacak atau analitik pihak ketiga, dan data Anda tidak dijual.
        </p>
      }
    >
      <LegalSection title="1. Data yang kami kumpulkan">
        <p>Anda dapat memakai sebagian besar fitur tanpa akun. Data hanya kami simpan bila Anda masuk atau memakai fitur yang menyimpan kemajuan.</p>
        <LegalList>
          <li>
            <strong className="text-foreground">Akun Google</strong> (bila Anda memilih masuk dengan Google): nama, alamat
            email, foto profil, dan ID akun Google. Kami hanya meminta izin dasar (openid, email, profile); kami tidak
            mengakses Gmail, Drive, kontak, atau data Google Anda yang lain.
          </li>
          <li>
            <strong className="text-foreground">Akun tamu</strong> (saat Anda menekan &ldquo;Mulai belajar&rdquo; di
            Belajar Mengaji tanpa masuk): akun tanpa nama dan tanpa email. Aksesnya tersimpan di browser Anda. Bila Anda
            menyambungkannya ke akun Google, data akun Google di atas ditambahkan ke akun yang sama dan kemajuan Anda
            tetap tersimpan.
          </li>
          <li>
            <strong className="text-foreground">Data yang Anda simpan saat memakai fitur</strong>: bookmark ayat, ayat
            terakhir dibaca, catatan bacaan harian dan target khatam, skor dan pencapaian game, serta data Belajar
            Mengaji (level, jawaban tes penempatan, pelajaran yang selesai, streak, dan masjid asal link yang Anda buka,
            misalnya <code>?m=nama-masjid</code>).
          </li>
          <li>
            <strong className="text-foreground">Pengingat membaca</strong> (bila Anda menyalakannya di halaman
            Al-Qur&apos;an): alamat langganan notifikasi dari browser Anda beserta kunci enkripsinya, jam pengingat, zona
            waktu, dan jenis pengingat yang dipilih. Data ini tidak terhubung ke akun dan tidak memuat nama atau email.
            Data dihapus saat Anda mematikan pengingat, atau dengan sendirinya bila browser berhenti berlangganan.
          </li>
          <li>
            <strong className="text-foreground">Data teknis</strong>: alamat IP dan jenis browser tercatat di log server
            dan penyedia layanan kami untuk keamanan dan pemecahan masalah, tidak untuk membuat profil Anda.
          </li>
          <li>
            <strong className="text-foreground">Di perangkat Anda saja</strong>: sesi login, pengaturan tampilan baca,
            dan pilihan tampilan lain disimpan di penyimpanan browser (localStorage), tidak dikirim ke kami.
          </li>
        </LegalList>
      </LegalSection>

      <LegalSection title="2. Yang tidak kami kumpulkan">
        <LegalList>
          <li>
            <strong className="text-foreground">Kamera (Smart Mode)</strong>: gerakan tangan diproses di
            perangkat Anda. Gambar kamera tidak dikirim dan tidak disimpan. Model pengenal gerakan diunduh dari situs ini
            dan disimpan di perangkat Anda; tidak ada data Smart Mode yang dikirim ke pihak lain.
          </li>
          <li>
            <strong className="text-foreground">Lokasi</strong>: kami tidak memakai GPS. Jadwal sholat dihitung dari
            provinsi dan kota yang Anda pilih.
          </li>
          <li>
            <strong className="text-foreground">Rekaman suara</strong>: aplikasi saat ini tidak merekam atau menyimpan
            suara Anda. Sebelum fitur rekam bacaan diaktifkan, kebijakan ini akan diperbarui terlebih dahulu.
          </li>
        </LegalList>
        <p>
          Pencarian suara di Qiraati memakai fitur pengenalan suara bawaan browser Anda. Di Google Chrome, suara Anda
          diproses oleh Google sesuai kebijakan privasi Google; kami hanya menerima teks hasilnya dan tidak
          menyimpannya.
        </p>
      </LegalSection>

      <LegalSection title="3. Untuk apa data dipakai">
        <LegalList>
          <li>Menjalankan fitur: masuk, menyimpan kemajuan, dan menampilkannya lagi di perangkat lain.</li>
          <li>
            Papan peringkat game bulanan, yang bersifat <strong className="text-foreground">publik</strong>: menampilkan
            nama dari akun Google Anda (atau &ldquo;Pemain&rdquo; dengan kode singkat bila nama tidak ada) beserta
            skornya. Akun tamu tidak masuk papan peringkat.
          </li>
          <li>
            Statistik untuk pengurus masjid: jumlah peserta Belajar Mengaji per masjid, level, streak, dan keaktifan,
            ditampilkan tanpa nama dan tanpa email.
          </li>
          <li>Menjaga keamanan layanan dan mencegah penyalahgunaan.</li>
        </LegalList>
        <p>
          Penggunaan informasi yang diterima dari Google API mematuhi Google API Services User Data Policy, termasuk
          ketentuan Limited Use: data akun Google hanya dipakai untuk masuk dan menampilkan nama atau foto Anda di
          aplikasi ini, tidak untuk iklan, dan tidak dijual atau dibagikan kepada pihak lain di luar pemroses yang
          disebut di bawah.
        </p>
      </LegalSection>

      <LegalSection title="4. Siapa yang dapat melihat data Anda">
        <LegalList>
          <li>Anda sendiri. Aturan keamanan basis data (row-level security) memastikan setiap akun hanya dapat membaca dan mengubah datanya sendiri.</li>
          <li>Pengunjung lain hanya melihat nama dan skor Anda di papan peringkat game.</li>
          <li>Admin situs dapat melihat daftar akun (email dan peran) untuk mengelola hak akses, serta statistik Belajar Mengaji tanpa nama.</li>
        </LegalList>
      </LegalSection>

      <LegalSection title="5. Pihak lain yang memproses data">
        <LegalList>
          <li><strong className="text-foreground">Supabase</strong>: basis data, sistem login, dan penyimpanan file.</li>
          <li><strong className="text-foreground">Google</strong>: login dengan Google, huruf (Google Fonts), peta di halaman Tentang Kami (Google Maps), dan pengenalan suara di Chrome.</li>
          <li>
            <strong className="text-foreground">Layanan notifikasi browser</strong> (Google untuk Chrome dan Android,
            Mozilla untuk Firefox, Apple untuk Safari, Microsoft untuk Edge): meneruskan pengingat membaca ke perangkat
            Anda. Isi pengingat dienkripsi sehingga tidak dapat dibaca layanan tersebut.
          </li>
          <li><strong className="text-foreground">equran.id</strong>: teks dan audio Al-Qur&apos;an, doa, dan jadwal sholat. Permintaan diteruskan lewat server kami, sehingga equran.id tidak menerima data akun Anda.</li>
          <li><strong className="text-foreground">Penyedia server (VPS)</strong> tempat situs ini berjalan.</li>
        </LegalList>
      </LegalSection>

      <LegalSection title="6. Penyimpanan dan penghapusan">
        <p>
          Data akun dan kemajuan disimpan selama akun Anda ada. Anda dapat meminta data Anda dihapus kapan saja lewat
          email di bawah. Menghapus akun ikut menghapus semua data yang terkait dengannya: bookmark, catatan bacaan, skor,
          pencapaian, dan data Belajar Mengaji. Data akun tamu hanya dapat diakses dari browser tempat akun itu dibuat;
          menghapus data browser membuat akun tamu tidak dapat dipakai lagi.
        </p>
        <p>Semua koneksi ke situs ini dan ke layanan di atas memakai enkripsi (HTTPS).</p>
      </LegalSection>

      <LegalSection title="7. Hak Anda">
        <p>
          Sesuai Undang-Undang Nomor 27 Tahun 2022 tentang Pelindungan Data Pribadi, Anda berhak meminta salinan data
          Anda, membetulkan data yang keliru, meminta data dihapus, dan menarik persetujuan. Kirim permintaan ke email
          di bawah; kami menanggapinya secepatnya, dalam jangka waktu yang ditetapkan undang-undang tersebut.
        </p>
      </LegalSection>

      <LegalSection title="8. Anak-anak">
        <p>
          Anak di bawah 18 tahun sebaiknya memakai fitur yang menyimpan data, termasuk masuk dengan Google, dengan izin
          dan pendampingan orang tua atau wali.
        </p>
      </LegalSection>

      <LegalSection title="9. Perubahan kebijakan">
        <p>
          Bila kebijakan ini berubah, tanggal berlaku di atas akan diperbarui. Perubahan yang penting, misalnya data baru
          yang dikumpulkan, akan diumumkan di situs sebelum berlaku.
        </p>
      </LegalSection>
    </LegalPage>
  );
}
