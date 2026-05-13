'use client';

import Image from 'next/image';
import { FormEvent, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import AppFooter from '../../components/AppFooter';
import { useAuth } from '../../contexts/AuthContext';
import { getCurrentUser } from '../../services/authService';

export default function LoginPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const {
    isAuthenticated,
    isCheckingAuth,
    login,
    providers,
    startOAuth,
  } = useAuth();
  const [usuario, setUsuario] = useState('');
  const [senha, setSenha] = useState('');
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!isCheckingAuth && isAuthenticated) {
      router.replace('/');
    }
  }, [isAuthenticated, isCheckingAuth, router]);

  useEffect(() => {
    const token = searchParams?.get('token');
    if (!token) return;

    window.localStorage.setItem('auth_token', token);
    getCurrentUser()
      .then(() => window.location.assign('/'))
      .catch(() => {
        window.localStorage.removeItem('auth_token');
        setError('Não foi possível concluir o login social.');
      });
  }, [router, searchParams]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setIsSubmitting(true);

    try {
      await login(usuario, senha);
    } catch {
      setError('Usuário ou senha inválidos.');
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <main className="min-h-screen bg-slate-100 pb-20">
      <section className="flex min-h-screen items-center justify-center px-4 py-10 sm:px-6">
        <div className="w-full max-w-md">
          <div className="mb-6 flex flex-col items-center text-center">
            <Image
              src="/Tyrant_Urf_Emote.png"
              alt="ROBO"
              width={160}
              height={160}
              className="rounded object-contain"
              style={{ width: 'clamp(76px, 22vw, 148px)', height: 'auto' }}
              priority
            />
            <h1 className="mt-4 text-2xl font-semibold tracking-normal text-slate-900 sm:text-3xl">
              ROBO
            </h1>
            <p className="mt-1 text-sm text-slate-500">Acesso administrativo</p>
          </div>

          <div className="w-full rounded bg-white p-6 shadow-sm sm:p-8">
            <h2 className="text-xl font-semibold text-slate-900">Entrar</h2>
            <form className="mt-6 space-y-4" onSubmit={handleSubmit}>
              <label className="block">
                <span className="text-sm font-medium text-slate-700">Usuário</span>
                <input
                  type="text"
                  name="username"
                  value={usuario}
                  onChange={(event) => setUsuario(event.target.value)}
                  className="mt-1 block w-full rounded border border-slate-300 px-3 py-2 text-slate-900 outline-none focus:border-blue-600 focus:ring-1 focus:ring-blue-600"
                  autoComplete="username"
                  required
                />
              </label>

              <label className="block">
                <span className="text-sm font-medium text-slate-700">Senha</span>
                <input
                  type="password"
                  name="password"
                  value={senha}
                  onChange={(event) => setSenha(event.target.value)}
                  className="mt-1 block w-full rounded border border-slate-300 px-3 py-2 text-slate-900 outline-none focus:border-blue-600 focus:ring-1 focus:ring-blue-600"
                  autoComplete="current-password"
                  required
                />
              </label>

              {error && (
                <p className="rounded bg-red-50 px-3 py-2 text-sm text-red-700">
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full rounded bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-blue-300"
              >
                {isSubmitting ? 'Entrando...' : 'Entrar'}
              </button>
            </form>

            <div className="my-6 h-px bg-slate-200" />

            <div className="space-y-2">
              {providers.map((provider) => (
                <button
                  key={provider.id}
                  type="button"
                  disabled={!provider.enabled}
                  onClick={() => startOAuth(provider.id)}
                  className="w-full rounded border border-slate-300 px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Entrar com {provider.name}
                  {!provider.enabled ? ' (em breve)' : ''}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>
      <AppFooter />
    </main>
  );
}
