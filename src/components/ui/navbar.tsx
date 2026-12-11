import { Link, useLocation } from 'react-router-dom';
import { LogIn, LogOut, Bookmark, LayoutDashboard, TrendingUp, GraduationCap, UserRound } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useAuth } from '@/hooks/use-auth';
import { isNavItemActive, primaryNavItems, secondaryNavItems } from '@/lib/navigation';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { GoogleIcon } from '@/components/GoogleIcon';

const desktopNavItems = [...primaryNavItems, ...secondaryNavItems];

/**
 * Bilah atas. Di bawah breakpoint xl hanya memuat nama masjid dan tombol akun, karena
 * tautan halaman ada di navigasi bawah (BottomNav). Di xl ke atas semua tautan tampil
 * dalam satu baris.
 */
export const Navbar = () => {
  const { pathname } = useLocation();

  return (
    <header className="border-b border-border bg-card">
      <div className="container mx-auto flex h-14 items-center justify-between gap-4 px-4 xl:h-16">
        <Link to="/" className="min-w-0 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          <span className="block truncate text-lg font-bold leading-tight text-primary xl:text-xl">
            Masjid Al-Muhtaddun
          </span>
          <span className="hidden font-arabic text-sm leading-tight text-muted-foreground xl:block" lang="ar" dir="rtl">
            بِسْمِ اللَّهِ الرَّحْمَنِ الرَّحِيم
          </span>
        </Link>

        <nav aria-label="Navigasi utama" className="hidden items-center gap-1 xl:flex">
          {desktopNavItems.map((item) => {
            const Icon = item.icon;
            const active = isNavItemActive(pathname, item.path);
            return (
              <Link
                key={item.path}
                to={item.path}
                aria-current={active ? 'page' : undefined}
                aria-label={item.barName ? item.name : undefined}
                title={item.barName ? item.name : undefined}
                className={cn(
                  'flex items-center gap-2 whitespace-nowrap rounded-lg px-3 py-2 text-base font-medium transition-colors',
                  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                  active
                    ? 'bg-primary text-primary-foreground'
                    : 'text-muted-foreground hover:bg-secondary hover:text-foreground'
                )}
              >
                <Icon className="hidden h-4 w-4 2xl:block" aria-hidden="true" />
                {item.barName ?? item.name}
              </Link>
            );
          })}
        </nav>

        <div className="shrink-0">
          <AuthButtons />
        </div>
      </div>
    </header>
  );
};

/**
 * Tamu = pengguna anonim yang dibuat saat memulai /belajar. Kemajuannya terikat pada sesi di
 * browser ini, dan keluar dari sesi itu menghapusnya untuk selamanya, jadi menu tamu sengaja
 * tidak punya tombol Keluar. Menyambungkan tamu ke akun menyusul (rencana MVP, T21).
 */
const GuestMenu = () => {
  const { linkGoogle } = useAuth();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label="Menu tamu"
        className={cn(
          'flex h-10 items-center gap-2 rounded-lg border border-primary px-3 text-sm font-medium text-foreground outline-none transition-colors',
          'hover:bg-primary/10 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background'
        )}
      >
        <UserRound className="h-4 w-4 text-primary" aria-hidden="true" />
        <span>Tamu</span>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-64">
        <DropdownMenuLabel>
          <div className="flex flex-col space-y-1">
            <p className="text-sm font-medium leading-none">Anda masuk sebagai tamu</p>
            <p className="text-xs font-normal leading-snug text-muted-foreground">
              Kemajuan Anda baru tersimpan di browser ini. Sambungkan ke Google supaya aman dan bisa dibuka di perangkat lain.
            </p>
          </div>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem className="cursor-pointer font-medium" onSelect={() => void linkGoogle()}>
          <GoogleIcon className="mr-2 h-4 w-4" />
          <span>Sambungkan ke Google</span>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild className="cursor-pointer">
          <Link to="/belajar">
            <GraduationCap className="mr-2 h-4 w-4" />
            <span>Belajar mengaji</span>
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild className="cursor-pointer">
          <Link to="/bookmark">
            <Bookmark className="mr-2 h-4 w-4" />
            <span>Bookmark</span>
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild className="cursor-pointer">
          <Link to="/progress">
            <TrendingUp className="mr-2 h-4 w-4" />
            <span>Progress Baca</span>
          </Link>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
};

const AuthButtons = () => {
  const { user, signOut, isAuthenticated, isAdmin } = useAuth();

  if (isAuthenticated && user?.is_anonymous) return <GuestMenu />;

  if (isAuthenticated && user) {
    return (
      <DropdownMenu>
        <DropdownMenuTrigger
          aria-label="Menu akun"
          className="rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
        >
          <Avatar className="h-10 w-10 border-2 border-primary cursor-pointer hover:opacity-80 transition-opacity">
            <AvatarImage src={user.user_metadata?.avatar_url} alt={user.email || 'User'} />
            <AvatarFallback className="bg-primary text-primary-foreground">
              {user.email?.charAt(0).toUpperCase() || 'U'}
            </AvatarFallback>
          </Avatar>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-56">
          <DropdownMenuLabel>
            <div className="flex flex-col space-y-1">
              <p className="text-sm font-medium leading-none">{user.user_metadata?.full_name || user.email || 'User'}</p>
              <p className="text-xs leading-none text-muted-foreground">{user.email}</p>
            </div>
          </DropdownMenuLabel>
          <DropdownMenuSeparator />
          <DropdownMenuItem asChild className="cursor-pointer">
            <Link to="/bookmark">
              <Bookmark className="mr-2 h-4 w-4" />
              <span>Bookmark</span>
            </Link>
          </DropdownMenuItem>
          <DropdownMenuItem asChild className="cursor-pointer">
            <Link to="/progress">
              <TrendingUp className="mr-2 h-4 w-4" />
              <span>Progress Baca</span>
            </Link>
          </DropdownMenuItem>
          {isAdmin && (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuItem asChild className="cursor-pointer">
                <Link to="/admin">
                  <LayoutDashboard className="mr-2 h-4 w-4" />
                  <span>Admin Dashboard</span>
                </Link>
              </DropdownMenuItem>
            </>
          )}
          <DropdownMenuSeparator />
          <DropdownMenuItem onClick={() => signOut()} className="cursor-pointer text-destructive focus:text-destructive">
            <LogOut className="mr-2 h-4 w-4" />
            <span>Keluar</span>
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    );
  }

  return (
    <Link
      to="/login"
      className={cn(
        'flex h-10 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground transition-colors',
        'hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background'
      )}
    >
      <LogIn className="h-4 w-4" aria-hidden="true" />
      <span>Masuk</span>
    </Link>
  );
}; 