import axios, { AxiosError, type InternalAxiosRequestConfig } from 'axios';
import { toast } from 'sonner';
import { useAuthStore } from '@/store/useAuthStore';

export const API_BASE_URL =
  import.meta.env.VITE_API_URL?.trim().replace(/\/$/, '') ||
  'https://47-131-72-190.sslip.io';

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 20_000,
  headers: {
    'Content-Type': 'application/json',
  },
});

interface RetryableRequestConfig extends InternalAxiosRequestConfig {
  _retry?: boolean;
}

let refreshPromise: Promise<string | null> | null = null;

async function refreshAccessToken(): Promise<string | null> {
  const { refreshToken, setTokens, logout } = useAuthStore.getState();
  if (!refreshToken) {
    logout();
    return null;
  }

  try {
    const response = await axios.post(
      `${API_BASE_URL}/auth/refresh`,
      { refreshToken },
      { timeout: 15_000 },
    );
    const payload = response.data?.data ?? response.data;
    const nextAccess = payload?.accessToken as string | undefined;
    const nextRefresh = payload?.refreshToken as string | undefined;

    if (!nextAccess || !nextRefresh) {
      logout();
      return null;
    }

    setTokens(nextAccess, nextRefresh);
    return nextAccess;
  } catch {
    logout();
    return null;
  }
}

apiClient.interceptors.request.use((config) => {
  const token = useAuthStore.getState().accessToken;
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

apiClient.interceptors.response.use(
  (response) => {
    if (
      response.data &&
      typeof response.data === 'object' &&
      response.data.success === true &&
      response.data.data !== undefined
    ) {
      return response.data.data;
    }
    return response.data;
  },
  async (error: AxiosError<{ message?: string | string[] }>) => {
    const originalRequest = error.config as RetryableRequestConfig | undefined;
    const status = error.response?.status;

    if (
      status === 401 &&
      originalRequest &&
      !originalRequest._retry &&
      !originalRequest.url?.includes('/auth/login') &&
      !originalRequest.url?.includes('/auth/register') &&
      !originalRequest.url?.includes('/auth/refresh')
    ) {
      originalRequest._retry = true;
      if (!refreshPromise) {
        refreshPromise = refreshAccessToken().finally(() => {
          refreshPromise = null;
        });
      }

      const nextToken = await refreshPromise;
      if (nextToken) {
        originalRequest.headers.Authorization = `Bearer ${nextToken}`;
        return apiClient(originalRequest);
      }
      // RouteGuards handles smooth SPA transition to /login without page reload
      return Promise.reject(error);
    }

    const rawMessage = error.response?.data?.message;
    if (!originalRequest?.url?.includes('/auth/')) {
      const resolved = Array.isArray(rawMessage) ? rawMessage[0] : rawMessage;
      const isServerOrDb =
        (status !== undefined && status >= 500) ||
        (typeof resolved === 'string' &&
          (resolved.includes('prisma.') ||
            resolved.includes("Can't reach database server")));

      const displayMessage = isServerOrDb
        ? 'Máy chủ hoặc cơ sở dữ liệu đang tạm gián đoạn, vui lòng thử lại sau.'
        : resolved;

      if (displayMessage) {
        toast.error(displayMessage, {
          id: isServerOrDb ? 'server-unavailable' : displayMessage,
        });
      }
    }

    return Promise.reject(error);
  },
);
