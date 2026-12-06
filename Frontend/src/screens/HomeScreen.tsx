import React, { useState, useCallback, useMemo } from 'react';
import {
  StyleSheet,
  Text,
  View,
  FlatList,
  TouchableOpacity,
  RefreshControl,
  ScrollView,
  Modal,
  Pressable,
  TextInput,
  InteractionManager,
} from 'react-native';
import { Image } from 'expo-image';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RootStackParamList } from '../navigation';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Bell,
  Users,
  Zap,
  Search,
  Filter,
  Award,
  Clock,
  X,
  Check,
  Monitor,
  Smartphone,
  Gamepad,
} from 'lucide-react-native';
import { LinearGradient } from 'expo-linear-gradient';

import { Container } from '../components/Container';
import { apiClient } from '../api/client';
import { theme, getBorderColorById } from '../theme';
import { Zone, Game, Platform, NotificationItem } from '../types';
import { Button } from '../components/Button';
import { NotificationPopover } from '../components/NotificationPopover';
import { ScaleInView } from '../components/AnimatedTransition';
import { useAuthStore } from '../store/useAuthStore';
import { STRINGS } from '../constants/strings';

const GAME_CARD_WIDTH = 180;

const formatTimeAgo = (dateString: string) => {
  const date = new Date(dateString);
  const now = new Date();
  const seconds = Math.floor((now.getTime() - date.getTime()) / 1000);

  if (seconds < 60) return 'Vừa tạo';
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes} phút trước`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} giờ trước`;
  const days = Math.floor(hours / 24);
  return `Đã tạo ${days} ngày trước`;
};

type HomeNavigationProp = NativeStackNavigationProp<RootStackParamList>;

const CATEGORIES = [
  { label: 'Tất cả', value: 'ALL' },
  { label: 'PC', value: 'PC' },
  { label: 'Console', value: 'CONSOLE' },
  { label: 'Mobile', value: 'MOBILE' },
];

type SortOption = 'newest' | 'oldest' | 'players_asc' | 'players_desc';

const SORT_OPTIONS: { value: SortOption; label: string }[] = [
  { value: 'newest', label: 'Mới nhất' },
  { value: 'oldest', label: 'Cũ nhất' },
  { value: 'players_asc', label: 'Ít người nhất' },
  { value: 'players_desc', label: 'Nhiều người nhất' },
];

const TEAMZONE_LOGO = require('../../assets/non-background-teamzonevn-logo.png');

const GameCardComponent = React.memo(
  ({ game, onPress }: { game: Game; onPress: () => void }) => {
    const accentColor = getBorderColorById(game.id);

    const getPlatformIcon = (platform: string) => {
      switch (platform) {
        case 'PC':
          return <Monitor size={10} color="#FFFFFF" />;
        case 'CONSOLE':
          return <Gamepad size={10} color="#FFFFFF" />;
        case 'MOBILE':
          return <Smartphone size={10} color="#FFFFFF" />;
        default:
          return null;
      }
    };

    return (
      <TouchableOpacity
        style={styles.gameCardContainer}
        onPress={onPress}
        activeOpacity={0.8}
      >
        <View style={styles.gameCardImageContainer}>
          <Image
            source={{ uri: game.bannerUrl }}
            style={styles.gameCardImage}
            contentFit="cover"
            transition={500}
            cachePolicy="disk"
          />
          <LinearGradient
            colors={['transparent', 'rgba(0,0,0,0.85)']}
            style={styles.gameCardOverlay}
          />
          <View style={styles.gameCardBadge}>
            {game.platforms && game.platforms.length > 0 ? (
              <View style={styles.platformBadges}>
                {game.platforms.slice(0, 2).map((platform, idx) => (
                  <View key={idx} style={styles.platformIcon}>
                    {getPlatformIcon(platform)}
                  </View>
                ))}
                {game.platforms.length > 2 && (
                  <Text style={styles.gameCardBadgeText}>
                    +{game.platforms.length - 2}
                  </Text>
                )}
              </View>
            ) : (
              <Text style={styles.gameCardBadgeText}>GAME</Text>
            )}
          </View>
        </View>

        <View style={styles.gameCardInfo}>
          <Text style={styles.gameCardName} numberOfLines={1}>
            {game.name}
          </Text>
          <Text style={[styles.gameCardCount, { color: accentColor }]}>
            {game._count?.zones || 0} zones
          </Text>
        </View>
      </TouchableOpacity>
    );
  },
);

const getStatusConfig = (status: string) => {
  switch (status) {
    case 'OPEN':
      return { color: '#22C55E', label: 'OPEN', bg: 'rgba(34,197,94,0.15)' };
    case 'FULL':
      return { color: '#EF4444', label: 'FULL', bg: 'rgba(239,68,68,0.15)' };
    case 'STARTING':
      return {
        color: '#F59E0B',
        label: 'STARTING',
        bg: 'rgba(245,158,11,0.15)',
      };
    default:
      return {
        color: '#64748B',
        label: 'UNKNOWN',
        bg: 'rgba(100,116,139,0.15)',
      };
  }
};

const ZoneCardComponent = React.memo(
  ({
    item,
    hasPending,
    onPress,
  }: {
    item: Zone;
    hasPending: boolean;
    onPress: () => void;
  }) => {
    const approvedCount = item._count?.joinRequests ?? 0;
    const groupMembers = item.group?._count?.members ?? 0;
    const currentPlayers = groupMembers > 0 ? groupMembers : approvedCount + 1;
    const maxPlayers = item.requiredPlayers + 1;
    const remainingSlots = Math.max(0, maxPlayers - currentPlayers);
    const progress = Math.min(currentPlayers / (maxPlayers || 1), 1);
    const isFull = item.status === 'FULL' || currentPlayers >= maxPlayers;
    const displayStatus = isFull ? 'FULL' : item.status;
    const statusCfg = getStatusConfig(displayStatus);
    const otherTags = item.tags?.slice(0, 2) || [];
    const gameColor = getBorderColorById(item.game?.id || 'default');

    return (
      <TouchableOpacity
        style={styles.zoneCard}
        onPress={onPress}
        activeOpacity={0.85}
      >
        <View style={styles.zoneContent}>
          <View style={styles.zoneTopRow}>
            <Text
              style={[styles.zoneGameTag, { color: gameColor }]}
              numberOfLines={1}
            >
              {item.game?.name || 'GAME'}
            </Text>
            <View
              style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}
            >
              {hasPending && (
                <View style={styles.pendingBadge}>
                  <Text style={styles.pendingBadgeText}>Đã gửi YC</Text>
                </View>
              )}
              <View
                style={[styles.statusBadge, { backgroundColor: statusCfg.bg }]}
              >
                <View
                  style={[
                    styles.statusDot,
                    { backgroundColor: statusCfg.color },
                  ]}
                />
                <Text
                  style={[styles.statusBadgeText, { color: statusCfg.color }]}
                >
                  {statusCfg.label}
                </Text>
              </View>
            </View>
          </View>

          <Text style={styles.zoneTitle} numberOfLines={1}>
            {item.title}
          </Text>

          <View style={styles.zoneMeta}>
            <View style={styles.zoneHostRow}>
              <View style={styles.hostAvatar}>
                {item.owner.avatarUrl ? (
                  <Image
                    source={{ uri: item.owner.avatarUrl }}
                    style={styles.hostAvatarImg}
                    contentFit="cover"
                    cachePolicy="disk"
                  />
                ) : (
                  <Text style={styles.hostAvatarText}>
                    {item.owner.username.charAt(0).toUpperCase()}
                  </Text>
                )}
              </View>
              <Text style={styles.hostName} numberOfLines={1}>
                {item.owner.username}
              </Text>
            </View>
            <View style={styles.slotsPill}>
              <Users size={10} color="#F59E0B" />
              <Text style={styles.slotsPillText} numberOfLines={1}>
                {remainingSlots > 0 ? `Cần thêm ${remainingSlots} người` : 'Đã đủ người'}
              </Text>
            </View>
          </View>

          {(item.targetRank ||
            (item.neededRoles && item.neededRoles.length > 0) ||
            otherTags.length > 0) && (
            <View style={styles.tagsRow}>
              {item.targetRank && (
                <View style={[styles.tagPill, styles.tagPillRank]}>
                  <Award size={9} color="#F59E0B" />
                  <Text style={[styles.tagPillText, { color: '#FBBF24' }]}>
                    {item.targetRank}
                  </Text>
                </View>
              )}
              {item.neededRoles?.slice(0, 2).map(role => (
                <View key={role} style={[styles.tagPill, styles.tagPillMic]}>
                  <Text style={[styles.tagPillText, { color: '#93C5FD' }]}>
                    {role}
                  </Text>
                </View>
              ))}
              {otherTags.map(t => (
                <View key={t.tag.id} style={styles.tagPill}>
                  <Text style={styles.tagPillText}>#{t.tag.name}</Text>
                </View>
              ))}
            </View>
          )}

          <View style={styles.progressSection}>
            <View style={styles.progressTrack}>
              <LinearGradient
                colors={
                  progress >= 1
                    ? ['#EF4444', '#EF4444']
                    : ['#2563FF', '#7C3AED']
                }
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={[styles.progressFill, { width: `${progress * 100}%` }]}
              />
            </View>
            <View style={styles.progressInfo}>
              <Users size={10} color={theme.colors.textMuted} />
              <Text style={styles.progressText}>
                <Text style={styles.progressCurrent}>{currentPlayers}</Text>
                <Text style={styles.progressMuted}>
                  /{maxPlayers} thành viên
                </Text>
              </Text>
              <Clock size={10} color={theme.colors.textMuted} />
              <Text style={styles.zoneTime}>
                {formatTimeAgo(item.createdAt)}
              </Text>
            </View>
          </View>
        </View>
      </TouchableOpacity>
    );
  },
);

export const HomeScreen = () => {
  const navigation = useNavigation<HomeNavigationProp>();
  const tabNavigation = useNavigation<any>();
  const queryClient = useQueryClient();
  const { user } = useAuthStore();
  const [showNotifications, setShowNotifications] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState(CATEGORIES[0].value);
  const [showFilterModal, setShowFilterModal] = useState(false);
  const [sortBy, setSortBy] = useState<SortOption>('newest');
  const [submittedSearch, setSubmittedSearch] = useState('');
  const [searchText, setSearchText] = useState('');

  const handleSearchSubmit = useCallback(() => {
    setSubmittedSearch(searchText);
  }, [searchText]);

  const handleFilterPress = useCallback(() => {
    setShowFilterModal(true);
  }, []);

  // Fetch popular games
  const { data: games, isLoading: gamesLoading } = useQuery({
    queryKey: ['games', 'mobile'],
    queryFn: async () => {
      const response = await apiClient.get('/games/mobile');
      return response.data.data as Game[];
    },
  });

  const filteredGames = useMemo(() => {
    if (!games) return [];
    if (selectedCategory === 'ALL') return games;
    return games.filter(game =>
      game.platforms?.includes(selectedCategory as Platform),
    );
  }, [games, selectedCategory]);

  const {
    data: zones,
    isLoading: zonesLoading,
    refetch: refetchZones,
  } = useQuery({
    queryKey: ['zones', 'search', submittedSearch, sortBy],
    queryFn: async () => {
      let url = `/zones/search?page=1&limit=20&sortBy=${sortBy}`;
      if (submittedSearch.trim()) {
        url += `&q=${encodeURIComponent(submittedSearch.trim())}`;
      }
      const response = await apiClient.get(url);
      return response.data.data.data as Zone[];
    },
  });

  const { data: myJoinRequests } = useQuery({
    queryKey: ['my-join-requests'],
    queryFn: async () => {
      const response = await apiClient.get('/users/me/join-requests');
      const raw = response.data;
      if (Array.isArray(raw)) return raw as any[];
      if (Array.isArray(raw?.data)) return raw.data as any[];
      return [] as any[];
    },
    enabled: !!user,
  });

  const filteredZones = zones || [];

  const { data: notifData, refetch: refetchNotifications } = useQuery({
    queryKey: ['notifications'],
    queryFn: async () => {
      const { data } = await apiClient.get('/notifications?page=1&limit=20');
      return data.data || data;
    },
    enabled: !!user,
  });

  const notifications = useMemo(() => notifData?.items || [], [notifData]);
  const unreadCount = useMemo(() => notifData?.unreadCount || 0, [notifData]);

  useFocusEffect(
    useCallback(() => {
      if (user) {
        refetchNotifications();
      }
    }, [user, refetchNotifications]),
  );

  const markReadMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiClient.patch(`/notifications/${id}/read`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
  });

  const markAllReadMutation = useMutation({
    mutationFn: async () => {
      await apiClient.patch(`/notifications/read-all`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
  });

  const handleNotificationPress = (item: NotificationItem) => {
    if (!item.isRead) {
      markReadMutation.mutate(item.id);
    }
    // Optionally navigate based on item.type, e.g., to zone or group details
    setShowNotifications(false);
  };

  const handleMarkAllRead = () => {
    markAllReadMutation.mutate();
    setShowNotifications(false);
  };

  // Filter Modal
  const renderFilterModal = () => (
    <Modal
      visible={showFilterModal}
      transparent
      animationType="fade"
      onRequestClose={() => setShowFilterModal(false)}
      statusBarTranslucent
    >
      <Pressable
        style={styles.modalOverlay}
        onPress={() => setShowFilterModal(false)}
      >
        <Pressable style={styles.modalContent}>
          <View style={styles.modalHandle} />
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>SẮP XẾP THEO</Text>
            <TouchableOpacity onPress={() => setShowFilterModal(false)}>
              <X size={22} color={theme.colors.textSecondary} />
            </TouchableOpacity>
          </View>

          <View style={styles.modalBody}>
            {SORT_OPTIONS.map(option => (
              <TouchableOpacity
                key={option.value}
                style={[
                  styles.sortOption,
                  sortBy === option.value && styles.sortOptionActive,
                ]}
                onPress={() => {
                  setSortBy(option.value);
                  setShowFilterModal(false);
                }}
              >
                <Text
                  style={[
                    styles.sortOptionText,
                    sortBy === option.value && styles.sortOptionTextActive,
                  ]}
                >
                  {option.label}
                </Text>
                {sortBy === option.value && (
                  <Check size={18} color={theme.colors.primary} />
                )}
              </TouchableOpacity>
            ))}
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );

  const keyExtractorZone = useCallback((item: Zone) => item.id, []);

  const renderZoneItem = useCallback(
    ({ item }: { item: Zone }) => {
      const hasPending = Array.isArray(myJoinRequests)
        ? myJoinRequests.some(
            (r: any) => r.zoneId === item.id && r.status === 'PENDING',
          )
        : false;

      return (
        <ScaleInView>
          <ZoneCardComponent
            item={item}
            hasPending={hasPending}
            onPress={() => {
              InteractionManager.runAfterInteractions(() => {
                navigation.navigate('ZoneDetails', { zoneId: item.id });
              });
            }}
          />
        </ScaleInView>
      );
    },
    [navigation, myJoinRequests],
  );

  const renderHeader = useCallback(
    () => (
      <View style={styles.headerContainer}>
        {/* Categories */}
        <View style={styles.categoriesSection}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.categoriesContent}
            keyboardShouldPersistTaps="handled"
          >
            {CATEGORIES.map(cat => (
              <Button
                key={cat.value}
                title={cat.label}
                variant="pill"
                active={selectedCategory === cat.value}
                onPress={() => setSelectedCategory(cat.value)}
                style={styles.categoryPill}
                size="sm"
              />
            ))}
          </ScrollView>
        </View>

        {/* Popular Games */}
        <View style={styles.gamesSection}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>TRÒ CHƠI PHỔ BIẾN</Text>
            <TouchableOpacity
              onPress={() => tabNavigation.navigate('Discover')}
            >
              <Text style={styles.seeAllButton}>Xem tất cả →</Text>
            </TouchableOpacity>
          </View>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.gamesScrollContent}
            keyboardShouldPersistTaps="handled"
          >
            {gamesLoading ? (
              <View style={styles.gamesLoadingPlaceholder}>
                <Text style={styles.loadingText}>Đang tải...</Text>
              </View>
            ) : filteredGames && filteredGames.length > 0 ? (
              filteredGames.map(game => (
                <GameCardComponent
                  key={game.id}
                  game={game}
                  onPress={() => {
                    InteractionManager.runAfterInteractions(() => {
                      navigation.navigate('TeamZoneVNs', {
                        gameId: game.id,
                        gameName: game.name,
                      });
                    });
                  }}
                />
              ))
            ) : (
              <View style={styles.gamesLoadingPlaceholder}>
                <Text style={styles.loadingText}>Không có game nào</Text>
              </View>
            )}
          </ScrollView>
        </View>

        {/* Zones Section Title */}
        <View style={styles.zonesSectionHeader}>
          <View style={styles.sectionTitleRow}>
            <Text style={styles.sectionTitle}>
              {submittedSearch.trim() ? 'KẾT QUẢ TÌM KIẾM' : 'KHU VỰC GỢI Ý'}
            </Text>
          </View>
        </View>
      </View>
    ),
    [
      selectedCategory,
      filteredGames,
      gamesLoading,
      navigation,
      tabNavigation,
      submittedSearch,
    ],
  );

  return (
    <Container disableKeyboardAvoidingView>
      {renderFilterModal()}

      {/* Fixed Header */}
      <View style={styles.fixedHeader}>
        {/* Top Bar */}
        <View style={styles.topBar}>
          <View style={styles.userInfo}>
            <View style={styles.logoHeaderContainer}>
              <Image
                source={TEAMZONE_LOGO}
                style={styles.headerLogo}
                contentFit="contain"
              />
            </View>
            <View>
              <Text style={styles.headerTitle}>TEAMZONEVN</Text>
              <Text style={styles.headerSubtitle}>LOBBY</Text>
            </View>
          </View>

          <View style={styles.topRightActions}>
            <TouchableOpacity
              style={styles.quickMatchTopBtn}
              onPress={() => navigation.navigate('QuickMatch')}
              activeOpacity={0.85}
            >
              <Zap size={14} color="#F59E0B" fill="#F59E0B" />
              <Text style={styles.quickMatchTopText}>Ghép nhanh</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.notificationButton}
              onPress={() => setShowNotifications(true)}
            >
              <Bell color={theme.colors.textSecondary} size={20} />
              {unreadCount > 0 && (
                <View style={styles.notificationBadge}>
                  <Text style={styles.notificationBadgeText}>
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </Text>
                </View>
              )}
            </TouchableOpacity>
          </View>
        </View>

        {/* Search Bar */}
        <View style={styles.searchSection}>
          <View style={styles.simpleSearchContainer}>
            <Search size={18} color={theme.colors.textMuted} />
            <TextInput
              style={styles.simpleSearchInput}
              placeholder="Tìm kiếm zone, game..."
              value={searchText}
              onChangeText={setSearchText}
              onSubmitEditing={handleSearchSubmit}
              returnKeyType="search"
              placeholderTextColor={theme.colors.textMuted}
            />
          </View>
          <TouchableOpacity
            style={[
              styles.filterButton,
              sortBy !== 'newest' && styles.filterButtonActive,
            ]}
            onPress={handleFilterPress}
          >
            <Filter
              size={18}
              color={
                sortBy !== 'newest'
                  ? theme.colors.primary
                  : theme.colors.textSecondary
              }
            />
            {sortBy !== 'newest' && <View style={styles.filterActiveDot} />}
          </TouchableOpacity>
        </View>
      </View>

      <FlatList
        data={filteredZones}
        renderItem={renderZoneItem}
        keyExtractor={keyExtractorZone}
        ListHeaderComponent={renderHeader}
        contentContainerStyle={styles.listContent}
        keyboardShouldPersistTaps="always"
        removeClippedSubviews={true}
        initialNumToRender={5}
        maxToRenderPerBatch={5}
        windowSize={5}
        keyboardDismissMode="on-drag"
        refreshControl={
          <RefreshControl
            refreshing={zonesLoading}
            onRefresh={refetchZones}
            tintColor={theme.colors.primary}
          />
        }
        ListEmptyComponent={
          !zonesLoading ? (
            <View style={styles.emptyContainer}>
              <Zap
                size={48}
                color={theme.colors.primary}
                style={{ opacity: 0.4 }}
              />
              <Text style={styles.emptyText}>{STRINGS.NO_ZONES}</Text>
              <Button
                title={STRINGS.CREATE_FIRST_ZONE}
                onPress={() => navigation.navigate('CreateZone', undefined)}
                style={styles.emptyButton}
              />
            </View>
          ) : null
        }
      />
      <NotificationPopover
        visible={showNotifications}
        onClose={() => setShowNotifications(false)}
        notifications={notifications}
        onPressItem={handleNotificationPress}
        onMarkAllRead={handleMarkAllRead}
      />
    </Container>
  );
};

const styles = StyleSheet.create({
  // Fixed Header
  fixedHeader: {
    backgroundColor: '#0F172A',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.05)',
  },
  headerContainer: {},
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: theme.spacing.lg,
    paddingTop: theme.spacing.md,
    marginBottom: theme.spacing.md,
  },
  userInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  logoHeaderContainer: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: 'rgba(255, 255, 255, 0.03)',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.05)',
  },
  headerLogo: {
    width: 32,
    height: 32,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '900',
    color: theme.colors.primary,
    letterSpacing: 1.5,
    textTransform: 'uppercase',
  },
  headerSubtitle: {
    fontSize: 10,
    color: '#64748B',
    fontWeight: '700',
    letterSpacing: 2,
    marginTop: -2,
  },
  userAvatarContainer: {
    position: 'relative',
    width: 42,
    height: 42,
  },
  userAvatar: {
    width: 42,
    height: 42,
    borderRadius: 21,
    borderWidth: 2,
    borderColor: 'rgba(37,99,255,0.5)',
  },
  userAvatarPlaceholder: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  userAvatarText: {
    color: '#FFFFFF',
    fontWeight: '800',
    fontSize: 16,
  },
  onlineDot: {
    position: 'absolute',
    bottom: 1,
    right: 1,
    width: 11,
    height: 11,
    borderRadius: 5.5,
    backgroundColor: '#22C55E',
    borderWidth: 2,
    borderColor: '#0F172A',
  },
  notificationButton: {
    width: 42,
    height: 42,
    borderRadius: 13,
    backgroundColor: '#1E293B',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.07)',
    position: 'relative',
  },
  notificationBadge: {
    position: 'absolute',
    top: -4,
    right: -4,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: theme.colors.error,
    borderWidth: 2,
    borderColor: '#0F172A',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 3,
  },
  notificationBadgeText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '800',
  },

  // Search Section
  searchSection: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: theme.spacing.lg,
    gap: 10,
    marginBottom: theme.spacing.md,
  },
  simpleSearchContainer: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1E293B',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
    paddingHorizontal: 14,
    height: 46,
    gap: 10,
  },
  simpleSearchInput: {
    flex: 1,
    fontSize: 15,
    color: theme.colors.text,
    height: '100%',
  },
  filterButton: {
    width: 46,
    height: 46,
    borderRadius: 14,
    backgroundColor: '#1E293B',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
    position: 'relative',
  },
  filterButtonActive: {
    borderColor: 'rgba(37,99,255,0.4)',
    backgroundColor: 'rgba(37,99,255,0.1)',
  },
  filterActiveDot: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: theme.colors.primary,
  },

  // Filter Modal
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.7)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#0F172A',
    borderTopLeftRadius: 32,
    borderTopRightRadius: 32,
    paddingBottom: 40,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.08)',
  },
  modalHandle: {
    width: 48,
    height: 6,
    borderRadius: 3,
    backgroundColor: 'rgba(255,255,255,0.15)',
    alignSelf: 'center',
    marginTop: 12,
    marginBottom: 8,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 24,
    paddingVertical: 16,
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: theme.colors.text,
    letterSpacing: 1.2,
  },
  modalBody: {
    paddingHorizontal: 20,
    paddingBottom: 20,
    gap: 12,
  },
  sortOption: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 16,
    paddingHorizontal: 16,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.03)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)',
  },
  sortOptionActive: {
    backgroundColor: 'rgba(37,99,255,0.1)',
    borderColor: 'rgba(37,99,255,0.3)',
  },
  sortOptionText: {
    fontSize: 15,
    color: theme.colors.textSecondary,
    fontWeight: '600',
  },
  sortOptionTextActive: {
    color: theme.colors.primary,
    fontWeight: '800',
  },

  // Categories
  categoriesSection: {
    marginBottom: theme.spacing.lg,
    marginTop: theme.spacing.lg,
  },
  categoriesContent: {
    paddingHorizontal: theme.spacing.lg,
    gap: 8,
  },
  categoryPill: {
    marginVertical: 0,
  },

  // Games Section
  gamesSection: {
    marginBottom: theme.spacing.lg,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: theme.spacing.lg,
    marginBottom: theme.spacing.md,
  },
  sectionTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: theme.colors.text,
    textTransform: 'uppercase',
    letterSpacing: 1.5,
  },
  sectionTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  seeAllButton: {
    fontSize: 12,
    fontWeight: '700',
    color: theme.colors.primary,
    letterSpacing: 0.5,
  },
  gamesScrollContent: {
    paddingHorizontal: theme.spacing.lg,
    paddingVertical: theme.spacing.sm,
    gap: 14,
  },
  gamesLoadingPlaceholder: {
    width: 120,
    height: 140,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    color: theme.colors.textMuted,
    fontSize: 14,
  },

  // Game Card
  gameCardContainer: {
    width: GAME_CARD_WIDTH,
    gap: 8,
  },
  gameCardImageContainer: {
    width: GAME_CARD_WIDTH,
    height: GAME_CARD_WIDTH * 0.5625, // 16:9 Aspect Ratio
    borderRadius: 12,
    overflow: 'hidden',
    position: 'relative',
    backgroundColor: '#1E293B',
  },
  gameCardImage: {
    width: '100%',
    height: '100%',
    resizeMode: 'cover',
  },
  gameCardOverlay: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: '100%',
  },
  gameCardBadge: {
    position: 'absolute',
    bottom: 8,
    left: 8,
    backgroundColor: 'rgba(0,0,0,0.4)',
    paddingHorizontal: 6,
    paddingVertical: 3,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.15)',
  },
  platformBadges: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  platformIcon: {
    width: 16,
    height: 16,
    justifyContent: 'center',
    alignItems: 'center',
  },
  gameCardBadgeText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '700',
  },
  gameCardInfo: {
    alignItems: 'flex-start',
  },
  gameCardName: {
    fontSize: 12,
    fontWeight: '700',
    color: theme.colors.text,
    marginBottom: 2,
  },
  gameCardCount: {
    fontSize: 11,
    fontWeight: '600',
  },

  // Zones Section
  zonesSectionHeader: {
    paddingHorizontal: theme.spacing.lg,
    marginBottom: theme.spacing.md,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  listContent: {
    paddingBottom: 100,
  },

  // Zone Card - New Gaming Dashboard Style
  zoneCard: {
    backgroundColor: '#131C2E',
    marginHorizontal: theme.spacing.lg,
    marginBottom: theme.spacing.sm,
    borderRadius: 16,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
  },
  pendingBadge: {
    backgroundColor: 'rgba(124,58,237,0.15)',
    borderWidth: 1,
    borderColor: 'rgba(124,58,237,0.35)',
    borderRadius: 20,
    paddingHorizontal: 7,
    paddingVertical: 3,
  },
  pendingBadgeText: {
    fontSize: 9,
    fontWeight: '700',
    color: '#A78BFA',
  },
  zoneContent: {
    flex: 1,
    padding: 16,
    gap: 12,
  },
  zoneTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  zoneGameTag: {
    fontSize: 11,
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 1.2,
    flex: 1,
    marginRight: 8,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 20,
    gap: 4,
  },
  statusDot: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
  },
  statusBadgeText: {
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  zoneTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: theme.colors.text,
    letterSpacing: -0.2,
    lineHeight: 22,
  },
  zoneMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  zoneHostRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flex: 1,
    marginRight: 8,
  },
  hostAvatar: {
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: theme.colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
  },
  hostAvatarImg: {
    width: '100%',
    height: '100%',
  },
  hostAvatarText: {
    color: '#FFFFFF',
    fontSize: 8,
    fontWeight: '800',
  },
  hostName: {
    fontSize: 11,
    fontWeight: '600',
    color: theme.colors.textSecondary,
  },
  slotsPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(245,158,11,0.10)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(245,158,11,0.2)',
    flexShrink: 0,
  },
  slotsPillText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#F59E0B',
  },
  dotSep: {
    width: 3,
    height: 3,
    borderRadius: 1.5,
    backgroundColor: theme.colors.textMuted,
  },
  zoneTime: {
    fontSize: 10,
    color: theme.colors.textMuted,
    fontWeight: '500',
  },

  // Tags
  tagsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 5,
  },
  tagPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: 'rgba(255,255,255,0.05)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.07)',
  },
  tagPillMic: {
    backgroundColor: 'rgba(37,99,255,0.10)',
    borderColor: 'rgba(37,99,255,0.2)',
  },
  tagPillRank: {
    backgroundColor: 'rgba(245,158,11,0.12)',
    borderColor: 'rgba(245,158,11,0.28)',
  },
  topRightActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  quickMatchTopBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 8,
    borderRadius: 12,
    backgroundColor: 'rgba(245,158,11,0.14)',
    borderWidth: 1,
    borderColor: 'rgba(245,158,11,0.35)',
  },
  quickMatchTopText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#FBBF24',
  },
  tagPillText: {
    fontSize: 9,
    fontWeight: '700',
    color: theme.colors.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.3,
  },

  // Progress section
  progressSection: {
    gap: 5,
  },
  progressTrack: {
    height: 3,
    backgroundColor: 'rgba(255,255,255,0.07)',
    borderRadius: 2,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 2,
  },
  progressInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  progressText: {
    fontSize: 11,
    flex: 1,
  },
  progressCurrent: {
    color: theme.colors.text,
    fontWeight: '800',
    fontSize: 11,
  },
  progressMuted: {
    color: theme.colors.textMuted,
    fontWeight: '500',
    fontSize: 11,
  },

  // Empty State
  emptyContainer: {
    padding: theme.spacing.xxl,
    alignItems: 'center',
    gap: 12,
  },
  emptyText: {
    color: theme.colors.textSecondary,
    fontSize: 15,
    textAlign: 'center',
    marginBottom: theme.spacing.sm,
  },
  emptyButton: {
    width: '100%',
  },
});
