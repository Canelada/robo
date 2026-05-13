import api from './apiClient';

export type AuthUser = {
  id: number;
  nome: string;
  email: string;
  role: string;
};

export type AuthProvider = {
  id: 'google' | 'microsoft';
  name: string;
  enabled: boolean;
};

export async function loginWithPassword(usuario: string, senha: string) {
  const response = await api.post<{
    user: AuthUser;
    token: string;
    expiresAt: string;
  }>('/auth/login', { usuario, senha });

  return response.data;
}

export async function getCurrentUser() {
  const response = await api.get<{ user: AuthUser }>('/auth/me');
  return response.data.user;
}

export async function logoutSession() {
  await api.post('/auth/logout');
}

export async function getAuthProviders() {
  const response = await api.get<{ providers: AuthProvider[] }>('/auth/providers');
  return response.data.providers;
}

export async function getOAuthUrl(provider: AuthProvider['id']) {
  const response = await api.get<{ authUrl: string }>(`/auth/oauth/${provider}`);
  return response.data.authUrl;
}
