import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Award,
  Ban,
  Clock,
  Eye,
  Flag,
  Gamepad2,
  Heart,
  ImageOff,
  Sparkles,
  UserCheck,
  UserMinus,
  UserPlus,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { apiClient } from '@/lib/api';
import { useUiStore } from '@/store/useUiStore';
import { useAuthStore } from '@/store/useAuthStore';
import { usePresenceStore } from '@/store/usePresenceStore';
import { REPUTATION_TAG_META, REPUTATION_TAGS } from '@/lib/constants';
import { UserAvatar } from '@/components/common/UserAvatar';
import { ReportModal } from '@/components/common/ReportModal';
import type {
  PublicUserProfile,
  UserGameProfile,
  UserReputation,
} from '@/types';

export function PublicProfileModal() {
  const userId = useUiStore((s) => s.publicProfileUserId);
  const closePublicProfile = useUiStore((s) => s.closePublicProfile);
  const openLightbox = useUiStore((s) => s.openLightbox);
  const currentUser = useAuthStore((s) => s.user);
  const mergePresence = usePresenceStore((s) => s.mergePresence);
  const onlineMap = usePresenceStore((s) => s.onlineMap);
  const queryClient = useQueryClient();

  const [reportOpen, setReportOpen] = useState(false);
  const [busyAction, setBusyAction] = useState<string | null>(null);

  const isMe = Boolean(userId && currentUser?.id === userId);
  const isOnline = userId ? isMe || Boolean(onlineMap[userId]) : false;

  const { data: profile, isLoading: loadingProfile } =
    useQuery<PublicUserProfile>({
      queryKey: ['public-user', userId],
      queryFn: () =>
        apiClient.get(
          `/users/${userId}`,
        ) as unknown as Promise<PublicUserProfile>,
      enabled: Boolean(userId && currentUser),
    });

  const { data: reputation } = useQuery<UserReputation>({
    queryKey: ['user-reputation', userId],
    queryFn: () =>
      apiClient.get(
        `/users/${userId}/reputation`,
      ) as unknown as Promise<UserReputation>,
    enabled: Boolean(userId && currentUser),
  });

  const { data: gameProfiles = [] } = useQuery<UserGameProfile[]>({
    queryKey: ['user-game-profiles', userId],
    queryFn: () =>
      apiClient.get(
        `/user-game-profiles/user/${userId}`,
      ) as unknown as Promise<UserGameProfile[]>,
    enabled: Boolean(userId && currentUser),
  });

  useEffect(() => {
    if (!userId || !currentUser) return;
    apiClient
      .get('/users/presence', { params: { userIds: userId } })
      .then((res) => {
        mergePresence(res as unknown as Record<string, boolean>);
      })
      .catch(() => undefined);
  }, [userId, currentUser, mergePresence]);

  useEffect(() => {
    if (!userId) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closePublicProfile();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [userId, closePublicProfile]);

  if (!userId) return null;

  const coverBanner = gameProfiles.find((gp) => gp.game.bannerUrl)?.game
    .bannerUrl;

  const refreshProfileQueries = () => {
    void queryClient.invalidateQueries({ queryKey: ['public-user', userId] });
    void queryClient.invalidateQueries({ queryKey: ['friends'] });
    void queryClient.invalidateQueries({ queryKey: ['friend-requests'] });
    void queryClient.invalidateQueries({ queryKey: ['leaderboard'] });
  };

  const handleLikeToggle = async () => {
    if (!currentUser || !profile) return;
    setBusyAction('like');
    try {
      if (profile.isLikedByMe) {
        await apiClient.delete(`/users/${userId}/like`);
      } else {
        await apiClient.post(`/users/${userId}/like`);
      }
      refreshProfileQueries();
    } catch {
      // handled
    } finally {
      setBusyAction(null);
    }
  };

  const handleFriendAction = async () => {
    if (!currentUser || !profile) return;
    setBusyAction('friend');
    try {
      if (profile.friendshipRelation === 'NONE') {
        await apiClient.post(`/friends/request/${userId}`);
        toast.success('Đã gửi lời mời kết bạn');
      } else if (
        profile.friendshipRelation === 'PENDING_RECEIVED' &&
        profile.pendingFriendshipId
      ) {
        await apiClient.patch(
          `/friends/request/${profile.pendingFriendshipId}`,
        );
        toast.success('Đã chấp nhận kết bạn');
      } else if (
        profile.friendshipRelation === 'FRIENDS' ||
        profile.friendshipRelation === 'PENDING_SENT'
      ) {
        await apiClient.delete(`/friends/${userId}`);
        toast.success(
          profile.friendshipRelation === 'FRIENDS'
            ? 'Đã hủy kết bạn'
            : 'Đã thu hồi lời mời kết bạn',
        );
      }
      refreshProfileQueries();
    } catch {
      // handled
    } finally {
      setBusyAction(null);
    }
  };

  const handleBlock = async () => {
    if (!currentUser || !profile) return;
    if (
      !window.confirm(
        `Bạn có chắc muốn chặn ${profile.username}? Bạn sẽ không thấy Zone hoặc nhận tin mời từ người này.`,
      )
    ) {
      return;
    }
    setBusyAction('block');
    try {
      await apiClient.post(`/blocks/${userId}`);
      toast.success(`Đã chặn ${profile.username}`);
      void queryClient.invalidateQueries({ queryKey: ['blocks'] });
      void queryClient.invalidateQueries({ queryKey: ['friends'] });
      void queryClient.invalidateQueries({ queryKey: ['zones'] });
      closePublicProfile();
    } catch {
      // handled
    } finally {
      setBusyAction(null);
    }
  };

  return (
    <>
      <div
        className="fixed inset-0 z-[70] bg-black/75 backdrop-blur-xs flex items-center justify-center p-4"
        onClick={closePublicProfile}
      >
        <div
          className="relative w-full max-w-2xl max-h-[88vh] bg-tz-card border border-tz-border-strong rounded-2xl shadow-2xl flex flex-col overflow-hidden"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Floating Close Button */}
          <button
            type="button"
            onClick={closePublicProfile}
            aria-label="Đóng hồ sơ"
            className="absolute top-3 right-3 z-30 p-2 rounded-xl bg-black/50 hover:bg-black/75 text-slate-200 hover:text-white backdrop-blur-xs transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>

          {/* Single Scrollable Body (banner + avatar live together -> zero clipping!) */}
          <div className="overflow-y-auto flex-1">
            {/* Banner Header */}
            <div className="relative h-28 bg-gradient-to-r from-tz-accent/55 via-tz-accent-secondary/35 to-tz-elevated overflow-hidden">
              {coverBanner && (
                <img
                  src={coverBanner}
                  alt="Cover"
                  className="w-full h-full object-cover opacity-40 blur-[1px] scale-105"
                />
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-tz-card via-tz-card/25 to-black/20" />
            </div>

            <div className="px-6 pb-6">
              {!currentUser ? (
                <div className="py-12 text-center space-y-4">
                  <p className="text-sm text-slate-300">
                    Vui lòng đăng nhập để xem hồ sơ chi tiết, uy tín đồng đội và
                    ảnh chứng minh Rank của người chơi.
                  </p>
                  <Link
                    to="/login"
                    onClick={closePublicProfile}
                    className="inline-flex items-center justify-center px-5 py-2.5 rounded-xl bg-tz-accent hover:bg-tz-accent-hover text-white text-xs font-semibold"
                  >
                    Đăng nhập ngay
                  </Link>
                </div>
              ) : loadingProfile || !profile ? (
                <div className="py-16 text-center text-sm text-slate-400">
                  Đang tải hồ sơ người chơi...
                </div>
              ) : (
                <div className="space-y-5">
                  {/* Avatar Row + Quick Actions (cleanly separated from banner) */}
                  <div className="flex flex-wrap items-end justify-between gap-4 -mt-10 relative z-10">
                    <div className="p-1.5 rounded-full bg-tz-card ring-1 ring-tz-border shadow-xl">
                      <UserAvatar
                        userId={profile.id}
                        username={profile.username}
                        avatarUrl={profile.avatarUrl}
                        size="xl"
                        showStatus
                        isOnlineOverride={isOnline}
                      />
                    </div>

                    {!isMe && (
                      <div className="flex flex-wrap items-center gap-2 pt-2">
                        <button
                          type="button"
                          onClick={handleLikeToggle}
                          disabled={busyAction === 'like'}
                          className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                            profile.isLikedByMe
                              ? 'bg-rose-500/20 border-rose-500/40 text-rose-300'
                              : 'bg-tz-elevated border-tz-border-strong text-slate-200 hover:border-rose-500/40'
                          }`}
                        >
                          <Heart
                            className={`w-3.5 h-3.5 ${
                              profile.isLikedByMe
                                ? 'fill-rose-400 text-rose-400'
                                : ''
                            }`}
                          />
                          <span>{profile.likeCount}</span>
                        </button>

                        <button
                          type="button"
                          onClick={handleFriendAction}
                          disabled={busyAction === 'friend'}
                          className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                            profile.friendshipRelation === 'FRIENDS'
                              ? 'bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 hover:bg-rose-500/15 hover:text-rose-300 hover:border-rose-500/30'
                              : profile.friendshipRelation === 'PENDING_SENT'
                                ? 'bg-amber-500/15 border border-amber-500/30 text-amber-300'
                                : 'bg-tz-accent hover:bg-tz-accent-hover text-white'
                          }`}
                        >
                          {profile.friendshipRelation === 'FRIENDS' ? (
                            <>
                              <UserCheck className="w-3.5 h-3.5" />
                              Bạn bè
                            </>
                          ) : profile.friendshipRelation === 'PENDING_SENT' ? (
                            <>
                              <UserMinus className="w-3.5 h-3.5" />
                              Đã gửi lời mời
                            </>
                          ) : profile.friendshipRelation ===
                            'PENDING_RECEIVED' ? (
                            <>
                              <UserPlus className="w-3.5 h-3.5" />
                              Chấp nhận kết bạn
                            </>
                          ) : (
                            <>
                              <UserPlus className="w-3.5 h-3.5" />
                              Kết bạn
                            </>
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={() => setReportOpen(true)}
                          title="Báo cáo người chơi"
                          className="p-2 rounded-xl bg-tz-elevated border border-tz-border-strong text-slate-400 hover:text-amber-300 hover:border-amber-500/40 cursor-pointer"
                        >
                          <Flag className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={handleBlock}
                          disabled={busyAction === 'block'}
                          title="Chặn người chơi"
                          className="p-2 rounded-xl bg-tz-elevated border border-tz-border-strong text-slate-400 hover:text-rose-400 hover:border-rose-500/40 cursor-pointer"
                        >
                          <Ban className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Identity Block (Cleanly below banner, never clipped) */}
                  <div>
                    <div className="flex flex-wrap items-center gap-2.5">
                      <h2 className="text-xl font-bold text-white tracking-tight">
                        {profile.username}
                      </h2>
                      <span
                        className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-medium border ${
                          isOnline
                            ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300'
                            : 'bg-tz-input border-tz-border text-slate-400'
                        }`}
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            isOnline ? 'bg-emerald-400' : 'bg-slate-500'
                          }`}
                        />
                        {isOnline ? 'Trực tuyến' : 'Ngoại tuyến'}
                      </span>
                    </div>

                    {(profile.profile?.playStyle ||
                      profile.profile?.timezone) && (
                      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-300 mt-2">
                        {profile.profile?.playStyle && (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-tz-input border border-tz-border text-blue-300 font-medium">
                            <Sparkles className="w-3.5 h-3.5" />
                            {profile.profile.playStyle}
                          </span>
                        )}
                        {profile.profile?.timezone && (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-tz-input border border-tz-border text-slate-300">
                            <Clock className="w-3.5 h-3.5 text-slate-400" />
                            {profile.profile.timezone}
                          </span>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Bio Section */}
                  {profile.profile?.bio && (
                    <div className="p-4 rounded-xl bg-tz-input border border-tz-border space-y-1.5">
                      <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                        Giới thiệu
                      </div>
                      <p className="text-sm text-slate-200 leading-relaxed whitespace-pre-wrap">
                        {profile.profile.bio}
                      </p>
                    </div>
                  )}

                  {/* Reputation Section */}
                  <div className="p-4 rounded-xl bg-tz-input border border-tz-border space-y-3">
                    <div className="flex items-center justify-between">
                      <h3 className="text-[11px] font-bold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
                        <Award className="w-3.5 h-3.5 text-amber-400" />
                        Uy tín đồng đội (chung Group)
                      </h3>
                      <span className="text-xs font-bold text-amber-300">
                        {reputation?.totalReviews ?? 0} lượt đánh giá
                      </span>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      {REPUTATION_TAGS.map((tag) => {
                        const meta = REPUTATION_TAG_META[tag];
                        const count = reputation?.tagCounts?.[tag] ?? 0;
                        const active = count > 0;
                        return (
                          <span
                            key={tag}
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs border transition-opacity ${
                              active
                                ? `${meta.bg} ${meta.color} font-semibold`
                                : 'bg-tz-card border-tz-border text-slate-500 opacity-65'
                            }`}
                          >
                            <span>{meta.label}</span>
                            <span className="font-bold">×{count}</span>
                          </span>
                        );
                      })}
                    </div>
                  </div>

                  {/* Game Profiles Grid */}
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-[11px] font-bold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
                        <Gamepad2 className="w-4 h-4 text-blue-400" />
                        Hồ sơ Game ({gameProfiles.length})
                      </h3>
                      <span className="text-[11px] text-slate-400">
                        Bấm ảnh chứng minh để kiểm tra Rank thực tế
                      </span>
                    </div>

                    {gameProfiles.length === 0 ? (
                      <div className="p-6 rounded-xl bg-tz-input border border-tz-border text-center text-xs text-slate-500">
                        Người chơi chưa cập nhật hồ sơ tựa game nào.
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {gameProfiles.map((gp) => (
                          <div
                            key={gp.id}
                            className="rounded-xl bg-tz-input border border-tz-border overflow-hidden flex flex-col justify-between"
                          >
                            <div>
                              <div className="relative h-20 bg-gradient-to-r from-tz-elevated to-tz-card overflow-hidden">
                                {gp.game.bannerUrl && (
                                  <img
                                    src={gp.game.bannerUrl}
                                    alt={gp.game.name}
                                    className="w-full h-full object-cover opacity-60"
                                  />
                                )}
                                <div className="absolute inset-0 bg-gradient-to-t from-tz-input via-tz-input/45 to-transparent" />
                                <div className="absolute bottom-2.5 left-3.5 right-3.5 flex items-center gap-2.5">
                                  {gp.game.iconUrl && (
                                    <img
                                      src={gp.game.iconUrl}
                                      alt={gp.game.name}
                                      className="w-7 h-7 rounded-lg object-cover border border-tz-border-strong shadow"
                                    />
                                  )}
                                  <span className="text-sm font-bold text-white truncate">
                                    {gp.game.name}
                                  </span>
                                </div>
                              </div>

                              <div className="p-3.5 space-y-2 text-xs">
                                {gp.ingameName && (
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="text-slate-400">
                                      In-game ID:
                                    </span>
                                    <span className="text-slate-100 font-semibold truncate">
                                      {gp.ingameName}
                                    </span>
                                  </div>
                                )}
                                <div className="flex items-center justify-between gap-2">
                                  <span className="text-slate-400">Rank:</span>
                                  <span
                                    className={`font-semibold ${
                                      gp.rank
                                        ? 'text-blue-300'
                                        : 'text-slate-500'
                                    }`}
                                  >
                                    {gp.rank || 'Chưa cập nhật'}
                                  </span>
                                </div>
                                {gp.roles.length > 0 && (
                                  <div className="flex flex-wrap gap-1.5 pt-1">
                                    {gp.roles.map((r) => (
                                      <span
                                        key={r}
                                        className="px-2 py-0.5 rounded-md bg-tz-elevated text-slate-200 text-[11px] font-medium"
                                      >
                                        {r}
                                      </span>
                                    ))}
                                  </div>
                                )}
                              </div>
                            </div>

                            <div className="px-3.5 pb-3.5">
                              {gp.proofImageUrl ? (
                                <button
                                  type="button"
                                  onClick={() =>
                                    openLightbox(
                                      gp.proofImageUrl!,
                                      `Ảnh Rank ${gp.game.name} — ${profile.username}`,
                                    )
                                  }
                                  className="w-full py-2 px-3 rounded-lg bg-tz-accent-soft hover:bg-tz-accent/30 border border-tz-accent/40 text-blue-200 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                                >
                                  <Eye className="w-3.5 h-3.5" />
                                  Xem ảnh chứng minh Rank
                                </button>
                              ) : (
                                <div className="pt-2 border-t border-tz-border/70 text-[11px] text-slate-500 flex items-center gap-1.5">
                                  <ImageOff className="w-3.5 h-3.5 shrink-0" />
                                  <span>Chưa đính kèm ảnh chứng minh Rank</span>
                                </div>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {profile && (
        <ReportModal
          open={reportOpen}
          onClose={() => setReportOpen(false)}
          targetType="USER"
          targetId={profile.id}
          targetLabel={profile.username}
        />
      )}
    </>
  );
}
