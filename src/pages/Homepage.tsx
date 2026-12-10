import React from 'react';
import { Link } from 'react-router-dom';
import { BookOpen, Heart } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useHomepage } from '@/hooks/useHomepage';
import { HomepageSkeleton } from '@/components/skeletons/HomepageSkeleton';
import { PrayerTimesToday } from '@/components/home/PrayerTimesToday';
import { UpcomingActivities } from '@/components/home/UpcomingActivities';

const Homepage: React.FC = () => {
  const { content, loading } = useHomepage();

  if (loading) {
    return <HomepageSkeleton />;
  }

  return (
    <div className="container mx-auto space-y-10 px-4 py-6 md:space-y-14 md:py-10">
      {/* Hero. Jadwal sholat dan kegiatan di bawahnya tetap tampil walau konten ini gagal dimuat. */}
      <section className="mx-auto max-w-3xl text-center">
        {content ? (
          <>
            <p className="mb-3 font-arabic text-3xl leading-relaxed text-primary md:mb-5 md:text-5xl" lang="ar" dir="rtl">
              {content.arabic_greeting}
            </p>
            <h1 className="mb-3 text-2xl font-bold text-foreground md:mb-5 md:text-4xl">
              {content.main_title}
            </h1>
            <p className="mb-6 text-lg leading-relaxed text-muted-foreground md:mb-8 md:text-xl">
              {content.main_description}
            </p>
          </>
        ) : (
          <h1 className="mb-6 text-2xl font-bold text-foreground md:text-4xl">Masjid Al-Muhtaddun</h1>
        )}

        <Link
          to="/qiraati"
          className="btn-qiraati inline-flex items-center gap-3 px-6 py-4 no-underline md:gap-4 md:px-10 md:py-8"
        >
          <BookOpen className="h-7 w-7 shrink-0 md:h-8 md:w-8" aria-hidden="true" />
          <span className="text-left">
            <span className="block text-lg font-bold md:text-xl">{content?.qiraati_title ?? 'Qiraati'}</span>
            <span className="block text-sm opacity-90 md:text-lg">{content?.qiraati_subtitle ?? 'Baca Al-Quran'}</span>
          </span>
        </Link>
      </section>

      {/* Yang paling sering dicari jamaah: waktu sholat hari ini dan kegiatan terdekat. */}
      <div className="grid gap-4 md:gap-6 lg:grid-cols-2">
        <PrayerTimesToday />
        <UpcomingActivities />
      </div>

      {/* Announcements */}
      {content?.announcements && content.announcements.length > 0 && (
        <section aria-labelledby="home-announcements-title">
          <h2 id="home-announcements-title" className="mb-4 text-center text-xl font-bold text-primary md:mb-6 md:text-2xl">
            Pengumuman Terkini
          </h2>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 md:gap-6">
            {content.announcements.map((announcement, index) => (
              <Card
                key={index}
                className={
                  announcement.type === 'primary'
                    ? "bg-accent/20 border-accent"
                    : "bg-gold/20 border-gold"
                }
              >
                <CardHeader>
                  <CardTitle className={
                    announcement.type === 'primary'
                      ? "text-elderly-lg text-accent-foreground"
                      : "text-elderly-lg text-gold-foreground"
                  }>
                    {announcement.title}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-elderly text-muted-foreground">
                    {announcement.description}
                  </p>
                </CardContent>
              </Card>
            ))}
          </div>
        </section>
      )}

      {/* Welcome Message */}
      {content && (
        <section className="rounded-2xl border-2 border-border bg-card p-6 text-center md:p-8">
          <Heart className="mx-auto mb-4 h-12 w-12 text-gold md:mb-6 md:h-16 md:w-16" aria-hidden="true" />
          <h2 className="mb-4 text-xl font-bold text-primary md:mb-6 md:text-2xl">
            {content.welcome_title}
          </h2>
          <div className="mx-auto max-w-3xl">
            <p className="mb-6 text-lg leading-relaxed text-muted-foreground md:text-xl">
              {content.welcome_description}
            </p>
            <div className="arabic-text mb-4 text-center text-2xl font-semibold text-primary" lang="ar" dir="rtl">
              {content.quran_verse_arabic}
            </div>
            <p className="text-elderly italic text-muted-foreground">
              {content.quran_verse_translation} {content.quran_verse_reference}
            </p>
          </div>
        </section>
      )}
    </div>
  );
};

export default Homepage;
