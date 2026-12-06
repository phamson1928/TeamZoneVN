import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Check,
  Copy,
  Edit3,
  Eye,
  Flag,
  MessageSquare,
  ShieldCheck,
  Trash2,
  UserPlus,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import { vi } from 'date-fns/locale';
import { toast } from 'sonner';
import { apiClient } from '@/lib/api';
import { useUiStore } from '@/store/useUiStore';
import { useAuthStore } from '@/store/useAuthStore';
import { UserAvatar } from '@/components/common/UserAvatar';
import { ReportModal } from '@/components/common/ReportModal';
import { InviteFriendsModal } from '@/components/zones/InviteFriendsModal';
import type { Zone, ZoneJoinRequest } from '@/types';

export function ZoneDetailDrawer() {
  const zoneId = useUiStore((s) => s.activeZoneDrawerId);
  const closeZoneDrawer = useUiStore((s) => s.closeZoneDrawer);
  const openPublicProfile = useUiStore((s) => s.openPublicProfile);
  const openCreateZone = useUiStore((s) => s.openCreateZone);
  const openLightbox = useUiStore((s) => s.openLightbox);
  const currentUser = useAuthStore((s) => s.user);
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const [inviteOpen, setInviteOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [busyAction, setBusyAction] = useState<string | null>(null);

  const { data: zone, isLoading } = useQuery<Zone>({
    queryKey: ['zone', zoneId],
    queryFn: () =>
      apiClient.get(`/zones/${zoneId}/public`) as unknown as Promise<Zone>,
    enabled: Boolean(zoneId),
  });

  const isOwner = Boolean(
    zone && currentUser && zone.ownerId === currentUser.id,
  );

  const { data: pendingRequests = [] } = useQuery<ZoneJoinRequest[]>({
    queryKey: ['zone', zoneId, 'requests'],
    queryFn: () =>
      apiClient.get(`/zones/${zoneId}/requests`) as unknown as Promise<
        ZoneJoinRequest[]
      >,
    enabled: Boolean(zoneId && isOwner),
  });

  const { data: myRequests = [] } = useQuery<ZoneJoinRequest[]>({
    queryKey: ['my-join-requests'],
    queryFn: () =>
      apiClient.get('/users/me/join-requests') as unknown as Promise<
        ZoneJoinRequest[]
      >,
    enabled: Boolean(currentUser && zoneId && !isOwner),
  });

  useEffect(() => {
    if (!zoneId) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeZoneDrawer();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [zoneId, closeZoneDrawer]);

  if (!zoneId) return null;

  const myRequest = myRequests.find((r) => r.zoneId === zoneId);
  const isMember = Boolean(
    currentUser &&
      (isOwner ||
        zone?.group?.members?.some((m) => m.userId === currentUser.id) ||
        myRequest?.status === 'APPROVED'),
  );
  const maxPlayers = (zone?.requiredPlayers ?? 0) + 1;
  const membersList =
    zone?.group?.members && zone.group.members.length > 0
      ? zone.group.members.map((m) => ({
          id: m.user.id,
          username: m.user.username,
          avatarUrl: m.user.avatarUrl,
          isLeader: m.role === 'LEADER',
        }))
      : [
          ...(zone?.owner
            ? [
                {
                  id: zone.owner.id,
                  username: zone.owner.username,
                  avatarUrl: zone.owner.avatarUrl,
                  isLeader: true,
                },
              ]
            : []),
          ...(zone?.joinRequests ?? [])
            .filter((r) => r.user && r.user.id !== zone?.ownerId)
            .map((r) => ({
              id: r.user!.id,
              username: r.user!.username,
              avatarUrl: r.user!.avatarUrl,
              isLeader: false,
            })),
        ];

  const ownerGameProfile = zone?.owner?.gameProfiles?.find(
    (p) => p.gameId === zone.gameId,
  );

  const handleCopy = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast.success(`Đã sao chép ${label}`);
    } catch {
      toast.error('Không thể sao chép vào khay nhớ tạm');
    }
  };

  const invalidateAll = () => {
    void queryClient.invalidateQueries({ queryKey: ['zones'] });
    void queryClient.invalidateQueries({ queryKey: ['zone', zoneId] });
    void queryClient.invalidateQueries({
      queryKey: ['zone', zoneId, 'requests'],
    });
    void queryClient.invalidateQueries({ queryKey: ['my-join-requests'] });
    void queryClient.invalidateQueries({ queryKey: ['groups'] });
  };

  const handleJoin = async () => {
    if (!currentUser) {
      closeZoneDrawer();
      navigate('/login');
      return;
    }
    setBusyAction('join');
    try {
      const res = (await apiClient.post(`/zones/${zoneId}/join`)) as unknown as {
        message?: string;
      };
      toast.success(res?.message || 'Đã gửi yêu cầu tham gia Zone');
      invalidateAll();
    } catch {
      // handled by interceptor
    } finally {
      setBusyAction(null);
    }
  };

  const handleCancelJoin = async () => {
    setBusyAction('cancel');
    try {
      await apiClient.delete(`/zones/${zoneId}/join`);
      toast.success('Đã hủy yêu cầu tham gia');
      invalidateAll();
    } catch {
      // handled
    } finally {
      setBusyAction(null);
    }
  };

  const handleReviewRequest = async (
    requestId: string,
    action: 'APPROVED' | 'REJECTED',
  ) => {
    setBusyAction(requestId);
    try {
      await apiClient.patch(`/zones/${zoneId}/requests/${requestId}`, {
        action,
      });
      toast.success(
        action === 'APPROVED' ? 'Đã duyệt thành viên!' : 'Đã từ chối yêu cầu',
      );
      invalidateAll();
    } catch {
      // handled
    } finally {
      setBusyAction(null);
    }
  };

  const handleDeleteZone = async () => {
    if (!zone) return;
    if (
      !window.confirm(
        `Bạn có chắc muốn xóa Zone "${zone.title}"? Nếu đã tạo Group chat thì nhóm cũng sẽ bị giải tán.`,
      )
    ) {
      return;
    }
    setBusyAction('delete');
    try {
      await apiClient.delete(`/zones/${zone.id}`);
      toast.success('Đã xóa Zone');
      invalidateAll();
      closeZoneDrawer();
    } catch {
      // handled
    } finally {
      setBusyAction(null);
    }
  };

  return (
    <>
      <div
        className="fixed inset-0 z-[65] bg-black/60 backdrop-blur-xs flex justify-end"
        onClick={closeZoneDrawer}
      >
        <aside
          className="w-full max-w-md h-full bg-tz-card border-l border-tz-border shadow-2xl flex flex-col"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Banner Header */}
          <div className="relative h-28 bg-tz-elevated border-b border-tz-border shrink-0">
            {zone?.game?.bannerUrl && (
              <img
                src={zone.game.bannerUrl}
                alt={zone.game.name}
                className="w-full h-full object-cover opacity-75"
              />
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-tz-card via-tz-card/55 to-black/40" />

            <div className="absolute top-3 left-4 right-4 flex items-center justify-between">
              <div className="flex items-center gap-2 min-w-0">
                {zone?.game?.iconUrl && (
                  <img
                    src={zone.game.iconUrl}
                    alt={zone.game.name}
                    className="w-7 h-7 rounded-lg object-cover border border-tz-border-strong"
                  />
                )}
                <span className="text-xs font-semibold text-white truncate">
                  {zone?.game?.name || 'Chi tiết Zone'}
                </span>
                {zone && (
                  <span
                    className={`text-[11px] font-semibold px-2 py-0.5 rounded-md ${
                      zone.status === 'OPEN'
                        ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                        : 'bg-slate-800/90 text-slate-300'
                    }`}
                  >
                    {zone.status === 'OPEN' ? 'Đang mở' : 'Đủ người'}
                  </span>
                )}
              </div>

              <button
                type="button"
                onClick={closeZoneDrawer}
                className="p-1.5 rounded-lg bg-black/40 text-slate-300 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {zone && (
              <div className="absolute bottom-2.5 left-4 right-4 text-[11px] text-slate-300 flex items-center gap-2">
                <span>
                  Đăng{' '}
                  {formatDistanceToNow(new Date(zone.createdAt), {
                    addSuffix: true,
                    locale: vi,
                  })}
                </span>
                <span>•</span>
                <span>
                  {zone.autoApprove ? 'Tự động duyệt' : 'Chờ chủ phòng duyệt'}
                </span>
              </div>
            )}
          </div>

          {/* Drawer Content */}
          <div className="flex-1 overflow-y-auto p-5 space-y-5">
            {isLoading || !zone ? (
              <div className="py-16 text-center text-sm text-slate-400">
                Đang tải thông tin phòng...
              </div>
            ) : (
              <>
                <div>
                  <h2 className="text-lg font-bold text-white leading-snug">
                    {zone.title}
                  </h2>
                  <p className="text-sm text-slate-300 mt-2 leading-relaxed whitespace-pre-wrap">
                    {zone.description}
                  </p>
                  {(zone.tags ?? []).length > 0 && (
                    <div className="flex flex-wrap gap-1.5 mt-3">
                      {zone.tags!.map((t) => (
                        <span
                          key={t.tag.id}
                          className="px-2 py-0.5 rounded-md bg-tz-elevated text-slate-300 text-[11px]"
                        >
                          #{t.tag.name}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                {/* Requirements Grid */}
                <div className="grid grid-cols-3 gap-2.5 p-3.5 rounded-xl bg-tz-input border border-tz-border text-xs">
                  <div>
                    <div className="text-slate-500 text-[11px]">Rank yêu cầu</div>
                    <div className="font-semibold text-white mt-0.5 truncate">
                      {zone.targetRank || 'Tự do'}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-500 text-[11px]">Vị trí thiếu</div>
                    <div className="font-semibold text-blue-300 mt-0.5 truncate">
                      {zone.neededRoles?.length
                        ? zone.neededRoles.join(', ')
                        : 'Mọi vị trí'}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-500 text-[11px]">Số lượng</div>
                    <div className="font-semibold text-white mt-0.5 flex items-center gap-1">
                      <Users className="w-3.5 h-3.5 text-blue-400" />
                      {membersList.length} / {maxPlayers}
                    </div>
                  </div>
                </div>

                {/* Quick External Contact */}
                {((zone.contacts ?? []).length > 0 || zone.contactInfo) && (
                  <div className="p-3.5 rounded-xl bg-tz-elevated/70 border border-tz-border space-y-2">
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                      Liên hệ nhanh ngoài game
                    </div>
                    {(zone.contacts ?? []).map((c, idx) => (
                      <div
                        key={idx}
                        className="flex items-center justify-between gap-2 p-2 rounded-lg bg-tz-input border border-tz-border"
                      >
                        <div className="min-w-0">
                          <div className="text-[10px] text-slate-400">
                            {c.type === 'DISCORD'
                              ? 'Discord'
                              : c.type === 'INGAME'
                                ? 'In-game ID'
                                : 'Liên hệ khác'}
                          </div>
                          <div className="text-xs font-medium text-white truncate">
                            {c.value}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleCopy(c.value, c.type)}
                          className="px-2.5 py-1 rounded-md bg-slate-800 hover:bg-slate-700 text-[11px] text-slate-200 inline-flex items-center gap-1 shrink-0 cursor-pointer"
                        >
                          <Copy className="w-3 h-3" />
                          Sao chép
                        </button>
                      </div>
                    ))}
                    {(!zone.contacts || zone.contacts.length === 0) &&
                      zone.contactInfo && (
                        <div className="flex items-center justify-between gap-2 p-2 rounded-lg bg-tz-input border border-tz-border">
                          <span className="text-xs text-white truncate">
                            {zone.contactInfo}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              handleCopy(zone.contactInfo!, 'liên hệ')
                            }
                            className="px-2.5 py-1 rounded-md bg-slate-800 hover:bg-slate-700 text-[11px] text-slate-200 inline-flex items-center gap-1 shrink-0 cursor-pointer"
                          >
                            <Copy className="w-3 h-3" />
                            Sao chép
                          </button>
                        </div>
                      )}
                  </div>
                )}

                {/* Owner Rank Proof Quick Check */}
                {ownerGameProfile && (
                  <div className="p-3.5 rounded-xl bg-tz-input border border-tz-border flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-[11px] text-slate-400">
                        Hồ sơ game của chủ phòng
                      </div>
                      <div className="text-xs font-semibold text-white truncate mt-0.5">
                        {ownerGameProfile.ingameName || zone.owner?.username} •{' '}
                        <span className="text-blue-300">
                          {ownerGameProfile.rank || 'Chưa rõ rank'}
                        </span>
                      </div>
                    </div>
                    {ownerGameProfile.proofImageUrl && (
                      <button
                        type="button"
                        onClick={() =>
                          openLightbox(
                            ownerGameProfile.proofImageUrl!,
                            `Ảnh Rank của ${zone.owner?.username}`,
                          )
                        }
                        className="px-2.5 py-1.5 rounded-lg bg-blue-600/15 hover:bg-blue-600/25 border border-blue-500/30 text-blue-300 text-xs font-medium inline-flex items-center gap-1 shrink-0 cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        Ảnh Rank
                      </button>
                    )}
                  </div>
                )}

                {/* Current Members */}
                <div>
                  <div className="flex items-center justify-between mb-2.5">
                    <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                      Thành viên hiện tại — {membersList.length}/{maxPlayers}
                    </span>
                    {isOwner && zone.status === 'OPEN' && (
                      <button
                        type="button"
                        onClick={() => setInviteOpen(true)}
                        className="inline-flex items-center gap-1 text-xs font-medium text-blue-400 hover:text-blue-300 cursor-pointer"
                      >
                        <UserPlus className="w-3.5 h-3.5" />
                        Mời bạn bè
                      </button>
                    )}
                  </div>
                  <div className="space-y-1.5">
                    {membersList.map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => openPublicProfile(m.id)}
                        className="w-full flex items-center justify-between p-2.5 rounded-xl bg-tz-input hover:bg-tz-elevated border border-tz-border transition-colors cursor-pointer text-left"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <UserAvatar
                            userId={m.id}
                            username={m.username}
                            avatarUrl={m.avatarUrl}
                            size="sm"
                            showStatus
                          />
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-white truncate flex items-center gap-1.5">
                              {m.username}
                              {m.isLeader && (
                                <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-300">
                                  Trưởng phòng
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                        <span className="text-[11px] text-slate-400">
                          Xem hồ sơ
                        </span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Pending Requests (Owner Only) */}
                {isOwner && (
                  <div>
                    <div className="text-xs font-semibold uppercase tracking-wider text-amber-300 mb-2.5 flex items-center gap-1.5">
                      <ShieldCheck className="w-3.5 h-3.5" />
                      Yêu cầu chờ duyệt ({pendingRequests.length})
                    </div>
                    {pendingRequests.length === 0 ? (
                      <div className="p-4 rounded-xl bg-tz-input border border-tz-border text-xs text-slate-500 text-center">
                        Hiện không có yêu cầu nào đang chờ duyệt
                      </div>
                    ) : (
                      <div className="space-y-2">
                        {pendingRequests.map((req) => (
                          <div
                            key={req.id}
                            className="p-3 rounded-xl bg-tz-elevated/70 border border-tz-border-strong flex items-center justify-between gap-2"
                          >
                            <button
                              type="button"
                              onClick={() =>
                                req.user && openPublicProfile(req.user.id)
                              }
                              className="flex items-center gap-2.5 min-w-0 text-left cursor-pointer group"
                            >
                              {req.user && (
                                <UserAvatar
                                  userId={req.user.id}
                                  username={req.user.username}
                                  avatarUrl={req.user.avatarUrl}
                                  size="sm"
                                  showStatus
                                />
                              )}
                              <div className="min-w-0">
                                <div className="text-xs font-semibold text-white group-hover:text-blue-300 truncate">
                                  {req.user?.username}
                                </div>
                                <div className="text-[11px] text-blue-400">
                                  Bấm xem hồ sơ & ảnh Rank
                                </div>
                              </div>
                            </button>

                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                disabled={busyAction === req.id}
                                onClick={() =>
                                  handleReviewRequest(req.id, 'APPROVED')
                                }
                                className="p-2 rounded-lg bg-tz-success hover:bg-tz-success-hover text-white cursor-pointer"
                                title="Duyệt vào phòng"
                              >
                                <Check className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                disabled={busyAction === req.id}
                                onClick={() =>
                                  handleReviewRequest(req.id, 'REJECTED')
                                }
                                className="p-2 rounded-lg bg-rose-600/20 hover:bg-rose-600/35 border border-rose-500/30 text-rose-300 cursor-pointer"
                                title="Từ chối"
                              >
                                <XCircle className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </>
            )}
          </div>

          {/* Drawer Footer Actions */}
          {zone && (
            <div className="p-4 border-t border-tz-border bg-tz-topbar flex items-center justify-between gap-2 shrink-0">
              {!isOwner ? (
                <>
                  {currentUser ? (
                    <button
                      type="button"
                      onClick={() => setReportOpen(true)}
                      className="px-3 py-2.5 rounded-xl bg-tz-elevated hover:bg-slate-700 text-slate-300 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Flag className="w-3.5 h-3.5" />
                      Báo cáo
                    </button>
                  ) : (
                    <div />
                  )}

                  {isMember && zone.group?.id ? (
                    <button
                      type="button"
                      onClick={() => {
                        closeZoneDrawer();
                        navigate(`/groups/${zone.group!.id}`);
                      }}
                      className="flex-1 py-2.5 px-4 rounded-xl bg-tz-success hover:bg-tz-success-hover text-white text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <MessageSquare className="w-4 h-4" />
                      Mở phòng Chat nhóm
                    </button>
                  ) : myRequest?.status === 'PENDING' ? (
                    <button
                      type="button"
                      disabled={busyAction === 'cancel'}
                      onClick={handleCancelJoin}
                      className="flex-1 py-2.5 px-4 rounded-xl bg-amber-500/15 hover:bg-rose-500/20 border border-amber-500/30 hover:border-rose-500/40 text-amber-300 hover:text-rose-300 text-xs font-semibold cursor-pointer"
                    >
                      {busyAction === 'cancel'
                        ? 'Đang hủy...'
                        : 'Đang chờ duyệt (Bấm để hủy)'}
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={zone.status !== 'OPEN' || busyAction === 'join'}
                      onClick={handleJoin}
                      className="flex-1 py-2.5 px-4 rounded-xl bg-tz-accent hover:bg-tz-accent-hover disabled:opacity-50 text-white text-xs font-semibold cursor-pointer"
                    >
                      {zone.status !== 'OPEN'
                        ? 'Phòng đã đủ người'
                        : busyAction === 'join'
                          ? 'Đang gửi...'
                          : zone.autoApprove
                            ? 'Tham gia ngay'
                            : 'Gửi yêu cầu tham gia'}
                    </button>
                  )}
                </>
              ) : (
                <div className="flex items-center gap-2 w-full">
                  <button
                    type="button"
                    onClick={() => {
                      closeZoneDrawer();
                      openCreateZone(zone);
                    }}
                    className="px-3 py-2.5 rounded-xl bg-tz-elevated hover:bg-slate-700 text-slate-200 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    Sửa
                  </button>
                  <button
                    type="button"
                    disabled={busyAction === 'delete'}
                    onClick={handleDeleteZone}
                    className="px-3 py-2.5 rounded-xl bg-rose-600/15 hover:bg-rose-600/25 border border-rose-500/30 text-rose-300 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Xóa
                  </button>
                  {zone.group?.id && (
                    <button
                      type="button"
                      onClick={() => {
                        closeZoneDrawer();
                        navigate(`/groups/${zone.group!.id}`);
                      }}
                      className="flex-1 py-2.5 px-3 rounded-xl bg-tz-success hover:bg-tz-success-hover text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <MessageSquare className="w-4 h-4" />
                      Mở Chat
                    </button>
                  )}
                </div>
              )}
            </div>
          )}
        </aside>
      </div>

      {zone && (
        <>
          <InviteFriendsModal
            open={inviteOpen}
            onClose={() => setInviteOpen(false)}
            zoneId={zone.id}
            zoneTitle={zone.title}
            existingMemberIds={membersList.map((m) => m.id)}
          />
          <ReportModal
            open={reportOpen}
            onClose={() => setReportOpen(false)}
            targetType="ZONE"
            targetId={zone.id}
            targetLabel={zone.title}
          />
        </>
      )}
    </>
  );
}
