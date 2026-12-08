import axios from 'axios';

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:8080/api';

const ACCESS_TOKEN_KEY = 'payledger_access_token';
const REFRESH_TOKEN_KEY = 'payledger_refresh_token';

const PUBLIC_AUTH_PATHS = [
  '/auth/check-username',
  '/auth/register',
  '/auth/verify-email',
  '/auth/resend-verification',
  '/auth/login',
  '/auth/refresh',
  '/auth/forgot-password',
  '/auth/reset-password',
];

export const tokenStorage = {
  getAccessToken: () => localStorage.getItem(ACCESS_TOKEN_KEY),
  getRefreshToken: () => localStorage.getItem(REFRESH_TOKEN_KEY),
  setTokens: (accessToken, refreshToken) => {
    if (accessToken) {
      localStorage.setItem(ACCESS_TOKEN_KEY, accessToken);
    }
    if (refreshToken) {
      localStorage.setItem(REFRESH_TOKEN_KEY, refreshToken);
    }
  },
  clear: () => {
    localStorage.removeItem(ACCESS_TOKEN_KEY);
    localStorage.removeItem(REFRESH_TOKEN_KEY);
  },
};

let onAuthExpired = null;
export function setAuthExpiredHandler(handler) {
  onAuthExpired = handler;
}

export function extractApiError(err, fallback = 'Something went wrong') {
  const data = err?.response?.data;
  if (!data) {
    return err?.message || fallback;
  }
  if (data.errors && typeof data.errors === 'object') {
    const fieldMessages = Object.entries(data.errors)
      .map(([field, msg]) => `${field}: ${msg}`)
      .join(' | ');
    if (fieldMessages) {
      return data.message ? `${data.message} (${fieldMessages})` : fieldMessages;
    }
  }
  return data.message || fallback;
}

const axiosClient = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

const isPublicAuthUrl = (url = '') =>
  PUBLIC_AUTH_PATHS.some((path) => url.includes(path));

axiosClient.interceptors.request.use((config) => {
  if (!isPublicAuthUrl(config.url)) {
    const token = tokenStorage.getAccessToken();
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
  }
  return config;
});

let refreshPromise = null;

axiosClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;
    const status = error.response?.status;

    if (
      status !== 401 ||
      !originalRequest ||
      originalRequest._retry ||
      isPublicAuthUrl(originalRequest.url)
    ) {
      return Promise.reject(error);
    }

    const refreshToken = tokenStorage.getRefreshToken();
    if (!refreshToken) {
      tokenStorage.clear();
      if (onAuthExpired) onAuthExpired();
      return Promise.reject(error);
    }

    originalRequest._retry = true;

    try {
      if (!refreshPromise) {
        refreshPromise = axios
          .post(`${API_BASE_URL}/auth/refresh`, { refreshToken })
          .then((res) => {
            const payload = res.data?.data;
            if (!payload?.accessToken || !payload?.refreshToken) {
              throw new Error('Invalid refresh response');
            }
            tokenStorage.setTokens(payload.accessToken, payload.refreshToken);
            return payload.accessToken;
          })
          .finally(() => {
            refreshPromise = null;
          });
      }

      const newAccessToken = await refreshPromise;
      originalRequest.headers.Authorization = `Bearer ${newAccessToken}`;
      return axiosClient(originalRequest);
    } catch (refreshErr) {
      tokenStorage.clear();
      if (onAuthExpired) onAuthExpired();
      return Promise.reject(refreshErr);
    }
  }
);

export default axiosClient;
