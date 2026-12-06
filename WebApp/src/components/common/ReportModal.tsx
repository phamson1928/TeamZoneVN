import { useState, type FormEvent } from 'react';
import { Flag, X } from 'lucide-react';
import { toast } from 'sonner';
import { apiClient } from '@/lib/api';
import { SelectDropdown } from '@/components/common/SelectDropdown';
import type { ReportTargetType } from '@/types';

interface ReportModalProps {
  open: boolean;
  onClose: () => void;
  targetType: ReportTargetType;
  targetId: string;
  targetLabel?: string;
}

export function ReportModal({
  open,
  onClose,
  targetType,
  targetId,
  targetLabel,
}: ReportModalProps) {
  const [reason, setReason] = useState('');
  const [severity, setSeverity] = useState<'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL'>(
    'MEDIUM',
  );
  const [submitting, setSubmitting] = useState(false);

  if (!open) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const cleaned = reason.trim();
    if (cleaned.length < 10) {
      toast.error('Lý do báo cáo cần ít nhất 10 ký tự');
      return;
    }
    setSubmitting(true);
    try {
      await apiClient.post('/reports', {
        targetType,
        targetId,
        reason: cleaned,
        severity,
      });
      toast.success('Đã gửi báo cáo tới quản trị viên');
      setReason('');
      onClose();
    } catch {
      // handled by interceptor
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[90] bg-black/75 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md bg-tz-card border border-tz-border-strong rounded-2xl p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-rose-500/15 border border-rose-500/30 flex items-center justify-center">
              <Flag className="w-4 h-4 text-rose-400" />
            </div>
            <div>
              <h3 className="text-base font-semibold text-white">
                Báo cáo vi phạm
              </h3>
              {targetLabel && (
                <p className="text-xs text-slate-400 truncate max-w-[240px]">
                  {targetLabel}
                </p>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Mức độ nghiêm trọng
            </label>
            <SelectDropdown
              value={severity}
              onChange={(val) =>
                setSeverity(val as 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL')
              }
              options={[
                { value: 'LOW', label: 'Thấp (Spam nhẹ)' },
                { value: 'MEDIUM', label: 'Trung bình (Sai thông tin / Toxic)' },
                { value: 'HIGH', label: 'Cao (Quấy rối / Phá game)' },
                {
                  value: 'CRITICAL',
                  label: 'Nghiêm trọng (Lừa đảo / Gian lận)',
                },
              ]}
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Mô tả chi tiết lý do (tối thiểu 10 ký tự)
            </label>
            <textarea
              rows={4}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Mô tả hành vi vi phạm để Admin kiểm tra..."
              className="w-full px-3 py-2.5 rounded-xl bg-tz-input border border-tz-border-strong text-sm text-white placeholder:text-slate-500 focus:border-tz-accent focus:outline-none resize-none"
            />
          </div>

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-sm text-slate-200 cursor-pointer"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 disabled:opacity-50 text-sm font-semibold text-white cursor-pointer"
            >
              {submitting ? 'Đang gửi...' : 'Gửi báo cáo'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
