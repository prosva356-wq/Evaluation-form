"use client";

import React, { useState, Suspense } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  Lock,
  User as UserIcon,
  Mail,
  Phone,
  Briefcase,
  GraduationCap,
  Eye,
  EyeOff,
  AlertCircle,
  Loader2,
  Globe,
  ArrowRight,
  ArrowLeft,
} from "lucide-react";
import { useAuth } from "@/app/providers";

function RegisterForm() {
  const router = useRouter();
  const { refreshUser } = useAuth();

  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [phone, setPhone] = useState("");
  const [userType, setUserType] = useState<"STAFF" | "TEACHER" | "STUDENT" | "EXTERNAL">("STUDENT");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [locale, setLocale] = useState<"en" | "km">("en");

  const isKhmer = locale === "km";

  const handleToggleLocale = () => {
    const next = isKhmer ? "en" : "km";
    setLocale(next);
    document.cookie = `NEXT_LOCALE=${next}; path=/; max-age=31536000`;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErrorMsg(null);

    if (password.length < 6) {
      setErrorMsg(isKhmer ? "ពាក្យសម្ងាត់ត្រូវមានយ៉ាងហោចណាស់ ៦ តួអក្សរ" : "Password must be at least 6 characters");
      setLoading(false);
      return;
    }

    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username,
          email,
          password,
          first_name: firstName,
          last_name: lastName,
          phone,
          user_type: userType,
        }),
      });

      const data = await res.json();

      if (!res.ok || !data.success) {
        setErrorMsg(
          data?.error?.message ||
            (isKhmer
              ? "ការចុះឈ្មោះមិនបានជោគជ័យទេ។ សូមពិនិត្យព័ត៌មានម្តងទៀត។"
              : "Registration failed. Please check your information and try again.")
        );
        return;
      }

      await refreshUser();
      router.push("/dashboard");
      router.refresh();
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : isKhmer
          ? "មានបញ្ហាក្នុងការតភ្ជាប់ទៅកាន់ម៉ាស៊ីនបម្រើ"
          : "Network error connecting to backend service"
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative isolate flex min-h-screen w-full flex-col items-center justify-center overflow-hidden bg-[#F6F8F7] px-4 py-20 dark:bg-slate-950 sm:py-12">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute -top-56 left-1/2 h-[34rem] w-[44rem] -translate-x-1/2 rounded-full bg-[radial-gradient(ellipse,rgba(163,230,53,0.2),rgba(34,197,94,0.08)_45%,transparent_72%)] blur-2xl" />
        <div className="absolute -bottom-72 -right-52 h-[36rem] w-[36rem] rounded-full bg-[radial-gradient(circle,rgba(34,197,94,0.12),transparent_68%)] blur-2xl" />
      </div>
      {/* Top Left: Back to Welcome Page */}
      <div className="absolute left-4 top-4 z-20 sm:left-6 sm:top-6">
        <Link
          href="/"
          className="group flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 shadow-sm transition-colors hover:bg-emerald-50 hover:text-emerald-800 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-emerald-300"
          title={isKhmer ? "ត្រឡប់ទៅទំព័រស្វាគមន៍" : "Back to Welcome Page"}
        >
          <ArrowLeft className="h-3.5 w-3.5 text-emerald-700 transition-transform group-hover:-translate-x-0.5 dark:text-emerald-400" />
          <span>{isKhmer ? "ទំព័រស្វាគមន៍" : "Welcome Page"}</span>
        </Link>
      </div>

      {/* Language Switcher */}
      <div className="absolute right-4 top-4 z-20 sm:right-6 sm:top-6">
        <button
          onClick={handleToggleLocale}
          className="flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 shadow-sm transition-colors hover:bg-emerald-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
        >
          <Globe className="h-3.5 w-3.5 text-emerald-700 dark:text-emerald-400" />
          <span>{isKhmer ? "ភាសាខ្មែរ" : "English"}</span>
        </button>
      </div>

      <div className="relative z-10 w-full max-w-lg">
        {/* Brand Header */}
        <div className="text-center mb-8">
          <Link
            href="/"
            className="mb-4 inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-[#0F2E24] text-[#A3E635] shadow-[0_12px_28px_rgba(15,46,36,0.18)] transition-all hover:scale-105 hover:bg-[#1E4D3D] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700 focus-visible:ring-offset-2 dark:focus-visible:ring-emerald-400"
            title={isKhmer ? "ត្រឡប់ទៅទំព័រស្វាគមន៍" : "Back to Welcome Page"}
          >
            <GraduationCap className="h-8 w-8" />
          </Link>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            {isKhmer ? "បង្កើតគណនីថ្មី" : "Create New Account"}
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            {isKhmer
              ? "ចុះឈ្មោះដើម្បីចូលរួមក្នុងការវាយតម្លៃ និងបង្កើតទម្រង់ស្ទង់មតិ"
              : "Sign up to participate in evaluations and create survey forms"}
          </p>
        </div>

        {/* Register Card */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-[0_20px_60px_rgba(15,46,36,0.08)] sm:p-8 dark:border-slate-800 dark:bg-slate-900 dark:shadow-none">
          {errorMsg && (
            <div className="mb-6 p-4 rounded-2xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/50 flex items-start gap-3 text-red-700 dark:text-red-400 text-xs">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <div className="flex-1 font-medium leading-relaxed">{errorMsg}</div>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                  {isKhmer ? "នាមត្រកូល" : "First Name"}
                </label>
                <input
                  type="text"
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  placeholder="e.g. John"
                  className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 transition-all focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700 dark:border-slate-800 dark:bg-slate-950 dark:text-white dark:focus:border-emerald-400 dark:focus:ring-emerald-400"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                  {isKhmer ? "នាមខ្លួន" : "Last Name"}
                </label>
                <input
                  type="text"
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  placeholder="e.g. Doe"
                  className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 transition-all focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700 dark:border-slate-800 dark:bg-slate-950 dark:text-white dark:focus:border-emerald-400 dark:focus:ring-emerald-400"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                {isKhmer ? "ឈ្មោះគណនី (Username) *" : "Username *"}
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                  <UserIcon className="w-4 h-4" />
                </div>
                <input
                  type="text"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="e.g. johndoe"
                  className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-10 pr-4 text-sm text-slate-900 transition-all focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700 dark:border-slate-800 dark:bg-slate-950 dark:text-white dark:focus:border-emerald-400 dark:focus:ring-emerald-400"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                {isKhmer ? "អ៊ីមែល *" : "Email Address *"}
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                  <Mail className="w-4 h-4" />
                </div>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="e.g. john@organization.edu"
                  className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-10 pr-4 text-sm text-slate-900 transition-all focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700 dark:border-slate-800 dark:bg-slate-950 dark:text-white dark:focus:border-emerald-400 dark:focus:ring-emerald-400"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                  {isKhmer ? "លេខទូរស័ព្ទ" : "Phone Number"}
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                    <Phone className="w-4 h-4" />
                  </div>
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="e.g. +855 12 345 678"
                    className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-10 pr-4 text-sm text-slate-900 transition-all focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700 dark:border-slate-800 dark:bg-slate-950 dark:text-white dark:focus:border-emerald-400 dark:focus:ring-emerald-400"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                  {isKhmer ? "ប្រភេទអ្នកប្រើប្រាស់" : "User Role / Type"}
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                    <Briefcase className="w-4 h-4" />
                  </div>
                  <select
                    value={userType}
                    onChange={(e) => setUserType(e.target.value as any)}
                    className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-10 pr-4 text-sm text-slate-800 transition-all focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-200 dark:focus:border-emerald-400 dark:focus:ring-emerald-400"
                  >
                    <option value="STUDENT">Student</option>
                    <option value="TEACHER">Teacher / Faculty</option>
                  </select>
                </div>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                {isKhmer ? "ពាក្យសម្ងាត់ *" : "Password *"}
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                  <Lock className="w-4 h-4" />
                </div>
                <input
                  type={showPassword ? "text" : "password"}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={isKhmer ? "យ៉ាងហោចណាស់ ៦ តួអក្សរ" : "At least 6 characters"}
                  className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-10 pr-10 text-sm text-slate-900 transition-all focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700 dark:border-slate-800 dark:bg-slate-950 dark:text-white dark:focus:border-emerald-400 dark:focus:ring-emerald-400"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute inset-y-0 right-0 flex items-center pr-3.5 text-slate-400 hover:text-emerald-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700 dark:hover:text-emerald-300 dark:focus-visible:ring-emerald-400"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-[#0F2E24] px-4 py-3 text-sm font-semibold text-white shadow-[0_8px_18px_rgba(15,46,36,0.18)] transition-colors hover:bg-[#1E4D3D] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700 focus-visible:ring-offset-2 disabled:opacity-70 dark:focus-visible:ring-emerald-400"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>{isKhmer ? "កំពុងបង្កើតគណនី..." : "Creating Account..."}</span>
                </>
              ) : (
                <>
                  <span>{isKhmer ? "ចុះឈ្មោះគណនីថ្មី" : "Create Account"}</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>

          {/* Links to login & Welcome Page */}
          <div className="mt-6 pt-5 border-t border-slate-100 dark:border-slate-800/80 space-y-2.5 text-center text-xs text-slate-600 dark:text-slate-400">
            <div>
              <span>{isKhmer ? "មានគណនីរួចហើយមែនទេ? " : "Already have an account? "}</span>
              <Link
                href="/login"
                className="font-semibold text-emerald-800 hover:text-emerald-700 hover:underline dark:text-emerald-400 dark:hover:text-emerald-300"
              >
                {isKhmer ? "ចូលប្រើប្រាស់នៅទីនេះ" : "Sign In here"}
              </Link>
            </div>
            <div>
              <Link
                href="/"
                className="inline-flex items-center gap-1.5 pt-1 font-medium text-slate-600 transition-colors hover:text-emerald-800 dark:text-slate-400 dark:hover:text-emerald-300"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>{isKhmer ? "ត្រឡប់ទៅទំព័រដើម / ស្វាគមន៍" : "Back to Welcome Page"}</span>
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function RegisterPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#F6F8F7] dark:bg-slate-950">
          <Loader2 className="h-8 w-8 animate-spin text-emerald-800 dark:text-emerald-400" />
        </div>
      }
    >
      <RegisterForm />
    </Suspense>
  );
}
