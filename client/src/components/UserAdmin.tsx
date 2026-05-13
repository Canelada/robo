'use client';

import { FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import type React from 'react';
import { useAppContext } from '../contexts/AppContext';
import { useAuth } from '../contexts/AuthContext';
import {
  AdminUser,
  createUser,
  deleteUser,
  getUsers,
  updateUser,
} from '../services/userService';

const emptyForm = {
  nome: '',
  email: '',
  senha: '',
  role: 'operador' as 'admin' | 'operador',
};

function formatDate(value?: string | null) {
  if (!value) return '-';
  return new Intl.DateTimeFormat('pt-BR', {
    dateStyle: 'short',
    timeStyle: 'short',
  }).format(new Date(value));
}

export default function UserAdmin() {
  const { user: currentUser } = useAuth();
  const { addNotification } = useAppContext();
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [form, setForm] = useState(emptyForm);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const loadUsers = useCallback(async () => {
    try {
      setLoading(true);
      setUsers(await getUsers());
    } catch (error) {
      console.error('Erro ao carregar usuários:', error);
      addNotification?.('error', 'Erro ao carregar usuários');
    } finally {
      setLoading(false);
    }
  }, [addNotification]);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  const summary = useMemo(
    () => ({
      total: users.length,
      ativos: users.filter((user) => user.ativo).length,
      admins: users.filter((user) => user.role === 'admin' && user.ativo).length,
    }),
    [users]
  );

  const handleCreate = async (event: FormEvent) => {
    event.preventDefault();

    try {
      setSaving(true);
      const created = await createUser(form);
      setUsers((current) => [created, ...current]);
      setForm(emptyForm);
      addNotification?.('success', 'Usuário criado');
    } catch (error) {
      console.error('Erro ao criar usuário:', error);
      addNotification?.('error', 'Erro ao criar usuário');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (target: AdminUser) => {
    if (String(target.id) === String(currentUser?.id) && target.ativo) {
      addNotification?.('warning', 'Você não pode desativar seu próprio usuário');
      return;
    }

    try {
      const updated = await updateUser(target.id, { ativo: !target.ativo });
      setUsers((current) =>
        current.map((user) => (user.id === target.id ? updated : user))
      );
      addNotification?.('success', 'Usuário atualizado');
    } catch (error) {
      console.error('Erro ao atualizar usuário:', error);
      addNotification?.('error', 'Erro ao atualizar usuário');
    }
  };

  const handleDelete = async (target: AdminUser) => {
    if (String(target.id) === String(currentUser?.id)) {
      addNotification?.('warning', 'Você não pode remover seu próprio usuário');
      return;
    }

    try {
      const updated = await deleteUser(target.id);
      setUsers((current) =>
        current.map((user) => (user.id === target.id ? updated : user))
      );
      addNotification?.('success', 'Usuário desativado');
    } catch (error) {
      console.error('Erro ao remover usuário:', error);
      addNotification?.('error', 'Erro ao remover usuário');
    }
  };

  return (
    <section className="rounded-lg border border-gray-200 bg-white shadow-sm">
      <div className="flex flex-col gap-4 border-b border-gray-200 px-5 py-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h2 className="text-lg font-semibold text-gray-900">Usuários</h2>
          <p className="text-sm text-gray-500">
            Controle de acesso administrativo e operadores do sistema.
          </p>
        </div>
        <div className="grid grid-cols-3 gap-3 text-center">
          <MiniMetric label="Total" value={summary.total} />
          <MiniMetric label="Ativos" value={summary.ativos} />
          <MiniMetric label="Admins" value={summary.admins} />
        </div>
      </div>

      <form
        onSubmit={handleCreate}
        className="grid gap-3 border-b border-gray-200 p-5 lg:grid-cols-12"
      >
        <label className="lg:col-span-3">
          <span className="mb-1 block text-xs font-semibold uppercase text-gray-500">
            Nome
          </span>
          <input
            className="h-10 w-full rounded-md border border-gray-300 px-3 text-sm"
            value={form.nome}
            onChange={(event) => setForm({ ...form, nome: event.target.value })}
            required
          />
        </label>
        <label className="lg:col-span-3">
          <span className="mb-1 block text-xs font-semibold uppercase text-gray-500">
            E-mail
          </span>
          <input
            className="h-10 w-full rounded-md border border-gray-300 px-3 text-sm"
            type="email"
            value={form.email}
            onChange={(event) => setForm({ ...form, email: event.target.value })}
            required
          />
        </label>
        <label className="lg:col-span-2">
          <span className="mb-1 block text-xs font-semibold uppercase text-gray-500">
            Senha
          </span>
          <input
            className="h-10 w-full rounded-md border border-gray-300 px-3 text-sm"
            minLength={6}
            type="password"
            value={form.senha}
            onChange={(event) => setForm({ ...form, senha: event.target.value })}
            required
          />
        </label>
        <label className="lg:col-span-2">
          <span className="mb-1 block text-xs font-semibold uppercase text-gray-500">
            Perfil
          </span>
          <select
            className="h-10 w-full rounded-md border border-gray-300 px-3 text-sm"
            value={form.role}
            onChange={(event) =>
              setForm({ ...form, role: event.target.value as 'admin' | 'operador' })
            }
          >
            <option value="operador">Operador</option>
            <option value="admin">Administrador</option>
          </select>
        </label>
        <div className="flex items-end lg:col-span-2">
          <button
            className="h-10 w-full rounded-md bg-blue-600 px-4 text-sm font-medium text-white disabled:opacity-60"
            disabled={saving}
            type="submit"
          >
            {saving ? 'Criando...' : 'Criar usuário'}
          </button>
        </div>
      </form>

      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-gray-200 text-sm">
          <thead className="bg-gray-50">
            <tr>
              <Head>Nome</Head>
              <Head>E-mail</Head>
              <Head>Perfil</Head>
              <Head>Status</Head>
              <Head>Último login</Head>
              <Head>Ações</Head>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100 bg-white">
            {loading ? (
              <tr>
                <td className="px-5 py-8 text-center text-gray-500" colSpan={6}>
                  Carregando usuários...
                </td>
              </tr>
            ) : users.length === 0 ? (
              <tr>
                <td className="px-5 py-8 text-center text-gray-500" colSpan={6}>
                  Nenhum usuário encontrado.
                </td>
              </tr>
            ) : (
              users.map((user) => (
                <tr key={user.id} className="hover:bg-gray-50">
                  <Cell className="font-medium text-gray-900">{user.nome}</Cell>
                  <Cell>{user.email}</Cell>
                  <Cell>{user.role}</Cell>
                  <Cell>
                    <span
                      className={`rounded-full px-2 py-1 text-xs font-medium ${
                        user.ativo
                          ? 'bg-green-100 text-green-800'
                          : 'bg-gray-100 text-gray-700'
                      }`}
                    >
                      {user.ativo ? 'Ativo' : 'Inativo'}
                    </span>
                  </Cell>
                  <Cell>{formatDate(user.ultimoLoginAt)}</Cell>
                  <Cell>
                    <div className="flex flex-wrap gap-2">
                      <button
                        className="rounded-md border border-gray-300 px-3 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50"
                        onClick={() => handleToggleActive(user)}
                        type="button"
                      >
                        {user.ativo ? 'Desativar' : 'Ativar'}
                      </button>
                      <button
                        className="rounded-md border border-red-200 px-3 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50 disabled:opacity-50"
                        disabled={!user.ativo}
                        onClick={() => handleDelete(user)}
                        type="button"
                      >
                        Remover
                      </button>
                    </div>
                  </Cell>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function MiniMetric({ label, value }: { label: string; value: number }) {
  return (
    <div className="min-w-20 rounded-md border border-gray-200 px-3 py-2">
      <p className="text-xs text-gray-500">{label}</p>
      <p className="text-lg font-semibold text-gray-900">{value}</p>
    </div>
  );
}

function Head({ children }: { children: React.ReactNode }) {
  return (
    <th className="px-5 py-3 text-left text-xs font-semibold uppercase text-gray-500">
      {children}
    </th>
  );
}

function Cell({
  children,
  className = '',
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return <td className={`whitespace-nowrap px-5 py-3 text-gray-700 ${className}`}>{children}</td>;
}
