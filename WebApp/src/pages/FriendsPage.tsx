import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Ban,
  Check,
  Gamepad2,
  Mail,
  UserCheck,
  UserMinus,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import { vi } from 'date-fns/locale';
import { toast } from 'sonner';
import { apiClient } from '@/lib/api';
import { useAuthStore } from '@/store/useAuthStore';
import { usePresenceStore } from '@/store/usePresenceStore';
import { useUiStore } from '@/store/useUiStore';
import { UserAvatar } from '@/components/common/UserAvatar';
import type {
  BlockedUserItem,
  Friendship,
  PaginatedResponse,
  ZoneInvite,
} from '@/types';

type FriendsTab = 'friends' | 'requests' | 'invites' | 'blocks';

export function FriendsPage() {
  const [tab, setTab] = useState<FriendsTab>('friends');
  const currentUser = useAuthStore((s) => s.user);
  const onlineMap = usePresenceStore((s) => s.onlineMap);
  const mergePresence = usePresenceStore((s) => s.mergePresence);
  const openPublicProfile = useUiStore((s) => s.openPublicProfile);
  const openZoneDrawer = useUiStore((s) => s.openZoneDrawer);
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const { data: friendsRes, isLoading: loadingFriends } = useQuery<
    PaginatedResponse<Friendship>
  >({
    queryKey: ['friends'],
    queryFn: () =>
      apiClient.get('/friends', {
        params: { page: 1, limit: 50 },
      }) as unknown as Promise<PaginatedResponse<Friendship>>,
  });

  const { data: friendRequests = [], isLoading: loadingReq } = useQuery<
    Friendship[]
  >({
    queryKey: ['friend-requests'],
    queryFn: () =>
      apiClient.get('/friends/requests') as unknown as Promise<Friendship[]>,
  });

  const { data: zoneInvites = [], isLoading: loadingInvites } = useQuery<
    ZoneInvite[]
  >({
    queryKey: ['zone-invites'],
    queryFn: () =>
      apiClient.get('/users/me/zone-invites') as unknown as Promise<
        ZoneInvite[]
      >,
  });

  const { data: blocks = [], isLoading: loadingBlocks } = useQuery<
    BlockedUserItem[]
  >({
    queryKey: ['blocks'],
    queryFn: () =>
      apiClient.get('/blocks') as unknown as Promise<BlockedUserItem[]>,
  });

  const friendsList = useMemo(() => {
    const uid = currentUser?.id;
    return (friendsRes?.data ?? [])
      .map((f) => (f.senderId === uid ? f.receiver : f.sender))
      .filter((u): u is NonNullable<typeof u> => Boolean(u));
  }, [friendsRes, currentUser?.id]);

  useEffect(() => {
    if (friendsList.length === 0) return;
    const ids = friendsList.map((f) => f.id).join(',');
    apiClient
      .get('/users/presence', { params: { userIds: ids } })
      .then((res) => mergePresence(res as unknown as Record<string, boolean>))
      .catch(() => undefined);
  }, [friendsList, mergePresence]);

  const refreshAll = () => {
    void queryClient.invalidateQueries({ queryKey: ['friends'] });
    void queryClient.invalidateQueries({ queryKey: ['friend-requests'] });
    void queryClient.invalidateQueries({ queryKey: ['zone-invites'] });
    void queryClient.invalidateQueries({ queryKey: ['blocks'] });
    void queryClient.invalidateQueries({ queryKey: ['groups'] });
    void queryClient.invalidateQueries({ queryKey: ['zones'] });
  };

  const handleAcceptFriend = async (friendshipId: string) => {
    try {
      await apiClient.patch(`/friends/request/${friendshipId}`);
      toast.success('Đã chấp nhận lời mời kết bạn');
      refreshAll();
    } catch {
      // handled
    }
  };

  const handleRemoveFriend = async (userId: string, msg: string) => {
    try {
      await apiClient.delete(`/friends/${userId}`);
      toast.success(msg);
      refreshAll();
    } catch {
      // handled
    }
  };

  const handleZoneInvite = async (
    invite: ZoneInvite,
    status: 'ACCEPTED' | 'DECLINED',
  ) => {
    try {
      await apiClient.patch(`/zones/${invite.zoneId}/invites/${invite.id}`, {
        status,
      });
      toast.success(
        status === 'ACCEPTED'
          ? `Đã tham gia Zone "${invite.zone.title}"!`
          : 'Đã từ chối lời mời vào Zone',
      );
      refreshAll();
      if (status === 'ACCEPTED') {
        openZoneDrawer(invite.zoneId);
      }
    } catch {
      // handled
    }
  };

  const handleUnblock = async (blockedId: string) => {
    try {
      await apiClient.delete(`/blocks/${blockedId}`);
      toast.success('Đã bỏ chặn người chơi');
      refreshAll();
    } catch {
      // handled
    }
  };

  return (
    <div className="p-4 md:p-6 space-y-5 max-w-5xl w-full mx-auto">
      {/* Tab Pills */}
      <div className="flex flex-wrap gap-2">
        {(
          [
            {
              id: 'friends',
              label: `Bạn bè (${friendsList.length})`,
              icon: UserCheck,
              badge: 0,
            },
            {
              id: 'requests',
              label: 'Lời mời kết bạn',
              icon: UserPlus,
              badge: friendRequests.length,
            },
            {
              id: 'invites',
              label: 'Lời mời vào Zone',
              icon: Mail,
              badge: zoneInvites.length,
            },
            {
              id: 'blocks',
              label: `Đã chặn (${blocks.length})`,
              icon: Ban,
              badge: 0,
            },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                active
                  ? 'bg-tz-accent border-tz-accent text-white'
                  : 'bg-tz-card border-tz-border text-slate-300 hover:bg-tz-elevated'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{item.label}</span>
              {item.badge > 0 && (
                <span className="px-1.5 py-0.5 rounded-full bg-rose-500 text-white text-[10px] font-bold">
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Tab Content */}
      <div className="rounded-2xl bg-tz-card border border-tz-border overflow-hidden">
        {tab === 'friends' && (
          <div className="divide-y divide-slate-800/80">
            {loadingFriends ? (
              <div className="p-8 text-center text-xs text-slate-400">
                Đang tải danh sách bạn bè...
              </div>
            ) : friendsList.length === 0 ? (
              <div className="p-12 text-center space-y-2">
                <Users className="w-10 h-10 text-slate-500 mx-auto" />
                <div className="text-sm font-semibold text-white">
                  Chưa có bạn bè nào
                </div>
                <p className="text-xs text-slate-400">
                  Bấm vào hồ sơ người chơi ở Sảnh Zone hoặc Phòng Chat để gửi
                  lời mời kết bạn.
                </p>
              </div>
            ) : (
              friendsList.map((friend) => {
                const isOnline = Boolean(onlineMap[friend.id]);
                return (
                  <div
                    key={friend.id}
                    className="p-4 flex items-center justify-between gap-3 hover:bg-tz-elevated/50"
                  >
                    <button
                      type="button"
                      onClick={() => openPublicProfile(friend.id)}
                      className="flex items-center gap-3 min-w-0 text-left cursor-pointer"
                    >
                      <UserAvatar
                        userId={friend.id}
                        username={friend.username}
                        avatarUrl={friend.avatarUrl}
                        size="md"
                        showStatus
                      />
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-white truncate">
                          {friend.username}
                        </div>
                        <div
                          className={`text-xs ${
                            isOnline ? 'text-emerald-400' : 'text-slate-500'
                          }`}
                        >
                          {isOnline ? 'Đang trực tuyến' : 'Ngoại tuyến'}
                        </div>
                      </div>
                    </button>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => openPublicProfile(friend.id)}
                        className="px-3 py-1.5 rounded-xl bg-tz-elevated hover:bg-slate-700 text-xs text-slate-200 cursor-pointer"
                      >
                        Hồ sơ
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (
                            window.confirm(
                              `Hủy kết bạn với ${friend.username}?`,
                            )
                          ) {
                            void handleRemoveFriend(
                              friend.id,
                              `Đã hủy kết bạn với ${friend.username}`,
                            );
                          }
                        }}
                        className="p-2 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 cursor-pointer"
                        title="Hủy kết bạn"
                      >
                        <UserMinus className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}

        {tab === 'requests' && (
          <div className="divide-y divide-slate-800/80">
            {loadingReq ? (
              <div className="p-8 text-center text-xs text-slate-400">
                Đang tải lời mời kết bạn...
              </div>
            ) : friendRequests.length === 0 ? (
              <div className="p-12 text-center text-xs text-slate-400">
                Không có lời mời kết bạn nào đang chờ.
              </div>
            ) : (
              friendRequests.map((req) => (
                <div
                  key={req.id}
                  className="p-4 flex items-center justify-between gap-3"
                >
                  <button
                    type="button"
                    onClick={() => req.sender && openPublicProfile(req.sender.id)}
                    className="flex items-center gap-3 min-w-0 text-left cursor-pointer"
                  >
                    {req.sender && (
                      <UserAvatar
                        userId={req.sender.id}
                        username={req.sender.username}
                        avatarUrl={req.sender.avatarUrl}
                        size="md"
                        showStatus
                      />
                    )}
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-white truncate">
                        {req.sender?.username}
                      </div>
                      <div className="text-xs text-slate-400">
                        Gửi{' '}
                        {formatDistanceToNow(new Date(req.createdAt), {
                          addSuffix: true,
                          locale: vi,
                        })}
                      </div>
                    </div>
                  </button>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleAcceptFriend(req.id)}
                      className="px-3.5 py-1.5 rounded-xl bg-tz-success hover:bg-tz-success-hover text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5" />
                      Chấp nhận
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        req.sender &&
                        handleRemoveFriend(
                          req.sender.id,
                          'Đã từ chối lời mời kết bạn',
                        )
                      }
                      className="px-3 py-1.5 rounded-xl bg-tz-elevated hover:bg-rose-500/20 text-slate-300 hover:text-rose-300 text-xs inline-flex items-center gap-1 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                      Từ chối
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {tab === 'invites' && (
          <div className="divide-y divide-slate-800/80">
            {loadingInvites ? (
              <div className="p-8 text-center text-xs text-slate-400">
                Đang tải lời mời vào Zone...
              </div>
            ) : zoneInvites.length === 0 ? (
              <div className="p-12 text-center text-xs text-slate-400">
                Hiện chưa có lời mời vào Zone nào.
              </div>
            ) : (
              zoneInvites.map((invite) => (
                <div
                  key={invite.id}
                  className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-xl bg-tz-input border border-tz-border-strong overflow-hidden flex items-center justify-center shrink-0">
                      {invite.zone.game?.iconUrl ? (
                        <img
                          src={invite.zone.game.iconUrl}
                          alt={invite.zone.game.name}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <Gamepad2 className="w-5 h-5 text-blue-400" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <button
                        type="button"
                        onClick={() => {
                          navigate('/');
                          openZoneDrawer(invite.zoneId);
                        }}
                        className="text-sm font-bold text-white hover:text-blue-400 truncate block text-left cursor-pointer"
                      >
                        {invite.zone.title}
                      </button>
                      <div className="text-xs text-slate-400 mt-0.5">
                        Mời bởi{' '}
                        <strong className="text-slate-200">
                          {invite.inviter.username}
                        </strong>{' '}
                        • {invite.zone.game?.name}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleZoneInvite(invite, 'ACCEPTED')}
                      className="px-3.5 py-1.5 rounded-xl bg-tz-accent hover:bg-tz-accent-hover text-white text-xs font-semibold cursor-pointer"
                    >
                      Tham gia ngay
                    </button>
                    <button
                      type="button"
                      onClick={() => handleZoneInvite(invite, 'DECLINED')}
                      className="px-3 py-1.5 rounded-xl bg-tz-elevated hover:bg-rose-500/20 text-slate-300 hover:text-rose-300 text-xs cursor-pointer"
                    >
                      Từ chối
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {tab === 'blocks' && (
          <div className="divide-y divide-slate-800/80">
            {loadingBlocks ? (
              <div className="p-8 text-center text-xs text-slate-400">
                Đang tải danh sách chặn...
              </div>
            ) : blocks.length === 0 ? (
              <div className="p-12 text-center text-xs text-slate-400">
                Bạn chưa chặn người chơi nào.
              </div>
            ) : (
              blocks.map((item) => (
                <div
                  key={item.id}
                  className="p-4 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <UserAvatar
                      userId={item.blocked.id}
                      username={item.blocked.username}
                      avatarUrl={item.blocked.avatarUrl}
                      size="md"
                    />
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-white truncate">
                        {item.blocked.username}
                      </div>
                      <div className="text-xs text-slate-400">
                        Đã chặn{' '}
                        {formatDistanceToNow(new Date(item.createdAt), {
                          addSuffix: true,
                          locale: vi,
                        })}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleUnblock(item.blocked.id)}
                    className="px-3.5 py-1.5 rounded-xl bg-tz-elevated hover:bg-slate-700 text-xs font-semibold text-slate-200 cursor-pointer"
                  >
                    Bỏ chặn
                  </button>
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </div>
  );
}
