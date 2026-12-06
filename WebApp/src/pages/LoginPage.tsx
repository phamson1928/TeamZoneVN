import { useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowRight, Lock, Mail, Smartphone, Sparkles } from 'lucide-react';
import { toast } from 'sonner';
import teamzoneLogo from '@/assets/logo.png';
import { apiClient } from '@/lib/api';
import { MOBILE_DOWNLOAD_URL } from '@/lib/links';
import { useAuthStore } from '@/store/useAuthStore';
import { GoogleSignInButton } from '@/components/auth/GoogleSignInButton';
import { ThemeSwitcher } from '@/components/common/ThemeSwitcher';
import type { AuthTokens, User } from '@/types';

interface LoginResponse {
  user: User;
  tokens: AuthTokens;
}

export function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const setAuth = useAuthStore((s) => s.setAuth);
  const navigate = useNavigate();
  const location = useLocation();
  const from =
    (location.state as { from?: { pathname: string } } | null)?.from?.pathname ||
    '/';

  const loginWithCredentials = async (
    loginEmail: string,
    loginPass: string,
  ) => {
    setLoading(true);
    try {
      const result = (await apiClient.post('/auth/login', {
        email: loginEmail.trim(),
        password: loginPass,
      })) as unknown as LoginResponse;

      const user =
        result.user ??
        ((await apiClient.get('/users/me', {
          headers: { Authorization: `Bearer ${result.tokens.accessToken}` },
        })) as unknown as User);

      setAuth(user, result.tokens.accessToken, result.tokens.refreshToken);
      toast.success(`Chào mừng ${user.username} trở lại!`);
      navigate(from, { replace: true });
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string | string[] } } })
          ?.response?.data?.message || 'Đăng nhập thất bại';
      toast.error(Array.isArray(msg) ? msg[0] : msg);
    } finally {
      setLoading(false);
    }
  };

  const handleDemoLogin = () => {
    setEmail('test-demo@teamzonevn.com');
    setPassword('User123456');
    void loginWithCredentials('test-demo@teamzonevn.com', 'User123456');
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password) {
      toast.error('Vui lòng nhập đầy đủ email và mật khẩu');
      return;
    }
    await loginWithCredentials(email, password);
  };

  return (
    <div className="min-h-screen bg-tz-app flex items-center justify-center p-4 relative overflow-hidden">
      <div className="absolute top-4 right-4 z-20">
        <ThemeSwitcher />
      </div>
      <div className="absolute -top-32 -left-32 w-96 h-96 bg-blue-600/15 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute -bottom-32 -right-32 w-96 h-96 bg-violet-600/15 rounded-full blur-3xl pointer-events-none" />

      <div className="w-full max-w-md bg-tz-card/95 backdrop-blur-xl border border-tz-border rounded-3xl p-7 md:p-8 shadow-2xl relative z-10">
        <div className="flex items-center gap-3 mb-6">
          <img
            src={teamzoneLogo}
            alt="TeamZoneVN Logo"
            className="w-11 h-11 rounded-2xl object-contain shrink-0"
          />
          <div>
            <h1 className="font-heading text-xl text-white">TeamZoneVN</h1>
            <p className="text-xs text-slate-400">
              Đăng nhập vào Gaming Lobby Hub
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleDemoLogin}
          disabled={loading}
          className="w-full mb-4 flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-amber-500/10 hover:bg-amber-500/15 border border-amber-500/30 text-amber-300 text-xs font-medium transition-colors cursor-pointer"
        >
          <Sparkles className="w-4 h-4" />
          Đăng nhập nhanh tài khoản Demo (HR / Test)
        </button>

        <GoogleSignInButton redirectTo={from} />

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
              Email
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="gamer@teamzonevn.com"
                className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-tz-input border border-tz-border focus:border-tz-accent focus:outline-none text-sm text-white placeholder:text-slate-600 transition-colors"
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-medium text-slate-300">
                Mật khẩu
              </label>
              <Link
                to="/forgot-password"
                className="text-xs text-blue-400 hover:text-blue-300"
              >
                Quên mật khẩu?
              </Link>
            </div>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-tz-input border border-tz-border focus:border-tz-accent focus:outline-none text-sm text-white placeholder:text-slate-600 transition-colors"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 rounded-xl bg-gradient-to-r from-tz-accent to-tz-accent-secondary hover:opacity-90 disabled:opacity-50 text-white text-sm font-semibold flex items-center justify-center gap-2 shadow-lg shadow-blue-600/20 transition-all cursor-pointer"
          >
            {loading ? 'Đang đăng nhập...' : 'Đăng nhập'}
            {!loading && <ArrowRight className="w-4 h-4" />}
          </button>
        </form>

        <div className="mt-6 pt-5 border-t border-tz-border flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
          <span>
            Chưa có tài khoản?{' '}
            <Link
              to="/register"
              className="text-blue-400 hover:text-blue-300 font-medium"
            >
              Đăng ký ngay
            </Link>
          </span>
          <div className="flex items-center gap-3">
            <a
              href={MOBILE_DOWNLOAD_URL}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-blue-400 hover:text-blue-300"
            >
              <Smartphone className="w-3.5 h-3.5" />
              Tải App Mobile
            </a>
            <Link to="/" className="text-slate-400 hover:text-slate-200">
              Xem sảnh Zone
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
