import { useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useAuthStore } from '../store/useAuthStore';
import { disconnectSharedSocket, getSharedSocket } from '../utils/socket';

export const RealtimeSocketBridge = () => {
  const accessToken = useAuthStore(s => s.accessToken);
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!accessToken) {
      disconnectSharedSocket();
      return;
    }

    const socket = getSharedSocket(accessToken);

    const onNotificationNew = () => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
    };

    const onZonesChanged = (payload?: { zoneId?: string }) => {
      queryClient.invalidateQueries({ queryKey: ['zones'] });
      queryClient.invalidateQueries({ queryKey: ['my-zones'] });
      queryClient.invalidateQueries({ queryKey: ['myZones'] });
      if (payload?.zoneId) {
        queryClient.invalidateQueries({
          queryKey: ['zone', payload.zoneId],
        });
      }
    };

    const onZoneRequestsChanged = (payload?: { zoneId?: string }) => {
      queryClient.invalidateQueries({ queryKey: ['zone-requests'] });
      queryClient.invalidateQueries({ queryKey: ['my-join-requests'] });
      queryClient.invalidateQueries({ queryKey: ['zones'] });
      queryClient.invalidateQueries({ queryKey: ['my-zones'] });
      queryClient.invalidateQueries({ queryKey: ['myZones'] });
      if (payload?.zoneId) {
        queryClient.invalidateQueries({
          queryKey: ['zone', payload.zoneId],
        });
      }
    };

    const onGroupChanged = (payload?: { groupId?: string; zoneId?: string }) => {
      queryClient.invalidateQueries({ queryKey: ['my_groups'] });
      queryClient.invalidateQueries({ queryKey: ['groups'] });
      queryClient.invalidateQueries({ queryKey: ['zones'] });
      queryClient.invalidateQueries({ queryKey: ['my-zones'] });
      queryClient.invalidateQueries({ queryKey: ['myZones'] });
      queryClient.invalidateQueries({ queryKey: ['my-join-requests'] });
      queryClient.invalidateQueries({ queryKey: ['zone-requests'] });
      if (payload?.groupId) {
        queryClient.invalidateQueries({
          queryKey: ['group-detail', payload.groupId],
        });
      }
      if (payload?.zoneId) {
        queryClient.invalidateQueries({
          queryKey: ['zone', payload.zoneId],
        });
      }
    };

    const onFriendsChanged = () => {
      queryClient.invalidateQueries({ queryKey: ['friends'] });
      queryClient.invalidateQueries({ queryKey: ['public-profile'] });
    };

    const onQuickMatchFound = () => {
      queryClient.invalidateQueries({ queryKey: ['quick-match-status'] });
      queryClient.invalidateQueries({ queryKey: ['my_groups'] });
      queryClient.invalidateQueries({ queryKey: ['groups'] });
    };

    socket.on('notification:new', onNotificationNew);
    socket.on('zones:changed', onZonesChanged);
    socket.on('zone:requests:changed', onZoneRequestsChanged);
    socket.on('group:changed', onGroupChanged);
    socket.on('groups:changed', onGroupChanged);
    socket.on('friends:changed', onFriendsChanged);
    socket.on('quickMatch:found', onQuickMatchFound);

    return () => {
      socket.off('notification:new', onNotificationNew);
      socket.off('zones:changed', onZonesChanged);
      socket.off('zone:requests:changed', onZoneRequestsChanged);
      socket.off('group:changed', onGroupChanged);
      socket.off('groups:changed', onGroupChanged);
      socket.off('friends:changed', onFriendsChanged);
      socket.off('quickMatch:found', onQuickMatchFound);
    };
  }, [accessToken, queryClient]);

  return null;
};
