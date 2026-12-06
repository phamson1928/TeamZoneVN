import React, { useState, useEffect, useRef } from 'react';
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  TextInput,
  StatusBar,
  Platform,
  Modal,
} from 'react-native';
import { Image } from 'expo-image';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import {
  ArrowLeft,
  Check,
  X,
  Plus,
  Minus,
  Sparkles,
  Users,
  Gamepad2,
  Tag,
  AlertCircle,
  MessageCircle,
} from 'lucide-react-native';
import { apiClient } from '../api/client';
import { Game, Tag as TagType } from '../types';
import { RootStackParamList } from '../navigation';

type CreateZoneRouteProp = RouteProp<RootStackParamList, 'CreateZone'>;

const STATUSBAR_HEIGHT =
  Platform.OS === 'android' ? StatusBar.currentHeight ?? 24 : 44;

export const CreateZoneScreen = () => {
  const navigation = useNavigation();
  const route = useRoute<CreateZoneRouteProp>();
  const queryClient = useQueryClient();
  const initialGameId = route.params?.gameId ?? null;
  const editZoneId = route.params?.zoneId ?? null;
  const isEditMode = !!editZoneId;

  const [selectedGameId, setSelectedGameId] = useState<string | null>(
    initialGameId,
  );
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [contactInfo, setContactInfo] = useState('');
  const [requiredPlayers, setRequiredPlayers] = useState(2);
  const [selectedTagIds, setSelectedTagIds] = useState<string[]>([]);
  const [targetRank, setTargetRank] = useState('');
  const [neededRoles, setNeededRoles] = useState<string[]>([]);
  const [customRoleInput, setCustomRoleInput] = useState('');

  // State quản lý custom alert modal
  const [alertConfig, setAlertConfig] = useState<{
    visible: boolean;
    title: string;
    message: string;
    type: 'error' | 'success' | 'info';
    onConfirm?: () => void;
  }>({
    visible: false,
    title: '',
    message: '',
    type: 'info',
  });

  const showAlert = (
    title: string,
    message: string,
    type: 'error' | 'success' | 'info' = 'error',
    onConfirm?: () => void,
  ) => {
    setAlertConfig({ visible: true, title, message, type, onConfirm });
  };
  const hideAlert = () => setAlertConfig(prev => ({ ...prev, visible: false }));

  const toggleTag = (tagId: string) => {
    setSelectedTagIds(prev => {
      if (prev.includes(tagId)) return prev.filter(t => t !== tagId);
      if (prev.length >= 3) {
        showAlert('Giới hạn', 'Chỉ được chọn tối đa 3 thẻ tính cách', 'error');
        return prev;
      }
      return [...prev, tagId];
    });
  };

  const incrementPlayers = () => {
    if (requiredPlayers < 19) setRequiredPlayers(requiredPlayers + 1);
  };

  const decrementPlayers = () => {
    if (requiredPlayers > 1) setRequiredPlayers(requiredPlayers - 1);
  };

  const { data: games, isLoading: gamesLoading } = useQuery({
    queryKey: ['games'],
    queryFn: async () => {
      const response = await apiClient.get('/games/mobile');
      return response.data.data as Game[];
    },
  });

  // ── Edit mode: fetch existing zone ──
  const { data: existingZone } = useQuery({
    queryKey: ['zone', editZoneId],
    queryFn: async () => {
      const response = await apiClient.get(`/zones/${editZoneId}`);
      return response.data.data;
    },
    enabled: isEditMode,
  });

  // Pre-fill form when existing zone data is loaded (edit mode)
  const prefilled = useRef(false);
  useEffect(() => {
    if (isEditMode && existingZone && !prefilled.current) {
      prefilled.current = true;
      setSelectedGameId(existingZone.gameId);
      setTitle(existingZone.title || '');
      setDescription(existingZone.description || '');
      setContactInfo(existingZone.contactInfo || '');
      setRequiredPlayers(existingZone.requiredPlayers || 2);
      setTargetRank(existingZone.targetRank || '');
      setNeededRoles(existingZone.neededRoles || []);
      setSelectedTagIds(
        existingZone.tags?.map((t: any) => t.tagId || t.id) || [],
      );
    }
  }, [isEditMode, existingZone]);

  const selectedGame = games?.find(g => g.id === selectedGameId) ?? null;
  const availableRanks = selectedGame?.availableRanks ?? [];
  const availableRoles = selectedGame?.availableRoles ?? [];

  const toggleNeededRole = (role: string) => {
    setNeededRoles(prev =>
      prev.includes(role) ? prev.filter(r => r !== role) : [...prev, role],
    );
  };

  const addCustomNeededRole = () => {
    const cleaned = customRoleInput.trim();
    if (!cleaned) return;
    const exists = neededRoles.some(
      r => r.toLowerCase() === cleaned.toLowerCase(),
    );
    if (!exists) {
      setNeededRoles(prev => [...prev, cleaned]);
    }
    setCustomRoleInput('');
  };

  const { data: tags, isLoading: tagsLoading } = useQuery({
    queryKey: ['tags'],
    queryFn: async () => {
      const response = await apiClient.get('/tags');
      return response.data.data as TagType[];
    },
  });

  const createZoneMutation = useMutation({
    mutationFn: async (data: {
      gameId: string;
      title: string;
      description: string;
      requiredPlayers: number;
      tagIds: string[];
      contactInfo?: string;
      targetRank?: string;
      neededRoles?: string[];
    }) => {
      const response = await apiClient.post('/zones', data);
      return response.data;
    },
    onSuccess: data => {
      queryClient.invalidateQueries({ queryKey: ['zones'] });
      queryClient.invalidateQueries({ queryKey: ['my-zones'] });
      queryClient.invalidateQueries({ queryKey: ['myZones'] });
      showAlert('Thành công', 'Đã tạo phòng thành công!', 'success', () => {
        const newZoneId = data.data?.id || data.id;
        if (newZoneId) {
          (navigation as any).navigate('ZoneDetails', { zoneId: newZoneId });
        } else {
          (navigation as any).navigate('MainTabs');
        }
      });
    },
    onError: (error: any) => {
      const message = error.response?.data?.message || 'Không thể tạo phòng';
      showAlert('Lỗi', Array.isArray(message) ? message[0] : message, 'error');
    },
  });

  const updateZoneMutation = useMutation({
    mutationFn: async (data: {
      gameId: string;
      title: string;
      description: string;
      requiredPlayers: number;
      tagIds: string[];
      contactInfo?: string;
      targetRank?: string;
      neededRoles?: string[];
    }) => {
      const response = await apiClient.patch(`/zones/${editZoneId}`, data);
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['zones'] });
      queryClient.invalidateQueries({ queryKey: ['my-zones'] });
      queryClient.invalidateQueries({ queryKey: ['myZones'] });
      showAlert('Thành công', 'Đã cập nhật phòng!', 'success', () => {
        (navigation as any).navigate('MainTabs');
      });
    },
    onError: (error: any) => {
      const message = error.response?.data?.message || 'Không thể cập nhật';
      showAlert('Lỗi', Array.isArray(message) ? message[0] : message, 'error');
    },
  });

  const handleSubmit = () => {
    if (!selectedGameId) {
      showAlert('Thiếu thông tin', 'Vui lòng chọn game', 'error');
      return;
    }
    if (!title.trim()) {
      showAlert('Thiếu thông tin', 'Vui lòng nhập tiêu đề', 'error');
      return;
    }
    if (!description.trim()) {
      showAlert('Thiếu thông tin', 'Vui lòng nhập mô tả chi tiết', 'error');
      return;
    }

    const players = requiredPlayers;
    if (players < 1 || players > 19) {
      showAlert('Lỗi', 'Số người cần từ 1-19', 'error');
      return;
    }

    const payload = {
      gameId: selectedGameId,
      title: title.trim(),
      description: description.trim(),
      requiredPlayers: players,
      tagIds: selectedTagIds,
      contactInfo: contactInfo.trim() || undefined,
      targetRank: targetRank.trim() || undefined,
      neededRoles,
    };

    if (isEditMode) {
      updateZoneMutation.mutate(payload);
    } else {
      createZoneMutation.mutate(payload);
    }
  };

  return (
    <View style={styles.container}>
      <StatusBar
        barStyle="light-content"
        backgroundColor="transparent"
        translucent
      />

      {/* Floating back button — no heavy header bar */}
      <TouchableOpacity
        onPress={() => navigation.goBack()}
        style={styles.backButton}
        activeOpacity={0.7}
      >
        <ArrowLeft color="#94A3B8" size={20} strokeWidth={2.5} />
      </TouchableOpacity>

      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* Page title inside scroll body */}
        <View style={styles.pageHeader}>
          <Text style={styles.pageTitle}>
            {isEditMode ? 'Chỉnh sửa phòng' : 'Tạo phòng mới'}
          </Text>
          <Text style={styles.pageSubtitle}>
            {isEditMode ? 'Cập nhật thông tin phòng' : 'Tìm đồng đội ngay'}
          </Text>
        </View>

        {/* ── Game Selection ── */}
        <SectionLabel
          icon={<Gamepad2 color="#2563FF" size={15} strokeWidth={2.5} />}
          title="Chọn game"
        />

        {gamesLoading ? (
          <View style={styles.loadingBox}>
            <ActivityIndicator color="#2563FF" />
          </View>
        ) : (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.gamesScroll}
            contentContainerStyle={styles.gamesContent}
          >
            {games?.map(game => (
              <TouchableOpacity
                key={game.id}
                style={[
                  styles.gameCard,
                  selectedGameId === game.id && styles.gameCardSelected,
                ]}
                onPress={() => {
                  setSelectedGameId(game.id);
                  setTargetRank('');
                  setNeededRoles([]);
                }}
                activeOpacity={0.75}
              >
                <View style={styles.gameImageWrap}>
                  <Image
                    source={{ uri: game.iconUrl }}
                    style={styles.gameIcon}
                    contentFit="cover"
                    transition={500}
                    cachePolicy="disk"
                  />
                  {selectedGameId === game.id && (
                    <View style={styles.checkOverlay}>
                      <Check color="#FFF" size={12} strokeWidth={3} />
                    </View>
                  )}
                </View>
                <Text style={styles.gameName} numberOfLines={2}>
                  {game.name}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        )}

        {/* ── Title ── */}
        <SectionLabel title="Tiêu đề phòng" required />
        <View style={styles.inputWrap}>
          <TextInput
            style={styles.input}
            placeholder="VD: Tìm đồng đội leo rank buổi tối"
            placeholderTextColor="#475569"
            value={title}
            onChangeText={setTitle}
            maxLength={100}
          />
          <Text style={styles.charCount}>{title.length}/100</Text>
        </View>

        {/* ── Description ── */}
        <SectionLabel title="Mô tả chi tiết" required />
        <View style={styles.inputWrap}>
          <TextInput
            style={[styles.input, styles.textArea]}
            placeholder="Mô tả chi tiết yêu cầu, kỹ năng, hoặc phong cách chơi..."
            placeholderTextColor="#475569"
            value={description}
            onChangeText={setDescription}
            multiline
            numberOfLines={4}
            textAlignVertical="top"
          />
        </View>

        {/* ── Contact Info ── */}
        <SectionLabel
          title="Thông tin liên lạc (Tùy chọn)"
          icon={<MessageCircle color="#2563FF" size={15} strokeWidth={2.5} />}
        />
        <View style={styles.inputWrap}>
          <TextInput
            style={styles.input}
            placeholder="Discord: user#1234, In-game ID..."
            placeholderTextColor="#475569"
            value={contactInfo}
            onChangeText={setContactInfo}
            maxLength={200}
          />
          <Text style={styles.charCount}>{contactInfo.length}/200</Text>
        </View>
        <Text style={styles.helperText}>
          Nếu bỏ trống, hệ thống sẽ sử dụng thông tin liên lạc mặc định trong hồ
          sơ của bạn.
        </Text>

        {/* ── Rank & Role requirements ── */}
        <SectionLabel title="Rank mục tiêu" sub="tùy chọn" />
        <View style={styles.inputWrap}>
          <TextInput
            style={styles.input}
            placeholder="VD: Kim Cương, Tinh Anh (trống = tự do)"
            placeholderTextColor="#475569"
            value={targetRank}
            onChangeText={setTargetRank}
            maxLength={60}
          />
          <Text style={styles.charCount}>{targetRank.length}/60</Text>
        </View>
        {availableRanks.length > 0 && (
          <View style={[styles.tagsWrap, styles.subChipsWrap]}>
            {availableRanks.map(r => {
              const selected = targetRank.trim() === r;
              return (
                <TouchableOpacity
                  key={r}
                  style={[styles.tagChip, selected && styles.tagChipSelected]}
                  onPress={() => setTargetRank(selected ? '' : r)}
                  activeOpacity={0.75}
                >
                  {selected && <Check color="#2563FF" size={12} strokeWidth={3} />}
                  <Text style={[styles.tagText, selected && styles.tagTextSelected]}>
                    {r}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        )}

        <SectionLabel title="Vị trí (Role) đang cần" sub="tùy chọn" />
        <View style={styles.customRoleRow}>
          <TextInput
            style={[styles.input, styles.customRoleInput]}
            placeholder="Nhập Role cần tuyển (VD: Rừng, SP, Duelist)"
            placeholderTextColor="#475569"
            value={customRoleInput}
            onChangeText={setCustomRoleInput}
            onSubmitEditing={addCustomNeededRole}
            returnKeyType="done"
            maxLength={40}
          />
          <TouchableOpacity
            style={[
              styles.addRoleBtn,
              !customRoleInput.trim() && styles.addRoleBtnDisabled,
            ]}
            onPress={addCustomNeededRole}
            disabled={!customRoleInput.trim()}
            activeOpacity={0.8}
          >
            <Plus color="#FFFFFF" size={16} strokeWidth={2.5} />
          </TouchableOpacity>
        </View>

        {neededRoles.filter(r => !availableRoles.includes(r)).length > 0 && (
          <View style={[styles.tagsWrap, styles.subChipsWrap]}>
            {neededRoles
              .filter(r => !availableRoles.includes(r))
              .map(role => (
                <TouchableOpacity
                  key={role}
                  style={[styles.tagChip, styles.tagChipSelected]}
                  onPress={() => toggleNeededRole(role)}
                  activeOpacity={0.75}
                >
                  <Check color="#2563FF" size={12} strokeWidth={3} />
                  <Text style={[styles.tagText, styles.tagTextSelected]}>
                    {role} ×
                  </Text>
                </TouchableOpacity>
              ))}
          </View>
        )}

        {availableRoles.length > 0 && (
          <View style={styles.tagsWrap}>
            {availableRoles.map(role => {
              const selected = neededRoles.includes(role);
              return (
                <TouchableOpacity
                  key={role}
                  style={[styles.tagChip, selected && styles.tagChipSelected]}
                  onPress={() => toggleNeededRole(role)}
                  activeOpacity={0.75}
                >
                  {selected && <Check color="#2563FF" size={12} strokeWidth={3} />}
                  <Text style={[styles.tagText, selected && styles.tagTextSelected]}>
                    {role}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        )}

        {/* ── Tags ── */}
        <SectionLabel
          icon={<Tag color="#2563FF" size={15} strokeWidth={2.5} />}
          title="Tags"
          sub="tối đa 3"
        />
        <View style={styles.tagsWrap}>
          {tagsLoading ? (
            <ActivityIndicator color="#2563FF" />
          ) : (
            tags?.map(tag => {
              const selected = selectedTagIds.includes(tag.id);
              return (
                <TouchableOpacity
                  key={tag.id}
                  style={[styles.tagChip, selected && styles.tagChipSelected]}
                  onPress={() => toggleTag(tag.id)}
                  activeOpacity={0.75}
                >
                  {selected && (
                    <Check color="#2563FF" size={12} strokeWidth={3} />
                  )}
                  <Text
                    style={[styles.tagText, selected && styles.tagTextSelected]}
                  >
                    {tag.name}
                  </Text>
                </TouchableOpacity>
              );
            })
          )}
        </View>

        {/* ── Players ── */}
        <SectionLabel
          icon={<Users color="#2563FF" size={15} strokeWidth={2.5} />}
          title="Số người cần tìm"
        />
        <View style={styles.playerRow}>
          <TouchableOpacity
            style={[
              styles.playerBtn,
              requiredPlayers <= 1 && styles.playerBtnDisabled,
            ]}
            onPress={decrementPlayers}
            disabled={requiredPlayers <= 1}
            activeOpacity={0.7}
          >
            <Minus
              size={20}
              color={requiredPlayers <= 1 ? '#334155' : '#2563FF'}
              strokeWidth={2.5}
            />
          </TouchableOpacity>
          <View style={styles.playerValueWrap}>
            <Text style={styles.playerValue}>{requiredPlayers}</Text>
            <Text style={styles.playerUnit}>người chơi</Text>
          </View>
            <TouchableOpacity
            style={[
              styles.playerBtn,
              requiredPlayers >= 19 && styles.playerBtnDisabled,
            ]}
            onPress={incrementPlayers}
            disabled={requiredPlayers >= 19}
            activeOpacity={0.7}
          >
            <Plus
              size={20}
              color={requiredPlayers >= 19 ? '#334155' : '#2563FF'}
              strokeWidth={2.5}
            />
          </TouchableOpacity>
        </View>

        {/* ── Submit ── */}
        <TouchableOpacity
          style={[
            styles.submitBtn,
            (createZoneMutation.isPending || updateZoneMutation.isPending) &&
              styles.submitBtnDisabled,
          ]}
          onPress={handleSubmit}
          disabled={
            createZoneMutation.isPending || updateZoneMutation.isPending
          }
          activeOpacity={0.85}
        >
          {createZoneMutation.isPending || updateZoneMutation.isPending ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <>
              <Sparkles color="#FFFFFF" size={18} strokeWidth={2.5} />
              <Text style={styles.submitText}>
                {isEditMode ? 'Lưu thay đổi' : 'Tạo phòng ngay'}
              </Text>
            </>
          )}
        </TouchableOpacity>

        <View style={{ height: 60 }} />
      </ScrollView>

      {/* Modal Custom Alert */}
      <Modal
        visible={alertConfig.visible}
        transparent
        animationType="fade"
        onRequestClose={hideAlert}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.alertBox}>
            <View
              style={[
                styles.alertIconBox,
                {
                  backgroundColor:
                    alertConfig.type === 'error'
                      ? 'rgba(239,68,68,0.1)'
                      : alertConfig.type === 'success'
                      ? 'rgba(34,197,94,0.1)'
                      : 'rgba(37,99,255,0.1)',
                },
              ]}
            >
              {alertConfig.type === 'error' ? (
                <X size={24} color="#EF4444" />
              ) : alertConfig.type === 'success' ? (
                <Check size={24} color="#22C55E" />
              ) : (
                <AlertCircle size={24} color="#2563FF" />
              )}
            </View>
            <Text style={styles.alertTitle}>{alertConfig.title}</Text>
            <Text style={styles.alertMessage}>{alertConfig.message}</Text>
            <TouchableOpacity
              style={[
                styles.alertBtn,
                alertConfig.type === 'error'
                  ? styles.alertBtnError
                  : styles.alertBtnSuccess,
              ]}
              onPress={() => {
                hideAlert();
                if (alertConfig.onConfirm) alertConfig.onConfirm();
              }}
              activeOpacity={0.8}
            >
              <Text style={styles.alertBtnText}>Đóng</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
};

/* ─── tiny helper so JSX above stays clean ─── */
interface SectionLabelProps {
  icon?: React.ReactNode;
  title: string;
  sub?: string;
  required?: boolean;
}
const SectionLabel = ({ icon, title, sub, required }: SectionLabelProps) => (
  <View style={styles.sectionLabel}>
    {icon}
    <Text style={styles.sectionLabelText}>{title}</Text>
    {required && <Text style={styles.required}>*</Text>}
    {sub && <Text style={styles.sectionSub}>{sub}</Text>}
  </View>
);

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0F172A',
  },

  /* ─── floating back button ─── */
  backButton: {
    position: 'absolute',
    top: STATUSBAR_HEIGHT + 10,
    left: 18,
    zIndex: 10,
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(30,41,59,0.9)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    justifyContent: 'center',
    alignItems: 'center',
  },

  /* ─── scroll body ─── */
  content: {
    paddingTop: STATUSBAR_HEIGHT + 64,
    paddingHorizontal: 20,
    paddingBottom: 20,
  },

  /* ─── page title block ─── */
  pageHeader: {
    marginBottom: 28,
  },
  pageTitle: {
    fontSize: 26,
    fontWeight: '800',
    color: '#F1F5F9',
    letterSpacing: -0.5,
  },
  pageSubtitle: {
    fontSize: 13,
    color: '#475569',
    fontWeight: '500',
    marginTop: 4,
  },

  /* ─── section label ─── */
  sectionLabel: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 12,
    marginTop: 4,
  },
  sectionLabelText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#64748B',
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  required: {
    fontSize: 14,
    color: '#EF4444',
    fontWeight: '700',
    lineHeight: 16,
  },
  sectionSub: {
    fontSize: 11,
    color: '#334155',
    fontWeight: '500',
    marginLeft: 2,
  },

  /* ─── loading ─── */
  loadingBox: {
    paddingVertical: 32,
    alignItems: 'center',
    marginBottom: 20,
  },

  /* ─── games ─── */
  gamesScroll: {
    marginHorizontal: -20,
    marginBottom: 24,
  },
  gamesContent: {
    paddingHorizontal: 20,
    gap: 10,
  },
  gameCard: {
    width: 96,
    alignItems: 'center',
    padding: 12,
    borderRadius: 14,
    backgroundColor: '#1E293B',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
  },
  gameCardSelected: {
    borderColor: '#2563FF',
    borderWidth: 1.5,
    backgroundColor: 'rgba(37,99,255,0.1)',
  },
  gameImageWrap: {
    position: 'relative',
    marginBottom: 8,
  },
  gameIcon: {
    width: 52,
    height: 52,
    borderRadius: 12,
  },
  checkOverlay: {
    position: 'absolute',
    top: -4,
    right: -4,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#2563FF',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: '#0F172A',
  },
  gameName: {
    fontSize: 11,
    fontWeight: '600',
    color: '#94A3B8',
    textAlign: 'center',
    lineHeight: 15,
  },

  /* ─── text inputs ─── */
  inputWrap: {
    position: 'relative',
    marginBottom: 24,
  },
  input: {
    backgroundColor: '#1E293B',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.07)',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 13,
    paddingRight: 52,
    color: '#F1F5F9',
    fontSize: 14,
    fontWeight: '500',
  },
  textArea: {
    minHeight: 110,
    textAlignVertical: 'top',
    paddingTop: 13,
  },
  charCount: {
    position: 'absolute',
    right: 12,
    top: 13,
    fontSize: 10,
    color: '#334155',
    fontWeight: '600',
  },
  charCountArea: {
    top: 'auto',
    bottom: 10,
  },
  helperText: {
    fontSize: 12,
    color: '#475569',
    marginTop: -16,
    marginBottom: 24,
    lineHeight: 18,
  },

  /* ─── tags ─── */
  tagsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 24,
  },
  subChipsWrap: {
    marginTop: -12,
  },
  customRoleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 20,
  },
  customRoleInput: {
    flex: 1,
    paddingRight: 14,
  },
  addRoleBtn: {
    width: 46,
    height: 46,
    borderRadius: 12,
    backgroundColor: '#2563FF',
    justifyContent: 'center',
    alignItems: 'center',
  },
  addRoleBtnDisabled: {
    opacity: 0.45,
  },
  tagChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    backgroundColor: '#1E293B',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
  },
  tagChipSelected: {
    backgroundColor: 'rgba(37,99,255,0.12)',
    borderColor: 'rgba(37,99,255,0.6)',
  },
  tagText: {
    color: '#475569',
    fontSize: 12,
    fontWeight: '600',
  },
  tagTextSelected: {
    color: '#2563FF',
  },

  /* ─── players counter ─── */
  playerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#1E293B',
    borderRadius: 14,
    paddingHorizontal: 20,
    paddingVertical: 20,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
    marginBottom: 28,
  },
  playerBtn: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: 'rgba(37,99,255,0.1)',
    borderWidth: 1,
    borderColor: 'rgba(37,99,255,0.25)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  playerBtnDisabled: {
    backgroundColor: 'rgba(255,255,255,0.03)',
    borderColor: 'rgba(255,255,255,0.06)',
  },
  playerValueWrap: {
    alignItems: 'center',
  },
  playerValue: {
    fontSize: 44,
    fontWeight: '900',
    color: '#2563FF',
    letterSpacing: -2,
    lineHeight: 48,
  },
  playerUnit: {
    fontSize: 11,
    color: '#475569',
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 1,
  },

  /* ─── submit ─── */
  submitBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#2563FF',
    paddingVertical: 16,
    borderRadius: 14,
    shadowColor: '#2563FF',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.35,
    shadowRadius: 12,
    elevation: 8,
  },
  submitBtnDisabled: {
    backgroundColor: '#1E293B',
    shadowOpacity: 0,
  },
  submitText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#FFFFFF',
    letterSpacing: 0.5,
  },

  /* ─── Modals ─── */
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.7)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  alertBox: {
    backgroundColor: '#0F172A',
    width: '100%',
    borderRadius: 24,
    padding: 24,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  alertIconBox: {
    width: 60,
    height: 60,
    borderRadius: 30,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  alertTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#FFF',
    marginBottom: 8,
    textAlign: 'center',
  },
  alertMessage: {
    fontSize: 14,
    color: 'rgba(255,255,255,0.5)',
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 24,
  },
  alertBtn: {
    width: '100%',
    height: 48,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
  },
  alertBtnError: {
    backgroundColor: '#EF4444',
  },
  alertBtnSuccess: {
    backgroundColor: '#2563FF',
  },
  alertBtnText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#FFF',
  },
});
