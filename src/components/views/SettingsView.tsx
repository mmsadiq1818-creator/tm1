"use client";

import { useState } from "react";
import { ChevronLeft, Bell, Shield, Moon, Globe, HelpCircle, LogOut, Save, User as UserIcon, Mail, Phone, Volume2, VolumeX } from "lucide-react";
import { useAppStore } from "@/lib/store";
import { cn, isValidEmail } from "@/lib/utils";
import { isSoundEnabled, toggleSound, playSound } from "@/lib/sounds";

export function SettingsView() {
  const { navigate, pushToast, logout } = useAppStore();
  const [notifications, setNotifications] = useState(true);
  // Initialize sound state synchronously via useState initializer
  const [soundEnabled, setSoundEnabled] = useState(() => isSoundEnabled());
  const [theme, setTheme] = useState("dark");

  const handleSoundToggle = () => {
    const newState = toggleSound();
    setSoundEnabled(newState);
    if (newState) {
      pushToast({ title: "Sound effects enabled", variant: "success" });
    }
  };

  return (
    <div className="space-y-4 fade-in">
      <div className="flex items-center gap-3">
        <button
          onClick={() => navigate("profile")}
          className="flex h-9 w-9 items-center justify-center rounded-lg border border-token bg-overlay text-text-2"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
        <h1 className="text-xl font-bold text-text-1">Settings</h1>
      </div>

      <Section title="Preferences">
        <ToggleRow icon={Bell} label="Push Notifications" desc="Receive match & wallet updates" value={notifications} onChange={setNotifications} />
        <button
          onClick={handleSoundToggle}
          className="flex w-full items-center gap-3 border-b border-token p-4 last:border-b-0 transition-colors hover:bg-overlay/50"
        >
          {soundEnabled ? <Volume2 className="h-4 w-4 text-text-2" /> : <VolumeX className="h-4 w-4 text-text-3" />}
          <div className="flex-1 text-left">
            <p className="text-sm font-medium text-text-1">Sound Effects</p>
            <p className="text-[11px] text-text-3">Notifications, achievements, messages, joins</p>
          </div>
          <div
            className={cn(
              "relative h-6 w-11 rounded-full transition-colors",
              soundEnabled ? "bg-brand" : "bg-overlay",
            )}
          >
            <span
              className={cn(
                "absolute top-0.5 h-5 w-5 rounded-full bg-white transition-transform",
                soundEnabled ? "translate-x-5" : "translate-x-0.5",
              )}
            />
          </div>
        </button>
        <button
          onClick={() => playSound("achievement")}
          className="flex w-full items-center gap-3 border-b border-token p-4 last:border-b-0 transition-colors hover:bg-overlay/50"
        >
          <Volume2 className="h-4 w-4 text-text-2" />
          <div className="flex-1 text-left">
            <p className="text-sm font-medium text-text-1">Test Sound</p>
            <p className="text-[11px] text-text-3">Play a sample achievement sound</p>
          </div>
        </button>
        <SelectRow icon={Moon} label="Theme" value={theme} onChange={setTheme} options={[{ value: "dark", label: "Dark (default)" }, { value: "light", label: "Light" }]} />
      </Section>

      <Section title="Account">
        <RowItem icon={Shield} label="Privacy & Security" onClick={() => pushToast({ title: "Your data is encrypted & secure", variant: "info" })} />
        <RowItem icon={Globe} label="Language" onClick={() => pushToast({ title: "English (India) selected", variant: "info" })} value="English" />
        <RowItem icon={HelpCircle} label="Help & Support" onClick={() => pushToast({ title: "Email: help@tournamenthub.com", variant: "info" })} />
      </Section>

      <button
        onClick={() => { logout(); pushToast({ title: "Logged out", variant: "info" }); }}
        className="flex w-full items-center justify-center gap-2 rounded-xl border border-red-500/30 bg-red-500/5 py-3 text-sm font-semibold text-red-400 transition-colors hover:bg-red-500/10"
      >
        <LogOut className="h-4 w-4" />
        Logout
      </button>

      <p className="pb-4 text-center text-[11px] text-text-3">TournamentHub Pro v1.0.0</p>
    </div>
  );
}

export function ProfileEditView() {
  const { user, navigate, pushToast } = useAppStore();
  const [name, setName] = useState(user?.name || "");
  const [email, setEmail] = useState(user?.email || "");
  const [phone, setPhone] = useState(user?.phone || "");

  const handleSave = () => {
    if (!name.trim()) {
      pushToast({ title: "Name required", variant: "destructive" });
      return;
    }
    if (!isValidEmail(email)) {
      pushToast({ title: "Invalid email", variant: "destructive" });
      return;
    }
    pushToast({ title: "Profile updated ✓", variant: "success" });
    navigate("profile");
  };

  return (
    <div className="space-y-4 fade-in">
      <div className="flex items-center gap-3">
        <button
          onClick={() => navigate("profile")}
          className="flex h-9 w-9 items-center justify-center rounded-lg border border-token bg-overlay text-text-2"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
        <h1 className="text-xl font-bold text-text-1">Edit Profile</h1>
      </div>

      <div className="rounded-2xl border border-token bg-raised p-4 space-y-3">
        <Field icon={UserIcon} label="Full Name" value={name} onChange={setName} />
        <Field icon={Mail} label="Email" value={email} onChange={setEmail} type="email" />
        <Field icon={Phone} label="Phone" value={phone} onChange={setPhone} type="tel" />
      </div>

      <button
        onClick={handleSave}
        className="flex w-full items-center justify-center gap-2 rounded-xl gradient-brand py-3.5 text-sm font-bold text-white transition-transform active:scale-95"
      >
        <Save className="h-4 w-4" />
        Save Changes
      </button>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="mb-2 px-1 text-xs font-bold uppercase tracking-wide text-text-3">{title}</p>
      <div className="overflow-hidden rounded-2xl border border-token bg-raised">{children}</div>
    </div>
  );
}

function ToggleRow({ icon: Icon, label, desc, value, onChange }: { icon: React.ComponentType<{ className?: string }>; label: string; desc: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className="flex items-center gap-3 border-b border-token p-4 last:border-b-0">
      <Icon className="h-4 w-4 text-text-2" />
      <div className="flex-1">
        <p className="text-sm font-medium text-text-1">{label}</p>
        <p className="text-[11px] text-text-3">{desc}</p>
      </div>
      <button
        onClick={() => onChange(!value)}
        className={cn(
          "relative h-6 w-11 rounded-full transition-colors",
          value ? "bg-brand" : "bg-overlay",
        )}
      >
        <span
          className={cn(
            "absolute top-0.5 h-5 w-5 rounded-full bg-white transition-transform",
            value ? "translate-x-5" : "translate-x-0.5",
          )}
        />
      </button>
    </div>
  );
}

function SelectRow({ icon: Icon, label, value, onChange, options }: { icon: React.ComponentType<{ className?: string }>; label: string; value: string; onChange: (v: string) => void; options: { value: string; label: string }[] }) {
  return (
    <div className="flex items-center gap-3 border-b border-token p-4 last:border-b-0">
      <Icon className="h-4 w-4 text-text-2" />
      <div className="flex-1">
        <p className="text-sm font-medium text-text-1">{label}</p>
      </div>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="rounded-lg border border-token bg-overlay px-3 py-1.5 text-xs text-text-1 focus:border-brand focus:outline-none"
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>{o.label}</option>
        ))}
      </select>
    </div>
  );
}

function RowItem({ icon: Icon, label, onClick, value }: { icon: React.ComponentType<{ className?: string }>; label: string; onClick: () => void; value?: string }) {
  return (
    <button onClick={onClick} className="flex w-full items-center gap-3 border-b border-token p-4 last:border-b-0 transition-colors hover:bg-overlay/50">
      <Icon className="h-4 w-4 text-text-2" />
      <span className="flex-1 text-left text-sm font-medium text-text-1">{label}</span>
      {value && <span className="text-xs text-text-3">{value}</span>}
      <ChevronLeft className="h-4 w-4 rotate-180 text-text-3" />
    </button>
  );
}

function Field({ icon: Icon, label, value, onChange, type = "text" }: { icon: React.ComponentType<{ className?: string }>; label: string; value: string; onChange: (v: string) => void; type?: string }) {
  return (
    <div>
      <label className="text-[11px] uppercase tracking-wide text-text-3">{label}</label>
      <div className="relative mt-1.5">
        <Icon className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-3" />
        <input
          type={type}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="w-full rounded-xl border border-token bg-overlay py-2.5 pl-10 pr-4 text-sm text-text-1 focus:border-brand focus:outline-none"
        />
      </div>
    </div>
  );
}
