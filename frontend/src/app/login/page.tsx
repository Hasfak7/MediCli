'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';

export default function LoginPage() {
  const router = useRouter();
  const { login } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim(), password }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.message || 'Invalid email or password');
        setLoading(false);
        return;
      }

      login(data, data.token);

      // Redirect based on role
      if (data.role === 'ADMIN') router.push('/admin/dashboard');
      else if (data.role === 'MANAGER') router.push('/manager/dashboard');
      else if (data.role === 'DOCTOR') router.push('/doctor/dashboard');
      else router.push('/patient/dashboard');
    } catch {
      setError('Could not connect to the authentication service');
      setLoading(false);
    }
  };

  const fillCredentials = (userEmail: string) => {
    setEmail(userEmail);
    setPassword('Password123!');
  };

  return (
    <div className="max-w-md mx-auto my-8 sm:my-12 space-y-6">
      <div className="relative bg-slate-900/90 border border-slate-800 p-8 rounded-3xl shadow-2xl overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-20 right-0 w-48 h-48 rounded-full bg-teal-500/10 blur-3xl"
        />
        <div className="relative text-center mb-6">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-teal-400 to-emerald-500 text-slate-950 font-black text-2xl mx-auto flex items-center justify-center mb-3 shadow-lg shadow-teal-500/20">
            +
          </div>
          <h1 className="text-2xl font-black text-white tracking-tight">Welcome Back</h1>
          <p className="text-xs text-slate-400 mt-1">
            Sign in to access appointments, live consultation rooms &amp; clinic queues
          </p>
        </div>

        {error && (
          <div className="p-3 mb-5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs font-medium">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-300 uppercase mb-1">Email Address</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="e.g. patient.nimal@gmail.com"
              className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-700 rounded-xl text-white text-sm focus:border-teal-400 outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 uppercase mb-1">Password</label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••••••"
              className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-700 rounded-xl text-white text-sm focus:border-teal-400 outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 rounded-xl bg-teal-500 text-slate-950 font-bold text-sm hover:bg-teal-400 transition disabled:opacity-50"
          >
            {loading ? 'Authenticating...' : 'Sign In'}
          </button>
        </form>

        <div className="mt-6 text-center text-xs text-slate-400">
          Don&apos;t have an account?{' '}
          <Link href="/register" className="text-teal-400 font-semibold hover:underline">
            Register as Patient
          </Link>
        </div>
      </div>

      {/* Demo Credentials Helper */}
      <div className="bg-slate-900/60 border border-slate-800 p-5 rounded-2xl text-xs space-y-2">
        <div className="font-semibold text-slate-300">Quick Test Accounts (Password: Password123!)</div>
        <div className="grid grid-cols-2 gap-2 pt-1">
          <button
            type="button"
            onClick={() => fillCredentials('patient.kamal@gmail.com')}
            className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-left text-slate-300 text-[11px]"
          >
            👤 Patient (Customer)
          </button>
          <button
            type="button"
            onClick={() => fillCredentials('dr.perera@medichannel.lk')}
            className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-left text-slate-300 text-[11px]"
          >
            🩺 Doctor (Cardiology)
          </button>
          <button
            type="button"
            onClick={() => fillCredentials('manager@medichannel.lk')}
            className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-left text-slate-300 text-[11px]"
          >
            📋 Reception Manager
          </button>
          <button
            type="button"
            onClick={() => fillCredentials('admin@medichannel.lk')}
            className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-left text-slate-300 text-[11px]"
          >
            🛡️ IT Administrator
          </button>
        </div>
      </div>
    </div>
  );
}

