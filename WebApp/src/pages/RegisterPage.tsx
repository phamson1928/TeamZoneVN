import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Lock,
  Mail,
  User as UserIcon,
} from 'lucide-react';
import { toast } from 'sonner';
import teamzoneLogo from '@/assets/logo.png';
import { apiClient } from '@/lib/api';
import { useAuthStore } from '@/store/useAuthStore';
import { GoogleSignInButton } from '@/components/auth/GoogleSignInButton';
import { ThemeSwitcher } from '@/components/common/ThemeSwitcher';
import type { AuthTokens, User } from '@/types';

interface RegisterResponse {
  user: User;
  tokens: AuthTokens;
}

export function RegisterPage() {
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const setAuth = useAuthStore((s) => s.setAuth);
  const navigate = useNavigate();

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!username.trim() || !email.trim() || !password) {
      toast.error('Vui lòng điền đầy đủ thông tin');
      return;
    }
    if (password.length < 6) {
      toast.error('Mật khẩu cần tối thiểu 6 ký tự');
      return;
    }
    if (password !== confirmPassword) {
      toast.error('Mật khẩu xác nhận không khớp');
      return;
    }

    setLoading(true);
    try {
      const result = (await apiClient.post('/auth/register', {
        username: username.trim(),
        email: email.trim(),
        password,
      })) as unknown as RegisterResponse;

      const user =
        result.user ??
        ((await apiClient.get('/users/me', {
          headers: { Authorization: `Bearer ${result.tokens.accessToken}` },
        })) as unknown as User);

      setAuth(user, result.tokens.accessToken, result.tokens.refreshToken);
      toast.success('Đăng ký thành công!');
      navigate('/', { replace: true });
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string | string[] } } })
          ?.response?.data?.message || 'Đăng ký thất bại';
      toast.error(Array.isArray(msg) ? msg[0] : msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-tz-app flex items-center justify-center p-4 relative overflow-hidden">
      <div className="absolute top-4 right-4 z-20">
        <ThemeSwitcher />
      </div>
      <div className="absolute -top-32 -right-32 w-96 h-96 bg-violet-600/15 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute -bottom-32 -left-32 w-96 h-96 bg-blue-600/15 rounded-full blur-3xl pointer-events-none" />

      <div className="w-full max-w-md bg-tz-card/95 backdrop-blur-xl border border-tz-border rounded-3xl p-7 md:p-8 shadow-2xl relative z-10">
        <div className="flex items-center gap-3 mb-6">
          <img
            src={teamzoneLogo}
            alt="TeamZoneVN Logo"
            className="w-11 h-11 rounded-2xl object-contain shrink-0"
          />
          <div>
            <h1 className="font-heading text-xl text-white">Tạo tài khoản</h1>
            <p className="text-xs text-slate-400">
              Tham gia cộng đồng TeamZoneVN
            </p>
          </div>
        </div>

        <GoogleSignInButton redirectTo="/" />

        <div className="my-4 flex items-center gap-3">
          <div className="h-px flex-1 bg-slate-800" />
          <span className="text-[11px] uppercase tracking-wider text-slate-500">
            hoặc Email
          </span>
          <div className="h-px flex-1 bg-slate-800" />
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Tên người chơi (Username)
            </label>
            <div className="relative">
              <UserIcon className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="pro_gamer_vn"
                className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-tz-input border border-tz-border focus:border-tz-accent focus:outline-none text-sm text-white placeholder:text-slate-600"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Email
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="gamer@teamzonevn.com"
                className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-tz-input border border-tz-border focus:border-tz-accent focus:outline-none text-sm text-white placeholder:text-slate-600"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Mật khẩu
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Tối thiểu 6 ký tự"
                className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-tz-input border border-tz-border focus:border-tz-accent focus:outline-none text-sm text-white placeholder:text-slate-600"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Xác nhận mật khẩu
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Nhập lại mật khẩu"
                className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-tz-input border border-tz-border focus:border-tz-accent focus:outline-none text-sm text-white placeholder:text-slate-600"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 rounded-xl bg-gradient-to-r from-tz-accent to-tz-accent-secondary hover:opacity-90 disabled:opacity-50 text-white text-sm font-semibold flex items-center justify-center gap-2 shadow-lg shadow-blue-600/20 cursor-pointer"
          >
            {loading ? 'Đang tạo tài khoản...' : 'Đăng ký'}
            {!loading && <ArrowRight className="w-4 h-4" />}
          </button>
        </form>

        <div className="mt-6 pt-5 border-t border-tz-border text-center text-xs text-slate-400">
          Đã có tài khoản?{' '}
          <Link
            to="/login"
            className="text-blue-400 hover:text-blue-300 font-medium"
          >
            Đăng nhập
          </Link>
        </div>
      </div>
    </div>
  );
}
