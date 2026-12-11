import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { SITE_INFO } from '@/lib/siteInfo';

/** Layout for the privacy policy and terms: readable width, plain hierarchy, contact at the end. */
export function LegalPage({ title, intro, children }: { title: string; intro: ReactNode; children: ReactNode }) {
  return (
    <article className="container mx-auto max-w-3xl px-4 py-10 md:py-14">
      <h1 className="text-3xl font-bold text-foreground md:text-4xl">{title}</h1>
      <p className="mt-2 text-sm text-muted-foreground">Berlaku sejak {SITE_INFO.legalEffectiveDate}</p>
      <div className="mt-6 text-base leading-relaxed text-foreground">{intro}</div>
      <div className="mt-8 space-y-8">{children}</div>
      <LegalSection title="Hubungi kami">
        <p>
          {SITE_INFO.operator}
          <br />
          {SITE_INFO.address}
          <br />
          Email:{' '}
          <a href={`mailto:${SITE_INFO.contactEmail}`} className="font-medium text-primary underline underline-offset-4">
            {SITE_INFO.contactEmail}
          </a>
        </p>
      </LegalSection>
      <p className="mt-10 text-sm text-muted-foreground">
        Lihat juga:{' '}
        <Link to="/kebijakan-privasi" className="text-primary underline underline-offset-4">
          Kebijakan Privasi
        </Link>{' '}
        ·{' '}
        <Link to="/syarat-ketentuan" className="text-primary underline underline-offset-4">
          Syarat &amp; Ketentuan
        </Link>
      </p>
    </article>
  );
}

export function LegalSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-8 space-y-3 text-muted-foreground">
      <h2 className="text-xl font-semibold text-foreground">{title}</h2>
      {children}
    </section>
  );
}

export function LegalList({ children }: { children: ReactNode }) {
  return <ul className="list-disc space-y-2 pl-6">{children}</ul>;
}
