"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "motion/react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { OtpInput } from "@/components/auth/otp-input";
import { useAuthStore } from "@/store/auth-store";
import { api } from "@/lib/api-client";

type Step = "email" | "otp";

export default function LoginPage() {
  const router = useRouter();
  const setAuth = useAuthStore((s) => s.setAuth);
  const [step, setStep] = useState<Step>("email");
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSendOtp(e: React.FormEvent) {
    e.preventDefault();
    if (!email.trim()) return;
    setLoading(true);
    setError("");

    const res = await api.post("/api/auth/send-otp", { email: email.trim() });
    setLoading(false);

    if (res.success) {
      setStep("otp");
    } else {
      setError(res.error || "Failed to send code");
    }
  }

  async function handleVerifyOtp(code: string) {
    setLoading(true);
    setError("");

    const res = await api.post<{ token: string; user: { id: string; email: string; username?: string; role: string } }>(
      "/api/auth/verify-otp",
      { email: email.trim(), code },
    );
    setLoading(false);

    if (res.success && res.data) {
      setAuth(res.data.token, {
        id: res.data.user.id,
        email: res.data.user.email,
        username: res.data.user.username,
        role: res.data.user.role,
      });
      router.push("/dashboard");
    } else {
      setError(res.error || "Invalid code");
    }
  }

  return (
    <div className="flex min-h-[calc(100vh-130px)] items-center justify-center px-6">
      <Card className="w-full max-w-sm" glow>
        <div className="text-center mb-6">
          <h1 className="text-2xl font-bold font-[family-name:var(--font-display)] mb-2">
            Sign in to <span className="text-accent">useai.dev</span>
          </h1>
          <p className="text-sm text-text-muted">
            {step === "email"
              ? "Enter your email to receive a sign-in code"
              : `We sent a 6-digit code to ${email}`}
          </p>
        </div>

        <AnimatePresence mode="wait">
          {step === "email" ? (
            <motion.form
              key="email"
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              onSubmit={handleSendOtp}
              className="space-y-4"
            >
              <Input
                id="email"
                type="email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                disabled={loading}
                autoFocus
              />
              {error && <p className="text-sm text-error text-center">{error}</p>}
              <Button
                type="submit"
                className="w-full"
                disabled={loading || !email.trim()}
              >
                {loading ? "Sending..." : "Send code"}
              </Button>
            </motion.form>
          ) : (
            <motion.div
              key="otp"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 20 }}
              className="space-y-4"
            >
              <OtpInput onComplete={handleVerifyOtp} disabled={loading} />
              {error && <p className="text-sm text-error text-center">{error}</p>}
              {loading && (
                <p className="text-sm text-text-muted text-center">Verifying...</p>
              )}
              <button
                type="button"
                onClick={() => {
                  setStep("email");
                  setError("");
                }}
                className="block w-full text-center text-sm text-text-muted hover:text-text-secondary transition-colors cursor-pointer"
              >
                Use a different email
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </Card>
    </div>
  );
}
