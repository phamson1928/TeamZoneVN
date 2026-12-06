import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Award, Crown, Heart, Medal, Trophy } from 'lucide-react';
import { apiClient } from '@/lib/api';
import { useUiStore } from '@/store/useUiStore';
import { UserAvatar } from '@/components/common/UserAvatar';
import { SelectDropdown } from '@/components/common/SelectDropdown';
import type {
  Game,
  LikesLeaderboardEntry,
  ReputationLeaderboardEntry,
} from '@/types';

type LeaderboardMode = 'reputation' | 'likes';
type LeaderboardPeriod = 'week' | 'month' | 'all';

interface LeaderboardRow {
  rank: number;
  userId: string;
  username: string;
  avatarUrl: string | null;
  score: number;
}

export function LeaderboardPage() {
  const [mode, setMode] = useState<LeaderboardMode>('reputation');
  const [period, setPeriod] = useState<LeaderboardPeriod>('all');
  const [gameId, setGameId] = useState('');
  const openPublicProfile = useUiStore((s) => s.openPublicProfile);

  const { data: games = [] } = useQuery<Game[]>({
    queryKey: ['games', 'mobile'],
    queryFn: () =>
      apiClient.get('/games/mobile') as unknown as Promise<Game[]>,
    staleTime: 5 * 60_000,
  });

  const { data: rows = [], isLoading } = useQuery<LeaderboardRow[]>({
    queryKey: ['leaderboard', mode, period, gameId],
    queryFn: async () => {
      if (mode === 'reputation') {
        const res = (await apiClient.get('/leaderboard/reputation', {
          params: {
            period,
            gameId: gameId || undefined,
          },
        })) as unknown as { data: ReputationLeaderboardEntry[] };
        return (res.data ?? []).map((item) => ({
          rank: item.rank,
          userId: item.userId,
          username: item.username,
          avatarUrl: item.avatarUrl,
          score: item.reputationScore,
        }));
      }

      const res = (await apiClient.get('/leaderboard/users', {
        params: {
          period,
          gameId: gameId || undefined,
        },
      })) as unknown as { data: LikesLeaderboardEntry[] };
      return (res.data ?? []).map((item) => ({
        rank: item.rank,
        userId: item.userId,
        username: item.username,
        avatarUrl: item.avatarUrl,
        score: item.likeCount,
      }));
    },
  });

  const top1 = rows[0];
  const top2 = rows[1];
  const top3 = rows[2];
  const restRows = rows.slice(3);

  const podiumItems = [
    { item: top2, place: 2, height: 'md:mt-6', border: 'border-slate-500/40' },
    {
      item: top1,
      place: 1,
      height: '',
      border: 'border-amber-400/60 shadow-xl shadow-amber-500/10',
    },
    {
      item: top3,
      place: 3,
      height: 'md:mt-8',
      border: 'border-orange-500/40',
    },
  ];

  const scoreLabel = mode === 'reputation' ? 'đánh giá uy tín' : 'lượt tim';

  return (
    <div className="p-4 md:p-6 space-y-6 max-w-6xl w-full mx-auto">
      {/* Header + Controls */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center shrink-0">
            <Trophy className="w-5 h-5 text-amber-400" />
          </div>
          <div>
            <h2 className="text-lg md:text-xl font-bold text-white">
              Bảng Xếp Hạng Cộng Đồng
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Xếp hạng minh bạch dựa trên đánh giá từ các đồng đội từng chung
              Group & lượt yêu thích.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex rounded-xl bg-tz-card border border-tz-border p-1 text-xs">
            <button
              type="button"
              onClick={() => setMode('reputation')}
              className={`px-3 py-1.5 rounded-lg font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                mode === 'reputation'
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Award className="w-3.5 h-3.5" />
              Uy tín (Group)
            </button>
            <button
              type="button"
              onClick={() => setMode('likes')}
              className={`px-3 py-1.5 rounded-lg font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                mode === 'likes'
                  ? 'bg-rose-600 text-white'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Heart className="w-3.5 h-3.5" />
              Lượt tim
            </button>
          </div>

          <SelectDropdown
            value={gameId}
            onChange={setGameId}
            options={[
              { value: '', label: 'Tất cả tựa game' },
              ...games.map((g) => ({
                value: g.id,
                label: g.name,
                iconUrl: g.iconUrl,
              })),
            ]}
            buttonClassName="!py-2 !bg-tz-card"
            className="min-w-[175px]"
          />

          <div className="inline-flex rounded-xl bg-tz-card border border-tz-border p-1 text-xs">
            {(
              [
                { id: 'week', label: 'Tuần này' },
                { id: 'month', label: 'Tháng này' },
                { id: 'all', label: 'Mọi thời đại' },
              ] as const
            ).map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setPeriod(p.id)}
                className={`px-2.5 py-1.5 rounded-lg font-medium cursor-pointer ${
                  period === p.id
                    ? 'bg-tz-active text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-52 rounded-2xl bg-tz-card/70 border border-tz-border animate-pulse"
            />
          ))}
        </div>
      ) : rows.length === 0 ? (
        <div className="p-12 rounded-2xl bg-tz-card/70 border border-tz-border text-center space-y-2">
          <Medal className="w-10 h-10 text-slate-500 mx-auto" />
          <div className="text-sm font-semibold text-white">
            Chưa có dữ liệu bảng xếp hạng cho bộ lọc này
          </div>
          <p className="text-xs text-slate-400">
            Hãy thử chọn khoảng thời gian "Mọi thời đại" hoặc tựa game khác.
          </p>
        </div>
      ) : (
        <>
          {/* Top 3 Podium (#2 - #1 - #3) */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-start">
            {podiumItems.map(({ item, place, height, border }) =>
              item ? (
                <button
                  key={item.userId}
                  type="button"
                  onClick={() => openPublicProfile(item.userId)}
                  className={`w-full text-left rounded-2xl bg-tz-card border ${border} p-5 transition-transform hover:-translate-y-0.5 cursor-pointer ${height}`}
                >
                  <div className="flex items-center justify-between mb-4">
                    <span
                      className={`text-sm font-black ${
                        place === 1
                          ? 'text-amber-400'
                          : place === 2
                            ? 'text-slate-300'
                            : 'text-orange-400'
                      }`}
                    >
                      #{place}
                    </span>
                    {place === 1 && <Crown className="w-5 h-5 text-amber-400" />}
                  </div>

                  <div className="flex flex-col items-center text-center">
                    <UserAvatar
                      userId={item.userId}
                      username={item.username}
                      avatarUrl={item.avatarUrl}
                      size="xl"
                      showStatus
                    />
                    <div className="mt-3 text-base font-bold text-white truncate max-w-full">
                      {item.username}
                    </div>
                    <div className="mt-4 pt-3 border-t border-tz-border w-full flex items-center justify-center gap-2">
                      <span className="text-xl font-black text-amber-400">
                        {item.score}
                      </span>
                      <span className="text-xs text-slate-400">
                        {scoreLabel}
                      </span>
                    </div>
                  </div>
                </button>
              ) : (
                <div key={place} className="hidden md:block" />
              ),
            )}
          </div>

          {/* Remaining List */}
          {restRows.length > 0 && (
            <div className="rounded-2xl bg-tz-card border border-tz-border overflow-hidden">
              <div className="px-5 py-3.5 border-b border-tz-border bg-tz-elevated/60 flex items-center justify-between">
                <span className="text-xs font-bold text-white">
                  Chi tiết bảng xếp hạng ({rows.length} game thủ)
                </span>
                {mode === 'reputation' && (
                  <span className="text-[11px] text-amber-300">
                    Chỉ tính đánh giá từ đồng đội chung Group
                  </span>
                )}
              </div>
              <div className="divide-y divide-slate-800/80">
                {restRows.map((row) => (
                  <button
                    key={row.userId}
                    type="button"
                    onClick={() => openPublicProfile(row.userId)}
                    className="w-full px-5 py-3 flex items-center justify-between gap-4 hover:bg-tz-elevated/60 transition-colors text-left cursor-pointer"
                  >
                    <div className="flex items-center gap-4 min-w-0">
                      <span className="w-8 text-xs font-bold text-slate-400">
                        #{row.rank}
                      </span>
                      <UserAvatar
                        userId={row.userId}
                        username={row.username}
                        avatarUrl={row.avatarUrl}
                        size="sm"
                        showStatus
                      />
                      <span className="text-sm font-semibold text-white truncate">
                        {row.username}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className="text-sm font-bold text-amber-400">
                        {row.score}
                      </span>
                      <span className="text-xs text-slate-400">
                        {scoreLabel}
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
