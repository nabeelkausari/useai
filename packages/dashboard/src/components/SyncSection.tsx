import { useState, useCallback } from 'react';
import type { LocalConfig } from '../lib/api';
import { postSendOtp, postVerifyOtp, postSync } from '../lib/api';

interface SyncSectionProps {
  config: LocalConfig | null;
  onRefresh: () => void;
}

export function SyncSection({ config, onRefresh }: SyncSectionProps) {
  const [loginEmail, setLoginEmail] = useState('');
  const [step, setStep] = useState<'email' | 'otp'>('email');
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState<{ text: string; type: 'error' | 'success' | 'dim' } | null>(null);
  const [syncResult, setSyncResult] = useState<{ text: string; type: 'success' | 'error' } | null>(null);

  if (!config) return null;

  // ── Authenticated: show sync UI ──

  if (config.authenticated) {
    const handleSync = async () => {
      setLoading(true);
      setSyncResult(null);
      try {
        const data = await postSync();
        if (data.success) {
          setSyncResult({ text: 'Synced successfully', type: 'success' });
          onRefresh();
        } else {
          setSyncResult({ text: `Sync failed: ${data.error ?? 'Unknown error'}`, type: 'error' });
        }
      } catch (err) {
        setSyncResult({ text: `Sync failed: ${(err as Error).message}`, type: 'error' });
      } finally {
        setLoading(false);
      }
    };

    return (
      <div className="bg-bg-surface-1 border border-border rounded-lg p-6 text-center">
        <h2 className="text-xs text-text-muted uppercase tracking-wider font-semibold mb-3">
          Sync
        </h2>
        <div className="text-sm text-text-secondary mb-3">
          Logged in as <strong className="text-text-primary">{config.email}</strong>
        </div>
        <button
          onClick={handleSync}
          disabled={loading}
          className="bg-accent text-bg-base px-7 py-2.5 rounded-lg font-semibold text-sm cursor-pointer transition-opacity hover:opacity-85 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {loading ? 'Syncing...' : 'Sync to useai.dev'}
        </button>
        <div className="text-sm text-text-muted mt-2">
          {config.last_sync_at ? `Last sync: ${config.last_sync_at}` : 'Never synced'}
        </div>
        {syncResult && (
          <div className={`text-sm mt-2 ${syncResult.type === 'success' ? 'text-success' : 'text-error'}`}>
            {syncResult.text}
          </div>
        )}
      </div>
    );
  }

  // ── Not authenticated: login flow ──

  const handleSendOtp = useCallback(async () => {
    if (!loginEmail || !loginEmail.includes('@')) {
      setMsg({ text: 'Please enter a valid email', type: 'error' });
      return;
    }
    setLoading(true);
    setMsg(null);
    try {
      await postSendOtp(loginEmail);
      setStep('otp');
    } catch (err) {
      setMsg({ text: (err as Error).message, type: 'error' });
    } finally {
      setLoading(false);
    }
  }, [loginEmail]);

  const handleVerifyOtp = useCallback(async (code: string) => {
    if (!/^\d{6}$/.test(code)) {
      setMsg({ text: 'Please enter the 6-digit code', type: 'error' });
      return;
    }
    setLoading(true);
    setMsg(null);
    try {
      await postVerifyOtp(loginEmail, code);
      setMsg({ text: 'Logged in!', type: 'success' });
      setTimeout(onRefresh, 500);
    } catch (err) {
      setMsg({ text: (err as Error).message, type: 'error' });
    } finally {
      setLoading(false);
    }
  }, [loginEmail, onRefresh]);

  if (step === 'otp') {
    return (
      <div className="bg-bg-surface-1 border border-border rounded-lg p-6">
        <OtpForm
          email={loginEmail}
          loading={loading}
          msg={msg}
          onVerify={handleVerifyOtp}
          onResend={handleSendOtp}
        />
      </div>
    );
  }

  return (
    <div className="bg-bg-surface-1 border border-border rounded-lg p-6">
      <div className="max-w-xs mx-auto text-center">
        <h3 className="text-base font-semibold text-text-primary mb-1">
          Sign in to sync
        </h3>
        <div className="text-sm text-text-muted mb-4">
          Sync sessions & milestones to useai.dev
        </div>
        <input
          type="email"
          placeholder="you@email.com"
          value={loginEmail}
          onChange={(e) => setLoginEmail(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && handleSendOtp()}
          className="w-full px-3 py-2.5 bg-bg-base border border-border rounded-lg text-text-primary text-sm outline-none focus:border-accent placeholder:text-text-muted/50 mb-2.5"
        />
        <button
          onClick={handleSendOtp}
          disabled={loading}
          className="w-full bg-accent text-bg-base py-2.5 rounded-lg font-semibold text-sm cursor-pointer transition-opacity hover:opacity-85 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {loading ? 'Sending code...' : 'Send verification code'}
        </button>
        {msg && (
          <div className={`text-sm mt-2 ${msg.type === 'error' ? 'text-error' : msg.type === 'success' ? 'text-success' : 'text-text-muted'}`}>
            {msg.text}
          </div>
        )}
      </div>
    </div>
  );
}

function OtpForm({
  email,
  loading,
  msg,
  onVerify,
  onResend,
}: {
  email: string;
  loading: boolean;
  msg: { text: string; type: string } | null;
  onVerify: (code: string) => void;
  onResend: () => void;
}) {
  const [code, setCode] = useState('');

  return (
    <div className="max-w-xs mx-auto text-center">
      <h3 className="text-base font-semibold text-text-primary mb-1">
        Check your email
      </h3>
      <div className="text-sm text-text-muted mb-4">
        Enter the 6-digit code sent to {email}
      </div>
      <input
        type="text"
        maxLength={6}
        placeholder="000000"
        inputMode="numeric"
        autoComplete="one-time-code"
        value={code}
        onChange={(e) => setCode(e.target.value)}
        onKeyDown={(e) => e.key === 'Enter' && onVerify(code)}
        autoFocus
        className="w-full px-3 py-2.5 bg-bg-base border border-border rounded-lg text-text-primary text-center text-xl font-mono tracking-[6px] outline-none focus:border-accent placeholder:text-text-muted/50 mb-2.5"
      />
      <button
        onClick={() => onVerify(code)}
        disabled={loading}
        className="w-full bg-accent text-bg-base py-2.5 rounded-lg font-semibold text-sm cursor-pointer transition-opacity hover:opacity-85 disabled:opacity-50 disabled:cursor-not-allowed"
      >
        {loading ? 'Verifying...' : 'Verify'}
      </button>
      {msg && (
        <div className={`text-sm mt-2 ${msg.type === 'error' ? 'text-error' : msg.type === 'success' ? 'text-success' : 'text-text-muted'}`}>
          {msg.text}
        </div>
      )}
      <button
        onClick={onResend}
        className="text-accent text-sm underline mt-2 bg-transparent border-none cursor-pointer"
      >
        Resend code
      </button>
    </div>
  );
}
