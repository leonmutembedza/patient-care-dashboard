import { Button } from "@/components/ui/button";
import { useEffect, useState, type ReactNode } from "react";
import { Activity, AlertOctagon, Check, Clock3, FileClock, Info, Keyboard, Search, Settings2, ShieldCheck, Users, X } from "lucide-react";
import type { Patient } from "@/lib/clinical";
import { formatSimulationTime, getRiskLabel, getRiskLevel } from "@/lib/clinical";

export type DialogType = "search" | "alerts" | "audit" | "shortcuts" | "preferences" | "admin" | null;

interface AppDialogsProps {
  dialog: DialogType;
  patients: Patient[];
  auditTrail: Record<string, { role: string; time: string }>;
  onClose: () => void;
  onSelectPatient: (id: string) => void;
  onAcknowledge: (alertId: string) => void;
}

function DialogFrame({ title, subtitle, icon, children, onClose, wide = false }: { title: string; subtitle: string; icon: ReactNode; children: ReactNode; onClose: () => void; wide?: boolean }) {
  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-overlay p-4 " onMouseDown={onClose}>
      <section role="dialog" aria-modal="true" aria-label={title} onMouseDown={(event) => event.stopPropagation()} className={`flex max-h-[82vh] w-full flex-col overflow-hidden rounded-lg border border-border bg-popover text-popover-foreground shadow-2xl ${wide ? "max-w-3xl" : "max-w-xl"}`}>
        <header className="flex items-center justify-between border-b border-border px-5 py-4">
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-accent text-primary">{icon}</span>
            <div><h2 className="text-sm font-semibold">{title}</h2><p className="mt-0.5 text-xs text-muted-foreground">{subtitle}</p></div>
          </div>
          <Button variant="plain" size="plain" type="button" onClick={onClose} className="rounded-lg p-2 text-muted-foreground hover:bg-accent hover:text-foreground" aria-label={`Close ${title}`}><X className="h-4 w-4" /></Button>
        </header>
        {children}
      </section>
    </div>
  );
}

export function AppDialogs({ dialog, patients, auditTrail, onClose, onSelectPatient, onAcknowledge }: AppDialogsProps) {
  const [query, setQuery] = useState("");
  useEffect(() => setQuery(""), [dialog]);
  if (!dialog) return null;

  if (dialog === "search") {
    const normalized = query.toLowerCase().trim();
    const results = patients.filter((patient) => !normalized || [patient.name, patient.bed, patient.id, patient.admission_diagnosis].some((value) => value.toLowerCase().includes(normalized)));
    return (
      <DialogFrame title="Find a patient" subtitle="Search the ICU by name, bed, MRN, or diagnosis" icon={<Search className="h-4 w-4" />} onClose={onClose}>
        <div className="border-b border-border p-4">
          <label className="relative block">
            <span className="sr-only">Search patients</span>
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input autoFocus value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Type a name, bed, or patient ID…" className="w-full rounded-lg border border-input bg-background py-3 pl-10 pr-4 text-sm outline-none placeholder:text-muted-foreground focus:border-primary focus:ring-2 focus:ring-ring/20" />
          </label>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto p-2">
          {results.length ? results.map((patient) => {
            const score = patient.current_snapshot.news2.total;
            const risk = getRiskLevel(score);
            return <Button variant="plain" size="plain" key={patient.id} type="button" onClick={() => { onSelectPatient(patient.id); onClose(); }} className="flex w-full items-center gap-3 rounded-lg p-3 text-left transition-colors hover:bg-accent">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-border bg-surface-subtle text-xs font-bold">{patient.bed}</span>
              <span className="min-w-0 flex-1"><span className="block truncate text-xs font-semibold">{patient.name} <span className="font-normal text-muted-foreground">· {patient.age}{patient.gender}</span></span><span className="mt-1 block truncate text-xs text-muted-foreground">{patient.id} · {patient.admission_diagnosis}</span></span>
              <span className={`rounded-full px-2 py-1 text-xs font-semibold ${risk === "high" ? "bg-critical-soft text-critical" : risk === "watch" ? "bg-warning-soft text-warning" : "bg-muted text-muted-foreground"}`}>NEWS2 {score}</span>
            </Button>;
          }) : <p className="px-4 py-12 text-center text-xs text-muted-foreground">No matching patients in the ICU cohort.</p>}
        </div>
        <footer className="flex items-center justify-between border-t border-border bg-surface-subtle px-4 py-2.5 text-xs text-muted-foreground"><span>{results.length} patients</span><span><kbd className="rounded border border-border bg-card px-1.5 py-0.5">Esc</kbd> to close</span></footer>
      </DialogFrame>
    );
  }

  if (dialog === "alerts") {
    const alerts = patients.flatMap((patient) => patient.active_alerts.map((alert) => ({ patient, alert })));
    return (
      <DialogFrame title="Active clinical alerts" subtitle={`${alerts.filter(({ alert }) => !alert.acknowledged).length} require acknowledgement`} icon={<AlertOctagon className="h-4 w-4" />} onClose={onClose}>
        <div className="overflow-y-auto p-3">
          {alerts.length ? <div className="space-y-2">{alerts.map(({ patient, alert }) => <div key={alert.id} className={`rounded-lg border p-3 ${alert.severity === "CRITICAL" ? "border-critical/20 bg-critical-soft" : "border-warning/20 bg-warning-soft"}`}>
            <div className="flex items-start justify-between gap-3"><div><p className="text-xs font-semibold">{patient.name} · Bed {patient.bed}</p><p className={`mt-1 text-xs font-medium ${alert.severity === "CRITICAL" ? "text-critical" : "text-warning"}`}>{alert.title}</p></div><span className="shrink-0 text-xs tabular-nums text-muted-foreground">{formatSimulationTime(alert.timestamp_min)}</span></div>
            <p className="mt-2 text-xs leading-4 text-muted-foreground">{alert.explanation}</p>
            <div className="mt-3 flex items-center justify-between"><Button variant="plain" size="plain" type="button" onClick={() => { onSelectPatient(patient.id); onClose(); }} className="text-xs font-semibold text-primary">Open patient record</Button>{alert.acknowledged ? <span className="flex items-center gap-1 text-xs font-medium text-success"><Check className="h-3 w-3" />Acknowledged</span> : <Button variant="plain" size="plain" type="button" onClick={() => onAcknowledge(alert.id)} className="rounded-lg bg-card px-2.5 py-1.5 text-xs font-semibold ring-1 ring-border">Acknowledge</Button>}</div>
          </div>)}</div> : <p className="py-12 text-center text-xs text-muted-foreground">No active alerts in this unit.</p>}
        </div>
      </DialogFrame>
    );
  }

  if (dialog === "audit") {
    const entries = Object.entries(auditTrail);
    return (
      <DialogFrame title="Alert acknowledgement log" subtitle="Actions recorded during this preview session" icon={<FileClock className="h-4 w-4" />} onClose={onClose}>
        <div className="overflow-y-auto p-4">{entries.length ? <div className="space-y-2">{entries.map(([id, entry]) => <div key={id} className="flex items-center justify-between gap-3 rounded-lg border border-border p-3"><div><p className="text-xs font-semibold">{id}</p><p className="mt-1 text-xs text-muted-foreground">Acknowledged by {entry.role}</p></div><span className="text-xs tabular-nums text-muted-foreground">{entry.time}</span></div>)}</div> : <div className="py-12 text-center"><ShieldCheck className="mx-auto h-8 w-8 text-muted-foreground" /><p className="mt-3 text-xs font-medium">No acknowledgements yet</p><p className="mt-1 text-xs text-muted-foreground">Actions will appear here for the current session.</p></div>}</div>
      </DialogFrame>
    );
  }

  if (dialog === "shortcuts") {
    const shortcuts = [["Find a patient", "Ctrl / ⌘ + K"], ["Move through patients", "↑ / ↓"], ["Open selected patient", "Enter"], ["Acknowledge alert", "A"], ["Cycle roster filter", "F"], ["Play / pause replay", "Space"], ["Close panel or dialog", "Esc"], ["Collapse navigation", "Ctrl / ⌘ + B"]];
    return (
      <DialogFrame title="Keyboard shortcuts" subtitle="Keep your attention on the ward, not the interface" icon={<Keyboard className="h-4 w-4" />} onClose={onClose}>
        <div className="grid gap-2 overflow-y-auto p-4 sm:grid-cols-2">{shortcuts.map(([label, keys]) => <div key={label} className="flex items-center justify-between rounded-lg border border-border p-3"><span className="text-xs text-muted-foreground">{label}</span><kbd className="rounded-md border border-border bg-surface-subtle px-2 py-1 text-xs font-semibold">{keys}</kbd></div>)}</div>
      </DialogFrame>
    );
  }

  if (dialog === "admin") {
    const users = [{ initials: "AM", name: "Dr. Alex Morgan", username: "alex.morgan", role: "ICU Attending", status: "Current session" }, { initials: "SB", name: "Sarah Bennett", username: "sarah.bennett", role: "Bedside ICU RN", status: "Active" }, { initials: "JL", name: "James Lee", username: "james.lee", role: "Clinical Administrator", status: "Active" }];
    return (
      <DialogFrame title="Users and roles" subtitle="Clinical workstation directory" icon={<Users className="h-4 w-4" />} onClose={onClose} wide>
        <div className="overflow-y-auto p-4"><div className="mb-4 rounded-lg border border-warning/20 bg-warning-soft p-3 text-xs leading-4 text-warning">Preview directory only. Connect the desktop service to manage persistent accounts and permissions.</div><div className="overflow-hidden rounded-lg border border-border">{users.map((user, index) => <div key={user.username} className={`flex items-center gap-3 p-3 ${index ? "border-t border-border" : ""}`}><span className="flex h-9 w-9 items-center justify-center rounded-full bg-accent text-xs font-semibold text-primary">{user.initials}</span><div className="min-w-0 flex-1"><p className="text-xs font-semibold">{user.name}</p><p className="mt-0.5 text-xs text-muted-foreground">{user.username} · {user.role}</p></div><span className="text-xs text-success">{user.status}</span></div>)}</div></div>
      </DialogFrame>
    );
  }

  return (
    <DialogFrame title="Monitoring preferences" subtitle="Clinical display and alarm calibration" icon={<Settings2 className="h-4 w-4" />} onClose={onClose}>
      <div className="space-y-3 overflow-y-auto p-4">
        {[{ title: "Early warning scoring", body: "Royal College of Physicians NEWS2 · High-risk threshold ≥ 7", icon: <Activity className="h-4 w-4" /> }, { title: "Alarm presentation", body: "Priority is communicated with color, icon, label, and position — never color alone.", icon: <AlertOctagon className="h-4 w-4" /> }, { title: "Telemetry freshness", body: "Observations older than 60 minutes are flagged as stale; unavailable signals are never inferred.", icon: <Clock3 className="h-4 w-4" /> }].map((item) => <div key={item.title} className="flex gap-3 rounded-lg border border-border p-3"><span className="mt-0.5 text-primary">{item.icon}</span><div><p className="text-xs font-semibold">{item.title}</p><p className="mt-1 text-xs leading-4 text-muted-foreground">{item.body}</p></div></div>)}
        <p className="flex items-start gap-2 rounded-lg bg-muted p-3 text-xs leading-4 text-muted-foreground"><Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />This workspace displays a simulated cohort for interface evaluation and is not intended for clinical use.</p>
      </div>
    </DialogFrame>
  );
}
