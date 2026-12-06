import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { useAuthStore } from '@/store/useAuthStore';
import { usePresenceStore } from '@/store/usePresenceStore';
import { useUiStore } from '@/store/useUiStore';
import { disconnectSocket, getSocket } from '@/lib/socket';
import type { NotificationItem, NotificationsResponse } from '@/types';

interface NotificationEventPayload {
  notification: NotificationItem;
  unreadCount: number;
}

interface QuickMatchFoundPayload {
  groupId: string;
  zoneId: string;
  gameId: string;
  gameName?: string;
}

export function SocketProvider() {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const accessToken = useAuthStore((s) => s.accessToken);
  const user = useAuthStore((s) => s.user);
  const setUserOnline = usePresenceStore((s) => s.setUserOnline);
  const clearPresence = usePresenceStore((s) => s.clearPresence);
  const closeQuickMatch = useUiStore((s) => s.closeQuickMatch);
  const openZoneDrawer = useUiStore((s) => s.openZoneDrawer);
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  useEffect(() => {
    if (!isAuthenticated || !accessToken || !user) {
      disconnectSocket();
      clearPresence();
      return;
    }

    const socket = getSocket(accessToken);
    setUserOnline(user.id, true);

    const onConnect = () => {
      setUserOnline(user.id, true);
    };

    const onOnline = (payload: { userId: string }) => {
      if (payload?.userId) setUserOnline(payload.userId, true);
    };

    const onOffline = (payload: { userId: string }) => {
      if (payload?.userId) setUserOnline(payload.userId, false);
    };

    const onNotificationNew = (payload: NotificationEventPayload) => {
      const { notification, unreadCount } = payload;
      queryClient.setQueryData<NotificationsResponse>(
        ['notifications'],
        (prev) => {
          if (!prev) return prev;
          const exists = prev.items.some((i) => i.id === notification.id);
          return {
            ...prev,
            unreadCount,
            total: exists ? prev.total : prev.total + 1,
            items: exists
              ? prev.items
              : [notification, ...prev.items].slice(0, 30),
          };
        },
      );
      void queryClient.invalidateQueries({ queryKey: ['notifications'] });

      const data = notification.data as Record<string, string> | null;
      const zoneId = data?.zoneId;
      const groupId = data?.groupId;

      if (notification.type === 'JOIN_REQUEST') {
        void queryClient.invalidateQueries({ queryKey: ['zones', 'my'] });
        if (zoneId) {
          void queryClient.invalidateQueries({
            queryKey: ['zone', zoneId, 'requests'],
          });
        }
      } else if (
        notification.type === 'REQUEST_APPROVED' ||
        notification.type === 'REQUEST_REJECTED'
      ) {
        void queryClient.invalidateQueries({ queryKey: ['zones'] });
        void queryClient.invalidateQueries({ queryKey: ['my-join-requests'] });
        void queryClient.invalidateQueries({ queryKey: ['groups'] });
      } else if (
        notification.type === 'GROUP_FORMED' ||
        notification.type === 'MEMBER_LEFT'
      ) {
        void queryClient.invalidateQueries({ queryKey: ['groups'] });
        void queryClient.invalidateQueries({ queryKey: ['zones'] });
      } else if (notification.type === 'ZONE_INVITE') {
        void queryClient.invalidateQueries({ queryKey: ['zone-invites'] });
      } else if (
        notification.type === 'FRIEND_REQUEST' ||
        notification.type === 'FRIEND_ACCEPTED'
      ) {
        void queryClient.invalidateQueries({ queryKey: ['friends'] });
        void queryClient.invalidateQueries({ queryKey: ['friend-requests'] });
        void queryClient.invalidateQueries({ queryKey: ['public-user'] });
      }

      if (notification.type !== 'QUICK_MATCH_FOUND') {
        toast.info(notification.title, {
          action:
            groupId
              ? {
                  label: 'Mở chat',
                  onClick: () => navigate(`/groups/${groupId}`),
                }
              : zoneId
                ? {
                    label: 'Xem Zone',
                    onClick: () => openZoneDrawer(zoneId),
                  }
                : notification.type === 'FRIEND_REQUEST' ||
                    notification.type === 'FRIEND_ACCEPTED'
                  ? {
                      label: 'Xem bạn bè',
                      onClick: () => navigate('/friends'),
                    }
                  : undefined,
        });
      }
    };

    const onQuickMatchFound = (payload: QuickMatchFoundPayload) => {
      void queryClient.invalidateQueries({ queryKey: ['quick-match-status'] });
      void queryClient.invalidateQueries({ queryKey: ['groups'] });
      void queryClient.invalidateQueries({ queryKey: ['zones'] });
      closeQuickMatch();
      toast.success(
        `Đã ghép đủ đội ${payload.gameName || ''}! Đang mở phòng chat...`,
      );
      if (payload.groupId) {
        navigate(`/groups/${payload.groupId}`);
      }
    };

    const onZonesChanged = (payload: { zoneId?: string }) => {
      void queryClient.invalidateQueries({ queryKey: ['zones'] });
      void queryClient.invalidateQueries({ queryKey: ['my-join-requests'] });
      if (payload?.zoneId) {
        void queryClient.invalidateQueries({
          queryKey: ['zone', payload.zoneId],
        });
      }
    };

    const onZoneRequestsChanged = (payload: { zoneId?: string }) => {
      void queryClient.invalidateQueries({ queryKey: ['zones', 'my'] });
      if (payload?.zoneId) {
        void queryClient.invalidateQueries({
          queryKey: ['zone', payload.zoneId, 'requests'],
        });
      }
    };

    const onGroupsChanged = (payload: { groupId?: string }) => {
      void queryClient.invalidateQueries({ queryKey: ['groups'] });
      void queryClient.invalidateQueries({ queryKey: ['zones'] });
      if (payload?.groupId) {
        void queryClient.invalidateQueries({
          queryKey: ['group', payload.groupId],
        });
      }
    };

    const onFriendsChanged = () => {
      void queryClient.invalidateQueries({ queryKey: ['friends'] });
      void queryClient.invalidateQueries({ queryKey: ['friend-requests'] });
      void queryClient.invalidateQueries({ queryKey: ['zone-invites'] });
      void queryClient.invalidateQueries({ queryKey: ['public-user'] });
    };

    socket.on('connect', onConnect);
    socket.on('user:online', onOnline);
    socket.on('user:offline', onOffline);
    socket.on('notification:new', onNotificationNew);
    socket.on('quickMatch:found', onQuickMatchFound);
    socket.on('zones:changed', onZonesChanged);
    socket.on('zone:requests:changed', onZoneRequestsChanged);
    socket.on('groups:changed', onGroupsChanged);
    socket.on('group:changed', onGroupsChanged);
    socket.on('friends:changed', onFriendsChanged);

    return () => {
      socket.off('connect', onConnect);
      socket.off('user:online', onOnline);
      socket.off('user:offline', onOffline);
      socket.off('notification:new', onNotificationNew);
      socket.off('quickMatch:found', onQuickMatchFound);
      socket.off('zones:changed', onZonesChanged);
      socket.off('zone:requests:changed', onZoneRequestsChanged);
      socket.off('groups:changed', onGroupsChanged);
      socket.off('group:changed', onGroupsChanged);
      socket.off('friends:changed', onFriendsChanged);
    };
  }, [
    isAuthenticated,
    accessToken,
    user,
    setUserOnline,
    clearPresence,
    queryClient,
    navigate,
    closeQuickMatch,
    openZoneDrawer,
  ]);

  return null;
}
