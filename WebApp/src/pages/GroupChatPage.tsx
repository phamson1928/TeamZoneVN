import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Award,
  CheckCircle2,
  Copy,
  Crown,
  ExternalLink,
  Flag,
  Gamepad2,
  LogOut,
  MessageSquare,
  Send,
  Shield,
  Trash2,
  UserMinus,
  Users,
} from 'lucide-react';
import { format } from 'date-fns';
import { toast } from 'sonner';
import { apiClient } from '@/lib/api';
import { getExistingSocket, getSocket } from '@/lib/socket';
import { useAuthStore } from '@/store/useAuthStore';
import { usePresenceStore } from '@/store/usePresenceStore';
import { useUiStore } from '@/store/useUiStore';
import { UserAvatar } from '@/components/common/UserAvatar';
import { ReportModal } from '@/components/common/ReportModal';
import { ReviewTeammateModal } from '@/components/groups/ReviewTeammateModal';
import type {
  ChatMessage,
  Group,
  GroupMember,
  MyGroupReviewsResponse,
  PaginatedResponse,
  Zone,
} from '@/types';

export function GroupChatPage() {
  const { groupId } = useParams<{ groupId: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const currentUser = useAuthStore((s) => s.user);
  const accessToken = useAuthStore((s) => s.accessToken);
  const onlineMap = usePresenceStore((s) => s.onlineMap);
  const mergePresence = usePresenceStore((s) => s.mergePresence);
  const openZoneDrawer = useUiStore((s) => s.openZoneDrawer);
  const openPublicProfile = useUiStore((s) => s.openPublicProfile);

  const [socketMessagesByGroup, setSocketMessagesByGroup] = useState<
    Record<string, ChatMessage[]>
  >({});
  const [deletedMsgIds, setDeletedMsgIds] = useState<string[]>([]);
  const [input, setInput] = useState('');
  const [typingUsers, setTypingUsers] = useState<Record<string, string>>({});
  const [mobileMembersOpen, setMobileMembersOpen] = useState(false);
  const [selectedMemberMenu, setSelectedMemberMenu] = useState<string | null>(
    null,
  );
  const [reviewTarget, setReviewTarget] = useState<GroupMember['user'] | null>(
    null,
  );
  const [reportTarget, setReportTarget] = useState<{
    id: string;
    label: string;
  } | null>(null);

  const bottomRef = useRef<HTMLDivElement>(null);
  const listScrollRef = useRef<HTMLDivElement>(null);
  const typingTimeoutRef = useRef<number | null>(null);

  const { data: myGroups = [], isLoading: loadingGroups } = useQuery<Group[]>({
    queryKey: ['groups'],
    queryFn: () => apiClient.get('/groups') as unknown as Promise<Group[]>,
  });

  useEffect(() => {
    if (!groupId && !loadingGroups && myGroups.length > 0) {
      navigate(`/groups/${myGroups[0].id}`, { replace: true });
    }
  }, [groupId, loadingGroups, myGroups, navigate]);

  const { data: group, isLoading: loadingGroup } = useQuery<Group>({
    queryKey: ['group', groupId],
    queryFn: () =>
      apiClient.get(`/groups/${groupId}`) as unknown as Promise<Group>,
    enabled: Boolean(groupId),
    retry: false,
  });

  const { data: zoneDetail } = useQuery<Zone>({
    queryKey: ['zone', group?.zoneId],
    queryFn: () =>
      apiClient.get(
        `/zones/${group!.zoneId}/public`,
      ) as unknown as Promise<Zone>,
    enabled: Boolean(group?.zoneId),
  });

  const { data: myReviews } = useQuery<MyGroupReviewsResponse>({
    queryKey: ['group', groupId, 'my-reviews'],
    queryFn: () =>
      apiClient.get(
        `/groups/${groupId}/reviews/me`,
      ) as unknown as Promise<MyGroupReviewsResponse>,
    enabled: Boolean(groupId),
  });

  const { data: initialMessagesRes, isLoading: loadingMsgs } = useQuery<
    PaginatedResponse<ChatMessage>
  >({
    queryKey: ['group-messages', groupId],
    queryFn: () =>
      apiClient.get(`/groups/${groupId}/messages`, {
        params: { page: 1, limit: 60 },
      }) as unknown as Promise<PaginatedResponse<ChatMessage>>,
    enabled: Boolean(groupId),
    staleTime: 0,
  });

  const messages = useMemo(() => {
    const initial = initialMessagesRes?.data ?? [];
    const live = groupId ? (socketMessagesByGroup[groupId] ?? []) : [];
    const deletedSet = new Set(deletedMsgIds);
    const seen = new Set<string>();
    const combined: ChatMessage[] = [];
    for (const msg of [...initial, ...live]) {
      if (deletedSet.has(msg.id) || seen.has(msg.id)) continue;
      seen.add(msg.id);
      combined.push(msg);
    }
    return combined;
  }, [initialMessagesRes, socketMessagesByGroup, deletedMsgIds, groupId]);

  useEffect(() => {
    if (messages.length === 0) return;
    const id = window.setTimeout(() => {
      const container = listScrollRef.current;
      if (container) {
        container.scrollTo({
          top: container.scrollHeight,
          behavior: 'smooth',
        });
      } else {
        bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
      }
    }, 40);
    return () => window.clearTimeout(id);
  }, [messages.length, groupId]);

  // Seed presence for all members of this group
  useEffect(() => {
    const members = group?.members ?? [];
    if (members.length === 0) return;
    const ids = members.map((m) => m.userId).join(',');
    apiClient
      .get('/users/presence', { params: { userIds: ids } })
      .then((res) => mergePresence(res as unknown as Record<string, boolean>))
      .catch(() => undefined);
  }, [group?.members, mergePresence]);

  // Socket room subscription + live chat listeners
  useEffect(() => {
    if (!groupId || !accessToken) return;
    const socket = getSocket(accessToken);

    const join = () => {
      socket.emit('joinRoom', { groupId });
    };
    join();

    const onNewMessage = (msg: ChatMessage) => {
      setSocketMessagesByGroup((prev) => {
        const list = prev[groupId] ?? [];
        if (list.some((m) => m.id === msg.id)) return prev;
        return { ...prev, [groupId]: [...list, msg] };
      });
    };

    const onMessageDeleted = (payload: { id: string; groupId: string }) => {
      if (payload.groupId !== groupId) return;
      setDeletedMsgIds((prev) =>
        prev.includes(payload.id) ? prev : [...prev, payload.id],
      );
    };

    const onUserTyping = (payload: {
      userId: string;
      username?: string;
      isTyping: boolean;
    }) => {
      if (!payload?.userId || payload.userId === currentUser?.id) return;
      setTypingUsers((prev) => {
        const next = { ...prev };
        if (payload.isTyping) {
          next[payload.userId] = payload.username || 'Ai đó';
        } else {
          delete next[payload.userId];
        }
        return next;
      });
    };

    const onGroupChanged = (payload: { action?: string; groupId?: string }) => {
      if (payload?.groupId !== groupId) return;
      if (payload.action === 'dissolved') {
        toast.info('Nhóm chat đã được giải tán');
        navigate('/', { replace: true });
        return;
      }
      void queryClient.invalidateQueries({ queryKey: ['group', groupId] });
      void queryClient.invalidateQueries({ queryKey: ['groups'] });
    };

    socket.on('connect', join);
    socket.on('newMessage', onNewMessage);
    socket.on('messageDeleted', onMessageDeleted);
    socket.on('userTyping', onUserTyping);
    socket.on('group:changed', onGroupChanged);

    return () => {
      socket.emit('leaveRoom', { groupId });
      socket.off('connect', join);
      socket.off('newMessage', onNewMessage);
      socket.off('messageDeleted', onMessageDeleted);
      socket.off('userTyping', onUserTyping);
      socket.off('group:changed', onGroupChanged);
    };
  }, [groupId, accessToken, currentUser?.id, navigate, queryClient]);

  useEffect(() => {
    if (!group || !currentUser) return;
    const stillMember = group.members?.some((m) => m.userId === currentUser.id);
    if (stillMember === false) {
      toast.info('Bạn không còn là thành viên của nhóm này');
      navigate('/', { replace: true });
    }
  }, [group, currentUser, navigate]);

  const members = useMemo(() => group?.members ?? [], [group?.members]);
  const isLeader = Boolean(
    currentUser && group && group.leaderId === currentUser.id,
  );
  const reviewedIds = useMemo(
    () => new Set(myReviews?.reviewedUserIds ?? []),
    [myReviews?.reviewedUserIds],
  );

  const groupedMembers = useMemo(() => {
    const leader: GroupMember[] = [];
    const online: GroupMember[] = [];
    const offline: GroupMember[] = [];
    for (const m of members) {
      if (m.role === 'LEADER') {
        leader.push(m);
      } else if (onlineMap[m.userId] || m.userId === currentUser?.id) {
        online.push(m);
      } else {
        offline.push(m);
      }
    }
    return { leader, online, offline };
  }, [members, onlineMap, currentUser?.id]);

  const handleInputChange = (val: string) => {
    setInput(val);
    if (!groupId) return;
    const socket = getExistingSocket();
    if (!socket) return;

    socket.emit('typing', { groupId, isTyping: true });
    if (typingTimeoutRef.current) {
      window.clearTimeout(typingTimeoutRef.current);
    }
    typingTimeoutRef.current = window.setTimeout(() => {
      socket.emit('typing', { groupId, isTyping: false });
    }, 1800);
  };

  const handleSendMessage = (e: FormEvent) => {
    e.preventDefault();
    const cleaned = input.trim();
    if (!cleaned || !groupId || !accessToken) return;
    const socket = getSocket(accessToken);
    socket.emit('sendMessage', { groupId, content: cleaned });
    socket.emit('typing', { groupId, isTyping: false });
    setInput('');
  };

  const handleDeleteMessage = async (messageId: string) => {
    try {
      await apiClient.delete(`/messages/${messageId}`);
      setDeletedMsgIds((prev) =>
        prev.includes(messageId) ? prev : [...prev, messageId],
      );
    } catch {
      // handled
    }
  };

  const handleLeaveOrDissolve = async () => {
    if (!group) return;
    if (isLeader) {
      if (
        !window.confirm(
          'Giải tán nhóm sẽ xóa luôn Zone và toàn bộ tin nhắn. Tiếp tục?',
        )
      ) {
        return;
      }
      try {
        await apiClient.delete(`/groups/${group.id}`);
        toast.success('Đã giải tán nhóm');
        void queryClient.invalidateQueries({ queryKey: ['groups'] });
        void queryClient.invalidateQueries({ queryKey: ['zones'] });
        navigate('/', { replace: true });
      } catch {
        // handled
      }
    } else {
      if (!window.confirm('Bạn có chắc muốn rời khỏi nhóm chat này?')) return;
      try {
        await apiClient.post(`/groups/${group.id}/leave`);
        toast.success('Đã rời khỏi nhóm');
        void queryClient.invalidateQueries({ queryKey: ['groups'] });
        void queryClient.invalidateQueries({ queryKey: ['zones'] });
        navigate('/', { replace: true });
      } catch {
        // handled
      }
    }
  };

  const handleKickMember = async (targetUserId: string, username: string) => {
    if (!group) return;
    if (!window.confirm(`Kick ${username} khỏi nhóm?`)) return;
    try {
      await apiClient.delete(`/groups/${group.id}/members/${targetUserId}`);
      toast.success(`Đã kick ${username}`);
      setSelectedMemberMenu(null);
      void queryClient.invalidateQueries({ queryKey: ['group', group.id] });
      void queryClient.invalidateQueries({ queryKey: ['groups'] });
    } catch {
      // handled
    }
  };

  const handleTransferLeader = async (
    targetUserId: string,
    username: string,
  ) => {
    if (!group) return;
    if (!window.confirm(`Chuyển quyền Trưởng nhóm cho ${username}?`)) return;
    try {
      await apiClient.patch(`/groups/${group.id}/members/${targetUserId}`, {
        role: 'LEADER',
      });
      toast.success(`Đã chuyển quyền Trưởng nhóm cho ${username}`);
      setSelectedMemberMenu(null);
      void queryClient.invalidateQueries({ queryKey: ['group', group.id] });
      void queryClient.invalidateQueries({ queryKey: ['groups'] });
    } catch {
      // handled
    }
  };

  const handleCopyText = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast.success(`Đã sao chép ${label}`);
    } catch {
      toast.error('Không thể sao chép');
    }
  };

  if (!groupId && !loadingGroups && myGroups.length === 0) {
    return (
      <div className="flex-1 flex items-center justify-center p-6">
        <div className="max-w-md w-full rounded-2xl bg-tz-card border border-tz-border p-8 text-center space-y-3">
          <MessageSquare className="w-10 h-10 text-blue-400 mx-auto" />
          <h2 className="text-base font-bold text-white">
            Bạn chưa tham gia nhóm Chat nào
          </h2>
          <p className="text-xs text-slate-400">
            Hãy xin vào một Zone ở sảnh hoặc dùng Quick Match để ghép đội nhanh
            và mở phòng chat tự động!
          </p>
          <Link
            to="/"
            className="inline-flex items-center justify-center px-4 py-2.5 rounded-xl bg-tz-accent hover:bg-tz-accent-hover text-xs font-semibold text-white"
          >
            Về Sảnh Zone
          </Link>
        </div>
      </div>
    );
  }

  if (loadingGroup || !group) {
    return (
      <div className="flex-1 flex items-center justify-center text-sm text-slate-400">
        Đang kết nối phòng Chat...
      </div>
    );
  }

  const discordContact = zoneDetail?.contacts?.find(
    (c) => c.type === 'DISCORD',
  )?.value;
  const ingameContact =
    zoneDetail?.contacts?.find((c) => c.type === 'INGAME')?.value ||
    zoneDetail?.contactInfo;
  const typingNames = Object.values(typingUsers);

  const renderMemberSection = (
    title: string,
    list: GroupMember[],
    isLeaderGroup = false,
  ) => {
    if (list.length === 0) return null;
    return (
      <div className="space-y-1">
        <div className="px-2 text-[11px] font-bold uppercase tracking-wider text-slate-400">
          {title} — {list.length}
        </div>
        {list.map((m) => {
          const isMe = m.userId === currentUser?.id;
          const menuOpen = selectedMemberMenu === m.userId;
          const alreadyReviewed = reviewedIds.has(m.userId);

          return (
            <div key={m.userId} className="relative">
              <button
                type="button"
                onClick={() =>
                  setSelectedMemberMenu(menuOpen ? null : m.userId)
                }
                className="w-full flex items-center justify-between gap-2 px-2 py-2 rounded-xl hover:bg-tz-elevated transition-colors text-left cursor-pointer"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <UserAvatar
                    userId={m.userId}
                    username={m.user.username}
                    avatarUrl={m.user.avatarUrl}
                    size="sm"
                    showStatus
                    isOnlineOverride={isMe ? true : undefined}
                  />
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-slate-100 truncate flex items-center gap-1">
                      <span>{m.user.username}</span>
                      {isLeaderGroup && (
                        <Crown className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                      )}
                      {isMe && (
                        <span className="text-[10px] text-slate-400">(bạn)</span>
                      )}
                    </div>
                    <div className="text-[11px] text-slate-400 truncate">
                      {onlineMap[m.userId] || isMe
                        ? 'Đang trực tuyến'
                        : 'Ngoại tuyến'}
                    </div>
                  </div>
                </div>
              </button>

              {menuOpen && (
                <div className="mt-1 mb-2 mx-1 p-1.5 rounded-xl bg-tz-input border border-tz-border-strong shadow-xl space-y-1 z-20">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedMemberMenu(null);
                      openPublicProfile(m.userId);
                    }}
                    className="w-full text-left px-2.5 py-1.5 rounded-lg text-xs text-slate-200 hover:bg-tz-elevated flex items-center gap-2 cursor-pointer"
                  >
                    <Users className="w-3.5 h-3.5 text-blue-400" />
                    Xem hồ sơ & ảnh Rank
                  </button>

                  {!isMe && (
                    <button
                      type="button"
                      disabled={alreadyReviewed}
                      onClick={() => {
                        setSelectedMemberMenu(null);
                        setReviewTarget(m.user);
                      }}
                      className="w-full text-left px-2.5 py-1.5 rounded-lg text-xs text-amber-300 hover:bg-tz-elevated disabled:opacity-50 flex items-center gap-2 cursor-pointer"
                    >
                      {alreadyReviewed ? (
                        <>
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                          <span className="text-emerald-300">
                            Đã đánh giá uy tín
                          </span>
                        </>
                      ) : (
                        <>
                          <Award className="w-3.5 h-3.5" />
                          Đánh giá uy tín sau trận
                        </>
                      )}
                    </button>
                  )}

                  {isLeader && !isMe && (
                    <>
                      <button
                        type="button"
                        onClick={() =>
                          handleTransferLeader(m.userId, m.user.username)
                        }
                        className="w-full text-left px-2.5 py-1.5 rounded-lg text-xs text-slate-200 hover:bg-tz-elevated flex items-center gap-2 cursor-pointer"
                      >
                        <Shield className="w-3.5 h-3.5 text-violet-400" />
                        Chuyển Trưởng nhóm
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          handleKickMember(m.userId, m.user.username)
                        }
                        className="w-full text-left px-2.5 py-1.5 rounded-lg text-xs text-rose-300 hover:bg-rose-500/15 flex items-center gap-2 cursor-pointer"
                      >
                        <UserMinus className="w-3.5 h-3.5" />
                        Mời khỏi nhóm (Kick)
                      </button>
                    </>
                  )}

                  {!isMe && (
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedMemberMenu(null);
                        setReportTarget({
                          id: m.userId,
                          label: m.user.username,
                        });
                      }}
                      className="w-full text-left px-2.5 py-1.5 rounded-lg text-xs text-rose-300 hover:bg-rose-500/15 flex items-center gap-2 cursor-pointer"
                    >
                      <Flag className="w-3.5 h-3.5" />
                      Báo cáo vi phạm
                    </button>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    );
  };

  return (
    <div className="flex-1 flex flex-col lg:flex-row h-[calc(100dvh-4rem)] max-h-[calc(100dvh-4rem)] min-h-0 overflow-hidden">
      {myGroups.length > 1 && (
        <div className="lg:hidden flex items-center gap-2 px-3 py-2 border-b border-tz-border bg-tz-topbar overflow-x-auto shrink-0">
          {myGroups.map((g) => (
            <Link
              key={g.id}
              to={`/groups/${g.id}`}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium shrink-0 ${
                g.id === groupId
                  ? 'bg-blue-600 text-white'
                  : 'bg-tz-elevated text-slate-300'
              }`}
            >
              {g.zone?.title || g.game?.name}
            </Link>
          ))}
        </div>
      )}

      {/* Center Chat Area */}
      <div className="flex-1 flex flex-col min-w-0 min-h-0 h-full overflow-hidden bg-tz-main">
        <div className="px-4 py-2.5 border-b border-tz-border bg-tz-topbar/80 flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            {group.game?.iconUrl ? (
              <img
                src={group.game.iconUrl}
                alt={group.game.name}
                className="w-7 h-7 rounded-lg object-cover border border-tz-border-strong shrink-0"
              />
            ) : (
              <Gamepad2 className="w-5 h-5 text-blue-400 shrink-0" />
            )}
            <div className="min-w-0">
              <div className="text-xs md:text-sm font-bold text-white truncate">
                # {group.zone?.title}
              </div>
              <div className="text-[11px] text-slate-400 truncate">
                {group.game?.name}
                {zoneDetail?.targetRank ? ` · Rank ${zoneDetail.targetRank}` : ''}{' '}
                · {members.length} thành viên
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {discordContact && (
              <button
                type="button"
                onClick={() => handleCopyText(discordContact, 'Discord')}
                className="px-2.5 py-1.5 rounded-lg bg-tz-elevated hover:bg-slate-700 text-[11px] text-slate-200 inline-flex items-center gap-1 cursor-pointer"
              >
                <Copy className="w-3 h-3" />
                Copy Discord
              </button>
            )}

            {ingameContact && (
              <button
                type="button"
                onClick={() => handleCopyText(ingameContact, 'ID')}
                className="hidden sm:inline-flex px-2.5 py-1.5 rounded-lg bg-tz-elevated hover:bg-slate-700 text-[11px] text-slate-200 items-center gap-1 cursor-pointer"
              >
                <Copy className="w-3 h-3" />
                {ingameContact}
              </button>
            )}

            <button
              type="button"
              onClick={() => openZoneDrawer(group.zoneId)}
              className="px-2.5 py-1.5 rounded-lg bg-tz-elevated hover:bg-slate-700 text-[11px] text-slate-200 inline-flex items-center gap-1 cursor-pointer"
            >
              <ExternalLink className="w-3 h-3" />
              Chi tiết Zone
            </button>

            <button
              type="button"
              onClick={() => setMobileMembersOpen((v) => !v)}
              className="lg:hidden px-2.5 py-1.5 rounded-lg bg-tz-elevated text-[11px] text-slate-200 inline-flex items-center gap-1 cursor-pointer"
            >
              <Users className="w-3.5 h-3.5" />
              {members.length}
            </button>

            <button
              type="button"
              onClick={handleLeaveOrDissolve}
              className="px-2.5 py-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 text-[11px] text-rose-300 inline-flex items-center gap-1 cursor-pointer"
            >
              <LogOut className="w-3 h-3" />
              {isLeader ? 'Giải tán' : 'Rời nhóm'}
            </button>
          </div>
        </div>

        <div
          ref={listScrollRef}
          className="flex-1 min-h-0 overflow-y-auto px-4 md:px-6 py-4 space-y-4"
        >
          <div className="relative rounded-2xl overflow-hidden border border-tz-border bg-tz-card p-4 flex items-center gap-3.5">
            {group.game?.bannerUrl && (
              <img
                src={group.game.bannerUrl}
                alt={group.game.name}
                className="absolute inset-0 w-full h-full object-cover opacity-20 pointer-events-none"
              />
            )}
            <div className="relative z-10 w-11 h-11 rounded-xl bg-tz-elevated border border-tz-border-strong flex items-center justify-center overflow-hidden shrink-0">
              {group.game?.iconUrl ? (
                <img
                  src={group.game.iconUrl}
                  alt={group.game.name}
                  className="w-full h-full object-cover"
                />
              ) : (
                <Gamepad2 className="w-5 h-5 text-blue-400" />
              )}
            </div>
            <div className="relative z-10 min-w-0">
              <div className="text-sm md:text-base font-bold text-white truncate">
                {group.zone?.title}
              </div>
              <p className="text-xs text-slate-300 mt-0.5">
                Kênh trò chuyện của tổ đội {group.game?.name}. Bấm vào tên thành
                viên bên phải để xem ảnh Rank hoặc đánh giá uy tín sau trận.
              </p>
            </div>
          </div>

          {loadingMsgs ? (
            <div className="py-12 text-center text-xs text-slate-400">
              Đang tải lịch sử tin nhắn...
            </div>
          ) : messages.length === 0 ? (
            <div className="py-12 text-center text-xs text-slate-500">
              Phòng nhóm đã được khởi tạo. Hãy gửi tin nhắn chào đồng đội!
            </div>
          ) : (
            <div className="space-y-3">
              {messages.map((msg) => {
                const isMine = msg.sender.id === currentUser?.id;
                return (
                  <div
                    key={msg.id}
                    className={`group flex items-end gap-2.5 px-1 ${
                      isMine ? 'justify-end' : 'justify-start'
                    }`}
                  >
                    {isMine && (
                      <button
                        type="button"
                        onClick={() => handleDeleteMessage(msg.id)}
                        title="Xóa tin nhắn"
                        className="opacity-0 group-hover:opacity-100 focus:opacity-100 p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-tz-elevated transition-opacity cursor-pointer shrink-0 mb-1"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}

                    {!isMine && (
                      <button
                        type="button"
                        onClick={() => openPublicProfile(msg.sender.id)}
                        className="cursor-pointer shrink-0 mb-0.5"
                      >
                        <UserAvatar
                          userId={msg.sender.id}
                          username={msg.sender.username}
                          avatarUrl={msg.sender.avatarUrl}
                          size="sm"
                          showStatus
                        />
                      </button>
                    )}

                    <div
                      className={`max-w-[76%] sm:max-w-[68%] flex flex-col ${
                        isMine ? 'items-end' : 'items-start'
                      }`}
                    >
                      <div
                        className={`flex items-baseline gap-2 mb-1 px-1 ${
                          isMine ? 'flex-row-reverse' : ''
                        }`}
                      >
                        {isMine ? (
                          <span className="text-[11px] font-semibold text-blue-300">
                            Bạn
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => openPublicProfile(msg.sender.id)}
                            className="text-xs font-semibold text-white hover:underline cursor-pointer"
                          >
                            {msg.sender.username}
                          </button>
                        )}
                        <span className="text-[11px] text-slate-400">
                          {format(new Date(msg.createdAt), 'HH:mm')}
                        </span>
                      </div>

                      <div
                        className={`px-3.5 py-2.5 rounded-2xl text-sm break-words whitespace-pre-wrap leading-relaxed shadow-xs ${
                          isMine
                            ? 'bg-tz-accent text-white rounded-br-sm'
                            : 'bg-tz-card border border-tz-border text-slate-100 rounded-bl-sm'
                        }`}
                      >
                        {msg.content}
                      </div>
                    </div>

                    {isMine && (
                      <button
                        type="button"
                        onClick={() => openPublicProfile(msg.sender.id)}
                        className="cursor-pointer shrink-0 mb-0.5"
                      >
                        <UserAvatar
                          userId={msg.sender.id}
                          username={msg.sender.username}
                          avatarUrl={msg.sender.avatarUrl}
                          size="sm"
                          showStatus
                          isOnlineOverride
                        />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          <div ref={bottomRef} />
        </div>

        <div className="px-4 pb-4 pt-1 shrink-0">
          {typingNames.length > 0 && (
            <div className="text-[11px] text-slate-400 px-2 pb-1.5">
              {typingNames.join(', ')} đang nhập tin nhắn...
            </div>
          )}
          <form
            onSubmit={handleSendMessage}
            className="flex items-center gap-2 p-2 rounded-2xl bg-tz-card border border-tz-border focus-within:border-blue-500/60"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => handleInputChange(e.target.value)}
              placeholder={`Nhắn tin tới #${group.zone?.title || 'nhóm'}...`}
              maxLength={2000}
              className="flex-1 bg-transparent px-2 py-1.5 text-sm text-white placeholder:text-slate-500 focus:outline-none"
            />
            <button
              type="submit"
              disabled={!input.trim()}
              className="px-4 py-2 rounded-xl bg-tz-accent hover:bg-tz-accent-hover disabled:opacity-40 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              Gửi
            </button>
          </form>
        </div>
      </div>

      {/* Right Members Column */}
      <aside
        className={`${
          mobileMembersOpen
            ? 'fixed inset-y-16 right-0 z-40 w-64 shadow-2xl'
            : 'hidden lg:block lg:w-64'
        } bg-tz-sidebar border-l border-tz-border overflow-y-auto p-3 space-y-4 shrink-0`}
      >
        {renderMemberSection('Trưởng nhóm', groupedMembers.leader, true)}
        {renderMemberSection('Trực tuyến', groupedMembers.online)}
        {renderMemberSection('Ngoại tuyến', groupedMembers.offline)}
      </aside>

      <ReviewTeammateModal
        open={Boolean(reviewTarget)}
        onClose={() => setReviewTarget(null)}
        groupId={group.id}
        targetUser={reviewTarget}
      />

      {reportTarget && (
        <ReportModal
          open={Boolean(reportTarget)}
          onClose={() => setReportTarget(null)}
          targetType="USER"
          targetId={reportTarget.id}
          targetLabel={reportTarget.label}
        />
      )}
    </div>
  );
}
