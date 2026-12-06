import { useState, type FormEvent } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Award, Check, X } from 'lucide-react';
import { toast } from 'sonner';
import { apiClient } from '@/lib/api';
import { REPUTATION_TAG_META, REPUTATION_TAGS } from '@/lib/constants';
import { UserAvatar } from '@/components/common/UserAvatar';
import type { ReputationTag } from '@/types';

interface ReviewTeammateModalProps {
  open: boolean;
  onClose: () => void;
  groupId: string;
  targetUser: {
    id: string;
    username: string;
    avatarUrl: string | null;
  } | null;
}

export function ReviewTeammateModal({
  open,
  onClose,
  groupId,
  targetUser,
}: ReviewTeammateModalProps) {
  const [selectedTags, setSelectedTags] = useState<ReputationTag[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const queryClient = useQueryClient();

  if (!open || !targetUser) return null;

  const toggleTag = (tag: ReputationTag) => {
    setSelectedTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag],
    );
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (selectedTags.length === 0) {
      toast.error('Hãy chọn ít nhất 1 thẻ đánh giá uy tín');
      return;
    }

    setSubmitting(true);
    try {
      await apiClient.post(`/groups/${groupId}/reviews`, {
        targetUserId: targetUser.id,
        tags: selectedTags,
      });
      toast.success(`Đã đánh giá uy tín cho ${targetUser.username}!`);
      void queryClient.invalidateQueries({
        queryKey: ['group', groupId, 'my-reviews'],
      });
      void queryClient.invalidateQueries({
        queryKey: ['user-reputation', targetUser.id],
      });
      void queryClient.invalidateQueries({ queryKey: ['leaderboard'] });
      setSelectedTags([]);
      onClose();
    } catch {
      // handled by interceptor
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
        className="w-full max-w-md bg-tz-card border border-tz-border-strong rounded-2xl overflow-hidden shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-tz-border bg-tz-elevated flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Award className="w-5 h-5 text-amber-400" />
            <h3 className="text-sm font-bold text-white">
              Đánh giá đồng đội sau trận
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-700 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div className="flex items-center gap-3 p-3 rounded-xl bg-tz-input border border-tz-border">
            <UserAvatar
              userId={targetUser.id}
              username={targetUser.username}
              avatarUrl={targetUser.avatarUrl}
              size="md"
              showStatus
            />
            <div>
              <div className="text-sm font-bold text-white">
                {targetUser.username}
              </div>
              <div className="text-xs text-slate-400">
                Chọn 1 hoặc nhiều tiêu chí phù hợp (chỉ đánh giá 1 lần / Group)
              </div>
            </div>
          </div>

          <div className="space-y-2">
            {REPUTATION_TAGS.map((tag) => {
              const meta = REPUTATION_TAG_META[tag];
              const active = selectedTags.includes(tag);
              return (
                <button
                  key={tag}
                  type="button"
                  onClick={() => toggleTag(tag)}
                  className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl border text-xs font-medium transition-colors cursor-pointer ${
                    active
                      ? `${meta.bg} ${meta.color}`
                      : 'bg-tz-input border-tz-border text-slate-300 hover:border-slate-600'
                  }`}
                >
                  <span>{meta.label}</span>
                  {active && <Check className="w-4 h-4" />}
                </button>
              );
            })}
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs text-slate-200 cursor-pointer"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={submitting || selectedTags.length === 0}
              className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-slate-950 text-xs font-bold cursor-pointer"
            >
              {submitting ? 'Đang gửi...' : 'Gửi đánh giá'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
