import React, { useMemo, useState } from 'react';
import {
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
  ScrollView,
  TextInput,
  ActivityIndicator,
} from 'react-native';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  Check,
  ImagePlus,
  Trash2,
  User as UserIcon,
} from 'lucide-react-native';

import { Container } from '../components/Container';
import { Button } from '../components/Button';
import {
  ThemedDialog,
  type ThemedDialogVariant,
} from '../components/ThemedDialog';
import { apiClient } from '../api/client';
import { theme } from '../theme';
import { Game } from '../types';
import { RootStackParamList } from '../navigation';

type AddGameRouteProp = RouteProp<RootStackParamList, 'AddGameProfile'>;

export const AddGameProfileScreen = () => {
  const navigation = useNavigation();
  const route = useRoute<AddGameRouteProp>();
  const editingProfile = route.params?.profile;
  const isEditMode = !!editingProfile;

  const queryClient = useQueryClient();
  const [selectedGameId, setSelectedGameId] = useState<string | null>(
    editingProfile?.gameId ?? null,
  );
  const [ingameName, setIngameName] = useState(
    editingProfile?.ingameName ?? '',
  );
  const [rank, setRank] = useState(editingProfile?.rank ?? '');
  const [selectedRoles, setSelectedRoles] = useState<string[]>(
    editingProfile?.roles ?? [],
  );
  const [customRoleInput, setCustomRoleInput] = useState('');
  const [proofImageUrl, setProofImageUrl] = useState<string | null>(
    editingProfile?.proofImageUrl ?? null,
  );
  const [uploadingProof, setUploadingProof] = useState(false);

  const [dialog, setDialog] = useState<{
    title: string;
    message: string;
    variant: ThemedDialogVariant;
    onClose: () => void;
  } | null>(null);

  const { data: games = [], isLoading: isLoadingGames } = useQuery<Game[]>({
    queryKey: ['games', 'mobile'],
    queryFn: async () => {
      const response = await apiClient.get('/games/mobile');
      return response.data.data as Game[];
    },
  });

  const selectedGame = useMemo(
    () =>
      games.find(g => g.id === selectedGameId) ??
      (editingProfile
        ? ({
            id: editingProfile.gameId,
            name: editingProfile.game.name,
            iconUrl: editingProfile.game.iconUrl,
            availableRanks: editingProfile.game.availableRanks ?? [],
            availableRoles: editingProfile.game.availableRoles ?? [],
          } as Game)
        : null),
    [games, selectedGameId, editingProfile],
  );

  const toggleRole = (role: string) => {
    setSelectedRoles(prev =>
      prev.includes(role) ? prev.filter(r => r !== role) : [...prev, role],
    );
  };

  const addCustomRole = () => {
    const cleaned = customRoleInput.trim();
    if (!cleaned) return;
    const exists = selectedRoles.some(
      r => r.toLowerCase() === cleaned.toLowerCase(),
    );
    if (!exists) {
      setSelectedRoles(prev => [...prev, cleaned]);
    }
    setCustomRoleInput('');
  };

  const handlePickProofImage = async () => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      setDialog({
        title: 'Cần quyền truy cập ảnh',
        message: 'Vui lòng cấp quyền thư viện ảnh để tải ảnh chứng minh Rank.',
        variant: 'info',
        onClose: () => setDialog(null),
      });
      return;
    }

    const picked = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: false,
      quality: 0.85,
    });
    if (picked.canceled || !picked.assets?.[0]) return;

    const asset = picked.assets[0];
    setUploadingProof(true);
    try {
      const formData = new FormData();
      const fileName = asset.fileName || `rank-proof-${Date.now()}.jpg`;
      const mimeType = asset.mimeType || 'image/jpeg';
      formData.append('file', {
        uri: asset.uri,
        name: fileName,
        type: mimeType,
      } as unknown as Blob);

      const res = await apiClient.post('/files/upload/rank-proof', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      const url = res.data?.data?.url || res.data?.url;
      if (url) {
        setProofImageUrl(url);
      }
    } catch {
      setDialog({
        title: 'Tải ảnh thất bại',
        message: 'Không thể tải ảnh chứng minh lên. Vui lòng thử lại.',
        variant: 'error',
        onClose: () => setDialog(null),
      });
    } finally {
      setUploadingProof(false);
    }
  };

  const saveProfileMutation = useMutation({
    mutationFn: async () => {
      if (!selectedGameId) throw new Error('MISSING_GAME');
      const payload = {
        ingameName: ingameName.trim() || undefined,
        rank: rank.trim() || undefined,
        roles: selectedRoles,
        proofImageUrl: proofImageUrl || undefined,
      };

      if (isEditMode && editingProfile) {
        const res = await apiClient.patch(
          `/user-game-profiles/${editingProfile.id}`,
          payload,
        );
        return res.data;
      }

      const res = await apiClient.post('/user-game-profiles', {
        gameId: selectedGameId,
        ...payload,
      });
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['user-game-profiles'] });
      setDialog({
        title: 'Thành công',
        message: isEditMode
          ? 'Đã cập nhật hồ sơ game.'
          : 'Đã thêm game vào hồ sơ.',
        variant: 'success',
        onClose: () => {
          setDialog(null);
          navigation.goBack();
        },
      });
    },
    onError: (err: unknown) => {
      const apiMsg = (
        err as { response?: { data?: { message?: string | string[] } } }
      )?.response?.data?.message;
      const message = Array.isArray(apiMsg)
        ? apiMsg[0]
        : apiMsg || 'Không thể lưu hồ sơ game. Vui lòng thử lại.';
      setDialog({
        title: 'Lỗi',
        message,
        variant: 'error',
        onClose: () => setDialog(null),
      });
    },
  });

  const handleSubmit = () => {
    if (!selectedGameId) {
      setDialog({
        title: 'Thông báo',
        message: 'Vui lòng chọn game.',
        variant: 'info',
        onClose: () => setDialog(null),
      });
      return;
    }
    saveProfileMutation.mutate();
  };

  const availableRanks = selectedGame?.availableRanks ?? [];
  const availableRoles = selectedGame?.availableRoles ?? [];

  return (
    <Container>
      <ThemedDialog
        visible={dialog !== null}
        title={dialog?.title ?? ''}
        message={dialog?.message ?? ''}
        variant={dialog?.variant ?? 'info'}
        primaryLabel="Đóng"
        onPrimary={() => dialog?.onClose()}
        onBackdrop={() => dialog?.onClose()}
      />

      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          style={styles.backButton}
        >
          <ArrowLeft color={theme.colors.text} size={24} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>
          {isEditMode ? 'Sửa hồ sơ game' : 'Thêm hồ sơ game'}
        </Text>
        <View style={{ width: 24 }} />
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {!isEditMode && (
          <>
            <Text style={styles.stepTitle}>1. Chọn tựa game</Text>
            {isLoadingGames ? (
              <ActivityIndicator color={theme.colors.primary} />
            ) : (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.gameHorizontalList}
              >
                {games.map(item => {
                  const selected = selectedGameId === item.id;
                  return (
                    <TouchableOpacity
                      key={item.id}
                      style={[
                        styles.gameCard,
                        selected && styles.gameCardSelected,
                      ]}
                      onPress={() => setSelectedGameId(item.id)}
                    >
                      <Image
                        source={{ uri: item.iconUrl }}
                        style={styles.gameIcon}
                        contentFit="cover"
                        transition={300}
                        cachePolicy="disk"
                      />
                      <Text style={styles.gameName} numberOfLines={2}>
                        {item.name}
                      </Text>
                      {selected && (
                        <View style={styles.checkIcon}>
                          <Check size={12} color="#fff" />
                        </View>
                      )}
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            )}
          </>
        )}

        {selectedGame && (
          <>
            <Text style={styles.stepTitle}>
              {isEditMode
                ? selectedGame.name
                : '2. Thông tin trong game & Ảnh Rank'}
            </Text>

            <Text style={styles.fieldLabel}>Tên nhân vật (In-game ID)</Text>
            <View style={styles.inputRow}>
              <UserIcon size={16} color={theme.colors.textMuted} />
              <TextInput
                style={styles.textInput}
                value={ingameName}
                onChangeText={setIngameName}
                placeholder="VD: ProPlayer#VN1"
                placeholderTextColor={theme.colors.textMuted}
                maxLength={100}
              />
            </View>

            <Text style={styles.fieldLabel}>Mức Rank hiện tại</Text>
            <View style={styles.inputRow}>
              <TextInput
                style={styles.textInput}
                value={rank}
                onChangeText={setRank}
                placeholder="Nhập rank (VD: Kim Cương, Tinh Anh III...)"
                placeholderTextColor={theme.colors.textMuted}
                maxLength={60}
              />
            </View>
            {availableRanks.length > 0 && (
              <View style={[styles.chipWrap, styles.presetChipWrap]}>
                {availableRanks.map(r => {
                  const active = rank.trim() === r;
                  return (
                    <TouchableOpacity
                      key={r}
                      style={[styles.chip, active && styles.chipActive]}
                      onPress={() => setRank(active ? '' : r)}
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

            <Text style={styles.fieldLabel}>Vị trí sở trường (Role)</Text>
            <View style={styles.customRoleRow}>
              <View style={[styles.inputRow, styles.customRoleInputWrap]}>
                <TextInput
                  style={styles.textInput}
                  value={customRoleInput}
                  onChangeText={setCustomRoleInput}
                  onSubmitEditing={addCustomRole}
                  returnKeyType="done"
                  placeholder="Nhập Role bất kỳ (VD: Mid, Rừng, Duelist...)"
                  placeholderTextColor={theme.colors.textMuted}
                  maxLength={40}
                />
              </View>
              <TouchableOpacity
                style={[
                  styles.addRoleBtn,
                  !customRoleInput.trim() && styles.addRoleBtnDisabled,
                ]}
                onPress={addCustomRole}
                disabled={!customRoleInput.trim()}
                activeOpacity={0.8}
              >
                <Text style={styles.addRoleBtnText}>+ Thêm</Text>
              </TouchableOpacity>
            </View>

            {selectedRoles.filter(r => !availableRoles.includes(r)).length >
              0 && (
              <View style={[styles.chipWrap, styles.presetChipWrap]}>
                {selectedRoles
                  .filter(r => !availableRoles.includes(r))
                  .map(role => (
                    <TouchableOpacity
                      key={role}
                      style={[styles.chip, styles.chipActive]}
                      onPress={() => toggleRole(role)}
                    >
                      <Text style={[styles.chipText, styles.chipTextActive]}>
                        {role} ×
                      </Text>
                    </TouchableOpacity>
                  ))}
              </View>
            )}

            {availableRoles.length > 0 && (
              <View style={[styles.chipWrap, styles.presetChipWrap]}>
                {availableRoles.map(role => {
                  const active = selectedRoles.includes(role);
                  return (
                    <TouchableOpacity
                      key={role}
                      style={[styles.chip, active && styles.chipActive]}
                      onPress={() => toggleRole(role)}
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

            <Text style={styles.fieldLabel}>
              Ảnh chụp hồ sơ game (Chứng minh Rank)
            </Text>
            <Text style={styles.helperText}>
              Người chơi khác có thể tự xem ảnh này để quyết định mời hoặc duyệt
              bạn vào đội.
            </Text>

            {proofImageUrl ? (
              <View style={styles.proofPreviewWrap}>
                <Image
                  source={{ uri: proofImageUrl }}
                  style={styles.proofPreview}
                  contentFit="cover"
                />
                <View style={styles.proofActions}>
                  <TouchableOpacity
                    style={styles.proofActionBtn}
                    onPress={handlePickProofImage}
                    disabled={uploadingProof}
                  >
                    <ImagePlus size={16} color={theme.colors.primary} />
                    <Text style={styles.proofActionText}>Đổi ảnh khác</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.proofActionBtn, styles.proofDeleteBtn]}
                    onPress={() => setProofImageUrl(null)}
                  >
                    <Trash2 size={16} color="#EF4444" />
                    <Text style={[styles.proofActionText, { color: '#EF4444' }]}>
                      Gỡ ảnh
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
            ) : (
              <TouchableOpacity
                style={styles.uploadBox}
                onPress={handlePickProofImage}
                disabled={uploadingProof}
              >
                {uploadingProof ? (
                  <ActivityIndicator color={theme.colors.primary} />
                ) : (
                  <>
                    <ImagePlus size={24} color={theme.colors.primary} />
                    <Text style={styles.uploadTitle}>
                      Chọn ảnh chụp hồ sơ trong game
                    </Text>
                    <Text style={styles.uploadSub}>PNG / JPG (tối đa 5MB)</Text>
                  </>
                )}
              </TouchableOpacity>
            )}
          </>
        )}

        <View style={styles.footer}>
          <Button
            title={isEditMode ? 'Lưu thay đổi' : 'Hoàn tất'}
            onPress={handleSubmit}
            disabled={
              !selectedGameId ||
              saveProfileMutation.isPending ||
              uploadingProof
            }
            loading={saveProfileMutation.isPending}
            style={styles.submitButton}
          />
        </View>
      </ScrollView>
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
    padding: theme.spacing.xs,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: theme.colors.text,
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  content: {
    padding: theme.spacing.lg,
    paddingBottom: 60,
  },
  stepTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: theme.colors.accent,
    marginBottom: theme.spacing.sm,
    marginTop: theme.spacing.xs,
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  gameHorizontalList: {
    gap: 10,
    paddingBottom: theme.spacing.md,
  },
  gameCard: {
    width: 100,
    backgroundColor: theme.colors.surface,
    borderRadius: theme.borderRadius.md,
    padding: theme.spacing.sm,
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: theme.colors.border,
  },
  gameCardSelected: {
    borderColor: theme.colors.primary,
    borderWidth: 2,
  },
  gameIcon: {
    width: 48,
    height: 48,
    borderRadius: 12,
    marginBottom: 6,
  },
  gameName: {
    fontSize: 12,
    color: theme.colors.text,
    textAlign: 'center',
    fontWeight: '600',
  },
  checkIcon: {
    position: 'absolute',
    top: 4,
    right: 4,
    backgroundColor: theme.colors.primary,
    borderRadius: 8,
    padding: 2,
  },
  fieldLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: theme.colors.text,
    marginTop: theme.spacing.md,
    marginBottom: 6,
  },
  helperText: {
    fontSize: 12,
    color: theme.colors.textMuted,
    marginBottom: 10,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: theme.colors.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: theme.colors.border,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  textInput: {
    flex: 1,
    color: theme.colors.text,
    fontSize: 14,
  },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  presetChipWrap: {
    marginTop: 8,
  },
  customRoleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  customRoleInputWrap: {
    flex: 1,
  },
  addRoleBtn: {
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderRadius: 12,
    backgroundColor: theme.colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
  },
  addRoleBtnDisabled: {
    opacity: 0.45,
  },
  addRoleBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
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
    backgroundColor: 'rgba(37, 99, 255, 0.2)',
    borderColor: theme.colors.primary,
  },
  chipText: {
    fontSize: 12,
    fontWeight: '600',
    color: theme.colors.textSecondary,
  },
  chipTextActive: {
    color: '#FFFFFF',
  },
  uploadBox: {
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: 'rgba(37, 99, 255, 0.45)',
    backgroundColor: 'rgba(37, 99, 255, 0.06)',
    borderRadius: 14,
    paddingVertical: 22,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  uploadTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: theme.colors.text,
  },
  uploadSub: {
    fontSize: 11,
    color: theme.colors.textMuted,
  },
  proofPreviewWrap: {
    backgroundColor: theme.colors.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: theme.colors.border,
    overflow: 'hidden',
  },
  proofPreview: {
    width: '100%',
    height: 190,
  },
  proofActions: {
    flexDirection: 'row',
    borderTopWidth: 1,
    borderTopColor: theme.colors.border,
  },
  proofActionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
  },
  proofDeleteBtn: {
    borderLeftWidth: 1,
    borderLeftColor: theme.colors.border,
  },
  proofActionText: {
    fontSize: 12,
    fontWeight: '700',
    color: theme.colors.primary,
  },
  footer: {
    marginTop: 28,
  },
  submitButton: {
    width: '100%',
  },
});
