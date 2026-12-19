"use client";

import React, { useState, useEffect } from "react";
import {
  RotateCw,
  Plus,
  Play,
  Calculator,
  Send,
  Calendar,
  Layers,
  CheckCircle2,
  AlertCircle,
  EyeOff,
  Users,
  Award,
  ChevronRight,
  Loader2,
  X,
  Archive,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";

interface Cycle {
  id: number;
  code: string;
  name: string;
  description: string;
  created_at?: string | null;
  evaluation_type_id: number;
  type_name: string;
  period_id: number;
  period_name: string;
  start_date: string;
  end_date: string;
  self_review_deadline: string | null;
  evaluator_deadline: string | null;
  calibration_deadline: string | null;
  result_release_date: string | null;
  status: string;
  is_anonymous: boolean;
  created_by_name: string;
  assignments_count: number;
  results_count: number;
  submissions_count: number;
  cycle_forms?: Array<{ form_id: number; form_name: string; form_code: string; form_status: string }>;
  scopes?: CycleScope[];
}

interface CycleScope {
  id: number;
  cycle_id: number;
  org_unit_id: number | null;
  org_unit_name: string | null;
  position_id: number | null;
  position_title: string | null;
  include_sub_units: boolean;
}

interface Period {
  id: number;
  code: string;
  name: string;
}

interface EvalType {
  id: number;
  code: string;
  name: string;
}

interface FormOption {
  id: number;
  code: string;
  name: string;
  evaluation_type_id: number;
  status: string;
}

interface UserOption {
  id: number;
  username: string;
  full_name?: string;
  first_name?: string;
  last_name?: string;
}

const sortCyclesNewestFirst = (cycles: Cycle[]) =>
  [...cycles].sort((a, b) => {
    const aCreatedAt = a.created_at ? Date.parse(a.created_at) : Number.NaN;
    const bCreatedAt = b.created_at ? Date.parse(b.created_at) : Number.NaN;
    const aHasCreatedAt = Number.isFinite(aCreatedAt);
    const bHasCreatedAt = Number.isFinite(bCreatedAt);

    if (aHasCreatedAt && bHasCreatedAt && aCreatedAt !== bCreatedAt) {
      return bCreatedAt - aCreatedAt;
    }
    if (aHasCreatedAt !== bHasCreatedAt) {
      return aHasCreatedAt ? -1 : 1;
    }
    return b.id - a.id;
  });

const getCycleDateError = (
  startDate: string,
  endDate: string,
  selfDeadline: string,
  evalDeadline: string,
  calibDeadline: string,
  releaseDate: string,
) => {
  if (startDate && endDate && endDate < startDate) {
    return "Cycle end date must be on or after the start date.";
  }

  const deadlines = [
    ["Self-review deadline", selfDeadline],
    ["Evaluator deadline", evalDeadline],
    ["Calibration deadline", calibDeadline],
    ["Results release date", releaseDate],
  ].filter((entry): entry is [string, string] => Boolean(entry[1]));

  for (const [label, date] of deadlines) {
    if (startDate && date < startDate) {
      return `${label} cannot be earlier than the cycle start date.`;
    }
  }

  if (selfDeadline && endDate && selfDeadline > endDate) {
    return "Self-review deadline must be on or before the cycle end date.";
  }

  if (evalDeadline && endDate && evalDeadline > endDate) {
    return "Evaluator deadline must be on or before the cycle end date.";
  }

  for (let index = 1; index < deadlines.length; index += 1) {
    if (deadlines[index][1] < deadlines[index - 1][1]) {
      return `${deadlines[index][0]} must be on or after the ${deadlines[index - 1][0].toLowerCase()}.`;
    }
  }

  return null;
};

const getCycleDeleteBlockReason = (cycle: Cycle) => {
  if (cycle.assignments_count > 0 || cycle.results_count > 0) {
    return "Cannot delete: cycle has assignments or results. Archive instead.";
  }
  if (cycle.submissions_count > 0) {
    return "Cannot delete: cycle has submitted evaluations. Archive instead.";
  }
  if (cycle.status === "CLOSED") {
    return "This cycle is already archived. Only empty DRAFT or OPEN cycles can be deleted.";
  }
  if (cycle.status === "PUBLISHED") {
    return "Published cycles cannot be deleted. Archive instead.";
  }
  if (cycle.status !== "DRAFT" && cycle.status !== "OPEN") {
    return "Only empty DRAFT or OPEN cycles can be deleted. Close/archive instead.";
  }
  return null;
};

const getApiErrorMessage = (payload: unknown, fallback: string) => {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) return fallback;
  const body = payload as Record<string, unknown>;
  for (const key of ["detail", "error"]) {
    if (typeof body[key] === "string") return body[key];
  }
  const messages = Object.values(body).flatMap((value) => {
    if (typeof value === "string") return [value];
    if (Array.isArray(value)) return value.filter((item): item is string => typeof item === "string");
    return [];
  });
  return messages.join(" ") || fallback;
};

export default function CyclesScopePage() {
  const [cycles, setCycles] = useState<Cycle[]>([]);
  const [periods, setPeriods] = useState<Period[]>([]);
  const [types, setTypes] = useState<EvalType[]>([]);
  const [forms, setForms] = useState<FormOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [actionLoading, setActionLoading] = useState<number | null>(null);
  const [deleteCycle, setDeleteCycle] = useState<Cycle | null>(null);
  const [scopeRemovalLoading, setScopeRemovalLoading] = useState<number | null>(null);

  // Form state
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [typeId, setTypeId] = useState<number | "">("");
  const [periodId, setPeriodId] = useState<number | "">("");
  const [startDate, setStartDate] = useState("2026-09-01");
  const [endDate, setEndDate] = useState("2027-06-30");
  const [selfDeadline, setSelfDeadline] = useState("2026-11-15");
  const [evalDeadline, setEvalDeadline] = useState("2026-12-01");
  const [calibDeadline, setCalibDeadline] = useState("2026-12-15");
  const [releaseDate, setReleaseDate] = useState("2027-01-05");
  const [isAnonymous, setIsAnonymous] = useState(false);
  const [formId, setFormId] = useState<number | "">("");
  const [users, setUsers] = useState<UserOption[]>([]);
  const [showAssignModal, setShowAssignModal] = useState(false);
  const [assignCycleId, setAssignCycleId] = useState<number | "">("");
  const [evaluatorId, setEvaluatorId] = useState<number | "">("");
  const [evaluateeId, setEvaluateeId] = useState<number | "">("");
  const [detailCycle, setDetailCycle] = useState<Cycle | null>(null);
  const [detailFormId, setDetailFormId] = useState<number | "">("");
  const [detailName, setDetailName] = useState("");
  const [detailStartDate, setDetailStartDate] = useState("");
  const [detailEndDate, setDetailEndDate] = useState("");
  const createDateError = getCycleDateError(
    startDate,
    endDate,
    selfDeadline,
    evalDeadline,
    calibDeadline,
    releaseDate,
  );

  const openCycleDetail = (cycle: Cycle) => {
    setDetailCycle(cycle);
    setDetailFormId(cycle.cycle_forms?.[0]?.form_id || "");
    setDetailName(cycle.name);
    setDetailStartDate(cycle.start_date);
    setDetailEndDate(cycle.end_date);
  };

  const handleSaveCycleDetail = async () => {
    if (!detailCycle) return;
    try {
      const res = await fetch(`/api/proxy/v1/cycles/${detailCycle.id}/`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: detailName,
          start_date: detailStartDate,
          end_date: detailEndDate,
          form_id: detailFormId ? Number(detailFormId) : undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(getApiErrorMessage(data, "Failed to save cycle"));
        return;
      }
      setCycles((current) => current.map((cycle) => cycle.id === data.id ? data : cycle));
      setDetailCycle(data);
      toast.success(detailFormId ? "Form attached" : "Cycle saved");
    } catch {
      toast.error("Network error saving cycle");
    }
  };

  const fetchCycles = async () => {
    setLoadError(null);
    try {
      const res = await fetch("/api/proxy/v1/cycles/");
      if (res.ok) {
        const data = await res.json();
        const fetchedCycles = Array.isArray(data) ? data : (Array.isArray(data?.results) ? data.results : []);
        setCycles(sortCyclesNewestFirst(fetchedCycles));
      } else {
        setLoadError("We couldn't load evaluation cycles.");
      }
    } catch {
      setLoadError("We couldn't reach the evaluation service.");
      toast.error("Failed to load evaluation cycles");
    } finally {
      setLoading(false);
    }
  };

  const fetchLookups = async () => {
    try {
      const [pRes, tRes, fRes] = await Promise.all([
        fetch("/api/proxy/v1/academic-periods/"),
        fetch("/api/proxy/v1/evaluation-types/"),
        fetch("/api/proxy/v1/forms/")
      ]);
      if (pRes.ok) {
        const pData = await pRes.json();
        setPeriods(Array.isArray(pData) ? pData : (Array.isArray(pData?.results) ? pData.results : []));
      }
      if (tRes.ok) {
        const tData = await tRes.json();
        setTypes(Array.isArray(tData) ? tData : (Array.isArray(tData?.results) ? tData.results : []));
      }
      if (fRes.ok) {
        const fData = await fRes.json();
        setForms(Array.isArray(fData) ? fData : (Array.isArray(fData?.results) ? fData.results : []));
      }
      const uRes = await fetch("/api/proxy/v1/users/");
      if (uRes.ok) {
        const uData = await uRes.json();
        setUsers(Array.isArray(uData) ? uData : (Array.isArray(uData?.results) ? uData.results : []));
      }
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    fetchCycles();
    fetchLookups();
  }, []);

  const handleCreateAssignment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!assignCycleId || !evaluatorId || !evaluateeId) return;
    try {
      const res = await fetch(`/api/proxy/v1/cycles/${assignCycleId}/assignments/`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          evaluator_id: evaluatorId,
          evaluatee_id: evaluateeId,
          relationship_type: "PEER",
        }),
      });
      const data = await res.json();
      if (res.ok) {
        toast.success(data.created ? "Assignment created" : "Assignment already exists");
        setShowAssignModal(false);
        fetchCycles();
      } else {
        const detail = typeof data.details?.form_id === "string"
          ? data.details.form_id
          : typeof data.form_id === "string"
            ? data.form_id
            : data.error || data.detail;
        toast.error(detail || "Failed to create assignment");
      }
    } catch {
      toast.error("Network error creating assignment");
    }
  };

  const handleCreateCycle = async (e: React.FormEvent) => {
    e.preventDefault();
    if (createDateError) {
      toast.error(createDateError);
      return;
    }

    try {
      const res = await fetch("/api/proxy/v1/cycles/", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code: code.trim().toUpperCase(),
          name: name.trim(),
          description: description.trim() || null,
          evaluation_type_id: typeId ? Number(typeId) : undefined,
          form_id: formId ? Number(formId) : undefined,
          period_id: periodId ? Number(periodId) : null,
          start_date: startDate,
          end_date: endDate,
          self_review_deadline: selfDeadline || null,
          evaluator_deadline: evalDeadline || null,
          calibration_deadline: calibDeadline || null,
          result_release_date: releaseDate || null,
          status: "DRAFT",
          is_anonymous: isAnonymous,
        }),
      });
      if (res.ok) {
        toast.success("Evaluation cycle created successfully");
        setShowCreateModal(false);
        setCode("");
        setName("");
        setDescription("");
        setFormId("");
        await fetchCycles();
      } else {
        const err: unknown = await res.json();
        toast.error(getApiErrorMessage(err, "Failed to create cycle"));
      }
    } catch {
      toast.error("Network error creating cycle");
    }
  };

  const handleGenerateAssignments = async (id: number) => {
    setActionLoading(id);
    try {
      const res = await fetch(`/api/proxy/v1/cycles/${id}/generate-assignments/`, {
        method: "POST"
      });
      const data = await res.json();
      if (res.ok && data.success) {
        toast.success(data.message);
        fetchCycles();
      } else {
        toast.error(data.error || "Assignment generation failed");
      }
    } catch {
      toast.error("Error executing PL/SQL generate_assignments");
    } finally {
      setActionLoading(null);
    }
  };

  const handleCalculateResults = async (id: number) => {
    setActionLoading(id);
    try {
      const res = await fetch(`/api/proxy/v1/cycles/${id}/calculate-results/`, {
        method: "POST"
      });
      const data = await res.json();
      if (res.ok && data.success) {
        toast.success(data.message);
        fetchCycles();
      } else {
        toast.error(data.error || "Scoring calculation failed");
      }
    } catch {
      toast.error("Error executing PL/SQL calculate_results");
    } finally {
      setActionLoading(null);
    }
  };

  const handlePublishResults = async (id: number) => {
    setActionLoading(id);
    try {
      const res = await fetch(`/api/proxy/v1/cycles/${id}/publish-results/`, {
        method: "POST"
      });
      const data = await res.json();
      if (res.ok && data.success) {
        toast.success(data.message);
        fetchCycles();
      } else {
        toast.error(data.error || "Publishing failed");
      }
    } catch {
      toast.error("Error executing PL/SQL publish_results");
    } finally {
      setActionLoading(null);
    }
  };

  const handleCloseCycle = async (cycleId: number) => {
    if (!confirm("Are you sure you want to close/archive this evaluation cycle? It will become read-only.")) return;
    setActionLoading(cycleId);
    try {
      const res = await fetch(`/api/proxy/v1/cycles/${cycleId}/close/`, {
        method: "POST"
      });
      const data = await res.json();
      if (res.ok && data.success) {
        toast.success(data.message);
        fetchCycles();
      } else {
        toast.error(data.error || data.detail || "Failed to close cycle");
      }
    } catch {
      toast.error("Error closing evaluation cycle");
    } finally {
      setActionLoading(null);
    }
  };

  const handleDeleteCycle = async () => {
    if (!deleteCycle) return;
    const cycleId = deleteCycle.id;
    setActionLoading(cycleId);
    try {
      const res = await fetch(`/api/proxy/v1/cycles/${cycleId}/`, { method: "DELETE" });
      const data: unknown = await res.json();
      if (!res.ok) {
        toast.error(getApiErrorMessage(data, "Unable to delete this cycle."));
        return;
      }
      setCycles((current) => current.filter((cycle) => cycle.id !== cycleId));
      setDeleteCycle(null);
      toast.success("Evaluation cycle deleted");
    } catch {
      toast.error("Network error deleting cycle");
    } finally {
      setActionLoading(null);
    }
  };

  const handleRemoveScope = async (scopeId: number) => {
    if (!detailCycle) return;
    const scope = detailCycle.scopes?.find((item) => item.id === scopeId);
    if (!scope) return;
    const isLastScope = detailCycle.scopes?.length === 1;
    const confirmation = isLastScope
      ? "Removing the last scope makes this cycle apply to all eligible users. Remove it?"
      : "Remove this scope from the evaluation cycle?";
    if (!window.confirm(confirmation)) return;

    setScopeRemovalLoading(scopeId);
    try {
      const res = await fetch(
        `/api/proxy/v1/cycles/${detailCycle.id}/scopes/${scopeId}/`,
        { method: "DELETE" },
      );
      const data: unknown = await res.json();
      if (!res.ok) {
        toast.error(getApiErrorMessage(data, "Unable to remove this scope."));
        return;
      }
      setDetailCycle((current) => current
        ? { ...current, scopes: current.scopes?.filter((item) => item.id !== scopeId) }
        : current);
      setCycles((current) => current.map((cycle) => cycle.id === detailCycle.id
        ? { ...cycle, scopes: cycle.scopes?.filter((item) => item.id !== scopeId) }
        : cycle));
      toast.success("Cycle scope removed");
    } catch {
      toast.error("Network error removing cycle scope");
    } finally {
      setScopeRemovalLoading(null);
    }
  };

  const filteredCycles = sortCyclesNewestFirst(cycles.filter((c) => {
    if (statusFilter === "ALL") return true;
    if (statusFilter === "ACTIVE") return c.status === "ACTIVE" || c.status === "OPEN";
    return c.status === statusFilter;
  }));

  return (
    <div className="space-y-8">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
              Evaluation Cycles & Scope
            </h1>
            <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-400">
              Oracle Engine
            </span>
          </div>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Manage annual performance reviews, 360 feedback, automated assignment generation, and results scoring.
          </p>
        </div>

        <button
          onClick={() => setShowCreateModal(true)}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#22C55E] hover:bg-[#16A34A] text-white text-sm font-medium shadow-sm transition-all"
        >
          <Plus className="w-4 h-4" />
          <span>New Evaluation Cycle</span>
        </button>
      </div>

      {/* Filter Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-200 dark:border-slate-800 pb-3 overflow-x-auto">
        {["ALL", "ACTIVE", "DRAFT", "CALIBRATION", "PUBLISHED", "CLOSED"].map((s) => (
          <button
            key={s}
            onClick={() => setStatusFilter(s)}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
              statusFilter === s
                ? "bg-[#0F2E24] text-white"
                : "text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
            }`}
          >
            {s}
          </button>
        ))}
      </div>

      {/* Cycles List */}
      {loading ? (
        <div className="py-20 text-center flex flex-col items-center justify-center text-slate-400">
          <Loader2 className="w-8 h-8 animate-spin text-emerald-700 mb-3" />
          <p className="text-sm">Loading cycles from Oracle Database...</p>
        </div>
      ) : loadError ? (
        <div className="p-10 text-center rounded-2xl border border-rose-200 bg-rose-50">
          <h3 className="text-base font-semibold text-rose-900">Unable to load cycles</h3>
          <p className="mt-1 text-sm text-rose-700">{loadError}</p>
          <button
            type="button"
            onClick={() => { setLoading(true); fetchCycles(); }}
            className="mt-4 rounded-xl bg-rose-700 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-800"
          >
            Try again
          </button>
        </div>
      ) : filteredCycles.length === 0 ? (
        <div className="p-12 text-center rounded-2xl border border-dashed border-slate-300 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/50">
          <RotateCw className="w-10 h-10 text-slate-400 mx-auto mb-3" />
          <h3 className="text-base font-semibold text-slate-900 dark:text-white">No evaluation cycles found</h3>
          <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
            Get started by creating your first annual performance review or course evaluation cycle.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6">
          {(Array.isArray(filteredCycles) ? filteredCycles : []).map((cycle) => (
            <div
              key={cycle.id}
              role="button"
              tabIndex={0}
              onClick={() => openCycleDetail(cycle)}
              onKeyDown={(event) => {
                if (event.target !== event.currentTarget) return;
                if (event.key === "Enter" || event.key === " ") openCycleDetail(cycle);
              }}
              className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-[0_8px_30px_rgba(15,23,42,0.04)] p-5 sm:p-6 hover:border-emerald-200 dark:hover:border-emerald-900 transition-all"
            >
              <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-6">
                <div className="space-y-4 max-w-3xl">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="font-mono text-xs px-2.5 py-1 rounded-full bg-[#ECFCCB] text-[#365314] font-bold">
                      {cycle.code}
                    </span>
                    <span
                      className={`text-xs px-2.5 py-0.5 rounded-full font-semibold ${
                        cycle.status === "ACTIVE" || cycle.status === "OPEN"
                          ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400"
                          : cycle.status === "PUBLISHED"
                          ? "bg-lime-100 text-lime-800 dark:bg-lime-950/60 dark:text-lime-300"
                          : cycle.status === "CALIBRATION"
                          ? "bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-400"
                          : cycle.status === "CLOSED"
                          ? "bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300"
                          : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400"
                      }`}
                    >
                      {cycle.status}
                    </span>
                    {cycle.is_anonymous && (
                      <span className="inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded bg-purple-50 dark:bg-purple-950/40 text-purple-700 dark:text-purple-300 font-medium">
                        <EyeOff className="w-3 h-3" />
                        Anonymous
                      </span>
                    )}
                    <span className="text-xs text-slate-500">
                      <span className="mr-1 text-slate-400">Evaluation type</span>
                      <strong className="text-slate-700 dark:text-slate-300">{cycle.type_name}</strong>
                    </span>
                  </div>

                  <div>
                    <h2 className="break-words text-xl font-bold tracking-tight text-slate-950 dark:text-white">{cycle.name}</h2>
                    {cycle.cycle_forms?.length ? (
                      <p className="break-words text-xs text-slate-500 dark:text-slate-300 mt-1">
                        Attached form: <strong className="text-slate-700 dark:text-slate-200">{(() => {
                          const uniqueForms = Array.from(
                            new Map(cycle.cycle_forms.map((form) => [form.form_id, form])).values()
                          );
                          return uniqueForms
                            .map((form) => `${form.form_code} — ${form.form_name} (${form.form_status})`)
                            .join(", ");
                        })()}</strong>
                      </p>
                    ) : (
                      <p className="text-xs text-amber-600 mt-1">No form attached</p>
                    )}
                    {cycle.description && (
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 line-clamp-2">
                        {cycle.description}
                      </p>
                    )}
                  </div>

                  {/* Milestones */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1 text-xs text-slate-600 dark:text-slate-400">
                    <div className="rounded-xl bg-slate-50/80 dark:bg-slate-800/50 px-3 py-2.5">
                      <span className="text-slate-400 block text-[10px] uppercase font-semibold">Duration</span>
                      <span className="font-semibold text-slate-700 dark:text-slate-200">
                        {cycle.start_date} ~ {cycle.end_date}
                      </span>
                    </div>
                    <div className="rounded-xl bg-slate-50/80 dark:bg-slate-800/50 px-3 py-2.5">
                      <span className="text-slate-400 block text-[10px] uppercase font-semibold">Evaluator Due</span>
                      <span className="font-semibold text-slate-700 dark:text-slate-200">
                        {cycle.evaluator_deadline || "Not set"}
                      </span>
                    </div>
                    <div className="rounded-xl bg-slate-50/80 dark:bg-slate-800/50 px-3 py-2.5">
                      <span className="text-slate-400 block text-[10px] uppercase font-semibold">Calibration</span>
                      <span className="font-semibold text-slate-700 dark:text-slate-200">
                        {cycle.calibration_deadline || "Not set"}
                      </span>
                    </div>
                    <div className="rounded-xl bg-slate-50/80 dark:bg-slate-800/50 px-3 py-2.5">
                      <span className="text-slate-400 block text-[10px] uppercase font-semibold">Results Release</span>
                      <span className="font-semibold text-slate-700 dark:text-slate-200">
                        {cycle.result_release_date || "Not set"}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Metrics & Workflow Trigger Actions */}
                <div className="flex w-full flex-col items-start justify-between gap-4 border-t pt-4 lg:w-72 lg:border-l lg:border-t-0 lg:pl-5 lg:pt-0 border-slate-100 dark:border-slate-800 shrink-0">
                  <div className="grid w-full grid-cols-2 gap-2 text-xs">
                    <div className="rounded-xl bg-slate-50 px-3 py-2.5 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                      <Users className="mb-1 h-4 w-4 text-emerald-600" />
                      <strong className="block text-lg text-slate-950 dark:text-white">{cycle.assignments_count}</strong>
                      <span>Assignments</span>
                    </div>
                    <div className="rounded-xl bg-slate-50 px-3 py-2.5 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                      <Award className="mb-1 h-4 w-4 text-lime-700" />
                      <strong className="block text-lg text-slate-950 dark:text-white">{cycle.results_count}</strong>
                      <span>Results</span>
                    </div>
                  </div>

                  <div className="flex w-full flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={!cycle.cycle_forms?.length}
                      title={!cycle.cycle_forms?.length ? "Attach a form first" : "Create a manual assignment"}
                      onClick={(event) => {
                        event.stopPropagation();
                        if (!cycle.cycle_forms?.length) return;
                        setAssignCycleId(cycle.id);
                        setEvaluatorId("");
                        setEvaluateeId("");
                        setShowAssignModal(true);
                      }}
                      className="inline-flex min-h-9 items-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 text-xs font-semibold transition-colors disabled:bg-slate-100 disabled:text-slate-400 disabled:cursor-not-allowed disabled:opacity-100"
                    >
                      <Users className="w-3.5 h-3.5" />
                      <span>Manual Assign</span>
                    </button>
                    {!cycle.cycle_forms?.length && (
                      <span className="w-full rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-[11px] font-semibold text-amber-800">
                        Attach a form first
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={(event) => {
                        event.stopPropagation();
                        handleGenerateAssignments(cycle.id);
                      }}
                      disabled={actionLoading === cycle.id}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 text-xs font-semibold transition-colors disabled:opacity-50"
                      title="Run Oracle PKG_EVALUATION.generate_assignments"
                    >
                      {actionLoading === cycle.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Play className="w-3.5 h-3.5 text-emerald-700" />}
                      <span>Assign</span>
                    </button>

                    <button
                      type="button"
                      onClick={(event) => {
                        event.stopPropagation();
                        handleCalculateResults(cycle.id);
                      }}
                      disabled={actionLoading === cycle.id}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 text-xs font-semibold transition-colors disabled:opacity-50"
                      title="Run Oracle PKG_EVALUATION.calculate_results"
                    >
                      <Calculator className="w-3.5 h-3.5" />
                      <span>Calculate</span>
                    </button>

                    {cycle.status !== "PUBLISHED" && cycle.status !== "CLOSED" && (
                      <button
                        type="button"
                        onClick={(event) => {
                          event.stopPropagation();
                          handlePublishResults(cycle.id);
                        }}
                        disabled={actionLoading === cycle.id}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#22C55E] hover:bg-[#16A34A] text-white text-xs font-semibold transition-colors disabled:opacity-50"
                        title="Run Oracle PKG_EVALUATION.publish_results"
                      >
                        <Send className="w-3.5 h-3.5" />
                        <span>Publish</span>
                      </button>
                    )}

                    {cycle.status !== "CLOSED" ? (
                      <button
                        type="button"
                        onClick={(event) => {
                          event.stopPropagation();
                          handleCloseCycle(cycle.id);
                        }}
                        disabled={actionLoading === cycle.id}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-900 text-white text-xs font-semibold transition-colors disabled:opacity-50 shadow-xs"
                        title={cycle.status === "PUBLISHED" ? "Archive and close completed cycle" : "Close and archive this cycle"}
                      >
                        <Archive className="w-3.5 h-3.5" />
                        <span>{cycle.status === "PUBLISHED" ? "Archive" : "Close"}</span>
                      </button>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-500 dark:border-slate-700 dark:text-slate-400">
                        <Archive className="w-3.5 h-3.5" />
                        <span>Archived</span>
                      </span>
                    )}

                    <span
                      className="inline-flex"
                      title={getCycleDeleteBlockReason(cycle) || "Permanently delete this empty cycle"}
                    >
                      <button
                        type="button"
                        onClick={(event) => {
                          event.stopPropagation();
                          setDeleteCycle(cycle);
                        }}
                        disabled={Boolean(getCycleDeleteBlockReason(cycle)) || actionLoading === cycle.id}
                        aria-label={`Delete ${cycle.name}`}
                        className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${
                          getCycleDeleteBlockReason(cycle)
                            ? "border-rose-200 bg-rose-50 text-rose-400 dark:border-rose-900 dark:bg-rose-950/30 dark:text-rose-400"
                            : "border-rose-600 bg-rose-600 text-white hover:bg-rose-700"
                        }`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>Delete</span>
                      </button>
                    </span>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {deleteCycle && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/50 p-4"
          onClick={() => actionLoading !== deleteCycle.id && setDeleteCycle(null)}
          onKeyDown={(event) => {
            if (event.key === "Escape" && actionLoading !== deleteCycle.id) setDeleteCycle(null);
          }}
        >
          <div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="delete-cycle-title"
            aria-describedby="delete-cycle-description"
            tabIndex={-1}
            className="w-full max-w-md space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-700 dark:bg-slate-900"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300">
                <Trash2 className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <h3 id="delete-cycle-title" className="break-words text-base font-bold text-slate-950 dark:text-white">
                  Delete {deleteCycle.code}?
                </h3>
                <p id="delete-cycle-description" className="mt-1 break-words text-sm leading-6 text-slate-600 dark:text-slate-300">
                  This permanently deletes the empty cycle “{deleteCycle.name}”. This action cannot be undone.
                </p>
              </div>
            </div>
            <div className="grid grid-cols-3 gap-2 rounded-xl bg-slate-50 p-3 text-center text-xs dark:bg-slate-800">
              <div>
                <strong className="block text-base text-slate-900 dark:text-white">{deleteCycle.assignments_count}</strong>
                <span className="text-slate-500 dark:text-slate-400">Assignments</span>
              </div>
              <div>
                <strong className="block text-base text-slate-900 dark:text-white">{deleteCycle.results_count}</strong>
                <span className="text-slate-500 dark:text-slate-400">Results</span>
              </div>
              <div>
                <strong className="block text-base text-slate-900 dark:text-white">{deleteCycle.submissions_count}</strong>
                <span className="text-slate-500 dark:text-slate-400">Submissions</span>
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                autoFocus
                onClick={() => setDeleteCycle(null)}
                disabled={actionLoading === deleteCycle.id}
                className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDeleteCycle}
                disabled={actionLoading === deleteCycle.id}
                className="inline-flex items-center gap-2 rounded-xl bg-rose-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-rose-700 disabled:cursor-wait disabled:opacity-60"
              >
                {actionLoading === deleteCycle.id && <Loader2 className="h-4 w-4 animate-spin" />}
                {actionLoading === deleteCycle.id ? "Deleting…" : "Delete cycle"}
              </button>
            </div>
          </div>
        </div>
      )}

      {detailCycle && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setDetailCycle(null)}
        >
          <div
            className="bg-white dark:bg-slate-900 rounded-3xl max-w-xl w-full p-6 border border-slate-200 dark:border-slate-800 shadow-2xl space-y-5 max-h-[90vh] overflow-y-auto"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
              <h3 className="text-lg font-bold text-slate-900 dark:text-white">Cycle Details</h3>
              <button type="button" onClick={() => setDetailCycle(null)} className="text-slate-400"><X className="w-5 h-5" /></button>
            </div>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div><span className="text-slate-400 block">Code</span><strong>{detailCycle.code}</strong></div>
              <div><span className="text-slate-400 block">Status</span><strong>{detailCycle.status}</strong></div>
              <div><span className="text-slate-400 block">Type</span><strong>{detailCycle.type_name}</strong></div>
              <div><span className="text-slate-400 block">Assignments / Results</span><strong>{detailCycle.assignments_count} / {detailCycle.results_count}</strong></div>
            </div>
            <div className="space-y-3 text-xs">
              <div>
                <label className="font-semibold block mb-1">Cycle Name</label>
                <input value={detailName} onChange={(e) => setDetailName(e.target.value)} className="w-full px-3 py-2 border rounded-xl bg-slate-50 dark:bg-slate-950 dark:border-slate-700" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold block mb-1">Start Date</label>
                  <input type="date" value={detailStartDate} onChange={(e) => setDetailStartDate(e.target.value)} className="w-full px-3 py-2 border rounded-xl bg-slate-50 dark:bg-slate-950 dark:border-slate-700" />
                </div>
                <div>
                  <label className="font-semibold block mb-1">End Date</label>
                  <input type="date" value={detailEndDate} onChange={(e) => setDetailEndDate(e.target.value)} className="w-full px-3 py-2 border rounded-xl bg-slate-50 dark:bg-slate-950 dark:border-slate-700" />
                </div>
              </div>
              <div>
                <label className="font-semibold block mb-1">Form</label>
                {detailCycle.cycle_forms?.length ? (
                  <p className="text-amber-600 mb-2">
                    Currently attached: {Array.from(
                      new Map(detailCycle.cycle_forms.map((form) => [form.form_id, form])).values()
                    ).map((form) => `${form.form_code} — ${form.form_name}`).join(", ")}
                  </p>
                ) : (
                  <p className="text-amber-600 mb-2">No form attached</p>
                )}
                <select
                  value={detailFormId}
                  onChange={(e) => setDetailFormId(e.target.value ? Number(e.target.value) : "")}
                  className="w-full px-3 py-2 border rounded-xl bg-slate-950 text-slate-100 border-slate-700"
                >
                  <option value="">Select published form...</option>
                  {forms.filter((form) => form.status === "PUBLISHED").map((form) => (
                    <option key={form.id} value={form.id}>{form.code} — {form.name}</option>
                  ))}
                </select>
              </div>
            </div>
            <section aria-labelledby="cycle-scopes-heading" className="space-y-2 border-t border-slate-200 pt-4 dark:border-slate-800">
              <h4 id="cycle-scopes-heading" className="text-sm font-bold text-slate-900 dark:text-white">Cycle Scope</h4>
              {detailCycle.scopes?.length ? (
                <ul className="space-y-2">
                  {detailCycle.scopes.map((scope) => (
                    <li key={scope.id} className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 dark:border-slate-700 dark:bg-slate-800/60">
                      <div className="min-w-0">
                        <p className="break-words text-xs font-semibold text-slate-800 dark:text-slate-100">
                          {[
                            scope.org_unit_name || (scope.org_unit_id ? `Unit ${scope.org_unit_id}` : "All units"),
                            scope.position_title || (scope.position_id ? `Position ${scope.position_id}` : null),
                          ].filter(Boolean).join(" · ")}
                        </p>
                        <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                          {scope.org_unit_id
                            ? scope.include_sub_units ? "Includes sub-units" : "This unit only"
                            : "Across all units"}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRemoveScope(scope.id)}
                        disabled={scopeRemovalLoading === scope.id}
                        className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-semibold text-rose-700 transition-colors hover:bg-rose-100 disabled:cursor-wait disabled:opacity-60 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300"
                        aria-label={`Remove scope ${scope.org_unit_name || scope.position_title || scope.id}`}
                      >
                        {scopeRemovalLoading === scope.id
                          ? <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          : <Trash2 className="h-3.5 w-3.5" />}
                        <span>Remove</span>
                      </button>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="rounded-xl border border-dashed border-slate-300 px-3 py-3 text-xs text-slate-600 dark:border-slate-700 dark:text-slate-300">
                  No explicit scopes. This cycle applies to all eligible users.
                </p>
              )}
            </section>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setDetailCycle(null)} className="px-4 py-2 rounded-xl border text-xs font-semibold">Cancel</button>
              <button type="button" onClick={handleSaveCycleDetail} className="px-4 py-2 rounded-xl bg-[#0F2E24] text-white text-xs font-semibold">Attach Form / Save Changes</button>
            </div>
          </div>
        </div>
      )}

      {showAssignModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-3xl max-w-lg w-full p-6 border border-slate-200 dark:border-slate-800 shadow-2xl space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
              <h3 className="text-lg font-bold text-slate-900 dark:text-white">Create Manual Assignment</h3>
              <button type="button" onClick={() => setShowAssignModal(false)} className="text-slate-400"><X className="w-5 h-5" /></button>
            </div>
            <form onSubmit={handleCreateAssignment} className="space-y-4 text-xs">
              <div>
                <label className="font-semibold block mb-1">Evaluator</label>
                <select
                  required
                  value={evaluatorId}
                  onChange={(e) => setEvaluatorId(Number(e.target.value))}
                  className={`w-full px-3 py-2 border rounded-xl bg-slate-950 text-slate-100 border-slate-700 ${evaluatorId ? "text-slate-100" : "text-slate-400"}`}
                >
                  <option value="" className="text-slate-400">Select evaluator...</option>
                  {users.map((u) => <option key={u.id} value={u.id} className="text-slate-100">{u.full_name || `${u.first_name || ""} ${u.last_name || ""}`.trim() || u.username} ({u.username})</option>)}
                </select>
              </div>
              <div>
                <label className="font-semibold block mb-1">Evaluatee</label>
                <select
                  required
                  value={evaluateeId}
                  onChange={(e) => setEvaluateeId(Number(e.target.value))}
                  className={`w-full px-3 py-2 border rounded-xl bg-slate-950 text-slate-100 border-slate-700 ${evaluateeId ? "text-slate-100" : "text-slate-400"}`}
                >
                  <option value="" className="text-slate-400">Select evaluatee...</option>
                  {users.map((u) => <option key={u.id} value={u.id} className="text-slate-100">{u.full_name || `${u.first_name || ""} ${u.last_name || ""}`.trim() || u.username} ({u.username})</option>)}
                </select>
              </div>
              <button type="submit" className="w-full px-4 py-2 rounded-xl bg-[#0F2E24] text-white font-semibold">Create Assignment</button>
            </form>
          </div>
        </div>
      )}

      {/* Create Cycle Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-3xl max-w-xl w-full p-6 border border-slate-200 dark:border-slate-800 shadow-2xl space-y-5 animate-in fade-in zoom-in-95 duration-150 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
              <h3 className="text-lg font-bold text-slate-900 dark:text-white">Create Evaluation Cycle</h3>
              <button onClick={() => setShowCreateModal(false)} className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateCycle} className="space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-slate-700 dark:text-slate-300 block mb-1">Cycle Code</label>
                  <input
                    type="text"
                    required
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
                    placeholder="e.g. PERF-2027"
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl"
                  />
                </div>
                <div>
                  <label className="font-semibold text-slate-700 dark:text-slate-300 block mb-1">Evaluation Type</label>
                  <select
                    required
                    value={typeId}
                    onChange={(e) => setTypeId(Number(e.target.value))}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl"
                  >
                    <option value="">Select type...</option>
                    {(Array.isArray(types) ? types : []).map((t) => (
                      <option key={t.id} value={t.id}>{t.name}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="font-semibold text-slate-700 dark:text-slate-300 block mb-1">Cycle Name</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Annual Staff Evaluation 2026-2027"
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl"
                />
              </div>

              <div>
                <label className="font-semibold text-slate-700 dark:text-slate-300 block mb-1">Academic Period</label>
                <select
                  value={periodId}
                  onChange={(e) => setPeriodId(e.target.value ? Number(e.target.value) : "")}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl"
                >
                  <option value="">None / Optional</option>
                  {(Array.isArray(periods) ? periods : []).map((p) => (
                    <option key={p.id} value={p.id}>{p.name} ({p.code})</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="font-semibold text-slate-700 dark:text-slate-300 block mb-1">Evaluation Form</label>
                <select
                  value={formId}
                  onChange={(e) => setFormId(e.target.value ? Number(e.target.value) : "")}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl"
                >
                  <option value="">None / Attach later</option>
                  {(Array.isArray(forms) ? forms : [])
                    .filter((form) => !typeId || form.evaluation_type_id === typeId)
                    .map((form) => (
                      <option key={form.id} value={form.id}>
                        {form.code} — {form.name} ({form.status})
                      </option>
                    ))}
                </select>
                <p className="text-[11px] text-slate-500 mt-1">
                  Draft forms may be attached, but should be published before evaluations begin.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-slate-700 dark:text-slate-300 block mb-1">Start Date</label>
                  <input
                    type="date"
                    required
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl"
                  />
                </div>
                <div>
                  <label className="font-semibold text-slate-700 dark:text-slate-300 block mb-1">End Date</label>
                  <input
                    type="date"
                    required
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    min={startDate}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-slate-700 dark:text-slate-300 block mb-1">Self-review Deadline</label>
                  <input
                    type="date"
                    value={selfDeadline}
                    onChange={(e) => setSelfDeadline(e.target.value)}
                    min={startDate}
                    max={endDate}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl"
                  />
                </div>
                <div>
                  <label className="font-semibold text-slate-700 dark:text-slate-300 block mb-1">Evaluator Deadline</label>
                  <input
                    type="date"
                    value={evalDeadline}
                    onChange={(e) => setEvalDeadline(e.target.value)}
                    min={selfDeadline || startDate}
                    max={endDate}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-slate-700 dark:text-slate-300 block mb-1">Calibration Deadline</label>
                  <input
                    type="date"
                    value={calibDeadline}
                    onChange={(e) => setCalibDeadline(e.target.value)}
                    min={evalDeadline || startDate}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl"
                  />
                </div>
                <div>
                  <label className="font-semibold text-slate-700 dark:text-slate-300 block mb-1">Results Release Date</label>
                  <input
                    type="date"
                    value={releaseDate}
                    onChange={(e) => setReleaseDate(e.target.value)}
                    min={calibDeadline || evalDeadline || startDate}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl"
                  />
                </div>
              </div>
              {createDateError && (
                <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-800">
                  {createDateError}
                </p>
              )}

              <div className="flex items-center gap-2 pt-2">
                <input
                  type="checkbox"
                  id="anonymousCheck"
                  checked={isAnonymous}
                  onChange={(e) => setIsAnonymous(e.target.checked)}
                  className="rounded text-emerald-700"
                />
                <label htmlFor="anonymousCheck" className="text-slate-700 dark:text-slate-300 font-medium">
                  Enforce Anonymous Peer & Subordinate Evaluation
                </label>
              </div>

              <div className="flex items-center justify-end gap-2 pt-4 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-[#0F2E24] hover:bg-[#1E4D3D] text-white font-medium"
                >
                  Create Cycle
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
