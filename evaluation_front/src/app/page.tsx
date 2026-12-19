"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  GraduationCap,
  FileSpreadsheet,
  ArrowRight,
  Lock,
  Database,
  Sparkles,
  Globe,
  Sun,
  Moon,
  ExternalLink,
  ShieldCheck,
  ChevronDown,
  LayoutDashboard,
  Users,
  RotateCw,
  LogOut,
} from "lucide-react";
import { useAuth, useTheme } from "@/app/providers";

export default function WelcomePage() {
  const { user, refreshUser } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const [locale, setLocale] = useState<"en" | "km">("en");
  const [adminMenuOpen, setAdminMenuOpen] = useState(false);

  const isKhmer = locale === "km";
  const userRoles = user?.roles || [];
  const isAdminUser = Boolean(
    user?.is_superuser ||
      user?.is_staff ||
      userRoles.includes("ADMIN") ||
      userRoles.includes("SUPER_ADMIN") ||
      userRoles.includes("HR_ADMIN")
  );

  const toggleLanguage = () => {
    const next = isKhmer ? "en" : "km";
    setLocale(next);
    document.cookie = `NEXT_LOCALE=${next}; path=/; max-age=31536000`;
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#F6F8F7] text-slate-900 selection:bg-lime-200 selection:text-[#0F2E24] dark:bg-slate-950 dark:text-slate-100">
      {/* Top Navbar */}
      <header className="sticky top-0 z-50 backdrop-blur-md bg-white/80 dark:bg-slate-900/80 border-b border-slate-200 dark:border-slate-800 transition-colors">
        <div className="mx-auto flex h-16 w-full max-w-7xl min-w-0 items-center justify-between px-4 sm:px-6 lg:px-8">
          {/* Brand Logo */}
          <Link href="/" className="group flex min-w-0 items-center gap-2 sm:gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#0F2E24] text-[#A3E635] shadow-[0_8px_18px_rgba(15,46,36,0.18)] transition-transform group-hover:scale-105">
              <GraduationCap className="w-6 h-6" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-sm font-bold tracking-tight text-slate-900 dark:text-white sm:text-base">
                  EMS
                </span>
                <span className="hidden rounded-full bg-emerald-50 px-2 py-0.5 font-mono text-[10px] font-semibold text-emerald-900 dark:bg-emerald-950 dark:text-emerald-200 sm:inline-flex">
                  Oracle 23ai
                </span>
              </div>
              <p className="hidden text-[10px] font-medium text-slate-500 dark:text-slate-400 sm:block">
                {isKhmer ? "ប្រព័ន្ធគ្រប់គ្រងការវាយតម្លៃ" : "Evaluation Management System"}
              </p>
            </div>
          </Link>

          {/* Nav Links (Desktop) */}
          <nav className="hidden md:flex items-center gap-6 text-xs font-semibold text-slate-600 dark:text-slate-300">
            <Link href="/serve/forms/1" className="flex items-center gap-1 transition-colors hover:text-emerald-800 dark:hover:text-emerald-300">
              <span>{isKhmer ? "ទម្រង់ស្ទង់មតិសាធារណៈ" : "Public Survey"}</span>
              <ExternalLink className="h-3 w-3 text-emerald-700 dark:text-emerald-400" />
            </Link>
          </nav>

          {/* Right Controls: Language, Theme & Auth CTA */}
          <div className="flex shrink-0 items-center gap-1 sm:gap-2.5">
            {/* Language Switcher */}
            <button
              onClick={toggleLanguage}
              className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2 py-1.5 text-xs font-medium text-slate-700 shadow-sm transition-colors hover:bg-emerald-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 sm:px-2.5"
              title="Toggle English / Khmer"
            >
              <Globe className="h-3.5 w-3.5 text-emerald-700 dark:text-emerald-400" />
              <span className="sr-only sm:not-sr-only">{isKhmer ? "ខ្មែរ" : "EN"}</span>
            </button>

            {/* Theme Toggle */}
            <button
              onClick={toggleTheme}
              className="p-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shadow-sm"
              aria-label="Toggle theme"
            >
              {theme === "dark" ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
            </button>

            {/* Auth CTA */}
            {user ? (
              isAdminUser ? (
                <div className="relative">
                  <button
                    onClick={() => setAdminMenuOpen(!adminMenuOpen)}
                    className="inline-flex items-center gap-1 rounded-full bg-[#0F2E24] px-2 py-2 text-xs font-semibold text-white shadow-sm transition-all hover:bg-[#1E4D3D] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700 focus-visible:ring-offset-2 dark:focus-visible:ring-emerald-400 sm:gap-2 sm:px-4"
                  >
                    <ShieldCheck className="w-4 h-4" />
                    <span className="sr-only sm:not-sr-only">{isKhmer ? "អ្នកគ្រប់គ្រង" : "Admin"}</span>
                    <ChevronDown className="w-3.5 h-3.5 opacity-80" />
                  </button>

                  {adminMenuOpen && (
                    <div className="absolute right-0 mt-2 w-52 bg-white dark:bg-slate-900 rounded-2xl shadow-xl border border-slate-200 dark:border-slate-800 p-1.5 z-50">
                      <Link
                        href="/dashboard"
                        onClick={() => setAdminMenuOpen(false)}
                        className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        <LayoutDashboard className="h-3.5 w-3.5 text-emerald-700 dark:text-emerald-400" />
                        <span>{isKhmer ? "ទៅកាន់ផ្ទាំងគ្រប់គ្រង" : "Go to Dashboard"}</span>
                      </Link>
                      <Link
                        href="/admin/users"
                        onClick={() => setAdminMenuOpen(false)}
                        className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        <Users className="w-3.5 h-3.5 text-slate-400" />
                        <span>{isKhmer ? "គ្រប់គ្រងអ្នកប្រើប្រាស់" : "User Management"}</span>
                      </Link>
                      <Link
                        href="/admin/cycles"
                        onClick={() => setAdminMenuOpen(false)}
                        className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        <RotateCw className="w-3.5 h-3.5 text-slate-400" />
                        <span>{isKhmer ? "វដ្តវាយតម្លៃ" : "Cycles & Scope"}</span>
                      </Link>
                      <div className="my-1 border-t border-slate-100 dark:border-slate-800" />
                      <button
                        onClick={async () => {
                          setAdminMenuOpen(false);
                          await fetch("/api/auth/logout", { method: "POST" });
                          await refreshUser();
                        }}
                        className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                      >
                        <LogOut className="w-3.5 h-3.5" />
                        <span>{isKhmer ? "ចាកចេញ" : "Sign Out"}</span>
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                <Link
                  href="/dashboard"
                  className="inline-flex items-center gap-1 rounded-xl bg-[#0F2E24] px-2 py-2 text-xs font-semibold text-white shadow-[0_8px_18px_rgba(15,46,36,0.18)] transition-all hover:bg-[#1E4D3D] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700 focus-visible:ring-offset-2 dark:focus-visible:ring-emerald-400 sm:gap-2 sm:px-4"
                >
                  <span className="sr-only sm:not-sr-only">{isKhmer ? "ទៅកាន់ផ្ទាំងគ្រប់គ្រង" : "Go to Dashboard"}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              )
            ) : (
              <div className="flex items-center gap-2">
                <Link
                  href="/login"
                  className="rounded-xl px-2 py-2 text-[11px] font-semibold text-slate-700 transition-colors hover:bg-emerald-50 dark:text-slate-200 dark:hover:bg-slate-800 sm:px-3.5 sm:text-xs"
                >
                  {isKhmer ? "ចូលប្រើប្រាស់" : "Sign In"}
                </Link>
                <Link
                  href="/register"
                  className="inline-flex items-center gap-1 rounded-xl bg-[#0F2E24] px-2 py-2 text-xs font-semibold text-white shadow-[0_8px_18px_rgba(15,46,36,0.18)] transition-all hover:bg-[#1E4D3D] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700 focus-visible:ring-offset-2 dark:focus-visible:ring-emerald-400 sm:gap-1.5 sm:px-4"
                >
                  <span className="sr-only sm:not-sr-only">{isKhmer ? "ចុះឈ្មោះ" : "Get Started"}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative flex-1 flex flex-col justify-center overflow-hidden py-16 md:py-24">
        {/* Glow Effects */}
        <div aria-hidden="true" className="pointer-events-none absolute left-1/2 top-1/4 h-[350px] w-[600px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-gradient-to-tr from-lime-300/25 via-emerald-300/20 to-transparent blur-[120px]" />

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10 text-center">
          {/* Announcement Badge */}
          <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3.5 py-1.5 text-xs font-semibold text-emerald-900 shadow-sm dark:border-emerald-900/60 dark:bg-emerald-950/60 dark:text-emerald-200">
            <Sparkles className="h-3.5 w-3.5 text-emerald-700 dark:text-emerald-400" />
            <span>
              {isKhmer
                ? "ប្រព័ន្ធវាយតម្លៃកម្រិតសហគ្រាស • ដំណើរការដោយ Oracle Database 23ai"
                : "Enterprise Performance & 360° Evaluation • Powered by Oracle 23ai"}
            </span>
          </div>

          {/* Main Headline */}
          <h1 className="text-3xl sm:text-5xl md:text-6xl font-extrabold tracking-tight text-slate-900 dark:text-white max-w-4xl mx-auto leading-tight sm:leading-tight">
            {isKhmer ? (
              <>
                ប្រព័ន្ធគ្រប់គ្រងការវាយតម្លៃ <br className="hidden sm:inline" />
                <span className="bg-gradient-to-r from-emerald-800 to-lime-700 bg-clip-text text-transparent dark:from-emerald-300 dark:to-lime-200">
                  និងការវាស់វែងសមត្ថភាពស្វ័យប្រវត្ត
                </span>
              </>
            ) : (
              <>
                Modern, Automated Evaluation & <br className="hidden sm:inline" />
                <span className="bg-gradient-to-r from-emerald-800 to-lime-700 bg-clip-text text-transparent dark:from-emerald-300 dark:to-lime-200">
                  Performance Management System
                </span>
              </>
            )}
          </h1>

          {/* Subtitle */}
          <p className="mt-5 text-sm sm:text-base md:text-lg text-slate-600 dark:text-slate-300 max-w-2xl mx-auto font-normal leading-relaxed">
            {isKhmer
              ? "គ្រប់គ្រងវដ្តវាយតម្លៃទាំងមូលពីការរៀបចំទម្រង់ ការដាក់ពិន្ទុស្វ័យប្រវត្តតាម Oracle PL/SQL ការកែតម្រូវពិន្ទុ និងរបាយការណ៍រ៉ាដាសមត្ថភាពពេញលេញ។"
              : "End-to-end evaluation lifecycle management: dynamic form authoring, multi-rater assignments, automated PL/SQL scoring, review workflows, calibration, and competency radar analytics."}
          </p>

          {/* Main Action Buttons */}
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3.5">
            {user ? (
              <Link
                href="/dashboard"
                className="flex items-center gap-2 rounded-2xl bg-[#0F2E24] px-6 py-3.5 text-sm font-bold text-white shadow-[0_14px_30px_rgba(15,46,36,0.2)] transition-all hover:scale-[1.02] hover:bg-[#1E4D3D] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700 focus-visible:ring-offset-2 dark:focus-visible:ring-emerald-400"
              >
                <span>{isKhmer ? "ចូលទៅកាន់ផ្ទាំងគ្រប់គ្រង" : "Open Your Dashboard"}</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            ) : (
              <>
                <Link
                  href="/register"
                  className="flex items-center gap-2 rounded-2xl bg-[#0F2E24] px-6 py-3.5 text-sm font-bold text-white shadow-[0_14px_30px_rgba(15,46,36,0.2)] transition-all hover:scale-[1.02] hover:bg-[#1E4D3D] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700 focus-visible:ring-offset-2 dark:focus-visible:ring-emerald-400"
                >
                  <span>{isKhmer ? "បង្កើតគណនីថ្មី (ឥតគិតថ្លៃ)" : "Create Free Account"}</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
                <Link
                  href="/login"
                  className="px-6 py-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-800 text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 font-bold text-sm shadow-sm transition-all flex items-center gap-2"
                >
                  <Lock className="h-4 w-4 text-emerald-700 dark:text-emerald-400" />
                  <span>{isKhmer ? "ចូលគណនី (Sign In)" : "Sign In to Account"}</span>
                </Link>
              </>
            )}

            <Link
              href="/serve/forms/1"
              className="flex items-center gap-2 rounded-2xl bg-emerald-50 px-5 py-3.5 text-sm font-semibold text-emerald-950 transition-all hover:bg-emerald-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700 focus-visible:ring-offset-2 dark:bg-slate-800/80 dark:text-emerald-200 dark:hover:bg-slate-800 dark:focus-visible:ring-emerald-400"
            >
              <FileSpreadsheet className="w-4 h-4 text-emerald-500" />
              <span>{isKhmer ? "សាកល្បងទម្រង់ស្ទង់មតិ" : "Try Public Survey"}</span>
            </Link>
          </div>

          {/* Quick Demo Credentials Pill */}
          <div className="mt-8 inline-flex items-center gap-2.5 px-4 py-2 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm text-xs text-slate-600 dark:text-slate-400">
            <span className="flex items-center gap-1 font-semibold text-emerald-800 dark:text-emerald-400">
              <Database className="w-3.5 h-3.5" />
              <span>Oracle Demo:</span>
            </span>
            <span>Username: <strong className="font-mono text-slate-900 dark:text-white">admin</strong></span>
            <span className="text-slate-300 dark:text-slate-700">|</span>
            <span>Password: <strong className="font-mono text-slate-900 dark:text-white">admin123</strong></span>
            <Link href="/login" className="ml-1 font-semibold text-emerald-800 underline-offset-4 hover:text-emerald-700 hover:underline dark:text-emerald-400 dark:hover:text-emerald-300">
              {isKhmer ? "ចូលភ្លាមៗ →" : "Sign In →"}
            </Link>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-white dark:bg-slate-950 border-t border-slate-200 dark:border-slate-800 py-10 text-xs text-slate-500 dark:text-slate-400">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <div className="flex h-6 w-6 items-center justify-center rounded-lg bg-[#0F2E24] text-[#A3E635]">
              <GraduationCap className="w-3.5 h-3.5" />
            </div>
            <span className="font-semibold text-slate-700 dark:text-slate-300">
              Evaluation Management System (EMS)
            </span>
          </div>

          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-emerald-500 block" />
            <span>Connected to Oracle Database Free 23ai</span>
          </div>

          <p className="text-center sm:text-right">
            &copy; {new Date().getFullYear()} EMS. All rights reserved. Bilingual EN/KM.
          </p>
        </div>
      </footer>
    </div>
  );
}
