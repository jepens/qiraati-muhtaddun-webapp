// Facts about the site used by the legal pages (privacy policy, terms). Keep them true: Google's
// OAuth consent screen links to these pages, and users rely on the contact to reach us.
export const SITE_INFO = {
  name: 'Masjid Al-Muhtaddun',
  url: 'https://almuhtadun.com',
  /** Who is responsible for the site and its data (pengendali data pribadi). */
  operator: 'Pengurus Masjid Al-Muhtaddun',
  /** Where privacy questions and deletion requests go. */
  contactEmail: 'almuhtadun.masjid@gmail.com',
  address: 'Perum PTB, RT.6/RW.5, Kelapa Dua Wetan, Ciracas, Jakarta Timur 13730',
  /** Date the current privacy policy and terms take effect. */
  legalEffectiveDate: '11 Desember 2026',
} as const;
