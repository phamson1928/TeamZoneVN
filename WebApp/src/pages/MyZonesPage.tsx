import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Clock,
  Edit3,
  FolderKanban,
  Gamepad2,
  MessageSquare,
  Plus,
  ShieldCheck,
  Trash2,
  Users,
  XCircle,
} from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import { vi } from 'date-fns/locale';
import { toast } from 'sonner';
import { apiClient } from '@/lib/api';
import { useUiStore } from '@/store/useUiStore';
import type { Zone, ZoneJoinRequest } from '@/types';

export function MyZonesPage() {
  const [tab, setTab] = useState<'owned' | 'requests'>('owned');
  const openZoneDrawer = useUiStore((s) => s.openZoneDrawer);
  const openCreateZone = useUiStore((s) => s.openCreateZone);
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const { data: myZones = [], isLoading: loadingOwned } = useQuery<Zone[]>({
    queryKey: ['zones', 'my'],
    queryFn: () => apiClient.get('/zones/my') as unknown as Promise<Zone[]>,
  });

  const { data: myRequests = [], isLoading: loadingRequests } = useQuery<
    ZoneJoinRequest[]
  >({
    queryKey: ['my-join-requests'],
    queryFn: () =>
      apiClient.get('/users/me/join-requests') as unknown as Promise<
        ZoneJoinRequest[]
      >,
  });

  const handleDeleteZone = async (zone: Zone) => {
    if (
      !window.confirm(
        `Bạn có chắc muốn xóa Zone "${zone.title}"? Nếu đã có Group chat thì nhóm cũng sẽ bị xóa.`,
      )
    ) {
      return;
    }
    try {
      await apiClient.delete(`/zones/${zone.id}`);
      toast.success('Đã xóa Zone');
      void queryClient.invalidateQueries({ queryKey: ['zones'] });
      void queryClient.invalidateQueries({ queryKey: ['groups'] });
    } catch {
      // handled
    }
  };

  const handleCancelRequest = async (zoneId: string) => {
    try {
      await apiClient.delete(`/zones/${zoneId}/join`);
      toast.success('Đã hủy yêu cầu tham gia');
      void queryClient.invalidateQueries({ queryKey: ['my-join-requests'] });
      void queryClient.invalidateQueries({ queryKey: ['zones'] });
    } catch {
      // handled
    }
  };

  const pendingOwnedTotal = myZones.reduce(
    (sum, z) =>
      sum +
      (z.joinRequests?.filter((r) => r.status === 'PENDING').length ?? 0),
    0,
  );

  return (
    <div className="p-4 md:p-6 space-y-5 max-w-6xl w-full mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="inline-flex rounded-xl bg-tz-card border border-tz-border p-1 gap-1 self-start">
          <button
            type="button"
            onClick={() => setTab('owned')}
            className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer inline-flex items-center gap-2 ${
              tab === 'owned'
                ? 'bg-blue-600 text-white'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <span>Phòng tôi tạo ({myZones.length})</span>
            {pendingOwnedTotal > 0 && (
              <span className="px-1.5 py-0.5 rounded-full bg-amber-500 text-slate-950 text-[10px] font-bold">
                {pendingOwnedTotal} chờ
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setTab('requests')}
            className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
              tab === 'requests'
                ? 'bg-blue-600 text-white'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            Yêu cầu đã gửi ({myRequests.length})
          </button>
        </div>

        <button
          type="button"
          onClick={() => openCreateZone(null)}
          className="px-4 py-2.5 rounded-xl bg-tz-accent hover:bg-tz-accent-hover text-white text-xs font-semibold inline-flex items-center gap-1.5 self-start sm:self-auto cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Tạo Zone mới
        </button>
      </div>

      {tab === 'owned' ? (
        loadingOwned ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {[1, 2, 3, 4].map((i) => (
              <div
                key={i}
                className="h-44 rounded-2xl bg-tz-card/70 border border-tz-border animate-pulse"
              />
            ))}
          </div>
        ) : myZones.length === 0 ? (
          <div className="p-12 rounded-2xl bg-tz-card/70 border border-tz-border text-center space-y-2">
            <FolderKanban className="w-10 h-10 text-slate-500 mx-auto" />
            <div className="text-sm font-semibold text-white">
              Bạn chưa tạo Zone nào
            </div>
            <p className="text-xs text-slate-400">
              Tạo phòng tìm đồng đội theo Rank và Role ngay bây giờ!
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {myZones.map((zone) => {
              const pendingCount =
                zone.joinRequests?.filter((r) => r.status === 'PENDING')
                  .length ?? 0;
              const maxPlayers = zone.requiredPlayers + 1;
              const currentPlayers =
                zone.group?._count?.members ??
                (zone._count?.joinRequests ?? 0) + 1;

              return (
                <div
                  key={zone.id}
                  className="rounded-2xl bg-tz-card border border-tz-border overflow-hidden flex flex-col justify-between"
                >
                  <div className="relative h-22 bg-tz-elevated overflow-hidden">
                    {zone.game?.bannerUrl && (
                      <img
                        src={zone.game.bannerUrl}
                        alt={zone.game.name}
                        className="w-full h-full object-cover opacity-75"
                      />
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-tz-card via-tz-card/45 to-black/45" />
                    <div className="absolute inset-x-4 top-3 flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        {zone.game?.iconUrl ? (
                          <img
                            src={zone.game.iconUrl}
                            alt={zone.game.name}
                            className="w-7 h-7 rounded-lg object-cover border border-tz-border-strong"
                          />
                        ) : (
                          <Gamepad2 className="w-5 h-5 text-blue-400" />
                        )}
                        <span className="text-xs font-semibold text-white">
                          {zone.game?.name}
                        </span>
                      </div>

                      <div className="flex items-center gap-1.5">
                        {pendingCount > 0 && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500/20 border border-amber-500/40 text-amber-300 text-[11px] font-semibold">
                            <ShieldCheck className="w-3 h-3" />
                            {pendingCount} chờ duyệt
                          </span>
                        )}
                        <span
                          className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                            zone.status === 'OPEN'
                              ? 'bg-emerald-500/15 text-emerald-300'
                              : 'bg-slate-800 text-slate-300'
                          }`}
                        >
                          {zone.status === 'OPEN' ? 'Đang mở' : 'Đủ người'}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="px-4 pb-4 pt-2 space-y-3">
                    <div>
                      <h3 className="text-sm font-bold text-white line-clamp-1">
                        {zone.title}
                      </h3>
                      <p className="text-xs text-slate-400 line-clamp-2 mt-1">
                        {zone.description}
                      </p>
                    </div>

                    <div className="flex items-center justify-between text-xs text-slate-400">
                      <span className="inline-flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5" />
                        {formatDistanceToNow(new Date(zone.createdAt), {
                          addSuffix: true,
                          locale: vi,
                        })}
                      </span>
                      <span className="inline-flex items-center gap-1 text-white font-semibold">
                        <Users className="w-3.5 h-3.5 text-blue-400" />
                        {currentPlayers}/{maxPlayers}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-tz-border">
                      <button
                        type="button"
                        onClick={() => openZoneDrawer(zone.id)}
                        className="flex-1 py-2 px-3 rounded-xl bg-tz-accent hover:bg-tz-accent-hover text-white text-xs font-semibold cursor-pointer"
                      >
                        Quản lý / Duyệt ({pendingCount})
                      </button>

                      {zone.group?.id && (
                        <button
                          type="button"
                          onClick={() => navigate(`/groups/${zone.group!.id}`)}
                          className="py-2 px-3 rounded-xl bg-tz-success hover:bg-tz-success-hover text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <MessageSquare className="w-3.5 h-3.5" />
                          Chat
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => openCreateZone(zone)}
                        className="p-2 rounded-xl bg-tz-elevated hover:bg-slate-700 text-slate-300 cursor-pointer"
                        title="Sửa Zone"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteZone(zone)}
                        className="p-2 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 cursor-pointer"
                        title="Xóa Zone"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )
      ) : loadingRequests ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-20 rounded-2xl bg-tz-card/70 border border-tz-border animate-pulse"
            />
          ))}
        </div>
      ) : myRequests.length === 0 ? (
        <div className="p-12 rounded-2xl bg-tz-card/70 border border-tz-border text-center text-xs text-slate-400">
          Bạn chưa gửi yêu cầu tham gia Zone nào.
        </div>
      ) : (
        <div className="space-y-3">
          {myRequests.map((req) => (
            <div
              key={req.id}
              className="p-4 rounded-2xl bg-tz-card border border-tz-border flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => openZoneDrawer(req.zoneId)}
                    className="text-sm font-bold text-white hover:text-blue-400 truncate cursor-pointer"
                  >
                    {req.zone?.title || 'Zone'}
                  </button>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                      req.status === 'APPROVED'
                        ? 'bg-emerald-500/15 text-emerald-300'
                        : req.status === 'REJECTED'
                          ? 'bg-rose-500/15 text-rose-300'
                          : 'bg-amber-500/15 text-amber-300'
                    }`}
                  >
                    {req.status === 'APPROVED'
                      ? 'Đã duyệt'
                      : req.status === 'REJECTED'
                        ? 'Từ chối'
                        : 'Đang chờ duyệt'}
                  </span>
                </div>
                <div className="text-xs text-slate-400 mt-1">
                  Gửi{' '}
                  {formatDistanceToNow(new Date(req.createdAt), {
                    addSuffix: true,
                    locale: vi,
                  })}
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => openZoneDrawer(req.zoneId)}
                  className="px-3 py-1.5 rounded-xl bg-tz-elevated hover:bg-slate-700 text-xs text-slate-200 cursor-pointer"
                >
                  Xem phòng
                </button>
                {req.status === 'PENDING' && (
                  <button
                    type="button"
                    onClick={() => handleCancelRequest(req.zoneId)}
                    className="px-3 py-1.5 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 text-rose-300 text-xs font-medium inline-flex items-center gap-1 cursor-pointer"
                  >
                    <XCircle className="w-3.5 h-3.5" />
                    Hủy yêu cầu
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
