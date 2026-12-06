import React, { useMemo, useState } from 'react';
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Modal,
  Pressable,
} from 'react-native';
import { Image } from 'expo-image';
import { useRoute, useNavigation } from '@react-navigation/native';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Gamepad2,
  Heart,
  ChevronLeft,
  UserX,
  MessageCircle,
  ShieldCheck,
  Image as ImageIcon,
  X,
} from 'lucide-react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Container } from '../components/Container';
import { useAlert } from '../components/AlertProvider';
import { theme } from '../theme';
import { apiClient } from '../api/client';
import {
  ReputationTag,
  UserGameProfile,
  UserPublicProfile,
  UserReputation,
} from '../types';
import { STRINGS } from '../constants/strings';
import { useAuthStore } from '../store/useAuthStore';

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const REPUTATION_LABELS: Record<ReputationTag, string> = {
  ACCURATE_RANK: 'Đúng trình độ',
  GOOD_COMMUNICATION: 'Giao tiếp tốt',
  PUNCTUAL: 'Đúng giờ',
  FRIENDLY: 'Thân thiện',
  CARRY: 'Gánh team',
};

export const PublicProfileScreen = () => {
  const route = useRoute<any>();
  const navigation = useNavigation<any>();
  const queryClient = useQueryClient();
  const paramId = route.params?.userId;
  const userId = typeof paramId === 'string' ? paramId.trim() : '';
  const userIdValid = UUID_RE.test(userId);
  const currentUserId = useAuthStore(state => state.user?.id);
  const { showAlert } = useAlert();
  const [previewProofUrl, setPreviewProofUrl] = useState<string | null>(null);

  const {
    data: profile,
    isLoading,
    isFetching,
    isError,
    error,
  } = useQuery({
    queryKey: ['public-profile', userId],
    enabled: userIdValid,
    queryFn: async () => {
      const response = await apiClient.get(`/users/${userId}`);
      const raw = response.data?.data;
      if (!raw?.id) {
        throw new Error('INVALID_PROFILE_RESPONSE');
      }
      return {
        ...raw,
        friendshipRelation: raw.friendshipRelation ?? 'NONE',
        pendingFriendshipId: raw.pendingFriendshipId ?? null,
      } as UserPublicProfile;
    },
  });

  const { data: gameProfiles = [] } = useQuery<UserGameProfile[]>({
    queryKey: ['public-game-profiles', userId],
    enabled: userIdValid,
    queryFn: async () => {
      const response = await apiClient.get(`/user-game-profiles/user/${userId}`);
      return (response.data?.data ?? []) as UserGameProfile[];
    },
  });

  const { data: reputation } = useQuery<UserReputation>({
    queryKey: ['user-reputation', userId],
    enabled: userIdValid,
    queryFn: async () => {
      const response = await apiClient.get(`/users/${userId}/reputation`);
      return response.data?.data as UserReputation;
    },
  });

  const toggleLikeMutation = useMutation({
    mutationFn: async (isLiked: boolean) => {
      if (isLiked) {
        await apiClient.delete(`/users/${userId}/like`);
      } else {
        await apiClient.post(`/users/${userId}/like`);
      }
    },
    onMutate: async isLiked => {
      await queryClient.cancelQueries({ queryKey: ['public-profile', userId] });
      const previousProfile = queryClient.getQueryData([
        'public-profile',
        userId,
      ]) as UserPublicProfile;
      if (previousProfile) {
        queryClient.setQueryData(['public-profile', userId], {
          ...previousProfile,
          isLikedByMe: !isLiked,
          likeCount: isLiked
            ? previousProfile.likeCount - 1
            : previousProfile.likeCount + 1,
        });
      }
      return { previousProfile };
    },
    onError: (err, variables, context) => {
      if (context?.previousProfile) {
        queryClient.setQueryData(
          ['public-profile', userId],
          context.previousProfile,
        );
      }
    },
  });

  const sendFriendRequestMutation = useMutation({
    mutationFn: async () => {
      await apiClient.post(`/friends/request/${userId}`);
    },
    onMutate: async () => {
      await queryClient.cancelQueries({ queryKey: ['public-profile', userId] });
      const prev = queryClient.getQueryData<UserPublicProfile>([
        'public-profile',
        userId,
      ]);
      if (prev) {
        queryClient.setQueryData<UserPublicProfile>(
          ['public-profile', userId],
          { ...prev, friendshipRelation: 'PENDING_SENT' as any },
        );
      }
      return { prev };
    },
    onError: (err, vars, context) => {
      if (context?.prev) {
        queryClient.setQueryData(['public-profile', userId], context.prev);
      }
    },
  });

  const acceptFriendMutation = useMutation({
    mutationFn: async (friendshipId: string) => {
      await apiClient.patch(`/friends/request/${friendshipId}`);
    },
    onMutate: async () => {
      await queryClient.cancelQueries({ queryKey: ['public-profile', userId] });
      const prev = queryClient.getQueryData<UserPublicProfile>([
        'public-profile',
        userId,
      ]);
      if (prev) {
        queryClient.setQueryData<UserPublicProfile>(
          ['public-profile', userId],
          { ...prev, friendshipRelation: 'FRIENDS' as any },
        );
      }
      return { prev };
    },
    onError: (err, vars, context) => {
      if (context?.prev) {
        queryClient.setQueryData(['public-profile', userId], context.prev);
      }
    },
  });

  /** Người trong profile là sender — DELETE /friends/:profileUserId */
  const declineFriendMutation = useMutation({
    mutationFn: async () => {
      await apiClient.delete(`/friends/${userId}`);
    },
    onMutate: async () => {
      await queryClient.cancelQueries({ queryKey: ['public-profile', userId] });
      const prev = queryClient.getQueryData<UserPublicProfile>([
        'public-profile',
        userId,
      ]);
      if (prev) {
        queryClient.setQueryData<UserPublicProfile>(
          ['public-profile', userId],
          { ...prev, friendshipRelation: 'NONE' as any },
        );
      }
      return { prev };
    },
    onError: (err, vars, context) => {
      if (context?.prev) {
        queryClient.setQueryData(['public-profile', userId], context.prev);
      }
    },
  });

  const blockUserMutation = useMutation({
    mutationFn: async () => {
      await apiClient.post(`/blocks/${userId}`);
    },
    onSuccess: () => {
      showAlert({ title: 'Thành công', message: 'Đã chặn người dùng này', variant: 'success' })
        .then(() => navigation.goBack());
    },
    onError: (err: any) => {
      const message =
        err.response?.data?.message || 'Không thể chặn người dùng';
      showAlert({ title: 'Lỗi', message: Array.isArray(message) ? message[0] : message, variant: 'error' });
    },
  });

  const handleBlock = async () => {
    const result = await showAlert({
      title: 'Chặn người dùng',
      message: 'Bạn có chắc chắn muốn chặn người này? \n• Sẽ xóa bạn bè (nếu có)\n• Sẽ không thể mời nhau vào zone\n• Không thể gửi tin nhắn',
      variant: 'error',
      primaryLabel: 'Chặn',
      secondaryLabel: 'Hủy',
      primaryDestructive: true,
    });
    if (result === 'primary') {
      blockUserMutation.mutate();
    }
  };

  const isMe = currentUserId === userId;

  const friendPrimary = useMemo(() => {
    if (!profile || isMe) return null;
    const rel = profile.friendshipRelation;
    if (rel === 'FRIENDS') {
      return { kind: 'friends' as const };
    }
    if (rel === 'PENDING_SENT') {
      return { kind: 'pending_sent' as const };
    }
    if (rel === 'PENDING_RECEIVED') {
      return {
        kind: 'pending_received' as const,
        id: profile.pendingFriendshipId,
      };
    }
    return { kind: 'none' as const };
  }, [profile, isMe]);

  if (!userIdValid) {
    return (
      <Container>
        <TouchableOpacity
          style={[styles.backButton, { margin: theme.spacing.lg }]}
          onPress={() => navigation.goBack()}
        >
          <ChevronLeft color="#fff" size={24} />
        </TouchableOpacity>
        <Text
          style={{
            color: '#fff',
            textAlign: 'center',
            marginTop: 24,
            paddingHorizontal: 24,
          }}
        >
          Liên kết hồ sơ không hợp lệ. Hãy quay lại và mở lại từ danh sách bạn
          bè.
        </Text>
      </Container>
    );
  }

  if (isLoading || (isFetching && !profile)) {
    return (
      <Container>
        <ActivityIndicator
          color={theme.colors.primary}
          style={{ marginTop: 50 }}
        />
      </Container>
    );
  }

  if (isError || !profile) {
    const status = (error as any)?.response?.status;
    const apiMsg = (error as any)?.response?.data?.message;
    const serverText = Array.isArray(apiMsg) ? apiMsg[0] : apiMsg;
    const message =
      status === 403
        ? typeof serverText === 'string'
          ? serverText
          : 'Tài khoản này đã bị khóa, không thể xem hồ sơ.'
        : status === 404
        ? 'Không tìm thấy người dùng (có thể đã xóa tài khoản).'
        : status === 401
        ? 'Phiên đăng nhập hết hạn. Vui lòng đăng nhập lại.'
        : 'Không thể tải hồ sơ. Kiểm tra mạng và thử lại.';
    return (
      <Container>
        <TouchableOpacity
          style={[styles.backButton, { margin: theme.spacing.lg }]}
          onPress={() => navigation.goBack()}
        >
          <ChevronLeft color="#fff" size={24} />
        </TouchableOpacity>
        <Text
          style={{
            color: '#fff',
            textAlign: 'center',
            marginTop: 24,
            paddingHorizontal: 24,
          }}
        >
          {message}
        </Text>
      </Container>
    );
  }

  return (
    <Container>
      <Modal
        visible={previewProofUrl !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setPreviewProofUrl(null)}
        statusBarTranslucent
      >
        <Pressable
          style={styles.proofModalOverlay}
          onPress={() => setPreviewProofUrl(null)}
        >
          <TouchableOpacity
            style={styles.proofModalClose}
            onPress={() => setPreviewProofUrl(null)}
          >
            <X size={24} color="#FFF" />
          </TouchableOpacity>
          {previewProofUrl && (
            <Image
              source={{ uri: previewProofUrl }}
              style={styles.proofModalImage}
              contentFit="contain"
            />
          )}
        </Pressable>
      </Modal>

      <View style={styles.topBar}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => navigation.goBack()}
        >
          <ChevronLeft color="#fff" size={24} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>HỒ SƠ</Text>
        {!isMe ? (
          <TouchableOpacity style={styles.blockButtonTop} onPress={handleBlock}>
            <UserX color={theme.colors.error} size={20} />
          </TouchableOpacity>
        ) : (
          <View style={{ width: 42 }} />
        )}
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.heroCard}>
          <LinearGradient
            colors={['rgba(37,99,255,0.15)', 'rgba(124,58,237,0.08)']}
            style={styles.heroCardBg}
          />

          <View style={styles.avatarSection}>
            <View style={styles.avatarWrapper}>
              {profile.avatarUrl ? (
                <Image
                  source={{ uri: profile.avatarUrl }}
                  style={styles.avatar}
                  contentFit="cover"
                  transition={500}
                />
              ) : (
                <LinearGradient
                  colors={['#2563FF', '#7C3AED']}
                  style={styles.avatarPlaceholder}
                >
                  <Text style={styles.avatarInitial}>
                    {profile.username?.charAt(0).toUpperCase()}
                  </Text>
                </LinearGradient>
              )}
            </View>

            <View style={styles.userInfo}>
              <Text style={styles.username}>{profile.username}</Text>
              {profile.profile?.playStyle && (
                <View style={styles.playStyleBadge}>
                  <Gamepad2 size={12} color={theme.colors.primary} />
                  <Text style={styles.playStyleText}>
                    {profile.profile.playStyle}
                  </Text>
                </View>
              )}
            </View>
          </View>

          <View style={styles.bioDivider} />
          <Text style={styles.bioText}>
            {profile.profile?.bio || STRINGS.BIO_PLACEHOLDER}
          </Text>

          {profile.profile?.contactInfo && (
            <>
              <View style={styles.contactDivider} />
              <View style={styles.contactRow}>
                <MessageCircle size={14} color={theme.colors.primary} />
                <Text style={styles.contactText}>
                  {profile.profile.contactInfo}
                </Text>
              </View>
            </>
          )}

          {!isMe && friendPrimary && (
            <View style={styles.actionButtons}>
              <TouchableOpacity
                style={[
                  styles.actionBtn,
                  profile.isLikedByMe && styles.actionBtnActive,
                ]}
                onPress={() => toggleLikeMutation.mutate(profile.isLikedByMe)}
              >
                <Heart
                  size={18}
                  color={profile.isLikedByMe ? '#EF4444' : '#fff'}
                  fill={profile.isLikedByMe ? '#EF4444' : 'transparent'}
                />
                <Text style={styles.actionBtnText}>
                  {profile.isLikedByMe ? 'Đã thích' : 'Thích'}
                </Text>
              </TouchableOpacity>

              {friendPrimary.kind === 'pending_received' ? (
                <View style={styles.friendSplit}>
                  <TouchableOpacity
                    style={[styles.actionBtnPrimary, styles.friendSplitBtn]}
                    onPress={() =>
                      friendPrimary.id &&
                      acceptFriendMutation.mutate(friendPrimary.id)
                    }
                    disabled={
                      !friendPrimary.id ||
                      acceptFriendMutation.isPending ||
                      declineFriendMutation.isPending
                    }
                  >
                    <Text style={styles.actionBtnPrimaryText}>Chấp nhận</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.actionBtnOutline}
                    onPress={() => declineFriendMutation.mutate()}
                    disabled={
                      acceptFriendMutation.isPending ||
                      declineFriendMutation.isPending
                    }
                  >
                    <Text style={styles.actionBtnOutlineText}>Từ chối</Text>
                  </TouchableOpacity>
                </View>
              ) : friendPrimary.kind === 'friends' ? (
                <View
                  style={[styles.actionBtnPrimary, styles.friendStateDisabled]}
                >
                  <Text style={styles.actionBtnPrimaryTextMuted}>Bạn bè</Text>
                </View>
              ) : friendPrimary.kind === 'pending_sent' ? (
                <View
                  style={[styles.actionBtnPrimary, styles.friendStateDisabled]}
                >
                  <Text style={styles.actionBtnPrimaryTextMuted}>
                    Đã gửi lời mời
                  </Text>
                </View>
              ) : (
                <TouchableOpacity
                  style={styles.actionBtnPrimary}
                  onPress={() => sendFriendRequestMutation.mutate()}
                  disabled={sendFriendRequestMutation.isPending}
                >
                  <Text style={styles.actionBtnPrimaryText}>Kết bạn</Text>
                </TouchableOpacity>
              )}
            </View>
          )}
        </View>

        <View style={styles.statsRow}>
          <View style={styles.statCard}>
            <LinearGradient
              colors={['#EF444420', '#EF444405']}
              style={styles.statIconBg}
            >
              <Heart size={20} color="#EF4444" />
            </LinearGradient>
            <Text style={styles.statValue}>{profile.likeCount || 0}</Text>
            <Text style={styles.statLabel}>Lượt được tim</Text>
          </View>
          <View style={styles.statCard}>
            <LinearGradient
              colors={['#10B98120', '#10B98105']}
              style={styles.statIconBg}
            >
              <ShieldCheck size={20} color="#10B981" />
            </LinearGradient>
            <Text style={styles.statValue}>{reputation?.totalReviews ?? 0}</Text>
            <Text style={styles.statLabel}>Đánh giá đồng đội</Text>
          </View>
        </View>

        {/* Reputation Tags Breakdown */}
        {reputation && reputation.totalReviews > 0 && (
          <View style={styles.sectionCard}>
            <Text style={styles.sectionCardTitle}>UY TÍN TỪ ĐỒNG ĐỘI</Text>
            <View style={styles.tagWrap}>
              {(Object.keys(REPUTATION_LABELS) as ReputationTag[])
                .filter(tag => (reputation.tagCounts?.[tag] ?? 0) > 0)
                .map(tag => (
                  <View key={tag} style={styles.repTagChip}>
                    <Text style={styles.repTagText}>
                      {REPUTATION_LABELS[tag]} · {reputation.tagCounts[tag]}
                    </Text>
                  </View>
                ))}
            </View>
          </View>
        )}

        {/* Game Profiles & Rank Proof */}
        <View style={styles.sectionCard}>
          <Text style={styles.sectionCardTitle}>
            HỒ SƠ GAME ({gameProfiles.length})
          </Text>
          {gameProfiles.length === 0 ? (
            <Text style={styles.emptySectionText}>
              Người chơi chưa thêm hồ sơ game nào.
            </Text>
          ) : (
            gameProfiles.map(gp => (
              <View key={gp.id} style={styles.gpCard}>
                <View style={styles.gpRow}>
                  <Image
                    source={{ uri: gp.game.iconUrl }}
                    style={styles.gpIcon}
                    contentFit="cover"
                  />
                  <View style={styles.gpInfo}>
                    <Text style={styles.gpGameName}>{gp.game.name}</Text>
                    <Text style={styles.gpMeta} numberOfLines={1}>
                      {[gp.ingameName, gp.rank].filter(Boolean).join(' · ') ||
                        'Chưa khai báo Rank'}
                    </Text>
                  </View>
                  {gp.proofImageUrl && (
                    <TouchableOpacity
                      style={styles.gpProofBtn}
                      onPress={() => setPreviewProofUrl(gp.proofImageUrl!)}
                    >
                      <ImageIcon size={13} color="#34D399" />
                      <Text style={styles.gpProofBtnText}>Xem ảnh</Text>
                    </TouchableOpacity>
                  )}
                </View>
                {gp.roles && gp.roles.length > 0 && (
                  <View style={styles.gpRolesRow}>
                    {gp.roles.map(r => (
                      <View key={r} style={styles.gpRoleChip}>
                        <Text style={styles.gpRoleText}>{r}</Text>
                      </View>
                    ))}
                  </View>
                )}
              </View>
            ))
          )}
        </View>
      </ScrollView>
    </Container>
  );
};

const styles = StyleSheet.create({
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: theme.spacing.lg,
    paddingTop: theme.spacing.md,
    marginBottom: theme.spacing.md,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: theme.colors.text,
    letterSpacing: 1.5,
  },
  backButton: {
    width: 42,
    height: 42,
    borderRadius: 13,
    backgroundColor: '#1E293B',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.07)',
  },
  blockButtonTop: {
    width: 42,
    height: 42,
    borderRadius: 13,
    backgroundColor: 'rgba(239,68,68,0.1)',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(239,68,68,0.2)',
  },
  content: {
    padding: theme.spacing.lg,
    paddingBottom: 100,
  },
  heroCard: {
    backgroundColor: '#1E293B',
    borderRadius: 24,
    padding: 20,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
    overflow: 'hidden',
  },
  heroCardBg: {
    ...StyleSheet.absoluteFillObject,
    borderRadius: 24,
  },
  avatarSection: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    marginBottom: 16,
  },
  avatarWrapper: {
    width: 80,
    height: 80,
  },
  avatar: {
    width: 80,
    height: 80,
    borderRadius: 40,
    borderWidth: 3,
    borderColor: 'rgba(37,99,255,0.5)',
  },
  avatarPlaceholder: {
    width: 80,
    height: 80,
    borderRadius: 40,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 3,
    borderColor: 'rgba(37,99,255,0.4)',
  },
  avatarInitial: {
    fontSize: 32,
    color: '#FFF',
    fontWeight: '900',
  },
  userInfo: {
    flex: 1,
    gap: 6,
  },
  username: {
    fontSize: 22,
    fontWeight: '900',
    color: theme.colors.text,
  },
  playStyleBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(37,99,255,0.12)',
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(37,99,255,0.2)',
  },
  playStyleText: {
    fontSize: 11,
    fontWeight: '700',
    color: theme.colors.primary,
    textTransform: 'uppercase',
  },
  bioDivider: {
    height: 1,
    backgroundColor: 'rgba(255,255,255,0.07)',
    marginBottom: 12,
  },
  bioText: {
    fontSize: 14,
    color: theme.colors.textSecondary,
    lineHeight: 20,
    fontStyle: 'italic',
  },
  contactDivider: {
    height: 1,
    backgroundColor: 'rgba(255,255,255,0.07)',
    marginVertical: 12,
  },
  contactRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  contactText: {
    fontSize: 13,
    color: theme.colors.primary,
    flex: 1,
  },
  actionButtons: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 16,
  },
  actionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 12,
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  actionBtnActive: {
    backgroundColor: 'rgba(239,68,68,0.1)',
    borderColor: 'rgba(239,68,68,0.3)',
  },
  actionBtnText: {
    color: '#fff',
    fontWeight: '600',
  },
  actionBtnPrimary: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    backgroundColor: theme.colors.primary,
    borderRadius: 12,
  },
  actionBtnPrimaryText: {
    color: '#fff',
    fontWeight: '700',
  },
  actionBtnPrimaryTextMuted: {
    color: 'rgba(255,255,255,0.55)',
    fontWeight: '700',
  },
  friendStateDisabled: {
    opacity: 1,
    backgroundColor: 'rgba(37,99,255,0.35)',
  },
  friendSplit: {
    flex: 1,
    flexDirection: 'row',
    gap: 8,
  },
  friendSplitBtn: {
    flex: 1,
  },
  actionBtnOutline: {
    paddingHorizontal: 14,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
    backgroundColor: 'rgba(255,255,255,0.05)',
  },
  actionBtnOutlineText: {
    color: theme.colors.textSecondary,
    fontWeight: '700',
    fontSize: 13,
  },
  sectionCard: {
    backgroundColor: '#1E293B',
    borderRadius: 20,
    padding: 16,
    marginTop: 16,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
  },
  sectionCardTitle: {
    fontSize: 12,
    fontWeight: '800',
    color: theme.colors.accent,
    letterSpacing: 1,
    marginBottom: 12,
  },
  emptySectionText: {
    fontSize: 13,
    color: theme.colors.textMuted,
  },
  tagWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  repTagChip: {
    backgroundColor: 'rgba(16, 185, 129, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(16, 185, 129, 0.3)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  repTagText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#34D399',
  },
  gpCard: {
    backgroundColor: '#0F172A',
    borderRadius: 14,
    padding: 12,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)',
  },
  gpRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  gpIcon: {
    width: 40,
    height: 40,
    borderRadius: 10,
  },
  gpInfo: {
    flex: 1,
  },
  gpGameName: {
    fontSize: 14,
    fontWeight: '700',
    color: theme.colors.text,
  },
  gpMeta: {
    fontSize: 12,
    color: theme.colors.textSecondary,
    marginTop: 2,
  },
  gpProofBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(16, 185, 129, 0.14)',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  gpProofBtnText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#34D399',
  },
  gpRolesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 8,
  },
  gpRoleChip: {
    backgroundColor: 'rgba(37, 99, 255, 0.14)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  gpRoleText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#93C5FD',
  },
  proofModalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.92)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  proofModalClose: {
    position: 'absolute',
    top: 48,
    right: 20,
    zIndex: 10,
    padding: 8,
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderRadius: 20,
  },
  proofModalImage: {
    width: '100%',
    height: '78%',
  },
  statsRow: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 24,
  },
  statCard: {
    flex: 1,
    backgroundColor: '#1E293B',
    borderRadius: 18,
    padding: 16,
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)',
  },
  statIconBg: {
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 2,
  },
  statValue: {
    fontSize: 20,
    fontWeight: '900',
    color: theme.colors.text,
  },
  statLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: theme.colors.textMuted,
    textTransform: 'uppercase',
  },
});
