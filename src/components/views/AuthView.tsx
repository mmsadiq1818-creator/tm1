"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { Mail, Phone, Lock, User, Trophy, Eye, EyeOff, ArrowRight, Gamepad2, Hash } from "lucide-react";
import { useAppStore } from "@/lib/store";
import { isValidEmail, isValidIndianPhone, passwordStrength, cn } from "@/lib/utils";
import { GAME_CATEGORIES } from "@/lib/mock-data";

type Mode = "login" | "register";
type Tab = "email" | "phone" | "google";

export function AuthView({ mode }: { mode: Mode }) {
  const { login, navigate, pushToast } = useAppStore();
  const [tab, setTab] = useState<Tab>("email");

  // Login state
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);

  // Register state
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [regPw, setRegPw] = useState("");
  const [referralCode, setReferralCode] = useState("");
  const [selectedGame, setSelectedGame] = useState("");
  const [inGameName, setInGameName] = useState("");
  const [inGameUid, setInGameUid] = useState("");

  // OTP state
  const [otpPhone, setOtpPhone] = useState("");
  const [otp, setOtp] = useState("");

  const strength = passwordStrength(regPw);

  const handleLogin = () => {
    if (!identifier.trim()) {
      pushToast({ title: "Enter email or phone", variant: "destructive" });
      return;
    }
    if (!password) {
      pushToast({ title: "Enter password", variant: "destructive" });
      return;
    }
    login();
    pushToast({ title: "Welcome back!", description: "Logged in successfully.", variant: "success" });
    navigate("home");
  };

  const handleRegister = () => {
    if (!name.trim()) {
      pushToast({ title: "Enter your name", variant: "destructive" });
      return;
    }
    if (!isValidEmail(email)) {
      pushToast({ title: "Invalid email", variant: "destructive" });
      return;
    }
    if (!isValidIndianPhone(phone)) {
      pushToast({ title: "Invalid phone", description: "Enter a 10-digit Indian mobile number", variant: "destructive" });
      return;
    }
    if (strength.score < 2) {
      pushToast({ title: "Weak password", description: "Use 8+ chars with numbers & symbols", variant: "destructive" });
      return;
    }
    if (!selectedGame) {
      pushToast({ title: "Select your game", description: "Choose Free Fire MAX to continue", variant: "destructive" });
      return;
    }
    if (!inGameName.trim()) {
      pushToast({ title: "In-game name required", description: "Enter your display name in the game", variant: "destructive" });
      return;
    }
    if (!inGameUid.trim()) {
      pushToast({ title: "In-game UID required", description: "Enter your game UID / player ID", variant: "destructive" });
      return;
    }
    login({ name, email, phone, selectedGame, inGameName, inGameUid, referredBy: referralCode.trim() || undefined });
    pushToast({
      title: "Welcome to TournamentHub Pro! 🎉",
      description: `₹50 welcome bonus credited · You can now join ${GAME_CATEGORIES.find((g) => g.slug === selectedGame)?.name} matches`,
      variant: "success",
    });
    navigate("home");
  };

  const handleSendOtp = () => {
    if (!isValidIndianPhone(otpPhone)) {
      pushToast({ title: "Invalid phone", description: "Enter a 10-digit Indian mobile number", variant: "destructive" });
      return;
    }
    pushToast({ title: "OTP sent ✓", description: "Use 123456 for demo login.", variant: "info" });
  };

  const handleVerifyOtp = () => {
    if (otp !== "123456") {
      pushToast({ title: "Invalid OTP", description: "Try 123456 for demo.", variant: "destructive" });
      return;
    }
    login();
    pushToast({ title: "Welcome back!", variant: "success" });
    navigate("home");
  };

  const handleGoogle = () => {
    login();
    pushToast({ title: "Signed in with Google", variant: "success" });
    navigate("home");
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center px-6 py-8">
      <div className="w-full max-w-md">
        {/* Logo */}
        <div className="mb-8 flex flex-col items-center">
          <button
            onClick={() => { login(); navigate("home"); }}
            className="flex h-16 w-16 items-center justify-center rounded-2xl gradient-brand glow-brand"
          >
            <Trophy className="h-8 w-8 text-white" />
          </button>
          <h1 className="mt-4 text-xl font-bold text-text-1">
            {mode === "login" ? "Welcome Back" : "Create Account"}
          </h1>
          <p className="mt-1 text-xs text-text-3">
            {mode === "login"
              ? "Login to continue to TournamentHub Pro"
              : "Join 48,000+ players winning real money"}
          </p>
        </div>

        {/* Tabs */}
        <div className="mb-5 flex rounded-xl border border-token bg-overlay p-1">
          {(["email", "phone", "google"] as Tab[]).map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={cn(
                "flex-1 rounded-lg py-2 text-xs font-semibold transition-colors",
                tab === t ? "bg-brand text-white" : "text-text-2 hover:text-text-1",
              )}
            >
              {t === "email" ? "Email" : t === "phone" ? "Phone OTP" : "Google"}
            </button>
          ))}
        </div>

        <motion.div
          key={tab}
          initial={{ opacity: 0, x: 10 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.2 }}
          className="space-y-3"
        >
          {tab === "email" && (
            <>
              {mode === "register" && (
                <Field
                  icon={User}
                  placeholder="Full Name"
                  value={name}
                  onChange={setName}
                />
              )}
              <Field
                icon={Mail}
                placeholder={mode === "login" ? "Email or Phone" : "Email address"}
                value={mode === "login" ? identifier : email}
                onChange={mode === "login" ? setIdentifier : setEmail}
                type="email"
              />
              <div className="relative">
                <Field
                  icon={Lock}
                  placeholder="Password"
                  value={mode === "login" ? password : regPw}
                  onChange={mode === "login" ? setPassword : setRegPw}
                  type={showPw ? "text" : "password"}
                />
                <button
                  onClick={() => setShowPw(!showPw)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-text-3 hover:text-text-1"
                >
                  {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>

              {mode === "register" && regPw && (
                <div>
                  <div className="flex gap-1">
                    {[0, 1, 2, 3].map((i) => (
                      <div
                        key={i}
                        className="h-1 flex-1 rounded-full transition-colors"
                        style={{ backgroundColor: i < strength.score ? strength.color : "#2E2E58" }}
                      />
                    ))}
                  </div>
                  <p className="mt-1 text-[11px]" style={{ color: strength.color }}>
                    {strength.label}
                  </p>
                </div>
              )}

              {mode === "register" && (
                <Field
                  icon={User}
                  placeholder="Referral Code (optional)"
                  value={referralCode}
                  onChange={setReferralCode}
                />
              )}

              {/* Game selection + in-game details (registration only) */}
              {mode === "register" && (
                <>
                  <div>
                    <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-text-2">
                      <Gamepad2 className="h-3.5 w-3.5" />
                      Select Your Game
                    </p>
                    <div className="grid grid-cols-1 gap-2">
                      {GAME_CATEGORIES.map((g) => (
                        <button
                          key={g.slug}
                          onClick={() => setSelectedGame(g.slug)}
                          className={cn(
                            "flex items-center gap-2 rounded-xl border p-3 text-left transition-colors",
                            selectedGame === g.slug
                              ? "border-brand bg-brand/10"
                              : "border-token bg-overlay hover:border-brand/40",
                          )}
                          style={selectedGame === g.slug ? { borderColor: g.primaryColor, backgroundColor: `${g.primaryColor}15` } : {}}
                        >
                          <span className="text-2xl">{g.iconUrl}</span>
                          <div className="min-w-0">
                            <p className="truncate text-xs font-bold text-text-1">{g.name}</p>
                            <p className="text-[9px] text-text-3">{g.category}</p>
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>

                  <Field
                    icon={User}
                    placeholder="In-Game Name (display name in game)"
                    value={inGameName}
                    onChange={setInGameName}
                  />
                  <Field
                    icon={Hash}
                    placeholder="In-Game UID / Player ID"
                    value={inGameUid}
                    onChange={setInGameUid}
                  />
                </>
              )}

              {mode === "login" && (
                <button
                  onClick={() => pushToast({ title: "Reset link sent", description: "Check your email", variant: "info" })}
                  className="text-xs font-medium text-brand hover:underline"
                >
                  Forgot password?
                </button>
              )}

              <button
                onClick={mode === "login" ? handleLogin : handleRegister}
                className="flex w-full items-center justify-center gap-2 rounded-xl gradient-brand py-3.5 text-sm font-bold text-white transition-transform active:scale-95"
              >
                {mode === "login" ? "Login" : "Create Account"}
                <ArrowRight className="h-4 w-4" />
              </button>
            </>
          )}

          {tab === "phone" && (
            <>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm font-medium text-text-2">+91</span>
                <input
                  value={otpPhone}
                  onChange={(e) => setOtpPhone(e.target.value.replace(/\D/g, "").slice(0, 10))}
                  placeholder="98765 43210"
                  className="w-full rounded-xl border border-token bg-overlay py-3 pl-12 pr-4 text-sm text-text-1 placeholder:text-text-3 focus:border-brand focus:outline-none"
                />
              </div>
              <button
                onClick={handleSendOtp}
                className="w-full rounded-xl border border-brand/40 bg-brand/10 py-3 text-sm font-semibold text-brand transition-colors hover:bg-brand/20"
              >
                Send OTP
              </button>

              <div>
                <p className="mb-2 text-xs font-medium text-text-2">Enter 6-digit OTP</p>
                <div className="flex gap-2">
                  {Array.from({ length: 6 }).map((_, i) => (
                    <input
                      key={i}
                      value={otp[i] || ""}
                      onChange={(e) => {
                        const val = e.target.value.replace(/\D/g, "").slice(-1);
                        setOtp((prev) => {
                          const arr = prev.split("");
                          arr[i] = val;
                          return arr.join("");
                        });
                        if (val && i < 5) {
                          const next = document.getElementById(`otp-${i + 1}`);
                          next?.focus();
                        }
                      }}
                      id={`otp-${i}`}
                      maxLength={1}
                      inputMode="numeric"
                      className="h-12 flex-1 rounded-lg border border-token bg-overlay text-center font-mono text-lg font-bold text-text-1 focus:border-brand focus:outline-none"
                    />
                  ))}
                </div>
                <p className="mt-2 text-[11px] text-text-3">Demo OTP: 123456</p>
              </div>

              <button
                onClick={handleVerifyOtp}
                disabled={otp.length !== 6}
                className="w-full rounded-xl gradient-brand py-3.5 text-sm font-bold text-white transition-transform active:scale-95 disabled:opacity-50"
              >
                Verify & Continue
              </button>
            </>
          )}

          {tab === "google" && (
            <div className="space-y-3">
              <button
                onClick={handleGoogle}
                className="flex w-full items-center justify-center gap-3 rounded-xl border border-token bg-white py-3.5 text-sm font-bold text-gray-900 transition-transform active:scale-95"
              >
                <svg width="18" height="18" viewBox="0 0 18 18">
                  <path fill="#4285F4" d="M16.51 8.18c0-.55-.05-1.08-.14-1.59H8.99v3.01h4.21c-.18.97-.74 1.79-1.58 2.34v1.95h2.56c1.5-1.38 2.37-3.42 2.37-5.84z"/>
                  <path fill="#34A853" d="M8.99 17c2.13 0 3.92-.71 5.22-1.92l-2.56-1.95c-.71.48-1.62.76-2.66.76-2.05 0-3.78-1.39-4.4-3.25H1.96v2.03A8 8 0 0 0 8.99 17z"/>
                  <path fill="#FBBC05" d="M4.59 10.64A4.8 4.8 0 0 1 4.32 9c0-.57.1-1.12.27-1.64V5.33H1.96A8 8 0 0 0 1 9c0 1.29.31 2.51.96 3.67l3.63-2.03z"/>
                  <path fill="#EA4335" d="M8.99 4.78c1.16 0 2.2.4 3.02 1.18l2.27-2.27C12.91 2.39 11.12 1.7 8.99 1.7A8 8 0 0 0 1.96 5.33l3.63 2.03c.62-1.86 2.35-3.25 4.4-3.25z"/>
                </svg>
                Continue with Google
              </button>
              <p className="text-center text-[11px] text-text-3">
                By continuing you agree to our Terms of Service and Privacy Policy.
              </p>
            </div>
          )}
        </motion.div>

        {/* Switch mode */}
        <div className="mt-6 text-center text-xs text-text-3">
          {mode === "login" ? (
            <>
              Don't have an account?{" "}
              <button
                onClick={() => navigate("auth-register")}
                className="font-semibold text-brand hover:underline"
              >
                Sign up free
              </button>
            </>
          ) : (
            <>
              Already have an account?{" "}
              <button
                onClick={() => navigate("auth-login")}
                className="font-semibold text-brand hover:underline"
              >
                Login
              </button>
            </>
          )}
        </div>

        {/* Skip to home */}
        <button
          onClick={() => { login(); navigate("home"); }}
          className="mt-4 w-full text-center text-[11px] text-text-3 hover:text-text-2"
        >
          Skip — explore as demo user →
        </button>
      </div>
    </div>
  );
}

function Field({
  icon: Icon,
  placeholder,
  value,
  onChange,
  type = "text",
}: {
  icon: React.ComponentType<{ className?: string }>;
  placeholder: string;
  value: string;
  onChange: (v: string) => void;
  type?: string;
}) {
  return (
    <div className="relative">
      <Icon className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-3" />
      <input
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="w-full rounded-xl border border-token bg-overlay py-3 pl-10 pr-4 text-sm text-text-1 placeholder:text-text-3 focus:border-brand focus:outline-none"
      />
    </div>
  );
}
