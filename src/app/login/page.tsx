"use client";

import React, { useState, useEffect } from "react";
import { signIn, getSession } from "next-auth/react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Key, Mail, Moon, Sun, ArrowRight, UserCheck, Building,
  Eye, EyeOff, AlertCircle, CheckCircle, Sparkles, X
} from "lucide-react";

type AuthMode = "login" | "register";

export default function LoginPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const callbackUrl = searchParams.get("callbackUrl") || "/dashboard";
  const errorParam = searchParams.get("error");

  const [mode, setMode] = useState<AuthMode>("login");
  const [isDarkMode, setIsDarkMode] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSsoLoading, setIsSsoLoading] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Login form
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");

  // Register form
  const [regName, setRegName] = useState("");
  const [regEmail, setRegEmail] = useState("");
  const [regPassword, setRegPassword] = useState("");
  const [regConfirm, setRegConfirm] = useState("");
  const [regRole, setRegRole] = useState("Employee");
  const [regTitle, setRegTitle] = useState("");

  // Check for OAuth errors
  useEffect(() => {
    if (errorParam === "OAuthAccountNotLinked") {
      setServerError("This email is already registered with a different sign-in method. Please use your original login method.");
    } else if (errorParam === "CredentialsSignin") {
      setServerError("Invalid email or password. Please try again.");
    } else if (errorParam) {
      setServerError("Authentication failed. Please try again.");
    }
  }, [errorParam]);

  // Check if already authenticated
  useEffect(() => {
    getSession().then((session) => {
      if (session) router.push("/dashboard");
    });
  }, [router]);

  // Load and apply theme choice on page mount
  useEffect(() => {
    const savedTheme = localStorage.getItem("theme");
    const root = document.documentElement;
    if (savedTheme === "dark") {
      root.classList.add("dark");
      setIsDarkMode(true);
    } else if (savedTheme === "light") {
      root.classList.remove("dark");
      setIsDarkMode(false);
    } else {
      const systemDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
      if (systemDark) {
        root.classList.add("dark");
        setIsDarkMode(true);
      }
    }
  }, []);

  const toggleTheme = () => {
    const root = document.documentElement;
    if (isDarkMode) {
      root.classList.remove("dark");
      setIsDarkMode(false);
      localStorage.setItem("theme", "light");
    } else {
      root.classList.add("dark");
      setIsDarkMode(true);
      localStorage.setItem("theme", "dark");
    }
  };

  // ── Credentials Login ─────────────────────────────────────────────────────
  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setServerError(null);
    setIsSubmitting(true);

    try {
      const result = await signIn("credentials", {
        email: loginEmail.trim().toLowerCase(),
        password: loginPassword,
        redirect: false,
      });

      if (result?.error) {
        setServerError("Invalid email or password. Please check your credentials.");
      } else if (result?.ok) {
        router.push(callbackUrl);
        router.refresh();
      }
    } catch (err) {
      setServerError("Something went wrong. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  // ── Register New Account ──────────────────────────────────────────────────
  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setServerError(null);

    if (regPassword !== regConfirm) {
      setServerError("Passwords do not match.");
      return;
    }
    if (regPassword.length < 8) {
      setServerError("Password must be at least 8 characters.");
      return;
    }

    setIsSubmitting(true);

    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: regName.trim(),
          email: regEmail.trim().toLowerCase(),
          password: regPassword,
          role: regRole,
          title: regTitle.trim() || undefined,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        setServerError(data.error || "Registration failed.");
      } else {
        setSuccessMessage("Account created! Signing you in...");
        // Auto sign-in after registration
        const result = await signIn("credentials", {
          email: regEmail.trim().toLowerCase(),
          password: regPassword,
          redirect: false,
        });
        if (result?.ok) {
          router.push("/dashboard");
          router.refresh();
        } else {
          setMode("login");
          setLoginEmail(regEmail);
          setSuccessMessage("Account created! Please sign in with your credentials.");
        }
      }
    } catch (err) {
      setServerError("Something went wrong. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  // ── Microsoft Entra ID SSO ────────────────────────────────────────────────
  const handleMicrosoftSSO = async () => {
    setIsSsoLoading(true);
    setServerError(null);
    try {
      await signIn("microsoft-entra-id", { callbackUrl: "/dashboard" });
    } catch (err) {
      setServerError("Microsoft SSO is not configured. Please contact your admin.");
      setIsSsoLoading(false);
    }
  };

  const isMicrosoftConfigured = !!process.env.NEXT_PUBLIC_AZURE_AD_CLIENT_ID;

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-white text-[#18181b] dark:bg-[#09090b] dark:text-[#f4f4f5] font-sans antialiased">

      {/* ── Left Brand Panel ───────────────────────────────────────────────── */}
      <div className="hidden md:flex w-1/2 bg-[#f4f4f5] dark:bg-[#18181b] p-16 flex-col justify-between border-r border-[#e4e4e7] dark:border-[#27272a]">
        <div>
          <div className="flex items-center gap-2 mb-16">
            <div className="w-9 h-9 rounded-xl bg-indigo-600 flex items-center justify-center text-white font-bold text-base">IN</div>
            <span className="font-bold tracking-tight text-xl font-heading">INTENTIO</span>
          </div>

          <div className="max-w-md">
            <h1 className="text-4xl font-semibold tracking-tight font-heading leading-tight mb-6">
              Align organizational goals.<br />Track with precision.
            </h1>
            <p className="text-zinc-500 dark:text-zinc-400 text-sm leading-relaxed mb-10">
              A structured enterprise goal-setting portal designed to eliminate spreadsheet fragmentation. Enforce 100% capacity weightage, custom math progress units, and hierarchical approvals — all in one place.
            </p>

            <div className="space-y-4">
              {[
                { icon: "✦", title: "Real-time goal tracking", desc: "Live progress calculations with UoM-based scoring" },
                { icon: "✦", title: "Approval workflow", desc: "Manager review, approval, and inline target overrides" },
                { icon: "✦", title: "Compliance & audit trail", desc: "Immutable transaction logs, escalation alerts" },
              ].map((f) => (
                <div key={f.title} className="flex items-start gap-3">
                  <span className="text-indigo-600 text-lg mt-0.5">{f.icon}</span>
                  <div>
                    <p className="text-sm font-semibold text-zinc-700 dark:text-zinc-300">{f.title}</p>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400">{f.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="border-t border-zinc-200 dark:border-zinc-800 pt-6">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-full bg-zinc-200 dark:bg-zinc-800 flex items-center justify-center">
              <Sparkles className="w-4 h-4 text-indigo-600" />
            </div>
            <div>
              <p className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">Enterprise-Grade Security</p>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">JWT sessions, bcrypt passwords, role-based access control</p>
            </div>
          </div>
        </div>
      </div>

      {/* ── Right Auth Panel ───────────────────────────────────────────────── */}
      <div className="w-full md:w-1/2 p-8 md:p-16 flex flex-col justify-between relative">
        {/* Theme toggle */}
        <div className="flex justify-end gap-3 absolute top-6 right-8">
          <button
            onClick={toggleTheme}
            className="w-8 h-8 rounded-lg border border-[#e4e4e7] dark:border-[#27272a] flex items-center justify-center hover:bg-gray-100 dark:hover:bg-zinc-800 cursor-pointer transition-colors"
            title="Toggle theme"
          >
            {isDarkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
        </div>

        <div className="max-w-md w-full mx-auto my-auto py-12">
          {/* Mobile logo */}
          <div className="flex items-center gap-2 mb-8 md:hidden">
            <div className="w-8 h-8 rounded-lg bg-indigo-600 flex items-center justify-center text-white font-bold text-sm">IN</div>
            <span className="font-bold tracking-tight text-lg font-heading">INTENTIO</span>
          </div>

          {/* Tab switcher */}
          <div className="flex rounded-lg bg-zinc-100 dark:bg-zinc-800 p-1 mb-8 gap-1">
            <button
              onClick={() => { setMode("login"); setServerError(null); setSuccessMessage(null); }}
              className={`flex-1 py-2 text-sm font-medium rounded-md transition-all cursor-pointer ${
                mode === "login"
                  ? "bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 shadow-sm"
                  : "text-zinc-500 hover:text-zinc-700 dark:hover:text-zinc-300"
              }`}
            >
              Sign In
            </button>
            <button
              onClick={() => { setMode("register"); setServerError(null); setSuccessMessage(null); }}
              className={`flex-1 py-2 text-sm font-medium rounded-md transition-all cursor-pointer ${
                mode === "register"
                  ? "bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 shadow-sm"
                  : "text-zinc-500 hover:text-zinc-700 dark:hover:text-zinc-300"
              }`}
            >
              Create Account
            </button>
          </div>

          {/* Error / Success alerts */}
          {serverError && (
            <div className="flex items-start gap-2.5 p-3.5 rounded-lg bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800 mb-5">
              <AlertCircle className="w-4 h-4 text-red-500 mt-0.5 shrink-0" />
              <p className="text-sm text-red-700 dark:text-red-400">{serverError}</p>
              <button onClick={() => setServerError(null)} className="ml-auto cursor-pointer">
                <X className="w-4 h-4 text-red-400" />
              </button>
            </div>
          )}
          {successMessage && (
            <div className="flex items-start gap-2.5 p-3.5 rounded-lg bg-green-50 dark:bg-green-950/30 border border-green-200 dark:border-green-800 mb-5">
              <CheckCircle className="w-4 h-4 text-green-500 mt-0.5 shrink-0" />
              <p className="text-sm text-green-700 dark:text-green-400">{successMessage}</p>
            </div>
          )}

          {/* ── Sign In Form ─────────────────────────────────────────────── */}
          {mode === "login" && (
            <form onSubmit={handleLogin} className="space-y-5">
              <div>
                <h2 className="text-2xl font-semibold tracking-tight font-heading mb-1">Welcome back</h2>
                <p className="text-sm text-zinc-500 dark:text-zinc-400">Sign in to your Intentio account</p>
              </div>

              <div className="space-y-4 pt-2">
                <div className="form-group">
                  <label className="form-label">Email address</label>
                  <div className="relative flex items-center">
                    <Mail className="w-4 h-4 text-zinc-400 absolute left-3 pointer-events-none" />
                    <input
                      type="email"
                      value={loginEmail}
                      onChange={(e) => setLoginEmail(e.target.value)}
                      className="form-input form-input-icon-left"
                      placeholder="you@company.com"
                      required
                      autoComplete="email"
                    />
                  </div>
                </div>

                <div className="form-group">
                  <label className="form-label">Password</label>
                  <div className="relative flex items-center">
                    <Key className="w-4 h-4 text-zinc-400 absolute left-3 pointer-events-none" />
                    <input
                      type={showPassword ? "text" : "password"}
                      value={loginPassword}
                      onChange={(e) => setLoginPassword(e.target.value)}
                      className="form-input form-input-icon-left form-input-icon-right"
                      placeholder="••••••••"
                      required
                      autoComplete="current-password"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 cursor-pointer text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-300"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="btn btn-primary w-full justify-center mt-2 cursor-pointer font-heading disabled:opacity-60 disabled:cursor-not-allowed"
              >
                {isSubmitting ? (
                  <span className="flex items-center gap-2">
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    Signing in...
                  </span>
                ) : (
                  <span className="flex items-center gap-2">
                    Sign in <ArrowRight className="w-4 h-4" />
                  </span>
                )}
              </button>
            </form>
          )}

          {/* ── Register Form ─────────────────────────────────────────────── */}
          {mode === "register" && (
            <form onSubmit={handleRegister} className="space-y-4">
              <div>
                <h2 className="text-2xl font-semibold tracking-tight font-heading mb-1">Create your account</h2>
                <p className="text-sm text-zinc-500 dark:text-zinc-400">Join your organization on Intentio</p>
              </div>

              <div className="space-y-4 pt-2">
                <div className="form-group">
                  <label className="form-label">Full name</label>
                  <input
                    type="text"
                    value={regName}
                    onChange={(e) => setRegName(e.target.value)}
                    className="form-input"
                    placeholder="John Doe"
                    required
                    autoComplete="name"
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Work email</label>
                  <div className="relative flex items-center">
                    <Mail className="w-4 h-4 text-zinc-400 absolute left-3 pointer-events-none" />
                    <input
                      type="email"
                      value={regEmail}
                      onChange={(e) => setRegEmail(e.target.value)}
                      className="form-input form-input-icon-left"
                      placeholder="john@company.com"
                      required
                      autoComplete="email"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="form-group">
                    <label className="form-label">Role</label>
                    <select
                      value={regRole}
                      onChange={(e) => setRegRole(e.target.value)}
                      className="form-input"
                    >
                      <option value="Employee">Employee</option>
                      <option value="Manager">Manager</option>
                      <option value="Admin">HR Admin</option>
                    </select>
                  </div>
                  <div className="form-group">
                    <label className="form-label">Job title</label>
                    <input
                      type="text"
                      value={regTitle}
                      onChange={(e) => setRegTitle(e.target.value)}
                      className="form-input"
                      placeholder="Software Engineer"
                    />
                  </div>
                </div>

                <div className="form-group">
                  <label className="form-label">Password</label>
                  <div className="relative flex items-center">
                    <Key className="w-4 h-4 text-zinc-400 absolute left-3 pointer-events-none" />
                    <input
                      type={showPassword ? "text" : "password"}
                      value={regPassword}
                      onChange={(e) => setRegPassword(e.target.value)}
                      className="form-input form-input-icon-left form-input-icon-right"
                      placeholder="Min. 8 characters"
                      required
                      minLength={8}
                      autoComplete="new-password"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 cursor-pointer text-zinc-400 hover:text-zinc-600"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <div className="form-group">
                  <label className="form-label">Confirm password</label>
                  <div className="relative flex items-center">
                    <Key className="w-4 h-4 text-zinc-400 absolute left-3 pointer-events-none" />
                    <input
                      type={showPassword ? "text" : "password"}
                      value={regConfirm}
                      onChange={(e) => setRegConfirm(e.target.value)}
                      className="form-input form-input-icon-left"
                      placeholder="Repeat password"
                      required
                      autoComplete="new-password"
                    />
                  </div>
                </div>
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="btn btn-primary w-full justify-center mt-2 cursor-pointer font-heading disabled:opacity-60 disabled:cursor-not-allowed"
              >
                {isSubmitting ? (
                  <span className="flex items-center gap-2">
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    Creating account...
                  </span>
                ) : (
                  <span className="flex items-center gap-2">
                    Create account <ArrowRight className="w-4 h-4" />
                  </span>
                )}
              </button>
            </form>
          )}

          {/* ── SSO Divider ──────────────────────────────────────────────────── */}
          <div className="relative flex py-6 items-center">
            <div className="grow border-t border-[#e4e4e7] dark:border-[#27272a]" />
            <span className="shrink mx-4 text-[10px] text-zinc-400 font-semibold uppercase tracking-wider">
              or continue with
            </span>
            <div className="grow border-t border-[#e4e4e7] dark:border-[#27272a]" />
          </div>

          {/* ── Microsoft Entra ID Button ───────────────────────────────────── */}
          <button
            onClick={handleMicrosoftSSO}
            disabled={isSsoLoading}
            className="btn w-full justify-center bg-zinc-900 text-white dark:bg-white dark:text-zinc-950 border-none hover:bg-zinc-700 dark:hover:bg-gray-100 cursor-pointer font-heading disabled:opacity-60 disabled:cursor-not-allowed transition-colors"
          >
            {isSsoLoading ? (
              <span className="flex items-center gap-2">
                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                Redirecting to Microsoft...
              </span>
            ) : (
              <span className="flex items-center gap-2">
                {/* Microsoft logo SVG */}
                <svg className="w-4 h-4" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M11.4 24H0V12.6h11.4V24zM24 24H12.6V12.6H24V24zM11.4 11.4H0V0h11.4v11.4zm12.6 0H12.6V0H24v11.4z"/>
                </svg>
                Sign in with Microsoft
              </span>
            )}
          </button>

          {!isMicrosoftConfigured && (
            <p className="text-center text-[11px] text-zinc-400 mt-3">
              Microsoft SSO requires Azure AD configuration.{" "}
              <span className="text-indigo-500">See setup guide →</span>
            </p>
          )}
        </div>

        <div className="text-center text-xs text-zinc-400 dark:text-zinc-600 pb-4">
          <p>© 2026 Intentio Inc. · Secured by NextAuth · All rights reserved.</p>
        </div>
      </div>
    </div>
  );
}
