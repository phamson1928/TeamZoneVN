import { useState } from 'react';
import { GoogleLogin } from '@react-oauth/google';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { apiClient } from '@/lib/api';
import { useAuthStore } from '@/store/useAuthStore';
import type { AuthTokens, User } from '@/types';

interface GoogleAuthResponse {
  user: User;
  tokens: AuthTokens;
}

interface GoogleSignInButtonProps {
  redirectTo?: string;
}

export function GoogleSignInButton({
  redirectTo = '/',
}: GoogleSignInButtonProps) {
  const [loading, setLoading] = useState(false);
  const setAuth = useAuthStore((s) => s.setAuth);
  const navigate = useNavigate();

  const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID?.trim();
  if (!clientId || clientId === 'unconfigured-client-id') {
    return null;
  }

  const handleSuccess = async (credential?: string) => {
    if (!credential) {
      toast.error('Không nhận được token xác thực từ Google');
      return;
    }
    setLoading(true);
    try {
      const result = (await apiClient.post('/auth/google', {
        idToken: credential,
      })) as unknown as GoogleAuthResponse;

      const user =
        result.user ??
        ((await apiClient.get('/users/me', {
          headers: { Authorization: `Bearer ${result.tokens.accessToken}` },
        })) as unknown as User);

      setAuth(user, result.tokens.accessToken, result.tokens.refreshToken);
      toast.success(`Chào mừng ${user.username}!`);
      navigate(redirectTo, { replace: true });
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string | string[] } } })
          ?.response?.data?.message || 'Đăng nhập Google thất bại';
      toast.error(Array.isArray(msg) ? msg[0] : msg);
    } finally {
      setLoading(false);
    }
  };

  const buttonWidth =
    typeof window !== 'undefined'
      ? String(Math.min(360, Math.max(250, window.innerWidth - 96)))
      : '360';

  return (
    <div className="w-full flex flex-col items-center">
      {/* colorScheme='light' khớp với iframe Google GIS để tránh trình duyệt tô nền trắng */}
      <div
        style={{ colorScheme: 'light' }}
        className={`w-fit max-w-full flex justify-center rounded-xl overflow-hidden border border-tz-border bg-[#131314] ${
          loading ? 'opacity-60 pointer-events-none' : ''
        }`}
      >
        <GoogleLogin
          onSuccess={(res) => {
            void handleSuccess(res.credential);
          }}
          onError={() => toast.error('Đăng nhập Google bị hủy hoặc gặp lỗi')}
          theme="filled_black"
          shape="rectangular"
          size="large"
          text="continue_with"
          width={buttonWidth}
        />
      </div>
    </div>
  );
}
