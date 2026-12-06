import { useState, type ChangeEvent, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Camera,
  Edit3,
  Eye,
  Gamepad2,
  Loader2,
  Plus,
  Save,
  ShieldAlert,
  Trash2,
} from 'lucide-react';
import { toast } from 'sonner';
import { apiClient } from '@/lib/api';
import { disconnectSocket } from '@/lib/socket';
import { REPUTATION_TAG_META, REPUTATION_TAGS } from '@/lib/constants';
import { useAuthStore } from '@/store/useAuthStore';
import { useUiStore } from '@/store/useUiStore';
import { UserAvatar } from '@/components/common/UserAvatar';
import { GameProfileFormModal } from '@/components/profile/GameProfileFormModal';
import type { User, UserGameProfile, UserReputation } from '@/types';

export function ProfilePage() {
  const user = useAuthStore((s) => s.user);
  const updateUser = useAuthStore((s) => s.updateUser);
  const logout = useAuthStore((s) => s.logout);
  const openLightbox = useUiStore((s) => s.openLightbox);
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const [draftBio, setDraftBio] = useState<string | null>(null);
  const [draftPlayStyle, setDraftPlayStyle] = useState<string | null>(null);
  const [draftTimezone, setDraftTimezone] = useState<string | null>(null);
  const [draftContactInfo, setDraftContactInfo] = useState<string | null>(null);
  const [savingProfile, setSavingProfile] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);

  const [formModalOpen, setFormModalOpen] = useState(false);
  const [editingProfile, setEditingProfile] = useState<UserGameProfile | null>(
    null,
  );

  const { data: meData } = useQuery<User>({
    queryKey: ['me'],
    queryFn: async () => {
      const me = (await apiClient.get('/users/me')) as unknown as User;
      updateUser(me);
      return me;
    },
  });

  const activeUser = meData ?? user;
  const bio = draftBio ?? activeUser?.profile?.bio ?? '';
  const playStyle = draftPlayStyle ?? activeUser?.profile?.playStyle ?? '';
  const timezone = draftTimezone ?? activeUser?.profile?.timezone ?? '';
  const contactInfo =
    draftContactInfo ?? activeUser?.profile?.contactInfo ?? '';

  const { data: reputation } = useQuery<UserReputation>({
    queryKey: ['user-reputation', activeUser?.id],
    queryFn: () =>
      apiClient.get(
        `/users/${activeUser!.id}/reputation`,
      ) as unknown as Promise<UserReputation>,
    enabled: Boolean(activeUser?.id),
  });

  const { data: gameProfiles = [], isLoading: loadingGames } = useQuery<
    UserGameProfile[]
  >({
    queryKey: ['my-game-profiles'],
    queryFn: () =>
      apiClient.get('/user-game-profiles/me') as unknown as Promise<
        UserGameProfile[]
      >,
  });

  const handleAvatarChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      toast.error('Ảnh đại diện tối đa 5MB');
      return;
    }

    const formData = new FormData();
    formData.append('file', file);
    setUploadingAvatar(true);
    try {
      const uploadRes = (await apiClient.post(
        '/files/upload/avatar',
        formData,
        { headers: { 'Content-Type': 'multipart/form-data' } },
      )) as unknown as { url: string };

      const updatedUser = (await apiClient.patch('/users/me/avatar', {
        avatarUrl: uploadRes.url,
      })) as unknown as User;

      updateUser(updatedUser);
      void queryClient.invalidateQueries({ queryKey: ['me'] });
      toast.success('Đã cập nhật ảnh đại diện!');
    } catch {
      // handled
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const updated = (await apiClient.patch('/users/me', {
        bio: bio.trim() || undefined,
        playStyle: playStyle.trim() || undefined,
        timezone: timezone.trim() || undefined,
        contactInfo: contactInfo.trim() || undefined,
      })) as unknown as User;
      updateUser(updated);
      setDraftBio(null);
      setDraftPlayStyle(null);
      setDraftTimezone(null);
      setDraftContactInfo(null);
      void queryClient.invalidateQueries({ queryKey: ['me'] });
      toast.success('Đã lưu thông tin hồ sơ!');
    } catch {
      // handled
    } finally {
      setSavingProfile(false);
    }
  };

  const handleDeleteGameProfile = async (gp: UserGameProfile) => {
    if (!window.confirm(`Xóa hồ sơ game ${gp.game.name}?`)) return;
    try {
      await apiClient.delete(`/user-game-profiles/${gp.id}`);
      toast.success(`Đã xóa hồ sơ ${gp.game.name}`);
      void queryClient.invalidateQueries({ queryKey: ['my-game-profiles'] });
    } catch {
      // handled
    }
  };

  const handleDeleteAccount = async () => {
    const confirmText = window.prompt(
      'CẢNH BÁO: Xóa tài khoản sẽ xóa toàn bộ Zone, hồ sơ game và tin nhắn của bạn vĩnh viễn.\nNhập "XOA" để xác nhận:',
    );
    if (confirmText !== 'XOA') return;

    try {
      await apiClient.delete('/users/me');
      disconnectSocket();
      logout();
      toast.success('Tài khoản đã được xóa vĩnh viễn');
      navigate('/login', { replace: true });
    } catch {
      // handled
    }
  };

  if (!activeUser) return null;

  return (
    <div className="p-4 md:p-6 space-y-6 max-w-6xl w-full mx-auto">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: User Identity & Edit Info */}
        <div className="lg:col-span-5 space-y-5">
          <div className="rounded-2xl bg-tz-card border border-tz-border overflow-hidden">
            <div className="h-24 bg-gradient-to-r from-tz-accent/45 via-tz-accent-secondary/35 to-tz-elevated" />
            <div className="px-5 pb-5">
              <div className="flex flex-wrap items-center gap-4 mb-5">
                <div className="relative group -mt-12 z-10">
                  <div className="p-1.5 rounded-full bg-tz-card ring-1 ring-tz-border">
                    <UserAvatar
                      userId={activeUser.id}
                      username={activeUser.username}
                      avatarUrl={activeUser.avatarUrl}
                      size="xl"
                      showStatus
                      isOnlineOverride
                    />
                  </div>
                  <label className="absolute bottom-0 right-0 p-1.5 rounded-full bg-tz-accent hover:bg-tz-accent-hover text-white border-2 border-tz-card cursor-pointer shadow">
                    {uploadingAvatar ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Camera className="w-3.5 h-3.5" />
                    )}
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleAvatarChange}
                      className="hidden"
                    />
                  </label>
                </div>

                <div className="pt-2 min-w-0 flex-1">
                  <h2 className="text-lg font-bold text-white truncate">
                    {activeUser.username}
                  </h2>
                  <p className="text-xs text-slate-400 truncate">
                    {activeUser.email}
                  </p>
                </div>
              </div>

              <form onSubmit={handleSaveProfile} className="space-y-3.5">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Giới thiệu bản thân (Bio)
                  </label>
                  <textarea
                    rows={3}
                    value={bio}
                    onChange={(e) => setDraftBio(e.target.value)}
                    placeholder="Sở thích, lịch chơi, phong cách phối hợp..."
                    className="w-full px-3 py-2 rounded-xl bg-tz-input border border-tz-border focus:border-tz-accent focus:outline-none text-xs text-white resize-none"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1">
                      Phong cách (Playstyle)
                    </label>
                    <input
                      type="text"
                      value={playStyle}
                      onChange={(e) => setDraftPlayStyle(e.target.value)}
                      placeholder="VD: Tryhard / Vui vẻ"
                      className="w-full px-3 py-2 rounded-xl bg-tz-input border border-tz-border focus:border-tz-accent focus:outline-none text-xs text-white"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1">
                      Khung giờ / Timezone
                    </label>
                    <input
                      type="text"
                      value={timezone}
                      onChange={(e) => setDraftTimezone(e.target.value)}
                      placeholder="VD: Tối 20h-23h (GMT+7)"
                      className="w-full px-3 py-2 rounded-xl bg-tz-input border border-tz-border focus:border-tz-accent focus:outline-none text-xs text-white"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Liên hệ mặc định khi tạo Zone
                  </label>
                  <input
                    type="text"
                    value={contactInfo}
                    onChange={(e) => setDraftContactInfo(e.target.value)}
                    placeholder="VD: Discord user#1234 hoặc Riot ID"
                    className="w-full px-3 py-2 rounded-xl bg-tz-input border border-tz-border focus:border-tz-accent focus:outline-none text-xs text-white"
                  />
                </div>

                <button
                  type="submit"
                  disabled={savingProfile}
                  className="w-full py-2.5 rounded-xl bg-tz-accent hover:bg-tz-accent-hover disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" />
                  {savingProfile ? 'Đang lưu...' : 'Lưu thông tin hồ sơ'}
                </button>
              </form>
            </div>
          </div>

          <div className="rounded-2xl bg-tz-card border border-tz-border p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300">
                Thống kê uy tín nhận được
              </h3>
              <span className="text-xs font-bold text-amber-400">
                {reputation?.totalReviews ?? 0} lượt đánh giá
              </span>
            </div>
            <div className="flex flex-wrap gap-2">
              {REPUTATION_TAGS.map((tag) => {
                const meta = REPUTATION_TAG_META[tag];
                const count = reputation?.tagCounts?.[tag] ?? 0;
                const active = count > 0;
                return (
                  <span
                    key={tag}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs border ${
                      active
                        ? `${meta.bg} ${meta.color} font-semibold`
                        : 'bg-tz-input border-tz-border text-slate-500 opacity-65'
                    }`}
                  >
                    <span>{meta.label}</span>
                    <strong>×{count}</strong>
                  </span>
                );
              })}
            </div>
          </div>

          <div className="rounded-2xl bg-rose-950/20 border border-rose-500/30 p-4 flex items-center justify-between gap-3">
            <div>
              <div className="text-xs font-bold text-rose-300">
                Vùng nguy hiểm
              </div>
              <div className="text-[11px] text-slate-400">
                Xóa tài khoản vĩnh viễn và toàn bộ dữ liệu liên quan.
              </div>
            </div>
            <button
              type="button"
              onClick={handleDeleteAccount}
              className="px-3 py-2 rounded-xl bg-rose-600/20 hover:bg-rose-600/35 border border-rose-500/40 text-rose-300 text-xs font-semibold shrink-0 cursor-pointer"
            >
              Xóa tài khoản
            </button>
          </div>
        </div>

        {/* Right: Game Profiles Management */}
        <div className="lg:col-span-7 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <Gamepad2 className="w-5 h-5 text-blue-400" />
                Hồ sơ Game & Ảnh chứng minh Rank
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Tải ảnh chụp hồ sơ Rank lên để trưởng phòng yên tâm duyệt bạn
                ngay khi xin vào Zone.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setEditingProfile(null);
                setFormModalOpen(true);
              }}
              className="px-3.5 py-2 rounded-xl bg-tz-accent hover:bg-tz-accent-hover text-white text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Thêm game
            </button>
          </div>

          {loadingGames ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {[1, 2].map((i) => (
                <div
                  key={i}
                  className="h-48 rounded-2xl bg-tz-card/70 border border-tz-border animate-pulse"
                />
              ))}
            </div>
          ) : gameProfiles.length === 0 ? (
            <div className="p-10 rounded-2xl bg-tz-card border border-tz-border text-center space-y-2">
              <Gamepad2 className="w-10 h-10 text-slate-500 mx-auto" />
              <div className="text-sm font-semibold text-white">
                Chưa có hồ sơ Game nào
              </div>
              <p className="text-xs text-slate-400">
                Thêm tựa game bạn đang chơi kèm tên In-game, Rank và ảnh chụp
                hồ sơ để nổi bật hơn!
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {gameProfiles.map((gp) => (
                <div
                  key={gp.id}
                  className="rounded-2xl bg-tz-card border border-tz-border overflow-hidden flex flex-col justify-between"
                >
                  <div>
                    <div className="relative h-20 bg-tz-elevated">
                      {gp.game.bannerUrl && (
                        <img
                          src={gp.game.bannerUrl}
                          alt={gp.game.name}
                          className="w-full h-full object-cover opacity-50"
                        />
                      )}
                      <div className="absolute inset-0 bg-gradient-to-t from-tz-card via-tz-card/60 to-transparent" />
                      <div className="absolute bottom-2.5 left-4 right-4 flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          {gp.game.iconUrl && (
                            <img
                              src={gp.game.iconUrl}
                              alt={gp.game.name}
                              className="w-7 h-7 rounded-lg object-cover border border-tz-border-strong"
                            />
                          )}
                          <span className="text-sm font-bold text-white truncate">
                            {gp.game.name}
                          </span>
                        </div>

                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingProfile(gp);
                              setFormModalOpen(true);
                            }}
                            className="p-1.5 rounded-lg bg-black/50 hover:bg-black/70 text-slate-200 cursor-pointer"
                            title="Chỉnh sửa"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteGameProfile(gp)}
                            className="p-1.5 rounded-lg bg-black/50 hover:bg-rose-600/60 text-rose-300 cursor-pointer"
                            title="Xóa"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>

                    <div className="p-4 space-y-2 text-xs">
                      <div className="flex justify-between text-slate-400">
                        <span>In-game ID:</span>
                        <span className="text-white font-medium">
                          {gp.ingameName || 'Chưa đặt'}
                        </span>
                      </div>
                      <div className="flex justify-between text-slate-400">
                        <span>Rank:</span>
                        <span className="text-blue-300 font-bold">
                          {gp.rank || 'Chưa chọn'}
                        </span>
                      </div>
                      {gp.roles.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 pt-1">
                          {gp.roles.map((r) => (
                            <span
                              key={r}
                              className="px-2 py-0.5 rounded-md bg-tz-elevated text-slate-300 text-[11px]"
                            >
                              {r}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="px-4 pb-4">
                    {gp.proofImageUrl ? (
                      <button
                        type="button"
                        onClick={() =>
                          openLightbox(
                            gp.proofImageUrl!,
                            `Ảnh chứng minh Rank — ${gp.game.name}`,
                          )
                        }
                        className="w-full py-2 rounded-xl bg-tz-accent-soft hover:bg-tz-accent/30 border border-tz-accent/40 text-blue-200 text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        Xem ảnh chứng minh Rank
                      </button>
                    ) : (
                      <div className="pt-2 border-t border-tz-border/70 text-[11px] text-slate-500 flex items-center gap-1.5">
                        <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                        <span>Chưa đính kèm ảnh chứng minh Rank</span>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <GameProfileFormModal
        open={formModalOpen}
        onClose={() => {
          setFormModalOpen(false);
          setEditingProfile(null);
        }}
        editingProfile={editingProfile}
        existingGameIds={gameProfiles.map((gp) => gp.gameId)}
      />
    </div>
  );
}
