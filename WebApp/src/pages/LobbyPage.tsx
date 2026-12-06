import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  keepPreviousData,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import {
  CheckCircle2,
  Clock,
  Eye,
  Filter,
  Gamepad2,
  Loader2,
  MessageSquare,
  RotateCcw,
  Search,
  Users,
  Zap,
} from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import { vi } from 'date-fns/locale';
import { toast } from 'sonner';
import { apiClient } from '@/lib/api';
import { PLATFORM_LABELS } from '@/lib/constants';
import { useAuthStore } from '@/store/useAuthStore';
import { useUiStore } from '@/store/useUiStore';
import { UserAvatar } from '@/components/common/UserAvatar';
import { SelectDropdown } from '@/components/common/SelectDropdown';
import type {
  Game,
  Group,
  PaginatedResponse,
  Platform,
  QuickMatchStatus,
  Zone,
  ZoneJoinRequest,
  ZoneStatus,
} from '@/types';

type SortByOption = 'newest' | 'oldest' | 'players_asc' | 'players_desc';
type SquadSizeFilter = '' | '2' | '3' | '4' | '5' | '6+';

export function LobbyPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const currentUser = useAuthStore((s) => s.user);
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const openZoneDrawer = useUiStore((s) => s.openZoneDrawer);
  const openPublicProfile = useUiStore((s) => s.openPublicProfile);
  const openLightbox = useUiStore((s) => s.openLightbox);

  const search = searchParams.get('q') || '';
  const [platform, setPlatform] = useState<Platform | 'ALL'>('ALL');
  const [selectedGameId, setSelectedGameId] = useState('');
  const [targetRank, setTargetRank] = useState('');
  const [role, setRole] = useState('');
  const [squadSizeFilter, setSquadSizeFilter] = useState<SquadSizeFilter>('');
  const [statusFilter, setStatusFilter] = useState<ZoneStatus | ''>('');
  const [sortBy, setSortBy] = useState<SortByOption>('newest');

  // Inline Quick Match Bar State
  const [qmGameId, setQmGameId] = useState('');
  const [qmSize, setQmSize] = useState<number>(5);
  const [qmRank, setQmRank] = useState('');
  const [qmRole, setQmRole] = useState('');
  const [qmBusy, setQmBusy] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const { data: games = [] } = useQuery<Game[]>({
    queryKey: ['games', 'mobile'],
    queryFn: () =>
      apiClient.get('/games/mobile') as unknown as Promise<Game[]>,
    staleTime: 5 * 60_000,
  });

  const { data: myGroups = [] } = useQuery<Group[]>({
    queryKey: ['groups'],
    queryFn: () => apiClient.get('/groups') as unknown as Promise<Group[]>,
    enabled: isAuthenticated,
  });

  const { data: qmStatus } = useQuery<QuickMatchStatus>({
    queryKey: ['quick-match-status'],
    queryFn: () =>
      apiClient.get(
        '/quick-match/status',
      ) as unknown as Promise<QuickMatchStatus>,
    enabled: isAuthenticated,
    refetchInterval: isAuthenticated ? 4000 : false,
  });

  useEffect(() => {
    if (!qmStatus?.inQueue) return;
    const timer = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [qmStatus?.inQueue]);

  const { data: myRequests = [] } = useQuery<ZoneJoinRequest[]>({
    queryKey: ['my-join-requests'],
    queryFn: () =>
      apiClient.get('/users/me/join-requests') as unknown as Promise<
        ZoneJoinRequest[]
      >,
    enabled: isAuthenticated,
  });

  const filteredGames =
    platform === 'ALL'
      ? games
      : games.filter((g) => g.platforms?.includes(platform));

  const effectiveSelectedGameId = filteredGames.some(
    (g) => g.id === selectedGameId,
  )
    ? selectedGameId
    : '';
  const activeGame = games.find((g) => g.id === effectiveSelectedGameId);
  const { data: zonesRes, isLoading } = useQuery<PaginatedResponse<Zone>>({
    queryKey: [
      'zones',
      'search',
      search,
      effectiveSelectedGameId,
      targetRank,
      role,
      statusFilter,
      sortBy,
    ],
    queryFn: () =>
      apiClient.get('/zones/search', {
        params: {
          q: search.trim() || undefined,
          gameId: effectiveSelectedGameId || undefined,
          targetRank: targetRank.trim() || undefined,
          role: role.trim() || undefined,
          status: statusFilter || undefined,
          sortBy,
          limit: 100,
        },
      }) as unknown as Promise<PaginatedResponse<Zone>>,
    placeholderData: keepPreviousData,
  });

  // Nguồn gợi ý cho bộ lọc: KHÔNG áp rank/role/status để tùy chọn không bị
  // thu hẹp theo lựa chọn hiện tại (trước đây chọn 1 rank là mất các rank khác).
  const { data: optionsRes } = useQuery<PaginatedResponse<Zone>>({
    queryKey: ['zones', 'filter-options', effectiveSelectedGameId],
    queryFn: () =>
      apiClient.get('/zones/search', {
        params: {
          gameId: effectiveSelectedGameId || undefined,
          limit: 100,
        },
      }) as unknown as Promise<PaginatedResponse<Zone>>,
    staleTime: 30_000,
    placeholderData: keepPreviousData,
  });
  const optionZones = (optionsRes?.data ?? []).filter(
    (z) =>
      platform === 'ALL' || filteredGames.some((fg) => fg.id === z.gameId),
  );

  const rawZones = zonesRes?.data ?? [];
  const zones = rawZones.filter((z) => {
    if (
      platform !== 'ALL' &&
      !filteredGames.some((fg) => fg.id === z.gameId)
    ) {
      return false;
    }
    if (squadSizeFilter) {
      const totalPlayers = z.requiredPlayers + 1;
      if (squadSizeFilter === '6+') {
        if (totalPlayers <= 5) return false;
      } else if (totalPlayers !== Number(squadSizeFilter)) {
        return false;
      }
    }
    return true;
  });

  const availableRankOptions = Array.from(
    new Set([
      ...(activeGame
        ? (activeGame.availableRanks ?? [])
        : filteredGames.flatMap((g) => g.availableRanks ?? [])),
      ...optionZones
        .map((z) => z.targetRank?.trim())
        .filter((v): v is string => Boolean(v)),
      ...(targetRank ? [targetRank] : []),
    ]),
  );
  const availableRoleOptions = Array.from(
    new Set([
      ...(activeGame
        ? (activeGame.availableRoles ?? [])
        : filteredGames.flatMap((g) => g.availableRoles ?? [])),
      ...optionZones.flatMap((z) => z.neededRoles ?? []),
      ...(role ? [role] : []),
    ]),
  );
  const effectiveQmGameId = qmGameId || games[0]?.id || '';
  const qmGame = games.find((g) => g.id === effectiveQmGameId);
  const qmElapsed =
    qmStatus?.inQueue && qmStatus.entry?.createdAt
      ? Math.max(
          0,
          Math.floor(
            (nowMs - new Date(qmStatus.entry.createdAt).getTime()) / 1000,
          ),
        )
      : 0;
  const hasActiveFilter = Boolean(
    search.trim() ||
      platform !== 'ALL' ||
      effectiveSelectedGameId ||
      targetRank ||
      role ||
      squadSizeFilter ||
      statusFilter ||
      sortBy !== 'newest',
  );

  const resetAllFilters = () => {
    setSearchParams({}, { replace: true });
    setPlatform('ALL');
    setSelectedGameId('');
    setTargetRank('');
    setRole('');
    setSquadSizeFilter('');
    setStatusFilter('');
    setSortBy('newest');
  };

  const handleQuickMatchSubmit = async () => {
    if (!isAuthenticated) {
      navigate('/login');
      return;
    }
    if (!effectiveQmGameId) return;
    setQmBusy(true);
    try {
      const res = (await apiClient.post('/quick-match/join', {
        gameId: effectiveQmGameId,
        requiredPlayers: qmSize,
        rank: qmRank || undefined,
        role: qmRole || undefined,
      })) as unknown as {
        matched: boolean;
        groupId?: string;
        game?: { name: string };
      };
      void queryClient.invalidateQueries({ queryKey: ['quick-match-status'] });
      if (res.matched && res.groupId) {
        void queryClient.invalidateQueries({ queryKey: ['groups'] });
        toast.success(`Đã ghép đủ đội ${res.game?.name || ''}!`);
        navigate(`/groups/${res.groupId}`);
      } else {
        setNowMs(Date.now());
        toast.info('Đang tìm đồng đội Quick Match...');
      }
    } catch {
      // handled
    } finally {
      setQmBusy(false);
    }
  };

  const handleQuickMatchLeave = async () => {
    setQmBusy(true);
    try {
      await apiClient.delete('/quick-match/leave');
      void queryClient.invalidateQueries({ queryKey: ['quick-match-status'] });
      toast.success('Đã hủy Quick Match');
    } catch {
      // handled
    } finally {
      setQmBusy(false);
    }
  };

  const handleQuickJoinZone = async (zone: Zone) => {
    if (!isAuthenticated) {
      navigate('/login');
      return;
    }
    try {
      const res = (await apiClient.post(
        `/zones/${zone.id}/join`,
      )) as unknown as { message?: string };
      toast.success(res?.message || 'Đã gửi yêu cầu tham gia!');
      void queryClient.invalidateQueries({ queryKey: ['zones'] });
      void queryClient.invalidateQueries({ queryKey: ['my-join-requests'] });
      void queryClient.invalidateQueries({ queryKey: ['groups'] });
    } catch {
      // handled
    }
  };

  return (
    <div className="p-4 md:p-6 space-y-5 max-w-[1440px] w-full mx-auto">
      {/* Inline Quick Match Bar (Mockup #1) */}
      <section className="rounded-2xl bg-tz-card border border-tz-border p-4 md:p-5 shadow-lg">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-2 mb-3.5">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center shrink-0">
              <Zap className="w-4 h-4 text-amber-400" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-white">
                Quick Match — Ghép đội nhanh
              </h2>
              <p className="text-xs text-slate-400">
                Chọn thông số và ghép đủ team tức thì ngay tại sảnh chính, tự
                động mở phòng chat khi đủ người.
              </p>
            </div>
          </div>
          <span className="text-xs text-slate-400 font-medium">
            {zones.filter((z) => z.status === 'OPEN').length} phòng Zone đang mở
            bên dưới
          </span>
        </div>

        {qmStatus?.inQueue && qmStatus.entry ? (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30">
            <div className="flex items-center gap-3">
              <Loader2 className="w-5 h-5 text-amber-300 animate-spin shrink-0" />
              <div className="text-xs">
                <div className="font-semibold text-white">
                  Đang tìm đồng đội {qmStatus.entry.game?.name || ''}...
                </div>
                <div className="text-slate-300 mt-0.5 flex items-center gap-2">
                  <span className="font-mono text-amber-300">
                    {String(Math.floor(qmElapsed / 60)).padStart(2, '0')}:
                    {String(qmElapsed % 60).padStart(2, '0')}
                  </span>
                  <span>•</span>
                  <span>
                    {qmStatus.queueCount}/{qmStatus.entry.requiredPlayers} người
                    trong hàng đợi
                  </span>
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={handleQuickMatchLeave}
              disabled={qmBusy}
              className="px-4 py-2 rounded-xl bg-rose-600/20 hover:bg-rose-600/30 border border-rose-500/40 text-rose-300 text-xs font-semibold cursor-pointer shrink-0"
            >
              {qmBusy ? 'Đang hủy...' : 'Rời hàng đợi'}
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-2.5 items-end">
            <div className="lg:col-span-3">
              <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                Tựa game
              </label>
              <SelectDropdown
                value={effectiveQmGameId}
                onChange={(val) => {
                  setQmGameId(val);
                  setQmRank('');
                  setQmRole('');
                }}
                options={games.map((g) => ({
                  value: g.id,
                  label: g.name,
                  iconUrl: g.iconUrl,
                }))}
                placeholder="Chọn tựa game"
              />
            </div>

            <div className="lg:col-span-2">
              <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                Quy mô đội
              </label>
              <SelectDropdown
                value={String(qmSize)}
                onChange={(val) => setQmSize(Number(val))}
                options={[2, 3, 4, 5, 6, 7, 8, 9, 10].map((sz) => ({
                  value: String(sz),
                  label: sz <= 5 ? `${sz} người (${sz}p)` : `${sz} người (Đội lớn)`,
                }))}
              />
            </div>

            <div className="lg:col-span-3">
              <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                Rank của bạn
              </label>
              <input
                type="text"
                list="qm-rank-presets"
                value={qmRank}
                onChange={(e) => setQmRank(e.target.value)}
                maxLength={60}
                placeholder="VD: Kim Cương (trống = mọi rank)"
                className="w-full px-3 py-2.5 rounded-xl bg-tz-input border border-tz-border-strong text-xs text-white placeholder:text-slate-500 focus:border-tz-accent focus:outline-none"
              />
              <datalist id="qm-rank-presets">
                {(qmGame?.availableRanks ?? []).map((r) => (
                  <option key={r} value={r} />
                ))}
              </datalist>
            </div>

            <div className="lg:col-span-2">
              <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                Vị trí (Role)
              </label>
              <input
                type="text"
                list="qm-role-presets"
                value={qmRole}
                onChange={(e) => setQmRole(e.target.value)}
                maxLength={60}
                placeholder="VD: Rừng, SP..."
                className="w-full px-3 py-2.5 rounded-xl bg-tz-input border border-tz-border-strong text-xs text-white placeholder:text-slate-500 focus:border-tz-accent focus:outline-none"
              />
              <datalist id="qm-role-presets">
                {(qmGame?.availableRoles ?? []).map((r) => (
                  <option key={r} value={r} />
                ))}
              </datalist>
            </div>

            <div className="lg:col-span-2">
              <button
                type="button"
                onClick={handleQuickMatchSubmit}
                disabled={qmBusy}
                className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-tz-accent to-tz-accent-secondary hover:opacity-90 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 shadow-lg shadow-blue-600/20 cursor-pointer"
              >
                <Zap className="w-3.5 h-3.5" />
                Tìm đội ngay
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Platform Pills + Game Filter Bar */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex items-center rounded-xl bg-tz-card border border-tz-border p-1 gap-1">
            {(['ALL', 'PC', 'CONSOLE', 'MOBILE'] as const).map((plat) => (
              <button
                key={plat}
                type="button"
                onClick={() => {
                  setPlatform(plat);
                  setSelectedGameId('');
                  setTargetRank('');
                  setRole('');
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                  platform === plat
                    ? 'bg-tz-accent text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {PLATFORM_LABELS[plat]}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-64 lg:hidden">
            <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                const v = e.target.value;
                setSearchParams(v ? { q: v } : {}, { replace: true });
              }}
              placeholder="Tìm Zone, tựa game..."
              className="w-full pl-8 pr-3 py-2 rounded-xl bg-tz-card border border-tz-border text-xs text-white focus:border-tz-accent focus:outline-none"
            />
          </div>
        </div>

        {/* Game Selector Pills */}
        <div className="flex items-center gap-2 overflow-x-auto scrollbar-none pb-1">
          <button
            type="button"
            onClick={() => {
              setSelectedGameId('');
              setTargetRank('');
              setRole('');
            }}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold shrink-0 border transition-colors cursor-pointer ${
              effectiveSelectedGameId === ''
                ? 'bg-tz-accent border-tz-accent text-white shadow-sm'
                : 'bg-tz-card border-tz-border text-slate-300 hover:bg-tz-elevated'
            }`}
          >
            Tất cả tựa game
          </button>

          {filteredGames.map((g) => {
            const active = effectiveSelectedGameId === g.id;
            return (
              <button
                key={g.id}
                type="button"
                onClick={() => {
                  setSelectedGameId(active ? '' : g.id);
                  setTargetRank('');
                  setRole('');
                }}
                className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-medium shrink-0 border transition-colors cursor-pointer ${
                  active
                    ? 'bg-blue-600/20 border-blue-500 text-white'
                    : 'bg-tz-card border-tz-border text-slate-300 hover:bg-tz-elevated'
                }`}
              >
                {g.iconUrl ? (
                  <img
                    src={g.iconUrl}
                    alt={g.name}
                    className="w-5 h-5 rounded-md object-cover"
                  />
                ) : (
                  <Gamepad2 className="w-4 h-4 text-blue-400" />
                )}
                <span>{g.name}</span>
              </button>
            );
          })}
        </div>

        {/* Game Hero Banner */}
        {activeGame && (
          <div className="relative h-28 md:h-32 rounded-2xl overflow-hidden border border-tz-border bg-tz-card shadow-lg">
            {activeGame.bannerUrl && (
              <img
                src={activeGame.bannerUrl}
                alt={activeGame.name}
                className="w-full h-full object-cover opacity-70"
              />
            )}
            <div className="absolute inset-0 bg-gradient-to-r from-tz-card via-tz-card/70 to-black/20" />
            <div className="absolute inset-0 px-5 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3.5 min-w-0">
                {activeGame.iconUrl && (
                  <img
                    src={activeGame.iconUrl}
                    alt={activeGame.name}
                    className="w-14 h-14 rounded-2xl object-cover border border-tz-border-strong shadow-lg shrink-0"
                  />
                )}
                <div className="min-w-0">
                  <div className="text-[11px] uppercase tracking-wider font-semibold text-blue-400">
                    Sảnh tựa game
                  </div>
                  <h3 className="text-lg md:text-xl font-bold text-white truncate">
                    {activeGame.name}
                  </h3>
                  <div className="text-xs text-slate-300 mt-0.5">
                    {zones.length} phòng Zone phù hợp •{' '}
                    {activeGame.platforms.join(' / ')}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Secondary Lobby Filter Row */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 pt-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs text-slate-400 mr-1">
              <Filter className="w-3.5 h-3.5" />
              Bộ lọc sảnh:
            </span>

            <SelectDropdown
              value={targetRank}
              onChange={setTargetRank}
              options={[
                { value: '', label: 'Rank mục tiêu: Tất cả' },
                ...availableRankOptions.map((rk) => ({ value: rk, label: rk })),
              ]}
              buttonClassName="!py-1.5 !bg-tz-card"
              className="min-w-[175px]"
            />

            <SelectDropdown
              value={role}
              onChange={setRole}
              options={[
                { value: '', label: 'Vị trí thiếu (Role): Tất cả' },
                ...availableRoleOptions.map((rl) => ({ value: rl, label: rl })),
              ]}
              buttonClassName="!py-1.5 !bg-tz-card"
              className="min-w-[195px]"
            />

            <SelectDropdown
              value={squadSizeFilter}
              onChange={(val) => setSquadSizeFilter(val as SquadSizeFilter)}
              options={[
                { value: '', label: 'Quy mô: Tất cả' },
                { value: '2', label: 'Team 2 người' },
                { value: '3', label: 'Team 3 người' },
                { value: '4', label: 'Team 4 người' },
                { value: '5', label: 'Team 5 người' },
                { value: '6+', label: 'Trên 5 người (6+)' },
              ]}
              buttonClassName="!py-1.5 !bg-tz-card"
              className="min-w-[165px]"
            />

            <div className="inline-flex rounded-xl bg-tz-card border border-tz-border p-0.5 text-xs">
              {(
                [
                  { val: '', label: 'Tất cả' },
                  { val: 'OPEN', label: 'Đang mở' },
                  { val: 'FULL', label: 'Đủ người' },
                ] as const
              ).map((st) => (
                <button
                  key={st.val || 'all'}
                  type="button"
                  onClick={() => setStatusFilter(st.val)}
                  className={`px-2.5 py-1 rounded-lg font-medium transition-colors cursor-pointer ${
                    statusFilter === st.val
                      ? 'bg-tz-active text-white'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {st.label}
                </button>
              ))}
            </div>

            {hasActiveFilter && (
              <button
                type="button"
                onClick={resetAllFilters}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 text-rose-300 text-xs font-medium cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                Xóa bộ lọc
              </button>
            )}
          </div>

          <SelectDropdown
            value={sortBy}
            onChange={(val) => setSortBy(val as SortByOption)}
            options={[
              { value: 'newest', label: 'Mới nhất' },
              { value: 'oldest', label: 'Cũ nhất' },
              { value: 'players_desc', label: 'Team đông trước' },
              { value: 'players_asc', label: 'Team nhỏ trước' },
            ]}
            buttonClassName="!py-1.5 !bg-tz-card"
            className="min-w-[150px]"
          />
        </div>
      </section>

      {/* Zones Grid */}
      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div
              key={idx}
              className="h-64 rounded-2xl bg-tz-card/70 border border-tz-border animate-pulse"
            />
          ))}
        </div>
      ) : zones.length === 0 ? (
        <div className="rounded-2xl border border-tz-border bg-tz-card/70 p-12 text-center">
          <Gamepad2 className="w-10 h-10 text-slate-500 mx-auto mb-3" />
          <p className="text-sm text-slate-200 font-semibold">
            Chưa có Zone phù hợp với bộ lọc hiện tại
          </p>
          <p className="text-xs text-slate-400 mt-1">
            Thử đổi tựa game, xóa từ khóa tìm kiếm hoặc tạo Zone mới ngay.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {zones.map((zone) => {
            const maxPlayers = zone.requiredPlayers + 1;
            const currentPlayers =
              zone.group?._count?.members ??
              (zone._count?.joinRequests ?? 0) + 1;
            const progressPct = Math.min(
              100,
              Math.round((currentPlayers / maxPlayers) * 100),
            );

            const isOwner = Boolean(
              currentUser && zone.ownerId === currentUser.id,
            );
            const isFull =
              zone.status === 'FULL' || currentPlayers >= maxPlayers;
            const myReq = myRequests.find((r) => r.zoneId === zone.id);
            const joinedGroup = myGroups.find((g) => g.zoneId === zone.id);
            const inGroup = Boolean(
              joinedGroup || isOwner || myReq?.status === 'APPROVED',
            );
            const groupIdToOpen = joinedGroup?.id || zone.group?.id;
            const ownerProofUrl = zone.owner?.gameProfiles?.find(
              (gp) => gp.gameId === zone.gameId,
            )?.proofImageUrl;

            return (
              <article
                key={zone.id}
                className="rounded-2xl bg-tz-card border border-tz-border hover:border-tz-accent/60 overflow-hidden flex flex-col justify-between transition-all shadow-lg hover:shadow-xl"
              >
                <div>
                  <div className="relative h-22 bg-tz-elevated overflow-hidden">
                    {zone.game?.bannerUrl && (
                      <img
                        src={zone.game.bannerUrl}
                        alt={zone.game.name}
                        className="w-full h-full object-cover opacity-75"
                      />
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-tz-card via-tz-card/40 to-black/45" />
                    <div className="absolute inset-x-4 top-3 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        {zone.game?.iconUrl ? (
                          <img
                            src={zone.game.iconUrl}
                            alt={zone.game.name}
                            className="w-8 h-8 rounded-lg object-cover border border-white/20 shadow shrink-0"
                          />
                        ) : (
                          <Gamepad2 className="w-5 h-5 text-blue-400 shrink-0" />
                        )}
                        <div className="min-w-0 drop-shadow-xs">
                          <div className="text-xs font-bold text-white truncate">
                            {zone.game?.name || 'Game'}
                          </div>
                          <div className="text-[11px] text-slate-200 flex items-center gap-1">
                            <Clock className="w-3 h-3" />
                            {formatDistanceToNow(new Date(zone.createdAt), {
                              addSuffix: true,
                              locale: vi,
                            })}
                          </div>
                        </div>
                      </div>

                      <span
                        className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full shrink-0 border backdrop-blur-xs ${
                          !isFull
                            ? 'bg-emerald-500/25 text-emerald-200 border-emerald-400/40'
                            : 'bg-black/55 text-slate-200 border-white/15'
                        }`}
                      >
                        {!isFull ? 'Đang mở' : 'Đủ người'}
                      </span>
                    </div>
                  </div>

                  <div className="px-4 pt-2 pb-4 space-y-3">
                    <div>
                      <h3
                        onClick={() => openZoneDrawer(zone.id)}
                        className="font-bold text-sm text-white hover:text-blue-400 line-clamp-2 cursor-pointer transition-colors"
                      >
                        {zone.title}
                      </h3>
                      <p className="text-xs text-slate-400 line-clamp-2 mt-1 leading-relaxed">
                        {zone.description}
                      </p>
                    </div>

                    <div className="grid grid-cols-2 gap-2 p-2.5 rounded-xl bg-tz-input border border-tz-border text-xs">
                      <div className="min-w-0">
                        <div className="text-[10px] text-slate-500">
                          Rank yêu cầu
                        </div>
                        <div className="font-semibold text-white truncate mt-0.5">
                          {zone.targetRank || 'Tự do'}
                        </div>
                      </div>
                      <div className="min-w-0">
                        <div className="text-[10px] text-slate-500">
                          Vị trí đang cần
                        </div>
                        <div className="font-semibold text-blue-300 truncate mt-0.5">
                          {zone.neededRoles?.length
                            ? zone.neededRoles.join(', ')
                            : 'Linh hoạt'}
                        </div>
                      </div>
                    </div>

                    {(zone.tags ?? []).length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {zone.tags!.map((t) => (
                          <span
                            key={t.tag.id}
                            className="px-2 py-0.5 rounded-md bg-tz-input border border-tz-border text-slate-300 text-[10px] font-medium"
                          >
                            #{t.tag.name}
                          </span>
                        ))}
                      </div>
                    )}

                    <div>
                      <div className="flex items-center justify-between text-[11px] mb-1">
                        <span className="text-slate-400 flex items-center gap-1">
                          <Users className="w-3 h-3 text-blue-400" />
                          Thành viên
                        </span>
                        <span className="font-bold text-white">
                          {currentPlayers}/{maxPlayers}
                        </span>
                      </div>
                      <div className="h-1.5 rounded-full bg-tz-input overflow-hidden">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-blue-500 to-violet-500 transition-all"
                          style={{ width: `${progressPct}%` }}
                        />
                      </div>
                    </div>
                  </div>
                </div>

                <div className="px-4 py-3 bg-tz-userpanel border-t border-tz-border space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        zone.owner && openPublicProfile(zone.owner.id)
                      }
                      className="flex items-center gap-2 min-w-0 text-left hover:opacity-90 cursor-pointer"
                    >
                      {zone.owner && (
                        <UserAvatar
                          userId={zone.owner.id}
                          username={zone.owner.username}
                          avatarUrl={zone.owner.avatarUrl}
                          size="xs"
                          showStatus
                        />
                      )}
                      <span className="text-xs font-medium text-slate-200 truncate">
                        {zone.owner?.username}
                      </span>
                    </button>

                    {ownerProofUrl && (
                      <button
                        type="button"
                        onClick={() =>
                          openLightbox(
                            ownerProofUrl,
                            `Ảnh Rank của ${zone.owner?.username}`,
                          )
                        }
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-blue-500/15 hover:bg-blue-500/25 border border-blue-500/30 text-blue-300 text-[10px] font-medium shrink-0 cursor-pointer"
                      >
                        <Eye className="w-3 h-3" />
                        Ảnh Rank
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    {inGroup && groupIdToOpen ? (
                      <button
                        type="button"
                        onClick={() => navigate(`/groups/${groupIdToOpen}`)}
                        className="py-2 px-3 rounded-xl bg-tz-success hover:bg-tz-success-hover text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <MessageSquare className="w-3.5 h-3.5" />
                        Mở Chat nhóm
                      </button>
                    ) : isOwner ? (
                      <button
                        type="button"
                        onClick={() => openZoneDrawer(zone.id)}
                        className="py-2 px-3 rounded-xl bg-tz-accent hover:bg-tz-accent-hover text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        Quản lý phòng
                      </button>
                    ) : myReq?.status === 'PENDING' ? (
                      <button
                        type="button"
                        onClick={() => openZoneDrawer(zone.id)}
                        className="py-2 px-3 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-300 text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Đã gửi YC
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={isFull}
                        onClick={() => handleQuickJoinZone(zone)}
                        className="py-2 px-3 rounded-xl bg-tz-accent hover:bg-tz-accent-hover disabled:opacity-40 text-white text-xs font-semibold cursor-pointer"
                      >
                        {!isFull ? 'Xin vào phòng' : 'Đã đủ'}
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => openZoneDrawer(zone.id)}
                      className="py-2 px-3 rounded-xl bg-tz-elevated hover:bg-tz-active text-slate-200 text-xs font-medium cursor-pointer"
                    >
                      Xem chi tiết
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
