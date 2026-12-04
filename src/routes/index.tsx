import { useCallback, useEffect, useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { toast } from "sonner";
import {
  Activity,
  AlertOctagon,
  Bell,
  CheckCircle2,
  ChevronDown,
  CircleGauge,
  Download,
  FileClock,
  Lock,
  Pause,
  Play,
  RotateCcw,
  Search,
  Settings2,
  ShieldAlert,
  SlidersHorizontal,
  Unlock,
  Wifi,
} from "lucide-react";
import { DepartmentSidebar } from "@/components/monitoring/DepartmentSidebar";
import { PatientRoster } from "@/components/monitoring/PatientRoster";
import { PatientDetail } from "@/components/monitoring/PatientDetail";
import { AppDialogs, type DialogType } from "@/components/monitoring/AppDialogs";
import type { DepartmentId, FilterType } from "@/lib/clinical";
import { cloneInitialPatients, DEPARTMENTS, filterAndSortPatients, formatSimulationTime, getRiskLevel } from "@/lib/clinical";
import { exportDepartmentCsv, exportPatientCsv } from "@/lib/clinical-export";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "ICU Command Center | PMS" },
      { name: "description", content: "A clinician-first patient monitoring workspace for rapid acuity triage, alert response, and physiological trend review." },
      { property: "og:title", content: "ICU Command Center | PMS" },
      { property: "og:description", content: "Prioritize patient deterioration with clear NEWS2 trends, actionable alerts, and time-aligned biosignals." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: MonitoringPage,
});

function MonitoringPage() {
  const [patients, setPatients] = useState(cloneInitialPatients);
  const [selectedDepartment, setSelectedDepartment] = useState<DepartmentId>("ICU");
  const [selectedPatientId, setSelectedPatientId] = useState<string | null>("MRN-84021");
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [filter, setFilter] = useState<FilterType>("ALL");
  const [query, setQuery] = useState("");
  const [frozenOrder, setFrozenOrder] = useState<string[] | null>(null);
  const [dialog, setDialog] = useState<DialogType>(null);
  const [simulationMinute, setSimulationMinute] = useState(420);
  const [isPlaying, setIsPlaying] = useState(true);
  const [speed, setSpeed] = useState(1);
  const [auditTrail, setAuditTrail] = useState<Record<string, { role: string; time: string }>>({});

  const department = DEPARTMENTS.find((item) => item.id === selectedDepartment) ?? DEPARTMENTS[0]!;
  const departmentPatients = useMemo(() => patients.filter((patient) => patient.department === selectedDepartment), [patients, selectedDepartment]);
  const sortedPatients = useMemo(() => filterAndSortPatients(departmentPatients, filter, query), [departmentPatients, filter, query]);
  const displayedPatients = useMemo(() => {
    if (!frozenOrder) return sortedPatients;
    const positions = new Map(frozenOrder.map((id, index) => [id, index]));
    return [...sortedPatients].sort((a, b) => (positions.get(a.id) ?? 999) - (positions.get(b.id) ?? 999));
  }, [frozenOrder, sortedPatients]);
  const selectedPatient = patients.find((patient) => patient.id === selectedPatientId && patient.department === selectedDepartment) ?? null;
  const pendingReorder = frozenOrder !== null && frozenOrder.join(",") !== sortedPatients.map((patient) => patient.id).join(",");

  const criticalCount = departmentPatients.filter((patient) => getRiskLevel(patient.current_snapshot.news2.total) === "high").length;
  const watchCount = departmentPatients.filter((patient) => getRiskLevel(patient.current_snapshot.news2.total) === "watch").length;
  const unreliableCount = departmentPatients.filter((patient) => patient.current_snapshot.confidence === "UNRELIABLE").length;
  const unacknowledgedCount = departmentPatients.flatMap((patient) => patient.active_alerts).filter((alert) => !alert.acknowledged).length;

  useEffect(() => {
    if (!isPlaying) return;
    const timer = window.setInterval(() => setSimulationMinute((minute) => minute >= 720 ? 0 : Math.min(720, minute + speed)), 1600);
    return () => window.clearInterval(timer);
  }, [isPlaying, speed]);

  const acknowledgeAlert = useCallback((alertId: string) => {
    let alertTitle = "Alert";
    setPatients((current) => current.map((patient) => ({
      ...patient,
      active_alerts: patient.active_alerts.map((alert) => {
        if (alert.id !== alertId || alert.acknowledged) return alert;
        alertTitle = alert.title;
        return { ...alert, acknowledged: true };
      }),
    })));
    setAuditTrail((current) => ({ ...current, [alertId]: { role: "Dr. Alex Morgan", time: formatSimulationTime(simulationMinute) } }));
    toast.success("Alert acknowledged", { description: `${alertTitle} · Recorded in the session audit log.` });
  }, [simulationMinute]);

  const snoozeAlert = (alertId: string, minutes: number) => {
    setPatients((current) => current.map((patient) => ({ ...patient, active_alerts: patient.active_alerts.map((alert) => alert.id === alertId ? { ...alert, snoozed_until_min: simulationMinute + minutes } : alert) })));
    toast.info(`Alert snoozed for ${minutes} minutes`, { description: "A critical step-change can still interrupt the snooze." });
  };

  const selectDepartment = (next: DepartmentId) => {
    setSelectedDepartment(next);
    setSelectedPatientId(null);
    setFilter("ALL");
    setQuery("");
    setFrozenOrder(null);
  };

  const exportDepartment = () => {
    if (!departmentPatients.length) return;
    exportDepartmentCsv(departmentPatients, simulationMinute);
    toast.success("Department report downloaded");
  };

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setDialog("search");
        return;
      }
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "b") {
        event.preventDefault();
        setSidebarCollapsed((value) => !value);
        return;
      }
      const target = event.target;
      if (target instanceof HTMLInputElement || target instanceof HTMLSelectElement || target instanceof HTMLTextAreaElement) return;
      if (event.key === "Escape") {
        if (dialog) setDialog(null);
        else setSelectedPatientId(null);
      } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        event.preventDefault();
        if (!displayedPatients.length) return;
        const currentIndex = displayedPatients.findIndex((patient) => patient.id === selectedPatientId);
        const nextIndex = event.key === "ArrowDown" ? (currentIndex + 1) % displayedPatients.length : (currentIndex <= 0 ? displayedPatients.length - 1 : currentIndex - 1);
        const nextPatient = displayedPatients[nextIndex];
        if (nextPatient) setSelectedPatientId(nextPatient.id);
      } else if (event.key === "Enter" && !selectedPatientId) {
        const first = displayedPatients[0];
        if (first) setSelectedPatientId(first.id);
      } else if (event.key.toLowerCase() === "f") {
        setFilter((current) => current === "ALL" ? "CRITICAL" : current === "CRITICAL" ? "UNRELIABLE" : "ALL");
      } else if (event.key.toLowerCase() === "a") {
        const patient = patients.find((item) => item.id === selectedPatientId) ?? displayedPatients.find((item) => item.active_alerts.some((alert) => !alert.acknowledged));
        const alert = patient?.active_alerts.find((item) => !item.acknowledged);
        if (alert) acknowledgeAlert(alert.id);
      } else if (event.code === "Space") {
        event.preventDefault();
        setIsPlaying((value) => !value);
      } else if (event.key === "?") {
        setDialog("shortcuts");
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [acknowledgeAlert, dialog, displayedPatients, patients, selectedPatientId]);

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground lg:h-screen lg:overflow-hidden">
      <header className="flex h-16 shrink-0 items-center justify-between border-b border-border bg-card px-4 lg:px-5">
        <div className="flex items-center gap-3">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-sm"><Activity className="h-5 w-5" strokeWidth={2.2} /></span>
          <div><p className="text-sm font-bold tracking-tight">PMS</p><p className="text-[10px] text-muted-foreground">Patient monitoring</p></div>
          <span className="ml-2 hidden rounded-full border border-warning/20 bg-warning-soft px-2.5 py-1 text-[9px] font-semibold uppercase tracking-[0.1em] text-warning sm:inline-flex">Simulated data</span>
        </div>
        <div className="flex items-center gap-1.5 sm:gap-2">
          <button type="button" onClick={() => setDialog("search")} className="flex items-center rounded-lg border border-input bg-background px-3 py-2 text-left text-muted-foreground transition-colors hover:border-primary/30 hover:text-foreground sm:w-64">
            <Search className="h-4 w-4 shrink-0" /><span className="ml-2 hidden flex-1 text-xs sm:block">Find patient or bed…</span><kbd className="ml-3 hidden rounded border border-border bg-surface-subtle px-1.5 py-0.5 text-[9px] sm:block">⌘ K</kbd>
          </button>
          <button type="button" onClick={() => setDialog("audit")} className="hidden rounded-lg p-2.5 text-muted-foreground hover:bg-accent hover:text-foreground md:block" title="Alert acknowledgement log" aria-label="Open alert acknowledgement log"><FileClock className="h-[18px] w-[18px]" /></button>
          <button type="button" onClick={() => setDialog("alerts")} className="relative rounded-lg p-2.5 text-muted-foreground hover:bg-accent hover:text-foreground" title="Active clinical alerts" aria-label={`${unacknowledgedCount} unacknowledged alerts`}><Bell className="h-[18px] w-[18px]" />{unacknowledgedCount > 0 && <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-critical px-1 text-[8px] font-bold text-critical-foreground ring-2 ring-card">{unacknowledgedCount}</span>}</button>
          <span className="mx-1 hidden h-6 w-px bg-border sm:block" />
          <button type="button" onClick={() => setDialog("admin")} className="flex items-center gap-2 rounded-lg p-1.5 text-left hover:bg-accent">
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-accent text-[10px] font-bold text-primary">AM</span>
            <span className="hidden xl:block"><span className="block text-[11px] font-semibold">Dr. Alex Morgan</span><span className="block text-[9px] text-muted-foreground">ICU Attending</span></span>
            <ChevronDown className="hidden h-3.5 w-3.5 text-muted-foreground xl:block" />
          </button>
        </div>
      </header>

      <div className="flex min-h-0 flex-1">
        <DepartmentSidebar patients={patients} selected={selectedDepartment} onSelect={selectDepartment} collapsed={sidebarCollapsed} onToggle={() => setSidebarCollapsed((value) => !value)} />

        <main className="flex min-w-0 flex-1 flex-col overflow-hidden">
          <section className="shrink-0 border-b border-border bg-background px-4 py-4 lg:px-6">
            <div className="flex flex-col justify-between gap-4 xl:flex-row xl:items-center">
              <div>
                <div className="flex items-center gap-2 text-[10px] text-muted-foreground"><span>Clinical operations</span><span>/</span><span>{department.shortName}</span></div>
                <div className="mt-1.5 flex flex-wrap items-center gap-3"><h1 className="text-xl font-semibold tracking-[-0.02em]">{department.name}</h1><span className="flex items-center gap-1.5 rounded-full bg-success-soft px-2 py-1 text-[9px] font-semibold text-success"><span className="h-1.5 w-1.5 rounded-full bg-success" />Feed connected</span></div>
                <div className="mt-1.5 flex items-center gap-2 text-[11px] text-muted-foreground"><span>{departmentPatients.length} active patients</span><span>·</span><span>Prioritized by current clinical risk</span></div>
              </div>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {[
                  { label: "High risk", value: criticalCount, icon: AlertOctagon, color: "text-critical", bg: "bg-critical-soft" },
                  { label: "Watch list", value: watchCount, icon: CircleGauge, color: "text-warning", bg: "bg-warning-soft" },
                  { label: "Signal issues", value: unreliableCount, icon: ShieldAlert, color: "text-warning", bg: "bg-warning-soft" },
                  { label: "To acknowledge", value: unacknowledgedCount, icon: Bell, color: "text-primary", bg: "bg-accent" },
                ].map((stat) => <div key={stat.label} className="flex min-w-[128px] items-center gap-3 rounded-xl border border-border bg-card px-3 py-2.5"><span className={`flex h-8 w-8 items-center justify-center rounded-lg ${stat.bg} ${stat.color}`}><stat.icon className="h-4 w-4" /></span><div><p className={`text-lg font-semibold leading-none tabular-nums ${stat.color}`}>{stat.value}</p><p className="mt-1 text-[9px] text-muted-foreground">{stat.label}</p></div></div>)}
              </div>
            </div>
            <select value={selectedDepartment} onChange={(event) => selectDepartment(event.target.value as DepartmentId)} className="mt-4 w-full rounded-lg border border-input bg-card p-2.5 text-xs lg:hidden" aria-label="Select hospital department">{DEPARTMENTS.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select>
          </section>

          <div className="flex min-h-0 flex-1 flex-col gap-4 p-3 lg:flex-row lg:p-4">
            <section className="flex min-h-[420px] min-w-0 flex-1 flex-col overflow-hidden rounded-xl border border-border bg-card lg:min-h-0">
              <div className="shrink-0 border-b border-border px-3 py-3">
                <div className="flex flex-col gap-2.5 2xl:flex-row 2xl:items-center 2xl:justify-between">
                  <div className="flex flex-wrap items-center gap-1 rounded-lg bg-surface-subtle p-1">
                    {(["ALL", "CRITICAL", "UNRELIABLE"] as FilterType[]).map((item) => {
                      const label = item === "ALL" ? `All beds ${departmentPatients.length}` : item === "CRITICAL" ? `High risk ${criticalCount}` : `Signal issues ${unreliableCount}`;
                      return <button key={item} type="button" onClick={() => setFilter(item)} className={`rounded-md px-2.5 py-1.5 text-[10px] font-medium transition-colors ${filter === item ? "bg-card text-foreground shadow-xs ring-1 ring-border" : "text-muted-foreground hover:text-foreground"}`}>{label}</button>;
                    })}
                  </div>
                  <div className="flex items-center gap-2">
                    <label className="relative min-w-0 flex-1 2xl:w-44 2xl:flex-none"><span className="sr-only">Filter visible patients</span><Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Filter this view…" className="w-full rounded-lg border border-input bg-background py-2 pl-8 pr-3 text-[10px] outline-none placeholder:text-muted-foreground focus:border-primary" /></label>
                    <button type="button" onClick={() => setFrozenOrder((current) => current ? null : sortedPatients.map((patient) => patient.id))} className={`flex shrink-0 items-center gap-1.5 rounded-lg border px-2.5 py-2 text-[10px] font-medium ${frozenOrder ? "border-warning/20 bg-warning-soft text-warning" : "border-border bg-card text-muted-foreground hover:text-foreground"}`} title="Keep row positions fixed while reviewing patients">{frozenOrder ? <Lock className="h-3.5 w-3.5" /> : <Unlock className="h-3.5 w-3.5" />}<span className="hidden sm:inline">{frozenOrder ? "Order locked" : "Lock order"}</span></button>
                    <button type="button" onClick={exportDepartment} disabled={!departmentPatients.length} className="shrink-0 rounded-lg border border-border bg-card p-2 text-muted-foreground hover:text-foreground disabled:opacity-40" title="Export department report" aria-label="Export department report"><Download className="h-3.5 w-3.5" /></button>
                  </div>
                </div>
                {pendingReorder && <button type="button" onClick={() => setFrozenOrder(sortedPatients.map((patient) => patient.id))} className="mt-2 flex items-center gap-1.5 text-[10px] font-medium text-primary"><RotateCcw className="h-3 w-3" />Apply updated risk ranking</button>}
              </div>

              <PatientRoster patients={displayedPatients} selectedPatientId={selectedPatientId} onSelect={setSelectedPatientId} onAcknowledge={acknowledgeAlert} onResetFilter={() => { setFilter("ALL"); setQuery(""); }} hasDepartmentFeed={departmentPatients.length > 0} />
              <footer className="flex shrink-0 items-center justify-between border-t border-border bg-surface-subtle px-4 py-2.5 text-[9px] text-muted-foreground"><span className="flex items-center gap-1.5"><SlidersHorizontal className="h-3 w-3" />Highest clinical risk first</span><span>Updated just now</span></footer>
            </section>

            {selectedPatient && <PatientDetail patient={selectedPatient} simulationMinute={simulationMinute} auditTrail={auditTrail} onClose={() => setSelectedPatientId(null)} onAcknowledge={acknowledgeAlert} onSnooze={snoozeAlert} onExport={() => { exportPatientCsv(selectedPatient, simulationMinute); toast.success("Patient summary downloaded"); }} />}
          </div>
        </main>
      </div>

      <footer className="flex min-h-12 shrink-0 flex-wrap items-center justify-between gap-2 border-t border-border bg-card px-3 py-2 lg:h-12 lg:flex-nowrap lg:py-0">
        <div className="hidden items-center gap-2 text-[10px] text-muted-foreground md:flex"><Wifi className="h-3.5 w-3.5 text-success" /><span>Telemetry synced</span><span className="text-border">|</span><span>MIMIC-IV demonstration cohort</span></div>
        <div className="flex min-w-0 flex-1 items-center justify-center gap-2 sm:gap-3">
          <button type="button" onClick={() => setIsPlaying((value) => !value)} className="flex items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-[10px] font-semibold text-primary-foreground hover:bg-primary/90">{isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}{isPlaying ? "Pause" : "Play"}</button>
          <span className="text-sm font-semibold tabular-nums">{formatSimulationTime(simulationMinute)}</span>
          <input type="range" min="0" max="720" value={simulationMinute} onChange={(event) => setSimulationMinute(Number(event.target.value))} className="hidden min-w-24 max-w-64 flex-1 sm:block" aria-label="Replay timeline" />
          <button type="button" onClick={() => setSpeed((current) => current === 1 ? 2 : current === 2 ? 5 : current === 5 ? 10 : 1)} className="rounded-md border border-border px-2 py-1 text-[10px] font-semibold tabular-nums text-muted-foreground" title="Change replay speed">{speed}×</button>
          <button type="button" onClick={() => { setSimulationMinute(0); setIsPlaying(false); }} className="rounded-lg p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground" title="Reset replay" aria-label="Reset replay"><RotateCcw className="h-3.5 w-3.5" /></button>
        </div>
        <div className="hidden items-center gap-3 md:flex"><button type="button" onClick={() => setDialog("preferences")} className="text-muted-foreground hover:text-foreground" title="Monitoring preferences" aria-label="Open monitoring preferences"><Settings2 className="h-3.5 w-3.5" /></button><button type="button" onClick={() => setDialog("shortcuts")} className="flex items-center gap-1.5 text-[10px] text-muted-foreground hover:text-foreground"><CheckCircle2 className="h-3.5 w-3.5 text-success" />Shortcuts <kbd className="rounded border border-border px-1 py-0.5">?</kbd></button></div>
      </footer>

      <AppDialogs dialog={dialog} patients={departmentPatients} auditTrail={auditTrail} onClose={() => setDialog(null)} onSelectPatient={setSelectedPatientId} onAcknowledge={acknowledgeAlert} />
    </div>
  );
}
