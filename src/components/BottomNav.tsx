import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Menu } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';
import { isNavItemActive, primaryNavItems, secondaryNavItems } from '@/lib/navigation';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';

const itemClass = (active: boolean) =>
  cn(
    'flex h-full w-full flex-col items-center justify-center gap-1 text-xs font-medium transition-colors',
    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring',
    active ? 'text-primary' : 'text-muted-foreground hover:text-foreground'
  );

const ItemIcon = ({ icon: Icon, active }: { icon: LucideIcon; active: boolean }) => (
  <span
    className={cn(
      'flex h-7 w-14 max-w-full items-center justify-center rounded-full transition-colors',
      active && 'bg-primary/15'
    )}
  >
    <Icon className="h-5 w-5" aria-hidden="true" />
  </span>
);

/**
 * Navigasi bawah untuk layar di bawah breakpoint xl: empat tujuan utama dengan label
 * yang selalu terlihat, ditambah "Lainnya" untuk sisanya. Di xl ke atas bilah atas
 * (Navbar) sudah memuat semua tautan, jadi komponen ini disembunyikan.
 */
export const BottomNav = () => {
  const { pathname } = useLocation();
  const [moreOpen, setMoreOpen] = useState(false);
  const moreActive = secondaryNavItems.some((item) => isNavItemActive(pathname, item.path));

  return (
    <>
      <nav
        aria-label="Navigasi utama"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-card xl:hidden"
        style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
      >
        <ul className="mx-auto grid h-16 max-w-lg grid-cols-5">
          {primaryNavItems.map((item) => {
            const active = isNavItemActive(pathname, item.path);
            return (
              <li key={item.path}>
                <Link to={item.path} aria-current={active ? 'page' : undefined} className={itemClass(active)}>
                  <ItemIcon icon={item.icon} active={active} />
                  <span className="max-w-full truncate px-1">{item.shortName ?? item.name}</span>
                </Link>
              </li>
            );
          })}
          <li>
            <button
              type="button"
              onClick={() => setMoreOpen(true)}
              aria-haspopup="dialog"
              aria-expanded={moreOpen}
              className={itemClass(moreActive)}
            >
              <ItemIcon icon={Menu} active={moreActive} />
              <span className="max-w-full truncate px-1">Lainnya</span>
            </button>
          </li>
        </ul>
      </nav>

      <Sheet open={moreOpen} onOpenChange={setMoreOpen}>
        <SheetContent
          side="bottom"
          className="rounded-t-2xl px-4 pt-5"
          style={{ paddingBottom: 'calc(1rem + env(safe-area-inset-bottom, 0px))' }}
        >
          <SheetHeader className="text-left">
            <SheetTitle>Menu lainnya</SheetTitle>
            <SheetDescription className="sr-only">Tautan ke halaman lain di situs ini.</SheetDescription>
          </SheetHeader>
          <ul className="mt-3 space-y-1">
            {secondaryNavItems.map((item) => {
              const Icon = item.icon;
              const active = isNavItemActive(pathname, item.path);
              return (
                <li key={item.path}>
                  <Link
                    to={item.path}
                    onClick={() => setMoreOpen(false)}
                    aria-current={active ? 'page' : undefined}
                    className={cn(
                      'flex min-h-12 items-center gap-3 rounded-lg px-3 text-base font-medium transition-colors',
                      'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                      active ? 'bg-primary/15 text-primary' : 'text-foreground hover:bg-secondary'
                    )}
                  >
                    <Icon className="h-5 w-5 shrink-0" aria-hidden="true" />
                    {item.name}
                  </Link>
                </li>
              );
            })}
          </ul>
        </SheetContent>
      </Sheet>
    </>
  );
};
