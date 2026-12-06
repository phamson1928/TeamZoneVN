import { useState, type FormEvent } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Gamepad2, Plus, X } from 'lucide-react';
import { toast } from 'sonner';
import { apiClient } from '@/lib/api';
import { useUiStore } from '@/store/useUiStore';
import { useAuthStore } from '@/store/useAuthStore';
import { SelectDropdown } from '@/components/common/SelectDropdown';
import type { ContactMethodType, Game, Tag, Zone } from '@/types';

export function CreateZoneModal() {
  const open = useUiStore((s) => s.createZoneOpen);
  const editingZone = useUiStore((s) => s.editingZone);
  const closeCreateZone = useUiStore((s) => s.closeCreateZone);

  const { data: games = [] } = useQuery<Game[]>({
    queryKey: ['games', 'mobile'],
    queryFn: () =>
      apiClient.get('/games/mobile') as unknown as Promise<Game[]>,
    staleTime: 5 * 60_000,
    enabled: open,
  });

  const { data: tags = [] } = useQuery<Tag[]>({
    queryKey: ['tags'],
    queryFn: () => apiClient.get('/tags') as unknown as Promise<Tag[]>,
    staleTime: 10 * 60_000,
    enabled: open,
  });

  if (!open) return null;

  return (
    <CreateZoneModalBody
      key={editingZone?.id ?? 'new-zone'}
      editingZone={editingZone}
      closeCreateZone={closeCreateZone}
      games={games}
      tags={tags}
    />
  );
}

function CreateZoneModalBody({
  editingZone,
  closeCreateZone,
  games,
  tags,
}: {
  editingZone: Zone | null;
  closeCreateZone: () => void;
  games: Game[];
  tags: Tag[];
}) {
  const currentUser = useAuthStore((s) => s.user);
  const queryClient = useQueryClient();

  const [gameId, setGameId] = useState(editingZone?.gameId ?? '');
  const [title, setTitle] = useState(editingZone?.title ?? '');
  const [description, setDescription] = useState(
    editingZone?.description ?? '',
  );
  const [targetRank, setTargetRank] = useState(editingZone?.targetRank ?? '');
  const [neededRoles, setNeededRoles] = useState<string[]>(
    editingZone?.neededRoles ?? [],
  );
  const [customRoleInput, setCustomRoleInput] = useState('');
  const [requiredPlayers, setRequiredPlayers] = useState(
    editingZone?.requiredPlayers ?? 4,
  );
  const [selectedTagIds, setSelectedTagIds] = useState<string[]>(
    (editingZone?.tags ?? [])
      .map((t) => t.tag?.id || t.tagId || '')
      .filter(Boolean),
  );
  const [autoApprove, setAutoApprove] = useState(
    editingZone?.autoApprove ?? false,
  );
  const [discordContact, setDiscordContact] = useState(
    editingZone?.contacts?.find((c) => c.type === 'DISCORD')?.value || '',
  );
  const [ingameContact, setIngameContact] = useState(
    editingZone?.contacts?.find((c) => c.type === 'INGAME')?.value ||
      editingZone?.contactInfo ||
      currentUser?.profile?.contactInfo ||
      '',
  );
  const [submitting, setSubmitting] = useState(false);

  const effectiveGameId = gameId || editingZone?.gameId || games[0]?.id || '';
  const selectedGame = games.find((g) => g.id === effectiveGameId);

  const toggleRole = (role: string) => {
    setNeededRoles((prev) =>
      prev.includes(role) ? prev.filter((r) => r !== role) : [...prev, role],
    );
  };

  const handleAddCustomRole = () => {
    const cleaned = customRoleInput.trim();
    if (!cleaned) return;
    if (!neededRoles.includes(cleaned)) {
      setNeededRoles((prev) => [...prev, cleaned]);
    }
    setCustomRoleInput('');
  };

  const toggleTag = (id: string) => {
    setSelectedTagIds((prev) => {
      if (prev.includes(id)) return prev.filter((t) => t !== id);
      if (prev.length >= 3) {
        toast.info('Chọn tối đa 3 thẻ mô tả');
        return prev;
      }
      return [...prev, id];
    });
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!effectiveGameId || !title.trim() || !description.trim()) {
      toast.error('Vui lòng nhập đầy đủ Tựa game, Tiêu đề và Mô tả');
      return;
    }

    const contacts: Array<{ type: ContactMethodType; value: string }> = [];
    if (discordContact.trim()) {
      contacts.push({ type: 'DISCORD', value: discordContact.trim() });
    }
    if (ingameContact.trim()) {
      contacts.push({ type: 'INGAME', value: ingameContact.trim() });
    }

    setSubmitting(true);
    try {
      const payload = {
        gameId: effectiveGameId,
        title: title.trim(),
        description: description.trim(),
        targetRank: editingZone ? targetRank : targetRank || undefined,
        neededRoles,
        requiredPlayers,
        tagIds: selectedTagIds,
        autoApprove,
        contacts,
        contactInfo:
          ingameContact.trim() || discordContact.trim() || undefined,
      };

      if (editingZone) {
        await apiClient.patch(`/zones/${editingZone.id}`, payload);
        toast.success('Đã cập nhật thông tin Zone');
        void queryClient.invalidateQueries({
          queryKey: ['zone', editingZone.id],
        });
      } else {
        await apiClient.post('/zones', payload);
        toast.success('Đã tạo Zone mới!');
      }

      void queryClient.invalidateQueries({ queryKey: ['zones'] });
      closeCreateZone();
    } catch {
      // handled by interceptor
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[80] bg-black/75 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={closeCreateZone}
    >
      <div
        className="w-full max-w-2xl max-h-[90vh] bg-tz-card border border-tz-border-strong rounded-2xl shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="relative h-24 bg-tz-elevated border-b border-tz-border shrink-0">
          {selectedGame?.bannerUrl && (
            <img
              src={selectedGame.bannerUrl}
              alt={selectedGame.name}
              className="w-full h-full object-cover opacity-35"
            />
          )}
          <div className="absolute inset-0 bg-gradient-to-r from-tz-card via-tz-card/85 to-transparent" />
          <div className="absolute inset-0 px-6 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-blue-600/20 border border-blue-500/40 flex items-center justify-center">
                {selectedGame?.iconUrl ? (
                  <img
                    src={selectedGame.iconUrl}
                    alt={selectedGame.name}
                    className="w-7 h-7 rounded-md object-cover"
                  />
                ) : (
                  <Gamepad2 className="w-5 h-5 text-blue-400" />
                )}
              </div>
              <div>
                <h2 className="text-base font-bold text-white">
                  {editingZone ? 'Chỉnh sửa Zone' : 'Tạo Zone tìm đồng đội'}
                </h2>
                <p className="text-xs text-slate-400">
                  {editingZone
                    ? 'Cập nhật tiêu chí đội hình'
                    : 'Tối đa 4 Zone đang hoạt động cùng lúc'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={closeCreateZone}
              className="p-1.5 rounded-lg bg-black/30 text-slate-300 hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <form
          onSubmit={handleSubmit}
          className="p-6 space-y-4 overflow-y-auto flex-1"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Tựa game *
              </label>
              <SelectDropdown
                value={effectiveGameId}
                disabled={Boolean(editingZone)}
                onChange={(val) => {
                  setGameId(val);
                  setTargetRank('');
                  setNeededRoles([]);
                }}
                options={games.map((g) => ({
                  value: g.id,
                  label: g.name,
                  iconUrl: g.iconUrl,
                }))}
                placeholder="Chọn tựa game"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Số đồng đội cần tuyển thêm (Tổng {requiredPlayers + 1} người)
              </label>
              <SelectDropdown
                value={String(requiredPlayers)}
                onChange={(val) => setRequiredPlayers(Number(val))}
                options={[1, 2, 3, 4, 5, 6, 7, 8, 9, 11, 15, 19].map((num) => ({
                  value: String(num),
                  label: `Tuyển thêm ${num} (Team ${num + 1} người)`,
                }))}
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Tiêu đề Zone *
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="VD: Stack 5 Leo Siêu Việt — Server Singapore tối nay"
              className="w-full px-3.5 py-2.5 rounded-xl bg-tz-input border border-tz-border-strong text-sm text-white focus:border-tz-accent focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Mô tả chi tiết *
            </label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Nêu rõ yêu cầu phong cách chơi, khung giờ đánh, mục tiêu..."
              className="w-full px-3.5 py-2.5 rounded-xl bg-tz-input border border-tz-border-strong text-sm text-white focus:border-tz-accent focus:outline-none resize-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Rank mục tiêu
              </label>
              <input
                type="text"
                value={targetRank}
                onChange={(e) => setTargetRank(e.target.value)}
                maxLength={60}
                placeholder="VD: Kim Cương, Tinh Anh (trống = tự do)"
                className="w-full px-3.5 py-2.5 rounded-xl bg-tz-input border border-tz-border-strong text-xs text-white placeholder:text-slate-500 focus:border-tz-accent focus:outline-none"
              />
              {(selectedGame?.availableRanks ?? []).length > 0 && (
                <div className="flex flex-wrap gap-1.5 mt-2">
                  {selectedGame!.availableRanks.map((rk) => (
                    <button
                      key={rk}
                      type="button"
                      onClick={() => setTargetRank(rk)}
                      className={`px-2 py-0.5 rounded-md text-[11px] border cursor-pointer ${
                        targetRank === rk
                          ? 'bg-tz-accent-soft border-tz-accent text-white'
                          : 'bg-tz-elevated border-tz-border text-slate-300 hover:text-white'
                      }`}
                    >
                      {rk}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="flex items-end pb-1">
              <label className="flex items-center gap-2.5 cursor-pointer select-none p-2.5 rounded-xl bg-tz-input border border-tz-border w-full">
                <input
                  type="checkbox"
                  checked={autoApprove}
                  onChange={(e) => setAutoApprove(e.target.checked)}
                  className="w-4 h-4 accent-blue-600 rounded"
                />
                <div>
                  <div className="text-xs font-semibold text-white">
                    Tự động duyệt vào phòng
                  </div>
                  <div className="text-[11px] text-slate-400">
                    Bỏ qua bước chờ chủ phòng xác nhận
                  </div>
                </div>
              </label>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Vị trí (Role) đang cần
            </label>
            <div className="flex gap-2 mb-2">
              <input
                type="text"
                value={customRoleInput}
                onChange={(e) => setCustomRoleInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddCustomRole();
                  }
                }}
                placeholder="Nhập vị trí (VD: Rừng, Support, Duelist...)"
                className="flex-1 px-3.5 py-2 rounded-xl bg-tz-input border border-tz-border-strong text-xs text-white placeholder:text-slate-500 focus:border-tz-accent focus:outline-none"
              />
              <button
                type="button"
                onClick={handleAddCustomRole}
                className="px-3 py-2 rounded-xl bg-tz-elevated hover:bg-tz-active border border-tz-border text-xs font-semibold text-white cursor-pointer shrink-0"
              >
                + Thêm
              </button>
            </div>

            {neededRoles.length > 0 && (
              <div className="flex flex-wrap gap-1.5 mb-2">
                {neededRoles.map((role) => (
                  <button
                    key={role}
                    type="button"
                    onClick={() => toggleRole(role)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium bg-tz-accent-soft border border-tz-accent text-white cursor-pointer"
                    title="Bấm để bỏ"
                  >
                    <span>{role}</span>
                    <X className="w-3 h-3" />
                  </button>
                ))}
              </div>
            )}

            {(selectedGame?.availableRoles ?? []).length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {selectedGame!.availableRoles
                  .filter((role) => !neededRoles.includes(role))
                  .map((role) => (
                    <button
                      key={role}
                      type="button"
                      onClick={() => toggleRole(role)}
                      className="px-2.5 py-1 rounded-lg text-[11px] border bg-tz-input border-tz-border text-slate-300 hover:text-white cursor-pointer"
                    >
                      + {role}
                    </button>
                  ))}
              </div>
            )}
          </div>

          {tags.length > 0 && (
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Thẻ phong cách (tối đa 3)
              </label>
              <div className="flex flex-wrap gap-2">
                {tags.map((tag) => {
                  const active = selectedTagIds.includes(tag.id);
                  return (
                    <button
                      key={tag.id}
                      type="button"
                      onClick={() => toggleTag(tag.id)}
                      className={`px-2.5 py-1 rounded-lg text-xs border transition-colors cursor-pointer ${
                        active
                          ? 'bg-violet-600/25 border-violet-500 text-violet-200'
                          : 'bg-tz-input border-tz-border text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      #{tag.name}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Discord / Link phòng thoại (tùy chọn)
              </label>
              <input
                type="text"
                value={discordContact}
                onChange={(e) => setDiscordContact(e.target.value)}
                placeholder="VD: discord.gg/teamzone hoặc user#1234"
                className="w-full px-3.5 py-2 rounded-xl bg-tz-input border border-tz-border-strong text-xs text-white focus:border-tz-accent focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                In-game ID / Riot ID (tùy chọn)
              </label>
              <input
                type="text"
                value={ingameContact}
                onChange={(e) => setIngameContact(e.target.value)}
                placeholder="VD: MinhKhoi#VN24"
                className="w-full px-3.5 py-2 rounded-xl bg-tz-input border border-tz-border-strong text-xs text-white focus:border-tz-accent focus:outline-none"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2.5 pt-3 border-t border-tz-border">
            <button
              type="button"
              onClick={closeCreateZone}
              className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-200 cursor-pointer"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2.5 rounded-xl bg-tz-accent hover:bg-tz-accent-hover disabled:opacity-50 text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              {submitting
                ? 'Đang lưu...'
                : editingZone
                  ? 'Lưu thay đổi'
                  : 'Đăng Zone ngay'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
