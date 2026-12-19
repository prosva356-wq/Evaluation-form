"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import {
  ClipboardCheck,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Loader2,
  CheckCircle2,
  Eye,
  ArrowUpRight,
  ClipboardList,
  Users,
  FileSpreadsheet,
  BarChart3,
  Activity,
  Award,
  Plus,
  RotateCw,
  UserCheck,
  SlidersHorizontal,
  Send,
} from "lucide-react";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  Tooltip,
  PieChart,
  Pie,
  Cell,
} from "recharts";
import { useAuth, useLanguage } from "@/app/providers";

interface AssignmentItem {
  id: number;
  cycle_id: number;
  cycle_name: string;
  form_name?: string;
  evaluatee_name: string;
  evaluatee_department?: string;
  relationship_type: string;
  due_date: string;
  status: string;
  evaluation_id: number | null;
  evaluation_status: string;
  created_at?: string;
}

interface CycleItem {
  id: number;
  code: string;
  name: string;
  status: string;
}

interface ResultItem {
  id: number;
  cycle_name: string;
  final_score: string;
  final_grade: string;
  color_hex?: string;
  response_count?: number;
  status: string;
  published_at?: string | null;
}

export default function DashboardPage() {
  const { user } = useAuth();
  const { locale, t } = useLanguage();
  const userName = user?.full_name || user?.username || (locale === "km" ? "សហការី" : "Colleague");

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [assignments, setAssignments] = useState<AssignmentItem[]>([]);
  const [cycles, setCycles] = useState<CycleItem[]>([]);
  const [resultsList, setResultsList] = useState<ResultItem[]>([]);
  const [statusTab, setStatusTab] = useState<"ALL" | "PENDING" | "DRAFT" | "COMPLETED">("ALL");
  const [chartRange, setChartRange] = useState<"7D" | "30D" | "ALL">("ALL");
  const [pendingPage, setPendingPage] = useState<number>(1);
  const PENDING_PAGE_SIZE = 10;

  useEffect(() => {
    const fetchDashboardData = async () => {
      setLoadError(null);
      try {
        const [aRes, cRes, rRes] = await Promise.all([
          fetch("/api/proxy/v1/evaluations/my/"),
          fetch("/api/proxy/v1/cycles/"),
          fetch("/api/proxy/v1/results/my/"),
        ]);
        if (!aRes.ok || !cRes.ok || !rRes.ok) {
          throw new Error("One or more dashboard services returned an error.");
        }

        if (aRes.ok) {
          const aData = await aRes.json();
          setAssignments(Array.isArray(aData) ? aData : []);
        }

        if (cRes.ok) {
          const cData = await cRes.json();
          setCycles(Array.isArray(cData) ? cData : Array.isArray(cData?.results) ? cData.results : []);
        }

        if (rRes.ok) {
          const rData = await rRes.json();
          setResultsList(Array.isArray(rData) ? rData : []);
        }
        setLoadError(null);
      } catch {
        setLoadError("We couldn't load the dashboard data.");
      } finally {
        setLoading(false);
      }
    };

    fetchDashboardData();
    const interval = setInterval(fetchDashboardData, 15000);
    const handleFocus = () => fetchDashboardData();
    window.addEventListener("focus", handleFocus);

    return () => {
      clearInterval(interval);
      window.removeEventListener("focus", handleFocus);
    };
  }, []);

  const userRoles = user?.roles || [];
  const isAdminUser = Boolean(
    user?.is_superuser ||
      user?.is_staff ||
      userRoles.includes("ADMIN") ||
      userRoles.includes("SUPER_ADMIN") ||
      userRoles.includes("HR_ADMIN")
  );
  const isTeacherUser = Boolean(user?.user_type === "TEACHER" || userRoles.includes("TEACHER"));
  const assignedCycleIds = new Set(assignments.map((a) => a.cycle_id));

  const isCompletedItem = (a: AssignmentItem) =>
    a.status === "SUBMITTED" || a.evaluation_status === "SUBMITTED";

  const pendingAssignments = assignments.filter((a) => !isCompletedItem(a));
  const draftAssignments = assignments.filter(
    (a) => !isCompletedItem(a) && (a.evaluation_status === "DRAFT" || a.evaluation_status === "RETURNED")
  );
  const completedAssignments = assignments.filter((a) => isCompletedItem(a));

  const activeCycles = cycles.filter((c) => {
    const isLive = c.status === "OPEN" || c.status === "ACTIVE" || c.status === "CALIBRATION";
    if (!isLive) return false;
    return isAdminUser ? true : assignedCycleIds.has(c.id);
  });

  const latestResult = resultsList.length > 0 ? resultsList[0] : null;
  const overdueAssignments = pendingAssignments.filter((assignment) => {
    if (!assignment.due_date) return false;
    const dueDate = new Date(assignment.due_date);
    return !Number.isNaN(dueDate.getTime()) && dueDate < new Date();
  });
  const calibrationResults = resultsList.filter(
    (result) => result.status === "CALIBRATED" || result.status === "APPROVED"
  );
  const publishedResults = resultsList.filter(
    (result) => result.status === "PUBLISHED" || Boolean(result.published_at)
  );

  // Chart data: group assignments by cycle or form (filtered by chartRange if created_at exists)
  const nowMs = Date.now();
  const rangeAssignments = assignments.filter((a) => {
    if (chartRange === "ALL" || !a.created_at) return true;
    const days = chartRange === "7D" ? 7 : 30;
    const diff = nowMs - new Date(a.created_at).getTime();
    return diff <= days * 24 * 60 * 60 * 1000;
  });

  const chartMap = new Map<string, number>();
  rangeAssignments.forEach((a) => {
    const rawLabel = (a.form_name || a.cycle_name || "Cycle").trim();
    const label = /^h+i+$/i.test(rawLabel) || /^(.)\1{3,}$/i.test(rawLabel)
      ? "Cycle"
      : rawLabel.slice(0, 14);
    chartMap.set(label, (chartMap.get(label) || 0) + 1);
  });

  const chartData =
    chartMap.size > 0
      ? Array.from(chartMap.entries()).map(([name, count]) => ({ name, count }))
      : [
          { name: t("Pending", "រង់ចាំ"), count: pendingAssignments.length },
          { name: t("Completed", "បានបញ្ចប់"), count: completedAssignments.length },
        ];

  // Table filtering
  const filteredAssignments = assignments.filter((a) => {
    if (statusTab === "PENDING") return !isCompletedItem(a);
    if (statusTab === "DRAFT") return !isCompletedItem(a) && a.evaluation_status === "DRAFT";
    if (statusTab === "COMPLETED") return isCompletedItem(a);
    return true;
  });

  const totalPendingPages = Math.max(1, Math.ceil(filteredAssignments.length / PENDING_PAGE_SIZE));
  const safePendingPage = Math.min(pendingPage, totalPendingPages);
  const pendingStart = (safePendingPage - 1) * PENDING_PAGE_SIZE;
  const paginatedRows = filteredAssignments.slice(pendingStart, pendingStart + PENDING_PAGE_SIZE);

  // Bottom Left: Breakdown by Relationship / Category
  const relCounts = new Map<string, number>();
  assignments.forEach((a) => {
    const key = a.relationship_type || "OTHER";
    relCounts.set(key, (relCounts.get(key) || 0) + 1);
  });
  const totalAsg = assignments.length || 1;
  const categoryBreakdown = Array.from(relCounts.entries())
    .map(([label, count]) => ({
      label,
      count,
      pct: Math.round((count / totalAsg) * 100),
    }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 5);

  const getInitials = (name: string) =>
    name
      .split(" ")
      .map((part) => part[0])
      .filter(Boolean)
      .slice(0, 2)
      .join("")
      .toUpperCase() || "US";

  return (
    <div className="space-y-6 pb-12 font-sans max-w-7xl mx-auto">
      {loadError && (
        <div role="alert" className="flex flex-col gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="font-semibold text-rose-900">Dashboard data unavailable</p>
            <p className="text-sm text-rose-700">{loadError}</p>
          </div>
          <button type="button" onClick={() => window.location.reload()} className="rounded-xl bg-rose-700 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-800">
            Retry
          </button>
        </div>
      )}
      <header>
        <h1 className="text-2xl font-bold tracking-tight text-slate-950">{t("Dashboard", "ផ្ទាំងគ្រប់គ្រង")}</h1>
        <p className="mt-1 text-sm text-slate-500">
          {t("Welcome back", "សូមស្វាគមន៍")}, {userName}. {t("Here is your evaluation overview.", "នេះជាទិដ្ឋភាពទូទៅនៃការវាយតម្លៃរបស់អ្នក។")}
        </p>
      </header>

      <section aria-labelledby="quick-actions-title" className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs">
        <h2 id="quick-actions-title" className="mb-3 text-sm font-bold text-slate-900">{t("Quick Actions", "សកម្មភាពរហ័ស")}</h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {[
            { label: t("New Form", "ទម្រង់ថ្មី"), href: "/admin/forms", icon: Plus, color: "bg-lime-100 text-lime-700" },
            { label: t("New Cycle", "វដ្តថ្មី"), href: "/admin/cycles", icon: RotateCw, color: "bg-emerald-100 text-emerald-700" },
            { label: t("Assign Evaluations", "ចាត់តាំងការវាយតម្លៃ"), href: "/admin/cycles", icon: UserCheck, color: "bg-sky-100 text-sky-700" },
            { label: t("Calibration Board", "ក្តារកែតម្រូវ"), href: "/admin/calibration", icon: SlidersHorizontal, color: "bg-violet-100 text-violet-700" },
            { label: t("Publish Results", "ផ្សព្វផ្សាយលទ្ធផល"), href: "/admin/cycles", icon: Send, color: "bg-amber-100 text-amber-700" },
            { label: t("View Reports", "មើលរបាយការណ៍"), href: "/reports", icon: BarChart3, color: "bg-rose-100 text-rose-700" },
          ].map((action) => (
            <Link key={`${action.href}-${action.label}`} href={action.href} className="group flex min-h-24 flex-col items-center justify-center gap-2 rounded-2xl text-center text-xs font-semibold text-slate-700 transition-all hover:-translate-y-0.5">
              <span className={`flex h-12 w-12 items-center justify-center rounded-[18px] ${action.color}`}>
                <action.icon className="h-5 w-5" />
              </span>
              <span className="max-w-28 leading-tight">{action.label}</span>
            </Link>
          ))}
        </div>
      </section>

      <section aria-label={t("Evaluation KPIs", "សូចនាករការវាយតម្លៃ")} className="space-y-4">
        {[
          [
            { label: t("Pending Reviews", "ការវាយតម្លៃរង់ចាំ"), value: loading ? "—" : String(pendingAssignments.length), detail: pendingAssignments.length ? `${draftAssignments.length} ${t("in draft", "កំពុងព្រាង")}` : t("All caught up", "បានបញ្ចប់ទាំងអស់"), icon: ClipboardCheck, badge: "bg-amber-100 text-amber-700" },
            { label: t("Completed Reviews", "ការវាយតម្លៃបានបញ្ចប់"), value: loading ? "—" : String(completedAssignments.length), detail: t("Submitted evaluations", "ការវាយតម្លៃបានដាក់ស្នើ"), icon: CheckCircle2, badge: "bg-emerald-100 text-emerald-700" },
            { label: t("Active Cycles", "វដ្តកំពុងដំណើរការ"), value: loading ? "—" : String(activeCycles.length), detail: activeCycles[0]?.name || t("No active cycles", "គ្មានវដ្តកំពុងដំណើរការ"), icon: Activity, badge: "bg-lime-100 text-lime-700" },
            { label: t("Performance Rating", "ចំណាត់ថ្នាក់"), value: loading ? "—" : latestResult?.final_grade ? `Grade ${latestResult.final_grade}` : "N/A", detail: latestResult?.final_score ? `${latestResult.final_score} pts` : t("Current published grade", "ចំណាត់ថ្នាក់ដែលផ្សព្វផ្សាយ"), icon: Award, badge: "bg-sky-100 text-sky-700" },
          ],
          [
            { label: t("Overdue / Drafts", "ហួសកាលកំណត់ / ព្រាង"), value: loading ? "—" : String(overdueAssignments.length + draftAssignments.length), detail: `${overdueAssignments.length} ${t("overdue", "ហួសកាលកំណត់")}`, icon: Calendar, badge: "bg-orange-100 text-orange-700" },
            { label: t("Submitted to Oracle", "បានដាក់ទៅ Oracle"), value: loading ? "—" : String(completedAssignments.length), detail: t("Oracle-backed submissions", "ការដាក់ស្នើតាម Oracle"), icon: Activity, badge: "bg-emerald-100 text-emerald-700" },
            { label: t("Calibration Adjustments", "ការកែតម្រូវ"), value: loading ? "—" : String(calibrationResults.length), detail: t("Calibrated or approved results", "លទ្ធផលកែតម្រូវ ឬអនុម័ត"), icon: SlidersHorizontal, badge: "bg-violet-100 text-violet-700" },
            { label: t("Published Results", "លទ្ធផលផ្សព្វផ្សាយ"), value: loading ? "—" : String(publishedResults.length), detail: t("Available to recipients", "អាចមើលដោយអ្នកទទួល"), icon: Send, badge: "bg-lime-100 text-lime-700" },
          ],
        ].map((row, rowIndex) => (
          <div key={rowIndex} className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {row.map((kpi) => (
              <div key={kpi.label} className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-slate-500">{kpi.label}</p>
                    <div className="mt-2 text-3xl font-bold tracking-tight text-[#0F172A] tabular-nums">{kpi.value}</div>
                  </div>
                  <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${kpi.badge}`}>
                    <kpi.icon className="h-5 w-5" />
                  </div>
                </div>
                <p className="mt-2 break-words text-xs font-semibold text-slate-500">{kpi.detail}</p>
              </div>
            ))}
          </div>
        ))}
      </section>

      {/* Row 2: Evaluation Activity Chart (Left) + Awaiting Review Queue (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left: Bar Chart */}
        <div className="lg:col-span-7 p-5 sm:p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2 mb-4">
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                {t("Evaluation activity", "សកម្មភាពវាយតម្លៃ")}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {t("Evaluations & responses by form or cycle", "ការវាយតម្លៃតាមទម្រង់ ឬវដ្ត")}
              </p>
            </div>

            <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800 text-[11px] font-semibold">
              {(["7D", "30D", "ALL"] as const).map((r) => (
                <button
                  key={r}
                  onClick={() => setChartRange(r)}
                  className={`px-2.5 py-1 rounded-lg transition-colors ${
                    chartRange === r
                      ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs"
                      : "text-slate-500 hover:text-slate-800 dark:text-slate-400"
                  }`}
                >
                  {r === "ALL" ? t("All", "ទាំងអស់") : r}
                </button>
              ))}
            </div>
          </div>

          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData} margin={{ top: 16, right: 8, left: 8, bottom: 0 }}>
                <defs>
                  <linearGradient id="evaluationActivityFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#A3E635" stopOpacity={0.52} />
                    <stop offset="100%" stopColor="#A3E635" stopOpacity={0.03} />
                  </linearGradient>
                </defs>
                <XAxis
                  dataKey="name"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: "#64748b", fontSize: 11, fontWeight: 500 }}
                />
                <Tooltip
                  cursor={{ fill: "rgba(148, 163, 184, 0.1)" }}
                  contentStyle={{
                    borderRadius: "12px",
                    border: "1px solid #e2e8f0",
                    fontSize: "12px",
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="count"
                  stroke="#22C55E"
                  strokeWidth={3}
                  fill="url(#evaluationActivityFill)"
                  activeDot={{ r: 5, fill: "#0F2E24", stroke: "#A3E635", strokeWidth: 3 }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Right: Awaiting Review Queue */}
        <div className="lg:col-span-5 p-5 sm:p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              {t("Awaiting review", "កំពុងរង់ចាំការវាយតម្លៃ")}
            </h2>
            <Link
              href="/my-evaluations"
              className="text-xs font-semibold text-emerald-700 hover:text-emerald-800 dark:text-emerald-400 hover:underline"
            >
              {t("View all", "មើលទាំងអស់")}
            </Link>
          </div>

          <div className="space-y-3 flex-1">
            {loading ? (
              <div className="py-10 text-center text-slate-400 text-xs">
                <Loader2 className="w-5 h-5 animate-spin mx-auto mb-2" />
                {t("Loading...", "កំពុងផ្ទុក...")}
              </div>
            ) : pendingAssignments.length === 0 ? (
              <div className="py-10 text-center text-slate-500 dark:text-slate-400 space-y-1.5">
                <CheckCircle2 className="w-7 h-7 mx-auto text-emerald-500" />
                <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                  {t("No pending evaluations", "គ្មានការវាយតម្លៃរង់ចាំទេ")}
                </p>
                <Link href="/my-evaluations" className="inline-flex text-xs font-semibold text-emerald-700 hover:underline">
                  {t("Open evaluations", "បើកការវាយតម្លៃ")}
                </Link>
              </div>
            ) : (
              pendingAssignments.slice(0, 4).map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-3 py-2 border-b last:border-b-0 border-slate-100 dark:border-slate-800/80"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-bold flex items-center justify-center shrink-0">
                      {getInitials(item.evaluatee_name)}
                    </div>
                    <div className="min-w-0">
                      <p className="break-words text-xs font-semibold text-slate-900 dark:text-white">
                        {item.evaluatee_name}
                      </p>
                      <p className="break-words text-[11px] text-slate-500 dark:text-slate-400">
                        {item.relationship_type} • {item.cycle_name}
                      </p>
                    </div>
                  </div>

                  <Link
                    href={`/my-evaluations/${item.evaluation_id || item.id}`}
                    className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 shrink-0 transition-colors"
                  >
                    {t("Review", "ពិនិត្យ")}
                  </Link>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Row 3: Full-Width Evaluations Table with Filter Pills & 10-per-page Pagination */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              {t("Evaluations", "បញ្ជីការវាយតម្លៃ")}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {t("Welcome back", "សូមស្វាគមន៍")}, {userName}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 text-xs font-semibold">
            {(
              [
                { key: "ALL", label: `${t("All", "ទាំងអស់")} ${assignments.length}` },
                { key: "PENDING", label: `${t("Pending", "រង់ចាំ")} ${pendingAssignments.length}` },
                { key: "DRAFT", label: `${t("Draft", "ព្រាង")} ${draftAssignments.length}` },
                { key: "COMPLETED", label: `${t("Completed", "បានបញ្ចប់")} ${completedAssignments.length}` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.key}
                onClick={() => {
                  setStatusTab(tab.key);
                  setPendingPage(1);
                }}
                className={`px-3 py-1.5 rounded-full transition-colors ${
                  statusTab === tab.key
                    ? "bg-slate-900 text-white dark:bg-white dark:text-slate-900"
                    : "border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          {loading ? (
            <div className="py-12 text-center text-slate-400">
              <Loader2 className="w-6 h-6 animate-spin mx-auto mb-2" />
              <p className="text-xs">{t("Loading evaluations...", "កំពុងផ្ទុក...")}</p>
            </div>
          ) : paginatedRows.length === 0 ? (
            <div className="py-12 text-center text-slate-500 dark:text-slate-400 text-xs">
              <p>{t("No evaluations found in this category.", "រកមិនឃើញការវាយតម្លៃទេ។")}</p>
              <Link href="/my-evaluations" className="mt-3 inline-flex font-semibold text-emerald-700 hover:underline">
                {t("Open evaluations", "បើកការវាយតម្លៃ")}
              </Link>
            </div>
          ) : (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 dark:border-slate-800 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  <th className="py-3 px-5">{t("Evaluatee / Form", "អ្នកត្រូវវាយតម្លៃ / ទម្រង់")}</th>
                  <th className="py-3 px-4">{t("Role", "តួនាទី")}</th>
                  <th className="py-3 px-4">{t("Cycle", "វដ្ត")}</th>
                  <th className="py-3 px-4">{t("Status", "ស្ថានភាព")}</th>
                  <th className="py-3 px-4">{t("Due Date", "កាលកំណត់")}</th>
                  <th className="py-3 px-5 text-right">{t("Actions", "សកម្មភាព")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-xs">
                {paginatedRows.map((asg) => {
                  const done = isCompletedItem(asg);
                  return (
                    <tr
                      key={asg.id}
                      className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      <td className="py-3.5 px-5 font-semibold text-slate-900 dark:text-white">
                        {asg.evaluatee_name}
                        {asg.form_name && (
                          <span className="block text-[11px] font-normal text-slate-500 dark:text-slate-400">
                            {asg.form_name}
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-slate-600 dark:text-slate-300">
                        {asg.relationship_type}
                      </td>
                      <td className="break-words py-3.5 px-4 text-slate-600 dark:text-slate-300 max-w-[200px]">
                        {asg.cycle_name}
                      </td>
                      <td className="py-3.5 px-4">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                            done
                              ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-400"
                              : asg.evaluation_status === "DRAFT"
                              ? "bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-400"
                              : "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-400"
                          }`}
                        >
                          {done ? t("Completed", "បានបញ្ចប់") : asg.evaluation_status || "Pending"}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-slate-500 dark:text-slate-400 tabular-nums">
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="w-3.5 h-3.5 text-slate-400" />
                          {asg.due_date || "—"}
                        </span>
                      </td>
                      <td className="py-3.5 px-5 text-right">
                        <Link
                          href={`/my-evaluations/${asg.evaluation_id || asg.id}`}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 font-semibold transition-colors"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>{done ? t("View", "មើល") : t("Open", "បើក")}</span>
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>

        {/* Pagination Footer (10 per page) */}
        {!loading && filteredAssignments.length > 0 && (
          <div className="px-5 py-3 border-t border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs">
            <span className="text-slate-500 dark:text-slate-400 tabular-nums">
              {t(
                `Showing ${pendingStart + 1}–${Math.min(pendingStart + PENDING_PAGE_SIZE, filteredAssignments.length)} of ${filteredAssignments.length}`,
                `បង្ហាញ ${pendingStart + 1}–${Math.min(pendingStart + PENDING_PAGE_SIZE, filteredAssignments.length)} នៃ ${filteredAssignments.length}`
              )}
            </span>

            {totalPendingPages > 1 && (
              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => setPendingPage((p) => Math.max(1, p - 1))}
                  disabled={safePendingPage === 1}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  <span>{t("Prev", "មុន")}</span>
                </button>

                {Array.from({ length: totalPendingPages }, (_, idx) => idx + 1).map((pageNum) => (
                  <button
                    key={pageNum}
                    onClick={() => setPendingPage(pageNum)}
                    className={`min-w-[28px] h-7 px-2 rounded-lg font-semibold tabular-nums transition-colors ${
                      pageNum === safePendingPage
                        ? "bg-slate-900 text-white dark:bg-white dark:text-slate-900"
                        : "border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                    }`}
                  >
                    {pageNum}
                  </button>
                ))}

                <button
                  onClick={() => setPendingPage((p) => Math.min(totalPendingPages, p + 1))}
                  disabled={safePendingPage === totalPendingPages}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40"
                >
                  <span>{t("Next", "បន្ទាប់")}</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Row 4: Bottom Split — Relationship Breakdown (Left) + Published Results Queue (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left: Role breakdown donut */}
        <div className="lg:col-span-5 p-5 sm:p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-4">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            {t("Evaluations by role type", "ការវាយតម្លៃតាមប្រភេទតួនាទី")}
          </h3>

          {categoryBreakdown.length === 0 ? (
            <p className="text-xs text-slate-400 py-6 text-center">
              {t("No evaluation data yet.", "មិនទាន់មានទិន្នន័យនៅឡើយទេ។")}
            </p>
          ) : (
            <div className="grid grid-cols-[150px_1fr] items-center gap-4">
              <div className="h-40">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={categoryBreakdown}
                      dataKey="count"
                      nameKey="label"
                      cx="50%"
                      cy="50%"
                      innerRadius={48}
                      outerRadius={72}
                      paddingAngle={3}
                      stroke="none"
                    >
                      {categoryBreakdown.map((_, index) => (
                        <Cell key={index} fill={["#22C55E", "#A3E635", "#84CC16", "#0F2E24", "#64748B"][index % 5]} />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="space-y-2">
                {categoryBreakdown.map((item, index) => (
                  <div key={item.label} className="flex items-center justify-between gap-3 text-xs">
                    <span className="flex items-center gap-2 min-w-0 text-slate-600 dark:text-slate-300">
                      <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: ["#22C55E", "#A3E635", "#84CC16", "#0F2E24", "#64748B"][index % 5] }} />
                      <span className="break-words">{item.label}</span>
                    </span>
                    <span className="font-semibold text-slate-800 dark:text-slate-200 tabular-nums">{item.pct}%</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Right: Recent Published Results */}
        <div className="lg:col-span-7 p-5 sm:p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              {t("Recent results & scores", "លទ្ធផល និងពិន្ទុថ្មីៗ")}
            </h3>
            <Link
              href="/my-results"
              className="text-xs font-semibold text-emerald-700 hover:text-emerald-800 dark:text-emerald-400 hover:underline"
            >
              {t("Open results", "បើកលទ្ធផល")}
            </Link>
          </div>

          {resultsList.length === 0 ? (
            <p className="text-xs text-slate-400 py-6 text-center">
              {t("No published results yet.", "មិនទាន់មានលទ្ធផលផ្សព្វផ្សាយទេ។")}
            </p>
          ) : (
            <div className="space-y-2.5">
              {resultsList.slice(0, 3).map((res) => (
                <div
                  key={res.id}
                  className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200/70 dark:border-slate-800 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="break-words text-xs font-semibold text-slate-900 dark:text-white">
                      {res.cycle_name}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      Grade <strong className="text-slate-800 dark:text-slate-200">{res.final_grade || "—"}</strong> •{" "}
                      {res.final_score ? `${res.final_score} pts` : "Pending"} • {res.response_count || 0} responses
                    </p>
                  </div>

                  <Link
                    href={`/my-results/${res.id}`}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#22C55E] hover:bg-[#16A34A] text-white text-xs font-semibold shrink-0 transition-colors"
                  >
                    <span>{t("View", "មើល")}</span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
