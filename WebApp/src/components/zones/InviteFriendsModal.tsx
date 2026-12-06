import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Check, Search, Send, UserPlus, X } from 'lucide-react';
import { toast } from 'sonner';
import { apiClient } from '@/lib/api';
import { useAuthStore } from '@/store/useAuthStore';
import { UserAvatar } from '@/components/common/UserAvatar';
import type { Friendship, PaginatedResponse } from '@/types';

interface InviteFriendsModalProps {
  open: boolean;
  onClose: () => void;
  zoneId: string;
  zoneTitle: string;
  existingMemberIds?: string[];
}

export function InviteFriendsModal({
  open,
  onClose,
  zoneId,
  zoneTitle,
  existingMemberIds = [],
}: InviteFriendsModalProps) {
  const currentUser = useAuthStore((s) => s.user);
  const [search, setSearch] = useState('');
  const [sentInviteMap, setSentInviteMap] = useState<Record<string, string>>(
    {},
  );
  const [busyUserId, setBusyUserId] = useState<string | null>(null);

  const { data: friendsRes, isLoading } = useQuery<
    PaginatedResponse<Friendship>
  >({
    queryKey: ['friends'],
    queryFn: () =>
      apiClient.get('/friends', {
        params: { page: 1, limit: 50 },
      }) as unknown as Promise<PaginatedResponse<Friendship>>,
    enabled: open && Boolean(currentUser),
  });

  const friends = useMemo(() => {
    const list = friendsRes?.data ?? [];
    const uid = currentUser?.id;
    return list
      .map((f) => (f.senderId === uid ? f.receiver : f.sender))
      .filter((u): u is NonNullable<typeof u> => Boolean(u))
      .filter(
        (u) =>
          !search.trim() ||
          u.username.toLowerCase().includes(search.trim().toLowerCase()),
      );
  }, [friendsRes, currentUser?.id, search]);

  if (!open) return null;

  const handleInvite = async (friendId: string) => {
    setBusyUserId(friendId);
    try {
      const invite = (await apiClient.post(`/zones/${zoneId}/invite`, {
        inviteeId: friendId,
      })) as unknown as { id: string };
      setSentInviteMap((prev) => ({ ...prev, [friendId]: invite.id }));
      toast.success('Đã gửi lời mời vào Zone!');
    } catch {
      // handled by interceptor
    } finally {
      setBusyUserId(null);
    }
  };

  const handleCancelInvite = async (friendId: string, inviteId: string) => {
    setBusyUserId(friendId);
    try {
      await apiClient.delete(`/zones/${zoneId}/invites/${inviteId}`);
      setSentInviteMap((prev) => {
        const next = { ...prev };
        delete next[friendId];
        return next;
      });
      toast.success('Đã hủy lời mời');
    } catch {
      // handled
    } finally {
      setBusyUserId(null);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[85] bg-black/75 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md bg-tz-card border border-tz-border-strong rounded-2xl overflow-hidden shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-tz-border bg-tz-elevated flex items-center justify-between">
          <div className="flex items-center gap-2.5 min-w-0">
            <UserPlus className="w-4 h-4 text-blue-400 shrink-0" />
            <div className="min-w-0">
              <h3 className="text-sm font-bold text-white">Mời bạn bè vào Zone</h3>
              <p className="text-[11px] text-slate-400 truncate">{zoneTitle}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-700 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-3">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tìm tên bạn bè..."
              className="w-full pl-9 pr-3 py-2 rounded-xl bg-tz-input border border-tz-border text-xs text-white focus:border-tz-accent focus:outline-none"
            />
          </div>

          <div className="max-h-72 overflow-y-auto divide-y divide-slate-800/80">
            {isLoading ? (
              <div className="py-8 text-center text-xs text-slate-400">
                Đang tải danh sách bạn bè...
              </div>
            ) : friends.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-400">
                Chưa có bạn bè phù hợp để mời.
              </div>
            ) : (
              friends.map((friend) => {
                const alreadyIn = existingMemberIds.includes(friend.id);
                const inviteId = sentInviteMap[friend.id];
                const busy = busyUserId === friend.id;

                return (
                  <div
                    key={friend.id}
                    className="py-2.5 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <UserAvatar
                        userId={friend.id}
                        username={friend.username}
                        avatarUrl={friend.avatarUrl}
                        size="sm"
                        showStatus
                      />
                      <span className="text-sm font-medium text-slate-200 truncate">
                        {friend.username}
                      </span>
                    </div>

                    {alreadyIn ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-500/15 text-emerald-300 text-[11px] font-medium">
                        <Check className="w-3 h-3" />
                        Đã trong phòng
                      </span>
                    ) : inviteId ? (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleCancelInvite(friend.id, inviteId)}
                        className="px-3 py-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 text-rose-300 text-xs font-medium cursor-pointer"
                      >
                        {busy ? '...' : 'Hủy mời'}
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleInvite(friend.id)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-tz-accent hover:bg-tz-accent-hover text-white text-xs font-semibold cursor-pointer"
                      >
                        <Send className="w-3 h-3" />
                        {busy ? '...' : 'Mời'}
                      </button>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
