import { useState, useCallback } from 'react';
import type { LocalConfig } from '../lib/api';
import { postSendOtp, postVerifyOtp, postSync } from '../lib/api';

interface SyncFooterProps {
  config: LocalConfig | null;
  onRefresh: () => void;
}

function formatLastSync(iso: string | null): string {
  if (!iso) return 'Never synced';
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

export function SyncFooter({ config, onRefresh }: SyncFooterProps) {
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [step, setStep] = useState<'email' | 'otp'>('email');
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  if (!config) return null;

  // Authenticated view
  if (config.authenticated) {
    const handleSync = async () => {
      setLoading(true);
      setMsg(null);
      try {
        const data = await postSync();
        if (data.success) {
          setMsg('Synced!');
          onRefresh();
          setTimeout(() => setMsg(null), 3000);
        } else {
          setMsg(data.error ?? 'Sync failed');
        }
      } catch (err) {
        setMsg((err as Error).message);
      } finally {
        setLoading(false);
      }
    };

    return (
      <div className="flex items-center justify-between px-3 py-2 mt-6 border-t border-border/30">
        <span className="text-xs text-text-muted font-mono">{config.email}</span>
        <div className="flex items-center gap-3">
          <span className="text-xs text-text-muted">
            Last sync: {formatLastSync(config.last_sync_at)}
          </span>
          {msg && (
            <span className="text-xs text-accent">{msg}</span>
          )}
          <button
            onClick={handleSync}
            disabled={loading}
            className="text-xs font-medium text-accent hover:text-accent-bright transition-colors disabled:opacity-50 cursor-pointer"
          >
            {loading ? 'Syncing...' : 'Sync Now'}
          </button>
        </div>
      </div>
    );
  }

  // Unauthenticated: inline login
  const handleSendOtp = useCallback(async () => {
    if (!email.includes('@')) return;
    setLoading(true);
    setMsg(null);
    try {
      await postSendOtp(email);
      setStep('otp');
    } catch (err) {
      setMsg((err as Error).message);
    } finally {
      setLoading(false);
    }
  }, [email]);

  const handleVerifyOtp = useCallback(async () => {
    if (!/^\d{6}$/.test(otp)) return;
    setLoading(true);
    setMsg(null);
    try {
      await postVerifyOtp(email, otp);
      onRefresh();
    } catch (err) {
      setMsg((err as Error).message);
    } finally {
      setLoading(false);
    }
  }, [email, otp, onRefresh]);

  return (
    <div className="flex items-center justify-between px-3 py-2 mt-6 border-t border-border/30">
      <span className="text-xs text-text-muted">Sign in to sync</span>
      <div className="flex items-center gap-2">
        {msg && <span className="text-xs text-error">{msg}</span>}
        {step === 'email' ? (
          <>
            <input
              type="email"
              placeholder="you@email.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSendOtp()}
              className="px-2 py-1 text-xs bg-bg-base border border-border rounded text-text-primary outline-none focus:border-accent w-40 placeholder:text-text-muted/50"
            />
            <button
              onClick={handleSendOtp}
              disabled={loading || !email.includes('@')}
              className="text-xs font-medium text-accent hover:text-accent-bright transition-colors disabled:opacity-50 cursor-pointer"
            >
              {loading ? 'Sending...' : 'Send Code'}
            </button>
          </>
        ) : (
          <>
            <input
              type="text"
              maxLength={6}
              placeholder="000000"
              inputMode="numeric"
              autoComplete="one-time-code"
              value={otp}
              onChange={(e) => setOtp(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleVerifyOtp()}
              autoFocus
              className="px-2 py-1 text-xs bg-bg-base border border-border rounded text-text-primary text-center font-mono tracking-widest outline-none focus:border-accent w-24 placeholder:text-text-muted/50"
            />
            <button
              onClick={handleVerifyOtp}
              disabled={loading || otp.length !== 6}
              className="text-xs font-medium text-accent hover:text-accent-bright transition-colors disabled:opacity-50 cursor-pointer"
            >
              {loading ? 'Verifying...' : 'Verify'}
            </button>
          </>
        )}
      </div>
    </div>
  );
}
