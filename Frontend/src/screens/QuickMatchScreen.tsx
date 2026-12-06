import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Image } from 'expo-image';
import { useNavigation } from '@react-navigation/native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { getSharedSocket } from '../utils/socket';
import {
  ArrowLeft,
  Check,
  Users,
  X,
  Zap,
} from 'lucide-react-native';

import { Container } from '../components/Container';
import { Button } from '../components/Button';
import { ThemedDialog } from '../components/ThemedDialog';
import { apiClient } from '../api/client';
import { useAuthStore } from '../store/useAuthStore';
import { theme } from '../theme';
import { Game, QuickMatchStatus } from '../types';

const SQUAD_SIZES = [2, 3, 4, 5, 6, 7, 8, 9, 10];

export const QuickMatchScreen = () => {
  const navigation = useNavigation<any>();
  const queryClient = useQueryClient();
  const accessToken = useAuthStore(s => s.accessToken);

  const [selectedGameId, setSelectedGameId] = useState<string | null>(null);
  const [squadSize, setSquadSize] = useState<number>(5);
  const [selectedRank, setSelectedRank] = useState<string>('');
  const [selectedRole, setSelectedRole] = useState<string>('');
  const [elapsedSec, setElapsedSec] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const pulseAnim = useRef(new Animated.Value(1)).current;

  const { data: games = [], isLoading: loadingGames } = useQuery<Game[]>({
    queryKey: ['games', 'mobile'],
    queryFn: async () => {
      const res = await apiClient.get('/games/mobile');
      return (res.data?.data ?? []) as Game[];
    },
  });

  const { data: statusData, refetch: refetchStatus } =
    useQuery<QuickMatchStatus>({
      queryKey: ['quick-match-status'],
      queryFn: async () => {
        const res = await apiClient.get('/quick-match/status');
        return res.data?.data as QuickMatchStatus;
      },
      refetchInterval: query =>
        query.state.data?.inQueue ? 4000 : false,
    });

  const inQueue = statusData?.inQueue ?? false;

  useEffect(() => {
    if (!selectedGameId && games.length > 0) {
      setSelectedGameId(games[0].id);
    }
  }, [games, selectedGameId]);

  useEffect(() => {
    if (!inQueue) {
      setElapsedSec(0);
      return;
    }

    const timer = setInterval(() => {
      setElapsedSec(prev => prev + 1);
    }, 1000);

    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1.25,
          duration: 900,
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 900,
          useNativeDriver: true,
        }),
      ]),
    );
    loop.start();

    return () => {
      clearInterval(timer);
      loop.stop();
    };
  }, [inQueue, pulseAnim]);

  useEffect(() => {
    if (!inQueue || !accessToken) return;

    const sock = getSharedSocket(accessToken);

    const onFound = (payload: { groupId: string; gameName?: string }) => {
      queryClient.invalidateQueries({ queryKey: ['quick-match-status'] });
      queryClient.invalidateQueries({ queryKey: ['my_groups'] });
      queryClient.invalidateQueries({ queryKey: ['groups'] });
      if (payload?.groupId) {
        navigation.replace('ChatRoom', {
          groupId: payload.groupId,
          groupName: payload.gameName
            ? `Quick Match · ${payload.gameName}`
            : 'Phòng Quick Match',
        });
      }
    };

    sock.on('quickMatch:found', onFound);

    return () => {
      sock.off('quickMatch:found', onFound);
    };
  }, [inQueue, accessToken, navigation, queryClient]);

  const joinMutation = useMutation({
    mutationFn: async () => {
      if (!selectedGameId) throw new Error('MISSING_GAME');
      const res = await apiClient.post('/quick-match/join', {
        gameId: selectedGameId,
        requiredPlayers: squadSize,
        rank: selectedRank.trim() || undefined,
        role: selectedRole.trim() || undefined,
      });
      return res.data?.data as {
        matched: boolean;
        groupId?: string;
        game?: { name: string };
      };
    },
    onSuccess: data => {
      queryClient.invalidateQueries({ queryKey: ['quick-match-status'] });
      if (data?.matched && data.groupId) {
        queryClient.invalidateQueries({ queryKey: ['my_groups'] });
        queryClient.invalidateQueries({ queryKey: ['groups'] });
        navigation.replace('ChatRoom', {
          groupId: data.groupId,
          groupName: data.game?.name
            ? `Quick Match · ${data.game.name}`
            : 'Phòng Quick Match',
        });
      } else {
        refetchStatus();
      }
    },
    onError: (err: unknown) => {
      const msg = (
        err as { response?: { data?: { message?: string | string[] } } }
      )?.response?.data?.message;
      setErrorMsg(
        Array.isArray(msg)
          ? msg[0]
          : msg || 'Không thể tham gia hàng đợi Quick Match.',
      );
    },
  });

  const leaveMutation = useMutation({
    mutationFn: async () => {
      await apiClient.delete('/quick-match/leave');
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['quick-match-status'] });
      refetchStatus();
    },
  });

  const selectedGame = games.find(g => g.id === selectedGameId) ?? null;
  const availableRanks = selectedGame?.availableRanks ?? [];
  const availableRoles = selectedGame?.availableRoles ?? [];

  const formatDuration = (sec: number) => {
    const mins = Math.floor(sec / 60)
      .toString()
      .padStart(2, '0');
    const secs = (sec % 60).toString().padStart(2, '0');
    return `${mins}:${secs}`;
  };

  return (
    <Container>
      <ThemedDialog
        visible={errorMsg !== null}
        title="Thông báo"
        message={errorMsg ?? ''}
        variant="error"
        primaryLabel="Đóng"
        onPrimary={() => setErrorMsg(null)}
        onBackdrop={() => setErrorMsg(null)}
      />

      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          style={styles.backButton}
        >
          <ArrowLeft color={theme.colors.text} size={22} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>GHÉP ĐỘI NHANH</Text>
        <View style={{ width: 38 }} />
      </View>

      {inQueue ? (
        <View style={styles.queueWrap}>
          <Animated.View
            style={[
              styles.radarRing,
              { transform: [{ scale: pulseAnim }] },
            ]}
          >
            <View style={styles.radarCore}>
              <Zap size={38} color="#F59E0B" fill="#F59E0B" />
            </View>
          </Animated.View>

          <Text style={styles.queueTitle}>Đang tìm đồng đội...</Text>
          <Text style={styles.queueTimer}>{formatDuration(elapsedSec)}</Text>
          <Text style={styles.queueMeta}>
            {statusData?.entry?.game?.name || selectedGame?.name || 'Game'} · Đội{' '}
            {statusData?.entry?.requiredPlayers ?? squadSize} người
            {statusData?.entry?.rank ? ` · Rank ${statusData.entry.rank}` : ''}
          </Text>
          <Text style={styles.queueCountText}>
            Đang có {statusData?.queueCount ?? 1} người trong hàng đợi này
          </Text>

          <TouchableOpacity
            style={styles.cancelBtn}
            onPress={() => leaveMutation.mutate()}
            disabled={leaveMutation.isPending}
          >
            <X size={18} color="#EF4444" />
            <Text style={styles.cancelBtnText}>
              {leaveMutation.isPending ? 'Đang hủy...' : 'Hủy tìm trận'}
            </Text>
          </TouchableOpacity>
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
        >
          <Text style={styles.sectionLabel}>1. Chọn tựa game</Text>
          {loadingGames ? (
            <ActivityIndicator color={theme.colors.primary} />
          ) : (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.gameRow}
            >
              {games.map(game => {
                const active = selectedGameId === game.id;
                return (
                  <TouchableOpacity
                    key={game.id}
                    style={[styles.gameCard, active && styles.gameCardActive]}
                    onPress={() => {
                      setSelectedGameId(game.id);
                      setSelectedRank('');
                      setSelectedRole('');
                    }}
                  >
                    <Image
                      source={{ uri: game.iconUrl }}
                      style={styles.gameIcon}
                      contentFit="cover"
                    />
                    <Text style={styles.gameName} numberOfLines={2}>
                      {game.name}
                    </Text>
                    {active && (
                      <View style={styles.checkBadge}>
                        <Check size={11} color="#FFF" />
                      </View>
                    )}
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          )}

          <Text style={styles.sectionLabel}>2. Quy mô đội hình (2–10 người)</Text>
          <View style={styles.sizeRow}>
            {SQUAD_SIZES.map(size => {
              const active = squadSize === size;
              return (
                <TouchableOpacity
                  key={size}
                  style={[styles.sizeCard, active && styles.sizeCardActive]}
                  onPress={() => setSquadSize(size)}
                >
                  <Users
                    size={15}
                    color={active ? '#FFF' : theme.colors.textSecondary}
                  />
                  <Text
                    style={[
                      styles.sizeText,
                      active && styles.sizeTextActive,
                    ]}
                  >
                    {size} người
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <Text style={styles.sectionLabel}>3. Rank của bạn (tùy chọn)</Text>
          <TextInput
            style={styles.textInput}
            value={selectedRank}
            onChangeText={setSelectedRank}
            placeholder="VD: Kim Cương (trống = mọi rank)"
            placeholderTextColor={theme.colors.textMuted}
            maxLength={60}
          />
          {availableRanks.length > 0 && (
            <View style={[styles.chipWrap, styles.presetGap]}>
              {availableRanks.map(r => {
                const active = selectedRank.trim() === r;
                return (
                  <TouchableOpacity
                    key={r}
                    style={[styles.chip, active && styles.chipActive]}
                    onPress={() => setSelectedRank(active ? '' : r)}
                  >
                    <Text
                      style={[
                        styles.chipText,
                        active && styles.chipTextActive,
                      ]}
                    >
                      {r}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          )}

          <Text style={styles.sectionLabel}>
            4. Vị trí của bạn (tùy chọn)
          </Text>
          <TextInput
            style={styles.textInput}
            value={selectedRole}
            onChangeText={setSelectedRole}
            placeholder="VD: Rừng, SP, Duelist (trống = linh hoạt)"
            placeholderTextColor={theme.colors.textMuted}
            maxLength={60}
          />
          {availableRoles.length > 0 && (
            <View style={[styles.chipWrap, styles.presetGap]}>
              {availableRoles.map(role => {
                const active = selectedRole.trim() === role;
                return (
                  <TouchableOpacity
                    key={role}
                    style={[styles.chip, active && styles.chipActive]}
                    onPress={() => setSelectedRole(active ? '' : role)}
                  >
                    <Text
                      style={[
                        styles.chipText,
                        active && styles.chipTextActive,
                      ]}
                    >
                      {role}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          )}

          <View style={styles.footer}>
            <Button
              title="Tìm đồng đội ngay"
              onPress={() => joinMutation.mutate()}
              loading={joinMutation.isPending}
              disabled={!selectedGameId || joinMutation.isPending}
              style={styles.joinBtn}
            />
          </View>
        </ScrollView>
      )}
    </Container>
  );
};

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: theme.spacing.lg,
    paddingVertical: theme.spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
  },
  backButton: {
    padding: 6,
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: theme.colors.text,
    letterSpacing: 1.2,
  },
  content: {
    padding: theme.spacing.lg,
    paddingBottom: 60,
  },
  sectionLabel: {
    fontSize: 12,
    fontWeight: '800',
    color: theme.colors.accent,
    textTransform: 'uppercase',
    letterSpacing: 1,
    marginTop: 18,
    marginBottom: 10,
  },
  gameRow: {
    gap: 10,
  },
  gameCard: {
    width: 96,
    backgroundColor: theme.colors.surface,
    borderRadius: 14,
    padding: 10,
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: theme.colors.border,
  },
  gameCardActive: {
    borderColor: theme.colors.primary,
    backgroundColor: 'rgba(37, 99, 255, 0.12)',
  },
  gameIcon: {
    width: 46,
    height: 46,
    borderRadius: 12,
    marginBottom: 6,
  },
  gameName: {
    fontSize: 11,
    fontWeight: '700',
    color: theme.colors.text,
    textAlign: 'center',
  },
  checkBadge: {
    position: 'absolute',
    top: 6,
    right: 6,
    backgroundColor: theme.colors.primary,
    borderRadius: 8,
    padding: 2,
  },
  sizeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  sizeCard: {
    width: '31.5%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  sizeCardActive: {
    backgroundColor: theme.colors.primary,
    borderColor: theme.colors.primary,
  },
  sizeText: {
    fontSize: 13,
    fontWeight: '700',
    color: theme.colors.textSecondary,
  },
  sizeTextActive: {
    color: '#FFF',
  },
  textInput: {
    backgroundColor: theme.colors.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: theme.colors.border,
    paddingHorizontal: 12,
    paddingVertical: 11,
    color: theme.colors.text,
    fontSize: 14,
  },
  presetGap: {
    marginTop: 10,
  },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  chipActive: {
    backgroundColor: 'rgba(37, 99, 255, 0.22)',
    borderColor: theme.colors.primary,
  },
  chipText: {
    fontSize: 12,
    fontWeight: '600',
    color: theme.colors.textSecondary,
  },
  chipTextActive: {
    color: '#FFF',
  },
  footer: {
    marginTop: 28,
  },
  joinBtn: {
    width: '100%',
  },
  queueWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  radarRing: {
    width: 136,
    height: 136,
    borderRadius: 68,
    backgroundColor: 'rgba(245, 158, 11, 0.14)',
    borderWidth: 2,
    borderColor: 'rgba(245, 158, 11, 0.4)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 24,
  },
  radarCore: {
    width: 86,
    height: 86,
    borderRadius: 43,
    backgroundColor: 'rgba(245, 158, 11, 0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  queueTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: '#FFF',
  },
  queueTimer: {
    fontSize: 32,
    fontWeight: '900',
    color: '#FBBF24',
    marginTop: 8,
  },
  queueMeta: {
    fontSize: 14,
    color: theme.colors.textSecondary,
    marginTop: 10,
    textAlign: 'center',
  },
  queueCountText: {
    fontSize: 12,
    color: theme.colors.textMuted,
    marginTop: 6,
  },
  cancelBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 32,
    paddingHorizontal: 22,
    paddingVertical: 12,
    borderRadius: 14,
    backgroundColor: 'rgba(239, 68, 68, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.35)',
  },
  cancelBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#EF4444',
  },
});
