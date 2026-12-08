import { useSuspenseQuery } from "@tanstack/react-query";
import { useClinicalSession } from "@/components/monitoring/ClinicalSession";
import { Link } from "@tanstack/react-router";
import { useNavigate } from "@tanstack/react-router";
import { accountOptions } from "@/lib/account";
import { SignOut } from "@/components/auth/SignOut";
import { Button } from "@/components/ui/button";
import { useCallback, useEffect, useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { toast } from "sonner";
import {
  Activity,
  AlertOctagon,
  Users,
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
  SlidersHorizontal,
  Unlock,
  Wifi,
} from "lucide-react";
import { DepartmentSidebar } from "@/components/monitoring/DepartmentSidebar";
import { ThemeToggle } from "@/components/monitoring/ThemeToggle";
import { PatientRoster } from "@/components/monitoring/PatientRoster";
import { PatientDetail } from "@/components/monitoring/PatientDetail";
import { AppDialogs, type DialogType } from "@/components/monitoring/AppDialogs";
import type { DepartmentId, FilterType } from "@/lib/clinical";
import { DEPARTMENTS, filterAndSortPatients, formatSimulationTime, getRiskLevel } from "@/lib/clinical";
import { exportDepartmentCsv, exportPatientCsv } from "@/lib/clinical-export";

export const Route = createFileRoute("/_authenticated/monitoring")({
  validateSearch: (search: Record<string, unknown>): { department?: DepartmentId } => {
    const department = DEPARTMENTS.find(item => item.id === search['department']);
    return department ? { department: department.id } : {};
  },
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
  loader: ({ context }) => context.queryClient.ensureQueryData(accountOptions),
  component: MonitoringPage,
});

function MonitoringPage() {
  const { data: account } = useSuspenseQuery(accountOptions);
  const navigate = useNavigate();
  const { patients, setPatients } = useClinicalSession();
  const search = Route.useSearch();
  const [selectedDepartment, setSelectedDepartment] = useState<DepartmentId>(search.department ?? "ICU");
  const [selectedPatientId, setSelectedPatientId] = useState<string | null>(null);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [filter, setFilter] = useState<FilterType>("ALL");
  const [query, setQuery] = useState("");
  const [frozenOrder, setFrozenOrder] = useState<string[] | null>(null);
  const [dialog, setDialog] = useState<DialogType>(null);
  const [simulationMinute, setSimulationMinute] = useState(420);
  const [isPlaying, setIsPlaying] = useState(true);
  const [speed, setSpeed] = useState(1);
  const [auditTrail, setAuditTrail] = useState<Record<string, { role: string; time: string }>>({});

  const department = DEPARTMENTS.find((item) => item.id === selectedDepartment) ?? { id: "ICU", name: "Intensive Care Unit", shortName: "ICU" };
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
    setAuditTrail((current) => ({ ...current, [alertId]: { role: account.name, time: formatSimulationTime(simulationMinute) } }));
    toast.success("Alert acknowledged", { description: `${alertTitle} · Recorded in the session audit log.` });
  }, [simulationMinute, account.name]);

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

  if (!account.hasAccess) return <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-background text-foreground"><h1 className="text-xl font-semibold">Staff access pending</h1><p className="text-sm text-muted-foreground">Your administrator needs to grant access to this account.</p><SignOut /></div>;

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground lg:h-screen lg:overflow-hidden">
      <header className="flex h-16 shrink-0 items-center justify-between border-b border-border bg-card px-4 lg:px-5">
        <div className="flex items-center gap-3">
          <span className="flex h-9 w-9 items-center justify-center rounded-md bg-primary text-primary-foreground"><Activity className="h-5 w-5" strokeWidth={2.2} /></span>
          <div className="flex items-baseline gap-2.5"><p className="text-lg font-semibold">PMS</p><p className="hidden text-sm text-muted-foreground sm:block">Patient Monitor</p></div>
          <span className="ml-2 hidden items-center gap-1.5 border-l border-border pl-3 text-xs font-medium text-muted-foreground sm:inline-flex"><span className="h-1.5 w-1.5 rounded-full bg-warning" />Simulated data</span>
        </div>
        <div className="flex items-center gap-1.5 sm:gap-2">
          <Button variant="plain" size="plain" type="button" onClick={() => setDialog("search")} className="flex items-center rounded-lg border border-input bg-background px-3 py-2 text-left text-muted-foreground transition-colors hover:border-primary/30 hover:text-foreground sm:w-64">
            <Search className="h-4 w-4 shrink-0" /><span className="ml-2 hidden flex-1 text-xs sm:block">Find patient or bed…</span><kbd className="ml-3 hidden rounded border border-border bg-surface-subtle px-1.5 py-0.5 text-xs sm:block">⌘ K</kbd>
          </Button>
          <ThemeToggle />
          <Button variant="plain" size="plain" type="button" onClick={() => setDialog("audit")} className="hidden rounded-lg p-2.5 text-muted-foreground hover:bg-accent hover:text-foreground md:block" title="Alert acknowledgement log" aria-label="Open alert acknowledgement log"><FileClock className="h-[18px] w-[18px]" /></Button>
          <Button variant="plain" size="plain" type="button" onClick={() => setDialog("alerts")} className="relative rounded-lg p-2.5 text-muted-foreground hover:bg-accent hover:text-foreground" title="Active clinical alerts" aria-label={`${unacknowledgedCount} unacknowledged alerts`}><Bell className="h-[18px] w-[18px]" />{unacknowledgedCount > 0 && <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-critical px-1 text-xs font-bold text-critical-foreground ring-2 ring-card">{unacknowledgedCount}</span>}</Button>
          <span className="mx-1 hidden h-6 w-px bg-border sm:block" />
          <Button variant="plain" size="plain" type="button" onClick={() => { if (account.isAdmin) void navigate({ to: "/staff" }); }} className="flex items-center gap-2 rounded-lg p-1.5 text-left hover:bg-accent">
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-accent text-xs font-bold text-primary">{account.name.slice(0, 2).toUpperCase()}</span>
            <span className="hidden xl:block"><span className="block text-xs font-semibold">{account.name}</span><span className="block text-xs text-muted-foreground">{account.jobTitle}</span></span>
            <ChevronDown className="hidden h-3.5 w-3.5 text-muted-foreground xl:block" />
          </Button>
          <SignOut />
        </div>
      </header>

      <nav aria-label="Monitoring views" className="flex shrink-0 gap-6 border-b border-border bg-card px-5"><Link to="/overview" className="py-3 text-sm text-muted-foreground">Overview</Link><Link to="/monitoring" aria-current="page" className="border-b-2 border-primary py-3 text-sm font-medium text-primary">Patient monitoring</Link></nav>

      <div className="flex min-h-0 flex-1">
        <DepartmentSidebar patients={patients} selected={selectedDepartment} onSelect={selectDepartment} collapsed={sidebarCollapsed} onToggle={() => setSidebarCollapsed((value) => !value)} />

        <main className="flex min-w-0 flex-1 flex-col overflow-hidden">
          <section className="shrink-0 border-b border-border bg-card px-5 pt-6 lg:px-7">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <div className="flex items-center gap-2 text-xs text-muted-foreground"><span>Patient monitoring</span><span>/</span><span>{department.shortName}</span></div>
                <h1 className="mt-2 text-2xl font-semibold">{department.name}</h1>
              </div>
              <span className="mt-1 flex items-center gap-2 text-xs text-muted-foreground"><span className={`h-1.5 w-1.5 rounded-full ${departmentPatients.length ? "bg-warning" : "bg-muted-foreground"}`} />{departmentPatients.length ? "Simulation running" : "No observation feed"}</span>
            </div>
            <div className="mt-6 grid grid-cols-2 gap-y-5 pb-5 sm:grid-cols-4">
              {[
                { label: "Patients in unit", value: departmentPatients.length, icon: Users, color: "text-foreground" },
                { label: "High risk", value: criticalCount, icon: AlertOctagon, color: "text-critical" },
                { label: "Watch list", value: watchCount, icon: CircleGauge, color: "text-warning" },
                { label: "Unacknowledged alerts", value: unacknowledgedCount, icon: Bell, color: "text-foreground" },
              ].map((stat, index) => <div key={stat.label} className={`min-w-0 ${index ? "border-l border-border px-5" : "pr-5"}`}><p className="flex items-center gap-2 text-xs text-muted-foreground"><stat.icon className={`h-3.5 w-3.5 shrink-0 ${stat.color}`} />{stat.label}</p><p className={`mt-2 text-3xl font-semibold tabular-nums ${stat.color}`}>{stat.value.toString().padStart(2, "0")}</p></div>)}
            </div>
            <select value={selectedDepartment} onChange={(event) => selectDepartment(event.target.value as DepartmentId)} className="mb-4 w-full rounded-md border border-input bg-card p-2.5 text-sm lg:hidden" aria-label="Select hospital department">{DEPARTMENTS.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select>
          </section>

          <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
            <section className="flex min-h-[420px] min-w-0 flex-1 flex-col overflow-hidden bg-card lg:min-h-0">
              <div className="shrink-0 border-b border-border px-5 py-4 lg:px-7">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-1">
                    {(["ALL", "CRITICAL", "UNRELIABLE"] as FilterType[]).map((item) => {
                      const label = item === "ALL" ? `All beds ${departmentPatients.length}` : item === "CRITICAL" ? `High risk ${criticalCount}` : `Signal issues ${unreliableCount}`;
                      return <Button variant="plain" size="plain" key={item} type="button" onClick={() => setFilter(item)} className={`rounded-md px-3 py-2 text-xs font-medium transition-colors ${filter === item ? "bg-accent text-primary" : "text-muted-foreground hover:text-foreground"}`}>{label}</Button>;
                    })}
                  </div>
                  <div className="flex items-center gap-2">
                    <label className="relative min-w-0 flex-1 sm:w-44 sm:flex-none"><span className="sr-only">Filter visible patients</span><Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search name or bed…" className="w-full rounded-lg border border-input bg-background py-2 pl-8 pr-3 text-xs outline-none placeholder:text-muted-foreground focus:border-primary" /></label>
                    <Button variant="plain" size="plain" type="button" onClick={() => setFrozenOrder((current) => current ? null : sortedPatients.map((patient) => patient.id))} className={`flex shrink-0 items-center gap-1.5 rounded-lg border px-2.5 py-2 text-xs font-medium ${frozenOrder ? "border-warning/20 bg-warning-soft text-warning" : "border-border bg-card text-muted-foreground hover:text-foreground"}`} title="Keep row positions fixed while reviewing patients">{frozenOrder ? <Lock className="h-3.5 w-3.5" /> : <Unlock className="h-3.5 w-3.5" />}</Button>
                    <Button variant="plain" size="plain" type="button" onClick={exportDepartment} disabled={!departmentPatients.length} className="shrink-0 rounded-lg border border-border bg-card p-2 text-muted-foreground hover:text-foreground disabled:opacity-40" title="Export department report" aria-label="Export department report"><Download className="h-3.5 w-3.5" /></Button>
                  </div>
                </div>
                {pendingReorder && <Button variant="plain" size="plain" type="button" onClick={() => setFrozenOrder(sortedPatients.map((patient) => patient.id))} className="mt-2 flex items-center gap-1.5 text-xs font-medium text-primary"><RotateCcw className="h-3 w-3" />Apply updated risk ranking</Button>}
              </div>

              <PatientRoster patients={displayedPatients} selectedPatientId={selectedPatientId} onSelect={setSelectedPatientId} onAcknowledge={acknowledgeAlert} onResetFilter={() => { setFilter("ALL"); setQuery(""); }} hasDepartmentFeed={departmentPatients.length > 0} />
              <footer className="flex shrink-0 items-center justify-between border-t border-border bg-surface-subtle px-4 py-2.5 text-xs text-muted-foreground"><span className="flex items-center gap-1.5"><SlidersHorizontal className="h-3 w-3" />Highest clinical risk first</span><span>{displayedPatients.length} of {departmentPatients.length} patients</span></footer>
            </section>

            {selectedPatient && <PatientDetail patient={selectedPatient} simulationMinute={simulationMinute} auditTrail={auditTrail} onClose={() => setSelectedPatientId(null)} onAcknowledge={acknowledgeAlert} onSnooze={snoozeAlert} onExport={() => { exportPatientCsv(selectedPatient, simulationMinute); toast.success("Patient summary downloaded"); }} />}
          </div>
        </main>
      </div>

      <footer className="flex min-h-12 shrink-0 flex-wrap items-center justify-between gap-2 border-t border-border bg-card px-3 py-2 lg:h-12 lg:flex-nowrap lg:py-0">
        <div className="hidden items-center gap-2 text-xs text-muted-foreground md:flex"><Wifi className="h-3.5 w-3.5 text-muted-foreground" /><span>Simulated telemetry</span><span className="text-border">|</span><span>MIMIC-IV cohort</span></div>
        <div className="flex min-w-0 flex-1 items-center justify-center gap-2 sm:gap-3">
          <Button variant="plain" size="plain" type="button" aria-label={isPlaying ? "Pause replay" : "Play replay"} title={isPlaying ? "Pause replay" : "Play replay"} onClick={() => setIsPlaying((value) => !value)} className="flex h-8 w-8 items-center justify-center rounded-md border border-border text-foreground hover:bg-accent">{isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}</Button>
          <span className="text-sm font-semibold tabular-nums">{formatSimulationTime(simulationMinute)}</span>
          <input type="range" min="0" max="720" value={simulationMinute} onChange={(event) => setSimulationMinute(Number(event.target.value))} className="hidden min-w-24 max-w-64 flex-1 sm:block" aria-label="Replay timeline" />
          <Button variant="plain" size="plain" type="button" onClick={() => setSpeed((current) => current === 1 ? 2 : current === 2 ? 5 : current === 5 ? 10 : 1)} className="rounded-md border border-border px-2 py-1 text-xs font-semibold tabular-nums text-muted-foreground" title="Change replay speed">{speed}×</Button>
          <Button variant="plain" size="plain" type="button" onClick={() => { setSimulationMinute(0); setIsPlaying(false); }} className="rounded-lg p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground" title="Reset replay" aria-label="Reset replay"><RotateCcw className="h-3.5 w-3.5" /></Button>
        </div>
        <div className="hidden items-center gap-3 md:flex"><Button variant="plain" size="plain" type="button" onClick={() => setDialog("preferences")} className="text-muted-foreground hover:text-foreground" title="Monitoring preferences" aria-label="Open monitoring preferences"><Settings2 className="h-3.5 w-3.5" /></Button><Button variant="plain" size="plain" type="button" onClick={() => setDialog("shortcuts")} className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground"><CheckCircle2 className="h-3.5 w-3.5 text-success" />Shortcuts <kbd className="rounded border border-border px-1 py-0.5">?</kbd></Button></div>
      </footer>

      <AppDialogs dialog={dialog} patients={departmentPatients} auditTrail={auditTrail} onClose={() => setDialog(null)} onSelectPatient={setSelectedPatientId} onAcknowledge={acknowledgeAlert} />
    </div>
  );
}
