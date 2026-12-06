import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Loader2, Users, X, Zap } from 'lucide-react';
import { toast } from 'sonner';
import { apiClient } from '@/lib/api';
import { useUiStore } from '@/store/useUiStore';
import { useAuthStore } from '@/store/useAuthStore';
import { SelectDropdown } from '@/components/common/SelectDropdown';
import type { Game, QuickMatchStatus } from '@/types';

interface JoinQuickMatchResponse {
  matched: boolean;
  inQueue?: boolean;
  queueCount?: number;
  groupId?: string;
  game?: { id: string; name: string };
}

export function QuickMatchModal() {
  const open = useUiStore((s) => s.quickMatchOpen);
  const closeQuickMatch = useUiStore((s) => s.closeQuickMatch);
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const [gameId, setGameId] = useState('');
  const [requiredPlayers, setRequiredPlayers] = useState<number>(5);
  const [rank, setRank] = useState('');
  const [role, setRole] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const { data: games = [] } = useQuery<Game[]>({
    queryKey: ['games', 'mobile'],
    queryFn: () =>
      apiClient.get('/games/mobile') as unknown as Promise<Game[]>,
    staleTime: 5 * 60_000,
    enabled: open,
  });

  const { data: qmStatus } = useQuery<QuickMatchStatus>({
    queryKey: ['quick-match-status'],
    queryFn: () =>
      apiClient.get(
        '/quick-match/status',
      ) as unknown as Promise<QuickMatchStatus>,
    enabled: isAuthenticated && open,
    refetchInterval: open && isAuthenticated ? 3000 : false,
  });

  useEffect(() => {
    if (!open || !qmStatus?.inQueue) return;
    const timer = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [open, qmStatus?.inQueue]);

  if (!open) return null;

  const effectiveGameId = gameId || games[0]?.id || '';
  const selectedGame = games.find((g) => g.id === effectiveGameId);
  const elapsedSec =
    qmStatus?.inQueue && qmStatus.entry?.createdAt
      ? Math.max(
          0,
          Math.floor(
            (nowMs - new Date(qmStatus.entry.createdAt).getTime()) / 1000,
          ),
        )
      : 0;

  const handleJoin = async () => {
    if (!isAuthenticated) {
      closeQuickMatch();
      navigate('/login');
      return;
    }
    if (!effectiveGameId) {
      toast.error('Vui lòng chọn tựa game');
      return;
    }
    setSubmitting(true);
    try {
      const res = (await apiClient.post('/quick-match/join', {
        gameId: effectiveGameId,
        requiredPlayers,
        rank: rank || undefined,
        role: role || undefined,
      })) as unknown as JoinQuickMatchResponse;

      void queryClient.invalidateQueries({ queryKey: ['quick-match-status'] });
      if (res.matched && res.groupId) {
        void queryClient.invalidateQueries({ queryKey: ['groups'] });
        toast.success(
          `Đã ghép đủ đội ${res.game?.name || ''}! Đang mở phòng chat...`,
        );
        closeQuickMatch();
        navigate(`/groups/${res.groupId}`);
      } else {
        setNowMs(Date.now());
        toast.info(
          'Đã vào hàng đợi Quick Match! Hệ thống sẽ tự mở chat khi đủ người.',
        );
      }
    } catch {
      // handled by interceptor
    } finally {
      setSubmitting(false);
    }
  };

  const handleLeave = async () => {
    setSubmitting(true);
    try {
      await apiClient.delete('/quick-match/leave');
      void queryClient.invalidateQueries({ queryKey: ['quick-match-status'] });
      toast.success('Đã rời khỏi hàng đợi Quick Match');
    } catch {
      // handled by interceptor
    } finally {
      setSubmitting(false);
    }
  };

  const formatDuration = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  return (
    <div
      className="fixed inset-0 z-[75] bg-black/75 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={closeQuickMatch}
    >
      <div
        className="w-full max-w-lg bg-tz-card border border-tz-border-strong rounded-2xl overflow-hidden shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="relative h-24 bg-tz-elevated border-b border-tz-border">
          {selectedGame?.bannerUrl && (
            <img
              src={selectedGame.bannerUrl}
              alt={selectedGame.name}
              className="w-full h-full object-cover opacity-35"
            />
          )}
          <div className="absolute inset-0 bg-gradient-to-r from-tz-card via-tz-card/85 to-transparent" />
          <div className="absolute inset-0 px-6 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-amber-500/20 border border-amber-500/40 flex items-center justify-center">
                <Zap className="w-5 h-5 text-amber-400" />
              </div>
              <div>
                <h2 className="text-base font-bold text-white">
                  Quick Match — Ghép đội nhanh
                </h2>
                <p className="text-xs text-slate-400">
                  Tự động tạo Group & mở Chat khi đủ đội
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={closeQuickMatch}
              className="p-1.5 rounded-lg bg-black/30 text-slate-300 hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="p-6 space-y-4">
          {qmStatus?.inQueue && qmStatus.entry ? (
            <div className="p-5 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-center space-y-3">
              <div className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-amber-500/20 text-amber-300">
                <Loader2 className="w-6 h-6 animate-spin" />
              </div>
              <div>
                <div className="text-sm font-semibold text-white">
                  Đang tìm đồng đội {qmStatus.entry.game?.name || ''}...
                </div>
                <div className="text-xs text-slate-300 mt-1 flex items-center justify-center gap-3">
                  <span className="font-mono text-amber-300 text-sm">
                    {formatDuration(elapsedSec)}
                  </span>
                  <span>•</span>
                  <span className="inline-flex items-center gap-1">
                    <Users className="w-3.5 h-3.5" />
                    {qmStatus.queueCount}/{qmStatus.entry.requiredPlayers} người
                    trong hàng đợi
                  </span>
                </div>
                {(qmStatus.entry.rank || qmStatus.entry.role) && (
                  <div className="text-[11px] text-slate-400 mt-1.5">
                    {qmStatus.entry.rank ? `Rank: ${qmStatus.entry.rank}` : ''}{' '}
                    {qmStatus.entry.role ? `• Role: ${qmStatus.entry.role}` : ''}
                  </div>
                )}
              </div>
              <button
                type="button"
                onClick={handleLeave}
                disabled={submitting}
                className="px-5 py-2.5 rounded-xl bg-rose-600/20 hover:bg-rose-600/30 border border-rose-500/40 text-rose-300 text-xs font-semibold cursor-pointer"
              >
                {submitting ? 'Đang hủy...' : 'Rời hàng đợi'}
              </button>
            </div>
          ) : (
            <>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Tựa game
                </label>
                <SelectDropdown
                  value={effectiveGameId}
                  onChange={(val) => {
                    setGameId(val);
                    setRank('');
                    setRole('');
                  }}
                  options={games.map((g) => ({
                    value: g.id,
                    label: g.name,
                    iconUrl: g.iconUrl,
                  }))}
                  placeholder="Chọn tựa game"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Quy mô đội hình (2–10 người)
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {[2, 3, 4, 5, 6, 7, 8, 9, 10].map((size) => (
                    <button
                      key={size}
                      type="button"
                      onClick={() => setRequiredPlayers(size)}
                      className={`py-2 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                        requiredPlayers === size
                          ? 'bg-tz-accent border-tz-accent text-white'
                          : 'bg-tz-input border-tz-border-strong text-slate-300 hover:border-slate-500'
                      }`}
                    >
                      {size} người
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">
                    Rank của bạn
                  </label>
                  <input
                    type="text"
                    value={rank}
                    onChange={(e) => setRank(e.target.value)}
                    maxLength={60}
                    placeholder="VD: Kim Cương (trống = mọi rank)"
                    className="w-full px-3 py-2.5 rounded-xl bg-tz-input border border-tz-border-strong text-xs text-white placeholder:text-slate-500 focus:border-tz-accent focus:outline-none"
                  />
                  {(selectedGame?.availableRanks ?? []).length > 0 && (
                    <div className="flex flex-wrap gap-1 mt-1.5">
                      {selectedGame!.availableRanks.slice(0, 6).map((r) => (
                        <button
                          key={r}
                          type="button"
                          onClick={() => setRank(r)}
                          className="px-2 py-0.5 rounded bg-tz-elevated hover:bg-tz-active text-[10px] text-slate-300 cursor-pointer"
                        >
                          {r}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">
                    Vị trí (Role)
                  </label>
                  <input
                    type="text"
                    value={role}
                    onChange={(e) => setRole(e.target.value)}
                    maxLength={60}
                    placeholder="VD: Rừng, SP (trống = linh hoạt)"
                    className="w-full px-3 py-2.5 rounded-xl bg-tz-input border border-tz-border-strong text-xs text-white placeholder:text-slate-500 focus:border-tz-accent focus:outline-none"
                  />
                  {(selectedGame?.availableRoles ?? []).length > 0 && (
                    <div className="flex flex-wrap gap-1 mt-1.5">
                      {selectedGame!.availableRoles.slice(0, 6).map((r) => (
                        <button
                          key={r}
                          type="button"
                          onClick={() => setRole(r)}
                          className="px-2 py-0.5 rounded bg-tz-elevated hover:bg-tz-active text-[10px] text-slate-300 cursor-pointer"
                        >
                          {r}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <button
                type="button"
                onClick={handleJoin}
                disabled={submitting}
                className="w-full py-3 rounded-xl bg-gradient-to-r from-tz-accent to-tz-accent-secondary hover:opacity-90 text-white text-sm font-semibold flex items-center justify-center gap-2 shadow-lg shadow-blue-600/20 cursor-pointer"
              >
                <Zap className="w-4 h-4" />
                {submitting ? 'Đang kết nối...' : 'Tìm đội ngay'}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
