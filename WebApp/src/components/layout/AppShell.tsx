import { useState, type FormEvent } from 'react';
import {
  Link,
  NavLink,
  Outlet,
  useLocation,
  useNavigate,
  useSearchParams,
} from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Compass,
  ExternalLink,
  FolderKanban,
  Gamepad2,
  LogOut,
  Menu,
  MessageSquare,
  Plus,
  Search,
  Settings,
  Smartphone,
  Trophy,
  UserCircle2,
  Users,
  X,
  Zap,
} from 'lucide-react';
import { apiClient } from '@/lib/api';
import { MOBILE_DOWNLOAD_URL } from '@/lib/links';
import { disconnectSocket } from '@/lib/socket';
import { useAuthStore } from '@/store/useAuthStore';
import { useUiStore } from '@/store/useUiStore';
import { SocketProvider } from '@/components/providers/SocketProvider';
import { NotificationPopover } from '@/components/layout/NotificationPopover';
import { ThemeSwitcher } from '@/components/common/ThemeSwitcher';
import { UserAvatar } from '@/components/common/UserAvatar';
import teamzoneLogo from '@/assets/logo.png';
import { PublicProfileModal } from '@/components/common/PublicProfileModal';
import { QuickMatchModal } from '@/components/common/QuickMatchModal';
import { ImageLightboxModal } from '@/components/common/ImageLightboxModal';
import { ZoneDetailDrawer } from '@/components/zones/ZoneDetailDrawer';
import { CreateZoneModal } from '@/components/zones/CreateZoneModal';
import type {
  Friendship,
  Group,
  QuickMatchStatus,
  Zone,
  ZoneInvite,
} from '@/types';

const ROUTE_TITLES: Array<{
  match: (path: string) => boolean;
  title: string;
  subtitle: string;
}> = [
  {
    match: (p) => p === '/',
    title: 'Sảnh Zone',
    subtitle: 'Quick Match tự động & phòng chờ theo Rank, Role',
  },
  {
    match: (p) => p.startsWith('/my-zones'),
    title: 'Phòng của tôi',
    subtitle: 'Quản lý Zone đã tạo & theo dõi yêu cầu xin vào',
  },
  {
    match: (p) => p.startsWith('/friends'),
    title: 'Bạn bè & Lời mời',
    subtitle: 'Kết nối bạn chơi game, lời mời vào Zone & danh sách chặn',
  },
  {
    match: (p) => p.startsWith('/leaderboard'),
    title: 'Bảng xếp hạng',
    subtitle: 'Xếp hạng uy tín đồng đội & lượt yêu thích cộng đồng',
  },
  {
    match: (p) => p.startsWith('/profile'),
    title: 'Hồ sơ cá nhân',
    subtitle: 'Thiết lập thông tin, hồ sơ game & ảnh chứng minh Rank',
  },
  {
    match: (p) => p.startsWith('/groups'),
    title: 'Phòng Chat Nhóm',
    subtitle: 'Trò chuyện realtime, đánh giá uy tín & quản lý thành viên',
  },
];

export function AppShell() {
  const user = useAuthStore((s) => s.user);
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const refreshToken = useAuthStore((s) => s.refreshToken);
  const logout = useAuthStore((s) => s.logout);

  const openQuickMatch = useUiStore((s) => s.openQuickMatch);
  const openCreateZone = useUiStore((s) => s.openCreateZone);

  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [topSearch, setTopSearch] = useState('');
  const displayedTopSearch =
    location.pathname === '/' ? (searchParams.get('q') ?? '') : topSearch;

  const { data: myGroups = [] } = useQuery<Group[]>({
    queryKey: ['groups'],
    queryFn: () => apiClient.get('/groups') as unknown as Promise<Group[]>,
    enabled: isAuthenticated,
  });

  const { data: friendRequests = [] } = useQuery<Friendship[]>({
    queryKey: ['friend-requests'],
    queryFn: () =>
      apiClient.get('/friends/requests') as unknown as Promise<Friendship[]>,
    enabled: isAuthenticated,
  });

  const { data: zoneInvites = [] } = useQuery<ZoneInvite[]>({
    queryKey: ['zone-invites'],
    queryFn: () =>
      apiClient.get('/users/me/zone-invites') as unknown as Promise<
        ZoneInvite[]
      >,
    enabled: isAuthenticated,
  });

  const { data: myZones = [] } = useQuery<Zone[]>({
    queryKey: ['zones', 'my'],
    queryFn: () => apiClient.get('/zones/my') as unknown as Promise<Zone[]>,
    enabled: isAuthenticated,
  });

  const { data: qmStatus } = useQuery<QuickMatchStatus>({
    queryKey: ['quick-match-status'],
    queryFn: () =>
      apiClient.get(
        '/quick-match/status',
      ) as unknown as Promise<QuickMatchStatus>,
    enabled: isAuthenticated,
  });

  const pendingFriendBadge = friendRequests.length + zoneInvites.length;
  const pendingZoneRequestCount = myZones.reduce(
    (sum, z) =>
      sum +
      (z.joinRequests?.filter((r) => r.status === 'PENDING').length ?? 0),
    0,
  );

  const routeMeta =
    ROUTE_TITLES.find((r) => r.match(location.pathname)) ?? ROUTE_TITLES[0];

  const handleLogout = async () => {
    try {
      if (refreshToken) {
        await apiClient.post('/auth/logout', { refreshToken });
      }
    } catch {
      // Ignore logout network error
    } finally {
      disconnectSocket();
      logout();
    }
  };

  const handleTopSearch = (e: FormEvent) => {
    e.preventDefault();
    const cleaned = displayedTopSearch.trim();
    navigate(cleaned ? `/?q=${encodeURIComponent(cleaned)}` : '/');
  };

  const handleCreateZoneClick = () => {
    if (!isAuthenticated) {
      navigate('/login');
      return;
    }
    openCreateZone(null);
  };

  const handleQuickMatchClick = () => {
    if (!isAuthenticated) {
      navigate('/login');
      return;
    }
    openQuickMatch();
  };

  const navItems = [
    { to: '/', label: 'Sảnh Zone', icon: Compass, end: true, badge: 0 },
    {
      to: '/my-zones',
      label: 'Phòng của tôi',
      icon: FolderKanban,
      badge: pendingZoneRequestCount,
    },
    { to: '/friends', label: 'Bạn bè', icon: Users, badge: pendingFriendBadge },
    { to: '/leaderboard', label: 'Bảng xếp hạng', icon: Trophy, badge: 0 },
    { to: '/profile', label: 'Hồ sơ', icon: UserCircle2, badge: 0 },
  ];

  const sidebarContent = (
    <div className="flex flex-col h-full bg-tz-sidebar border-r border-tz-border select-none">
      {/* Brand Header */}
      <div className="h-16 px-4 flex items-center justify-between border-b border-tz-border shrink-0">
        <Link to="/" className="flex items-center gap-2.5 min-w-0">
          <img
            src={teamzoneLogo}
            alt="TeamZoneVN Logo"
            className="w-9 h-9 rounded-xl object-contain shrink-0"
          />
          <div className="min-w-0">
            <div className="font-heading text-sm tracking-wide text-white leading-none truncate">
              TeamZoneVN
            </div>
            <div className="text-[11px] text-slate-400 mt-1 truncate">
              Gaming Lobby Hub
            </div>
          </div>
        </Link>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          className="md:hidden p-1.5 rounded-lg text-slate-400 hover:text-white cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Scrollable Navigation + Joined Groups */}
      <div className="flex-1 overflow-y-auto px-2.5 py-4 space-y-5">
        <div>
          <div className="px-2.5 mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-400">
            Khám phá
          </div>
          <nav className="space-y-0.5">
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  onClick={() => setMobileMenuOpen(false)}
                  className={({ isActive }) =>
                    `flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-sm font-medium transition-colors ${
                      isActive
                        ? 'bg-tz-active text-white'
                        : 'text-slate-400 hover:text-slate-100 hover:bg-tz-elevated'
                    }`
                  }
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </span>
                  {item.badge > 0 && (
                    <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-rose-500 text-white text-[11px] font-bold flex items-center justify-center shrink-0">
                      {item.badge > 99 ? '99+' : item.badge}
                    </span>
                  )}
                </NavLink>
              );
            })}
            <a
              href={MOBILE_DOWNLOAD_URL}
              target="_blank"
              rel="noreferrer"
              onClick={() => setMobileMenuOpen(false)}
              className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-sm font-medium text-blue-300 hover:text-white hover:bg-tz-elevated transition-colors"
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <Smartphone className="w-4 h-4 shrink-0" />
                <span className="truncate">Tải App Mobile</span>
              </span>
              <ExternalLink className="w-3.5 h-3.5 text-slate-500 shrink-0" />
            </a>
          </nav>
        </div>

        {/* Joined Groups Channel List (Live!) */}
        <div>
          <div className="px-2.5 mb-2 flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Nhóm đang tham gia ({myGroups.length})
            </span>
            <button
              type="button"
              onClick={handleCreateZoneClick}
              title="Tạo Zone mới"
              className="p-1 rounded-md text-slate-400 hover:text-white hover:bg-tz-elevated cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>

          {!isAuthenticated ? (
            <div className="mx-2 p-3 rounded-xl bg-tz-elevated/60 border border-tz-border text-xs text-slate-400">
              Đăng nhập để xem phòng Chat đội hình của bạn.
            </div>
          ) : myGroups.length === 0 ? (
            <div className="mx-2 p-3 rounded-xl bg-tz-input/60 border border-tz-border text-[11px] text-slate-500 flex items-center gap-2">
              <MessageSquare className="w-3.5 h-3.5 shrink-0" />
              <span>Chưa vào nhóm chat nào</span>
            </div>
          ) : (
            <div className="space-y-1">
              {myGroups.map((group) => (
                <NavLink
                  key={group.id}
                  to={`/groups/${group.id}`}
                  onClick={() => setMobileMenuOpen(false)}
                  className={({ isActive }) =>
                    `flex items-center gap-2.5 px-2.5 py-2 rounded-xl transition-colors ${
                      isActive
                        ? 'bg-tz-active text-white'
                        : 'text-slate-300 hover:bg-tz-elevated'
                    }`
                  }
                >
                  <div className="w-8 h-8 rounded-lg bg-tz-input border border-tz-border-strong overflow-hidden flex items-center justify-center shrink-0">
                    {group.game?.iconUrl ? (
                      <img
                        src={group.game.iconUrl}
                        alt={group.game.name}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <Gamepad2 className="w-4 h-4 text-blue-400" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-semibold truncate">
                      {group.zone?.title || group.game?.name}
                    </div>
                    <div className="text-[11px] text-slate-400 truncate">
                      {group._count?.members ?? 1} thành viên •{' '}
                      {group.game?.name}
                    </div>
                  </div>
                </NavLink>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Bottom Discord User Panel */}
      <div className="p-2.5 border-t border-tz-border bg-tz-userpanel shrink-0">
        {user ? (
          <div className="flex items-center gap-2.5 p-1.5 rounded-xl">
            <Link
              to="/profile"
              onClick={() => setMobileMenuOpen(false)}
              className="flex items-center gap-2.5 min-w-0 flex-1 hover:opacity-90"
            >
              <UserAvatar
                userId={user.id}
                username={user.username}
                avatarUrl={user.avatarUrl}
                size="sm"
                showStatus
              />
              <div className="min-w-0 flex-1">
                <div className="text-xs font-semibold text-white truncate">
                  {user.username}
                </div>
                <div className="text-[11px] text-emerald-400 truncate">
                  Đang trực tuyến
                </div>
              </div>
            </Link>
            <div className="flex items-center gap-0.5 shrink-0">
              <Link
                to="/profile"
                onClick={() => setMobileMenuOpen(false)}
                title="Hồ sơ & Cài đặt"
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-tz-elevated"
              >
                <Settings className="w-4 h-4" />
              </Link>
              <button
                type="button"
                onClick={handleLogout}
                title="Đăng xuất"
                className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-2">
            <Link
              to="/login"
              className="py-2 rounded-xl bg-tz-accent hover:bg-tz-accent-hover text-center text-xs font-semibold text-white"
            >
              Đăng nhập
            </Link>
            <Link
              to="/register"
              className="py-2 rounded-xl bg-tz-elevated hover:bg-slate-700 text-center text-xs font-semibold text-slate-200"
            >
              Đăng ký
            </Link>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-tz-app text-slate-100 flex">
      <SocketProvider />

      {/* Desktop Fixed Sidebar */}
      <aside className="hidden md:block w-64 h-screen sticky top-0 shrink-0 z-30">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer Sidebar */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/70 md:hidden flex"
          onClick={() => setMobileMenuOpen(false)}
        >
          <div className="w-72 h-full" onClick={(e) => e.stopPropagation()}>
            {sidebarContent}
          </div>
        </div>
      )}

      {/* Right Main Area */}
      <div className="flex-1 min-w-0 flex flex-col min-h-screen bg-tz-main">
        {/* Topbar */}
        <header className="h-16 px-4 md:px-6 border-b border-tz-border bg-tz-topbar/95 backdrop-blur-md sticky top-0 z-20 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="md:hidden p-2 rounded-xl bg-tz-elevated text-slate-300 hover:text-white cursor-pointer"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="text-sm md:text-base font-bold text-white truncate">
                  {routeMeta.title}
                </h1>
                <span className="hidden xl:inline text-slate-600">|</span>
                <span className="hidden xl:inline text-xs text-slate-400 truncate">
                  {routeMeta.subtitle}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <form
              onSubmit={handleTopSearch}
              className="hidden lg:flex items-center relative w-64"
            >
              <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3" />
              <input
                type="text"
                value={displayedTopSearch}
                onChange={(e) => {
                  const v = e.target.value;
                  if (location.pathname === '/') {
                    setSearchParams(v ? { q: v } : {}, { replace: true });
                  } else {
                    setTopSearch(v);
                  }
                }}
                placeholder="Tìm Zone, tựa game, rank..."
                className="w-full pl-8 pr-3 py-1.5 rounded-xl bg-tz-input border border-tz-border focus:border-tz-accent focus:outline-none text-xs text-white placeholder:text-slate-500"
              />
            </form>

            {(location.pathname !== '/' || Boolean(qmStatus?.inQueue)) && (
              <button
                type="button"
                onClick={handleQuickMatchClick}
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                  qmStatus?.inQueue
                    ? 'bg-amber-500/20 border-amber-400/60 text-amber-200 animate-pulse'
                    : 'bg-tz-elevated hover:bg-tz-active border-tz-border-strong text-amber-300'
                }`}
              >
                <Zap className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">
                  {qmStatus?.inQueue ? 'Đang tìm đội...' : 'Quick Match'}
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={handleCreateZoneClick}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-tz-accent hover:bg-tz-accent-hover text-white text-xs font-semibold shadow-sm cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Tạo Zone</span>
            </button>

            <ThemeSwitcher />

            <NotificationPopover />
          </div>
        </header>

        {/* Main Content */}
        <main className="flex-1 min-w-0 min-h-0 flex flex-col">
          <Outlet />
        </main>
      </div>

      {/* Global Overlays */}
      <ZoneDetailDrawer />
      <CreateZoneModal />
      <QuickMatchModal />
      <PublicProfileModal />
      <ImageLightboxModal />
    </div>
  );
}
