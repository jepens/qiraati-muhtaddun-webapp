import { Link } from 'react-router-dom';
import { LegalList, LegalPage, LegalSection } from '@/components/LegalPage';
import { SITE_INFO } from '@/lib/siteInfo';

export default function SyaratKetentuan() {
  return (
    <LegalPage
      title="Syarat & Ketentuan"
      intro={
        <p>
          Syarat ini berlaku untuk penggunaan situs dan aplikasi {SITE_INFO.name} di{' '}
          {SITE_INFO.url.replace('https://', '')}, termasuk Qiraati, Doa, Jadwal Sholat, Game, dan Belajar Mengaji,
          yang dikelola oleh {SITE_INFO.operator}. Dengan memakai layanan ini, Anda menyetujui syarat berikut.
        </p>
      }
    >
      <LegalSection title="1. Layanan">
        <p>
          Layanan ini gratis dan disediakan sebagai sarana dakwah dan belajar bagi jamaah dan masyarakat umum. Fitur
          dapat ditambah, diubah, atau dihentikan sewaktu-waktu, terutama selama masa uji coba Belajar Mengaji.
        </p>
      </LegalSection>

      <LegalSection title="2. Akun">
        <LegalList>
          <li>Anda dapat masuk dengan akun Google, atau memulai Belajar Mengaji sebagai tamu tanpa akun.</li>
          <li>
            Kemajuan akun tamu hanya dapat diakses dari browser tempat akun itu dibuat. Menghapus data browser atau
            berganti perangkat dapat membuat kemajuan tersebut tidak dapat dipulihkan.
          </li>
          <li>
            Akun tamu dapat disambungkan ke akun Google kapan saja; seluruh kemajuannya ikut tersimpan di akun tersebut.
            Akun Google yang sudah pernah dipakai di situs ini tidak dapat disambungkan ke akun tamu lain.
          </li>
          <li>Anda bertanggung jawab menjaga akses ke akun Anda dan atas aktivitas yang dilakukan dengannya.</li>
        </LegalList>
      </LegalSection>

      <LegalSection title="3. Penggunaan yang wajar">
        <p>Anda setuju untuk tidak:</p>
        <LegalList>
          <li>mencoba mengakses data orang lain atau bagian layanan yang bukan untuk Anda;</li>
          <li>mengganggu atau membebani layanan, termasuk dengan program otomatis;</li>
          <li>memanipulasi skor atau papan peringkat game;</li>
          <li>memakai layanan untuk hal yang melanggar hukum atau norma agama.</li>
        </LegalList>
        <p>Akun yang melanggar dapat dibatasi atau dihapus.</p>
      </LegalSection>

      <LegalSection title="4. Konten Al-Qur'an, doa, dan jadwal sholat">
        <p>
          Teks dan audio Al-Qur&apos;an, terjemahan, tafsir, doa, dan jadwal sholat bersumber dari equran.id. Kami
          berusaha menampilkannya dengan benar, tetapi bila menemukan kekeliruan, mohon beri tahu kami. Jadwal sholat
          adalah perkiraan; ikuti pengumuman masjid setempat.
        </p>
      </LegalSection>

      <LegalSection title="5. Belajar Mengaji">
        <p>
          Materi dan latihan Belajar Mengaji adalah alat bantu latihan mandiri, bukan pengganti belajar langsung kepada
          guru atau ustadz. Umpan balik otomatis, termasuk yang akan dihasilkan oleh kecerdasan buatan, bersifat
          perkiraan dan dapat keliru. Bila ragu, tanyakan kepada guru mengaji Anda.
        </p>
      </LegalSection>

      <LegalSection title="6. Hak atas konten">
        <p>
          Tampilan aplikasi dan materi Belajar Mengaji disusun oleh pengelola dan boleh dipakai untuk belajar pribadi dan
          kegiatan dakwah yang tidak komersial. Konten dari equran.id tetap tunduk pada ketentuan sumbernya.
        </p>
      </LegalSection>

      <LegalSection title="7. Batasan tanggung jawab">
        <p>
          Layanan disediakan sebagaimana adanya, tanpa jaminan selalu tersedia atau bebas dari kesalahan. Sejauh
          diizinkan hukum, pengelola tidak bertanggung jawab atas kerugian yang timbul dari penggunaan layanan ini.
        </p>
      </LegalSection>

      <LegalSection title="8. Privasi">
        <p>
          Cara kami mengumpulkan dan memakai data dijelaskan di{' '}
          <Link to="/kebijakan-privasi" className="font-medium text-primary underline underline-offset-4">
            Kebijakan Privasi
          </Link>
          .
        </p>
      </LegalSection>

      <LegalSection title="9. Perubahan dan hukum yang berlaku">
        <p>
          Syarat ini dapat diperbarui; tanggal berlaku di atas menunjukkan versi terbaru. Syarat ini tunduk pada hukum
          Republik Indonesia.
        </p>
      </LegalSection>
    </LegalPage>
  );
}
