import apiClient from './apiClient';

export type AdminUser = {
  id: number | string;
  nome: string;
  email: string;
  role: 'admin' | 'operador' | string;
  ativo?: boolean;
  ultimoLoginAt?: string | null;
  createdAt?: string;
};

export type UserPayload = {
  nome: string;
  email: string;
  senha?: string;
  role: 'admin' | 'operador';
  ativo?: boolean;
};

export async function getUsers(): Promise<AdminUser[]> {
  const res = await apiClient.get('/auth/users');
  return res.data?.users || [];
}

export async function createUser(data: UserPayload): Promise<AdminUser> {
  const res = await apiClient.post('/auth/users', data);
  return res.data.user;
}

export async function updateUser(
  id: string | number,
  data: Partial<UserPayload>
): Promise<AdminUser> {
  const res = await apiClient.put(`/auth/users/${id}`, data);
  return res.data.user;
}

export async function deleteUser(id: string | number): Promise<AdminUser> {
  const res = await apiClient.delete(`/auth/users/${id}`);
  return res.data.user;
}
