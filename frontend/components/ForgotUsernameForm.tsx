'use client';

import Link from 'next/link';
import { FormEvent, useState } from 'react';
import { forgotUsername } from '@/lib/api';

export function ForgotUsernameForm() {
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setLoading(true);
    setError(null);
    setMessage(null);
    setPreview(null);
    try {
      const result = await forgotUsername(email);
      setMessage(result.message);
      if (result.deliveryPreview) {
        setPreview(result.deliveryPreview);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Request failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={onSubmit} className="card mx-auto max-w-md space-y-4 p-6">
      <h1 className="text-2xl font-bold">Forgot your username?</h1>
      <p className="text-sm text-slate-300">
        Enter the email tied to your account. If it exists, we&apos;ll email a
        clue about your username (not the full username, for security).
      </p>
      <label className="block space-y-1 text-sm">
        <span>Email address</span>
        <input
          type="email"
          className="w-full rounded-xl border border-white/10 bg-slate-900 px-3 py-2"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
        />
      </label>
      {message && (
        <p className="rounded-lg bg-emerald-500/10 px-3 py-2 text-sm text-emerald-100">
          {message}
        </p>
      )}
      {preview && (
        <p className="rounded-lg bg-white/10 px-3 py-2 text-sm text-amber-100">
          <span className="font-semibold">Preview (dev/demo):</span> {preview}
        </p>
      )}
      {error && (
        <p className="rounded-lg bg-red-500/10 px-3 py-2 text-sm text-red-200">
          {error}
        </p>
      )}
      <button className="btn-primary w-full" disabled={loading}>
        {loading ? 'Sending clue…' : 'Send username clue'}
      </button>
      <p className="text-center text-sm text-slate-400">
        <Link href="/login" className="text-amber-300 hover:underline">
          Back to login
        </Link>
      </p>
    </form>
  );
}
