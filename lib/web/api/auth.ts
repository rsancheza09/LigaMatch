import { apiRequest } from './client';

export type AuthUser = {
  id: string;
  email: string;
  name?: string;
  plan?: 'free' | 'pro' | 'fullPro';
  isSuperAdmin?: boolean;
  roles?: string[];
  /** El super admin está viendo la app como esta cuenta. */
  viewingAs?: boolean;
};

export type AuthResponse = {
  token: string;
  user: AuthUser;
  teamId?: string;
};

export type MeResponse = AuthUser & { teamId?: string };

export async function login(
  email: string,
  password: string
): Promise<AuthResponse> {
  return apiRequest<AuthResponse>('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  });
}

export async function me(): Promise<MeResponse> {
  return apiRequest<MeResponse>('/auth/me');
}

export async function updateProfile(name: string | undefined): Promise<MeResponse> {
  return apiRequest<MeResponse>('/auth/me', {
    method: 'PATCH',
    body: JSON.stringify({ name: name || null }),
  });
}

export async function changePassword(currentPassword: string, newPassword: string): Promise<void> {
  return apiRequest<void>('/auth/change-password', {
    method: 'POST',
    body: JSON.stringify({ currentPassword, newPassword }),
  });
}

export async function forgotPassword(email: string): Promise<{ message: string }> {
  return apiRequest<{ message: string }>('/auth/forgot-password', {
    method: 'POST',
    body: JSON.stringify({ email }),
  });
}

export async function resetPassword(token: string, newPassword: string): Promise<{ message: string }> {
  return apiRequest<{ message: string }>('/auth/reset-password', {
    method: 'POST',
    body: JSON.stringify({ token, newPassword }),
  });
}
