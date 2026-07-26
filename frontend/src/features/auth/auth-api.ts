import axios, { AxiosError, type InternalAxiosRequestConfig } from "axios";

import type { AuthResponse, AuthUser, LoginInput } from "./auth.types";

interface RetryableRequestConfig extends InternalAxiosRequestConfig {
  _retry?: boolean;
}

interface ApiErrorBody {
  message?: string | string[];
}

const AUTH_ENDPOINTS_WITHOUT_REFRESH = [
  "/auth/login",
  "/auth/logout",
  "/auth/refresh-token",
  "/auth/register",
];

export const apiClient = axios.create({
  baseURL: "/api",
  timeout: 10_000,
  withCredentials: true,
});

const refreshClient = axios.create({
  baseURL: "/api",
  timeout: 10_000,
  withCredentials: true,
});

let refreshTokenRequest: Promise<AuthResponse> | null = null;

apiClient.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const request = error.config as RetryableRequestConfig | undefined;
    const isExcludedEndpoint = AUTH_ENDPOINTS_WITHOUT_REFRESH.some((endpoint) =>
      request?.url?.includes(endpoint),
    );

    if (
      error.response?.status !== 401 ||
      !request ||
      request._retry ||
      isExcludedEndpoint
    ) {
      throw error;
    }

    request._retry = true;
    refreshTokenRequest ??= refreshClient
      .post<AuthResponse>("/auth/refresh-token")
      .then((response) => response.data)
      .finally(() => {
        refreshTokenRequest = null;
      });

    await refreshTokenRequest;
    return apiClient.request(request);
  },
);

export async function login(input: LoginInput): Promise<AuthUser> {
  const response = await apiClient.post<AuthResponse>("/auth/login", input);
  return response.data.user;
}

export async function getCurrentUser(): Promise<AuthUser> {
  const response = await apiClient.get<AuthUser>("/auth/me");
  return response.data;
}

export async function logout(): Promise<void> {
  await apiClient.post("/auth/logout");
}

export function getApiErrorMessage(error: unknown): string {
  if (!axios.isAxiosError<ApiErrorBody>(error)) {
    return "Đã xảy ra lỗi. Vui lòng thử lại.";
  }

  const message = error.response?.data?.message;

  if (Array.isArray(message)) {
    return message[0] ?? "Dữ liệu không hợp lệ.";
  }

  if (typeof message === "string") {
    return message;
  }

  if (error.code === AxiosError.ERR_NETWORK) {
    return "Không thể kết nối đến máy chủ.";
  }

  return "Đã xảy ra lỗi. Vui lòng thử lại.";
}
