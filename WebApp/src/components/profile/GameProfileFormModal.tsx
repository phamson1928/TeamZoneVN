import { useState, type ChangeEvent, type FormEvent } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Gamepad2, ImagePlus, Loader2, X } from 'lucide-react';
import { toast } from 'sonner';
import { apiClient } from '@/lib/api';
import { SelectDropdown } from '@/components/common/SelectDropdown';
import type { Game, UserGameProfile } from '@/types';

interface GameProfileFormModalProps {
  open: boolean;
  onClose: () => void;
  editingProfile: UserGameProfile | null;
  existingGameIds: string[];
}

export function GameProfileFormModal({
  open,
  onClose,
  editingProfile,
  existingGameIds,
}: GameProfileFormModalProps) {
  const { data: games = [] } = useQuery<Game[]>({
    queryKey: ['games', 'mobile'],
    queryFn: () =>
      apiClient.get('/games/mobile') as unknown as Promise<Game[]>,
    staleTime: 5 * 60_000,
    enabled: open,
  });

  if (!open) return null;

  return (
    <GameProfileFormBody
      key={editingProfile?.id ?? 'new'}
      onClose={onClose}
      editingProfile={editingProfile}
      existingGameIds={existingGameIds}
      games={games}
    />
  );
}

function GameProfileFormBody({
  onClose,
  editingProfile,
  existingGameIds,
  games,
}: {
  onClose: () => void;
  editingProfile: UserGameProfile | null;
  existingGameIds: string[];
  games: Game[];
}) {
  const queryClient = useQueryClient();
  const availableNewGames = games.filter(
    (g) => !existingGameIds.includes(g.id),
  );

  const [gameId, setGameId] = useState(editingProfile?.gameId ?? '');
  const [ingameName, setIngameName] = useState(
    editingProfile?.ingameName || '',
  );
  const [rank, setRank] = useState(editingProfile?.rank || '');
  const [roles, setRoles] = useState<string[]>(editingProfile?.roles ?? []);
  const [customRoleInput, setCustomRoleInput] = useState('');
  const [proofImageUrl, setProofImageUrl] = useState(
    editingProfile?.proofImageUrl || '',
  );
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const effectiveGameId =
    gameId || editingProfile?.gameId || availableNewGames[0]?.id || '';
  const selectedGame = games.find((g) => g.id === effectiveGameId);

  const toggleRole = (role: string) => {
    setRoles((prev) =>
      prev.includes(role) ? prev.filter((r) => r !== role) : [...prev, role],
    );
  };

  const handleAddCustomRole = () => {
    const cleaned = customRoleInput.trim();
    if (!cleaned) return;
    if (!roles.includes(cleaned)) {
      setRoles((prev) => [...prev, cleaned]);
    }
    setCustomRoleInput('');
  };

  const handleUploadProof = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      toast.error('Ảnh chứng minh tối đa 5MB');
      return;
    }

    const formData = new FormData();
    formData.append('file', file);
    setUploading(true);
    try {
      const res = (await apiClient.post('/files/upload/rank-proof', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })) as unknown as { url: string };
      setProofImageUrl(res.url);
      toast.success('Đã tải ảnh chứng minh Rank lên!');
    } catch {
      // handled
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!effectiveGameId) {
      toast.error('Vui lòng chọn tựa game');
      return;
    }

    setSubmitting(true);
    try {
      if (editingProfile) {
        await apiClient.patch(`/user-game-profiles/${editingProfile.id}`, {
          ingameName: ingameName.trim(),
          rank: rank || '',
          roles,
          proofImageUrl: proofImageUrl.trim(),
        });
        toast.success('Đã cập nhật hồ sơ Game');
      } else {
        await apiClient.post('/user-game-profiles', {
          gameId: effectiveGameId,
          ingameName: ingameName.trim() || undefined,
          rank: rank || undefined,
          roles,
          proofImageUrl: proofImageUrl.trim() || undefined,
        });
        toast.success('Đã thêm hồ sơ Game mới!');
      }

      void queryClient.invalidateQueries({ queryKey: ['my-game-profiles'] });
      void queryClient.invalidateQueries({ queryKey: ['user-game-profiles'] });
      onClose();
    } catch {
      // handled
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[85] bg-black/75 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg bg-tz-card border border-tz-border-strong rounded-2xl overflow-hidden shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="relative h-20 bg-tz-elevated border-b border-tz-border">
          {selectedGame?.bannerUrl && (
            <img
              src={selectedGame.bannerUrl}
              alt={selectedGame.name}
              className="w-full h-full object-cover opacity-35"
            />
          )}
          <div className="absolute inset-0 bg-gradient-to-r from-tz-card via-tz-card/85 to-transparent" />
          <div className="absolute inset-0 px-5 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <Gamepad2 className="w-5 h-5 text-blue-400" />
              <h3 className="text-sm font-bold text-white">
                {editingProfile
                  ? `Cập nhật ${editingProfile.game.name}`
                  : 'Thêm hồ sơ Game'}
              </h3>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-300 hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Tựa game *
            </label>
            <SelectDropdown
              value={effectiveGameId}
              disabled={Boolean(editingProfile)}
              onChange={(val) => {
                setGameId(val);
                setRank('');
                setRoles([]);
              }}
              options={
                editingProfile
                  ? [
                      {
                        value: editingProfile.gameId,
                        label: editingProfile.game.name,
                        iconUrl: editingProfile.game.iconUrl,
                      },
                    ]
                  : availableNewGames.map((g) => ({
                      value: g.id,
                      label: g.name,
                      iconUrl: g.iconUrl,
                    }))
              }
              placeholder="Bạn đã thêm tất cả game hệ thống"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Tên In-game / Riot ID
              </label>
              <input
                type="text"
                value={ingameName}
                onChange={(e) => setIngameName(e.target.value)}
                placeholder="VD: ProGamer#VN1"
                className="w-full px-3 py-2 rounded-xl bg-tz-input border border-tz-border-strong text-xs text-white focus:border-tz-accent focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Rank hiện tại
              </label>
              <input
                type="text"
                value={rank}
                onChange={(e) => setRank(e.target.value)}
                maxLength={60}
                placeholder="VD: Tinh Anh II, Kim Cương, 4500 MMR..."
                className="w-full px-3 py-2 rounded-xl bg-tz-input border border-tz-border-strong text-xs text-white placeholder:text-slate-500 focus:border-tz-accent focus:outline-none"
              />
              {(selectedGame?.availableRanks ?? []).length > 0 && (
                <div className="flex flex-wrap gap-1.5 mt-1.5">
                  {selectedGame!.availableRanks.map((rk) => (
                    <button
                      key={rk}
                      type="button"
                      onClick={() => setRank(rk)}
                      className={`px-2 py-0.5 rounded text-[11px] border cursor-pointer ${
                        rank === rk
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
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Vị trí sở trường (Role)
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
                placeholder="Nhập vị trí (VD: Xạ Thủ, Rừng, Support...)"
                className="flex-1 px-3 py-2 rounded-xl bg-tz-input border border-tz-border-strong text-xs text-white placeholder:text-slate-500 focus:border-tz-accent focus:outline-none"
              />
              <button
                type="button"
                onClick={handleAddCustomRole}
                className="px-3 py-2 rounded-xl bg-tz-elevated hover:bg-tz-active border border-tz-border text-xs font-semibold text-white cursor-pointer shrink-0"
              >
                + Thêm
              </button>
            </div>

            {roles.length > 0 && (
              <div className="flex flex-wrap gap-1.5 mb-2">
                {roles.map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => toggleRole(r)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs bg-tz-accent-soft border border-tz-accent text-white cursor-pointer"
                    title="Bấm để bỏ"
                  >
                    <span>{r}</span>
                    <X className="w-3 h-3" />
                  </button>
                ))}
              </div>
            )}

            {(selectedGame?.availableRoles ?? []).length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {selectedGame!.availableRoles
                  .filter((r) => !roles.includes(r))
                  .map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => toggleRole(r)}
                      className="px-2.5 py-1 rounded-lg text-[11px] border bg-tz-input border-tz-border text-slate-300 hover:text-white cursor-pointer"
                    >
                      + {r}
                    </button>
                  ))}
              </div>
            )}
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Ảnh chụp hồ sơ chứng minh Rank (Tự do công khai cho đồng đội xem)
            </label>
            <div className="flex flex-col gap-2">
              <label className="flex items-center justify-center gap-2 p-4 rounded-xl border border-dashed border-tz-border-strong bg-tz-input hover:border-blue-500/60 cursor-pointer transition-colors">
                {uploading ? (
                  <Loader2 className="w-4 h-4 text-blue-400 animate-spin" />
                ) : (
                  <ImagePlus className="w-4 h-4 text-blue-400" />
                )}
                <span className="text-xs text-slate-300">
                  {uploading
                    ? 'Đang tải ảnh lên...'
                    : 'Chọn ảnh chụp màn hình Rank (tối đa 5MB)'}
                </span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleUploadProof}
                  className="hidden"
                />
              </label>

              {proofImageUrl && (
                <div className="relative rounded-xl overflow-hidden border border-tz-border bg-black/40 h-32">
                  <img
                    src={proofImageUrl}
                    alt="Rank proof"
                    className="w-full h-full object-contain"
                  />
                  <button
                    type="button"
                    onClick={() => setProofImageUrl('')}
                    className="absolute top-2 right-2 p-1 rounded-lg bg-black/70 text-rose-300 hover:text-white cursor-pointer"
                    title="Gỡ ảnh"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-tz-border">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs text-slate-200 cursor-pointer"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={submitting || uploading || !effectiveGameId}
              className="px-4 py-2 rounded-xl bg-tz-accent hover:bg-tz-accent-hover disabled:opacity-50 text-xs font-semibold text-white cursor-pointer"
            >
              {submitting ? 'Đang lưu...' : 'Lưu hồ sơ Game'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
