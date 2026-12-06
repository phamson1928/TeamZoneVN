import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { CheckCircle2, KeyRound, Lock } from 'lucide-react';
import { toast } from 'sonner';
import teamzoneLogo from '@/assets/logo.png';
import { apiClient } from '@/lib/api';

export function ResetPasswordPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const [token, setToken] = useState(searchParams.get('token') || '');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!token.trim()) {
      toast.error('Thiếu mã xác thực (token)');
      return;
    }
    if (newPassword.length < 6) {
      toast.error('Mật khẩu mới cần ít nhất 6 ký tự');
      return;
    }
    if (newPassword !== confirmPassword) {
      toast.error('Mật khẩu xác nhận không khớp');
      return;
    }

    setLoading(true);
    try {
      await apiClient.post('/auth/reset-password', {
        token: token.trim(),
        newPassword,
      });
      toast.success('Đặt lại mật khẩu thành công! Hãy đăng nhập lại.');
      navigate('/login', { replace: true });
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string | string[] } } })
          ?.response?.data?.message || 'Đặt lại mật khẩu thất bại';
      toast.error(Array.isArray(msg) ? msg[0] : msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-tz-app flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-tz-card/95 border border-tz-border rounded-3xl p-7 md:p-8 shadow-2xl">
        <div className="flex items-center gap-3 mb-6">
          <img
            src={teamzoneLogo}
            alt="TeamZoneVN Logo"
            className="w-11 h-11 rounded-2xl object-contain shrink-0"
          />
          <div>
            <h1 className="font-heading text-xl text-white">Đặt lại mật khẩu</h1>
            <p className="text-xs text-slate-400">
              Nhập mật khẩu mới cho tài khoản
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {!searchParams.get('token') && (
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Mã Token (từ Email)
              </label>
              <div className="relative">
                <KeyRound className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={token}
                  onChange={(e) => setToken(e.target.value)}
                  placeholder="Dán token tại đây..."
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-tz-input border border-tz-border focus:border-tz-accent focus:outline-none text-sm text-white"
                />
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Mật khẩu mới
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Tối thiểu 6 ký tự"
                className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-tz-input border border-tz-border focus:border-tz-accent focus:outline-none text-sm text-white"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Xác nhận mật khẩu mới
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Nhập lại mật khẩu mới"
                className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-tz-input border border-tz-border focus:border-tz-accent focus:outline-none text-sm text-white"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 rounded-xl bg-tz-accent hover:bg-tz-accent-hover disabled:opacity-50 text-white text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer"
          >
            <CheckCircle2 className="w-4 h-4" />
            {loading ? 'Đang cập nhật...' : 'Xác nhận đổi mật khẩu'}
          </button>

          <div className="text-center pt-2 text-xs text-slate-400">
            <Link to="/login" className="text-blue-400 hover:text-blue-300">
              Quay lại đăng nhập
            </Link>
          </div>
        </form>
      </div>
    </div>
  );
}
