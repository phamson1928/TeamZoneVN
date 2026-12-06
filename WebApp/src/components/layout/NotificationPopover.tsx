import { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell, CheckCheck, Trash2 } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import { vi } from 'date-fns/locale';
import { apiClient } from '@/lib/api';
import { useAuthStore } from '@/store/useAuthStore';
import { useUiStore } from '@/store/useUiStore';
import type { NotificationItem, NotificationsResponse } from '@/types';

export function NotificationPopover() {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const openZoneDrawer = useUiStore((s) => s.openZoneDrawer);
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const { data } = useQuery<NotificationsResponse>({
    queryKey: ['notifications'],
    queryFn: () =>
      apiClient.get('/notifications', {
        params: { page: 1, limit: 25 },
      }) as unknown as Promise<NotificationsResponse>,
    enabled: isAuthenticated,
    staleTime: 15_000,
  });

  useEffect(() => {
    if (!open) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [open]);

  if (!isAuthenticated) return null;

  const items = data?.items ?? [];
  const unreadCount = data?.unreadCount ?? 0;

  const handleMarkAllRead = async () => {
    try {
      await apiClient.patch('/notifications/read-all');
      void queryClient.invalidateQueries({ queryKey: ['notifications'] });
    } catch {
      // handled
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await apiClient.delete(`/notifications/${id}`);
      void queryClient.invalidateQueries({ queryKey: ['notifications'] });
    } catch {
      // handled
    }
  };

  const handleClickItem = async (item: NotificationItem) => {
    if (!item.isRead) {
      apiClient
        .patch(`/notifications/${item.id}/read`)
        .then(() =>
          queryClient.invalidateQueries({ queryKey: ['notifications'] }),
        )
        .catch(() => undefined);
    }

    setOpen(false);
    const payload = item.data as Record<string, string> | null;
    const groupId = payload?.groupId;
    const zoneId = payload?.zoneId;

    if (groupId && item.type !== 'MEMBER_LEFT') {
      navigate(`/groups/${groupId}`);
      return;
    }

    if (
      item.type === 'FRIEND_REQUEST' ||
      item.type === 'FRIEND_ACCEPTED' ||
      item.type === 'ZONE_INVITE'
    ) {
      navigate('/friends');
      return;
    }

    if (zoneId) {
      navigate('/');
      openZoneDrawer(zoneId);
    }
  };

  return (
    <div className="relative" ref={containerRef}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="relative p-2 rounded-xl bg-tz-card hover:bg-tz-elevated border border-tz-border-strong text-slate-300 hover:text-white transition-colors cursor-pointer"
        aria-label="Thông báo"
      >
        <Bell className="w-4 h-4" />
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-500 text-white text-[10px] font-bold flex items-center justify-center shadow">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-tz-card border border-tz-border-strong rounded-2xl shadow-2xl z-50 overflow-hidden">
          <div className="px-4 py-3 border-b border-tz-border bg-tz-elevated flex items-center justify-between">
            <span className="text-sm font-semibold text-white">
              Thông báo ({unreadCount} chưa đọc)
            </span>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={handleMarkAllRead}
                className="inline-flex items-center gap-1 text-xs text-blue-400 hover:text-blue-300 cursor-pointer"
              >
                <CheckCheck className="w-3.5 h-3.5" />
                Đọc tất cả
              </button>
            )}
          </div>

          <div className="max-h-96 overflow-y-auto divide-y divide-slate-800/80">
            {items.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-400">
                Chưa có thông báo nào
              </div>
            ) : (
              items.map((item) => (
                <div
                  key={item.id}
                  className={`flex items-start gap-2 px-4 py-3 transition-colors hover:bg-tz-elevated/70 ${
                    !item.isRead ? 'bg-blue-600/10' : ''
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => handleClickItem(item)}
                    className="flex-1 text-left cursor-pointer min-w-0"
                  >
                    <div className="flex items-center gap-2">
                      {!item.isRead && (
                        <span className="w-2 h-2 rounded-full bg-blue-500 shrink-0" />
                      )}
                      <span className="text-xs font-medium text-slate-100 line-clamp-2">
                        {item.title}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-400 mt-1">
                      {formatDistanceToNow(new Date(item.createdAt), {
                        addSuffix: true,
                        locale: vi,
                      })}
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(item.id)}
                    className="p-1.5 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-slate-800 shrink-0 cursor-pointer"
                    title="Xóa thông báo"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
