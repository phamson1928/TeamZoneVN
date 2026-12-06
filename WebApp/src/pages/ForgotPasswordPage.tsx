import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Mail, Send } from 'lucide-react';
import { toast } from 'sonner';
import teamzoneLogo from '@/assets/logo.png';
import { apiClient } from '@/lib/api';

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!email.trim()) {
      toast.error('Vui lòng nhập email đã đăng ký');
      return;
    }
    setLoading(true);
    try {
      await apiClient.post('/auth/forgot-password', { email: email.trim() });
      setSent(true);
      toast.success('Đã gửi hướng dẫn đặt lại mật khẩu qua email!');
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string | string[] } } })
          ?.response?.data?.message || 'Không thể gửi yêu cầu đặt lại mật khẩu';
      toast.error(Array.isArray(msg) ? msg[0] : msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-tz-app flex items-center justify-center p-4 relative overflow-hidden">
      <div className="w-full max-w-md bg-tz-card/95 border border-tz-border rounded-3xl p-7 md:p-8 shadow-2xl">
        <div className="flex items-center gap-3 mb-6">
          <img
            src={teamzoneLogo}
            alt="TeamZoneVN Logo"
            className="w-11 h-11 rounded-2xl object-contain shrink-0"
          />
          <div>
            <h1 className="font-heading text-xl text-white">Quên mật khẩu</h1>
            <p className="text-xs text-slate-400">
              Nhận liên kết khôi phục qua Email
            </p>
          </div>
        </div>

        {sent ? (
          <div className="p-5 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-sm text-emerald-200 space-y-3">
            <p>
              Nếu email <strong>{email}</strong> tồn tại trên hệ thống, liên kết
              đặt lại mật khẩu đã được gửi vào hộp thư của bạn.
            </p>
            <Link
              to="/login"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-400 hover:text-blue-300"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Quay lại đăng nhập
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Email tài khoản
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="gamer@teamzonevn.com"
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-tz-input border border-tz-border focus:border-tz-accent focus:outline-none text-sm text-white"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 rounded-xl bg-tz-accent hover:bg-tz-accent-hover disabled:opacity-50 text-white text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer"
            >
              <Send className="w-4 h-4" />
              {loading ? 'Đang gửi...' : 'Gửi liên kết đặt lại'}
            </button>

            <div className="text-center pt-2">
              <Link
                to="/login"
                className="inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-slate-200"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Quay lại đăng nhập
              </Link>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
