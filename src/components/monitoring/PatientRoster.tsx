import { Check, ChevronRight, CircleAlert, Inbox, TrendingDown, TrendingUp } from "lucide-react";
import type { Patient } from "@/lib/clinical";
import { getRiskLabel, getRiskLevel } from "@/lib/clinical";
import { Sparkline } from "./Sparkline";

interface PatientRosterProps {
  patients: Patient[];
  selectedPatientId: string | null;
  onSelect: (id: string) => void;
  onAcknowledge: (alertId: string) => void;
  onResetFilter: () => void;
  hasDepartmentFeed: boolean;
}

const rowRiskClass = {
  high: "border-l-critical",
  watch: "border-l-warning",
  low: "border-l-info",
  stable: "border-l-transparent",
};

function Vital({ value, unit, alert = false }: { value: string; unit?: string; alert?: boolean }) {
  return (
    <span className={`whitespace-nowrap text-right text-[13px] font-semibold tabular-nums ${alert ? "text-critical" : "text-foreground"}`}>
      {value}
      {unit && <span className="ml-1 text-[10px] font-normal text-muted-foreground">{unit}</span>}
    </span>
  );
}

export function PatientRoster({ patients, selectedPatientId, onSelect, onAcknowledge, onResetFilter, hasDepartmentFeed }: PatientRosterProps) {
  if (!hasDepartmentFeed) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center px-6 py-16 text-center">
        <span className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-muted text-muted-foreground"><Inbox className="h-5 w-5" /></span>
        <h3 className="text-sm font-semibold">No telemetry feed connected</h3>
        <p className="mt-1 max-w-sm text-xs leading-5 text-muted-foreground">This unit does not have an active observation feed in the demonstration. Return to ICU to review the simulated cohort.</p>
      </div>
    );
  }

  if (patients.length === 0) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center px-6 py-16 text-center">
        <span className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-muted text-muted-foreground"><Inbox className="h-5 w-5" /></span>
        <h3 className="text-sm font-semibold">No patients match this view</h3>
        <p className="mt-1 text-xs text-muted-foreground">Try a different name, bed, or acuity filter.</p>
        <button type="button" onClick={onResetFilter} className="mt-4 rounded-lg border border-border bg-card px-3 py-2 text-xs font-medium hover:bg-accent">Clear filters</button>
      </div>
    );
  }

  return (
    <div className="min-h-0 flex-1 overflow-auto">
      <table className="w-full min-w-[720px] border-collapse text-left">
        <thead className="sticky top-0 z-10 bg-surface-subtle text-[10px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
          <tr className="border-b border-border">
            <th className="px-4 py-2.5 font-semibold">Patient</th>
            <th className="px-3 py-2.5 text-center font-semibold">NEWS2 · 30m</th>
            <th className="px-3 py-2.5 text-right font-semibold">HR <span className="font-normal normal-case tracking-normal">bpm</span></th>
            <th className="px-3 py-2.5 text-right font-semibold">NIBP <span className="font-normal normal-case tracking-normal">mmHg</span></th>
            <th className="px-3 py-2.5 text-right font-semibold">SpO₂ <span className="font-normal normal-case tracking-normal">%</span></th>
            <th className="px-3 py-2.5 text-right font-semibold">RR <span className="font-normal normal-case tracking-normal">/min</span></th>
            <th className="w-12 px-3 py-2.5"><span className="sr-only">Patient action</span></th>
          </tr>
        </thead>
        <tbody>
          {patients.map((patient) => {
            const snapshot = patient.current_snapshot;
            const vitals = snapshot.vitals;
            const score = snapshot.news2.total;
            const risk = getRiskLevel(score);
            const delta = score - patient.previous_score;
            const unacknowledged = patient.active_alerts.find((alert) => !alert.acknowledged);
            const selected = patient.id === selectedPatientId;
            return (
              <tr
                key={patient.id}
                onClick={() => onSelect(patient.id)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") onSelect(patient.id);
                }}
                tabIndex={0}
                aria-label={`Open ${patient.name}, bed ${patient.bed}, NEWS2 ${score}`}
                className={`cursor-pointer border-b border-l-[3px] border-border/70 outline-none transition-colors last:border-b-0 focus-visible:relative focus-visible:z-10 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring ${rowRiskClass[risk]} ${selected ? "bg-accent" : "bg-card hover:bg-surface-subtle"}`}
              >
                <td className="px-4 py-3.5">
                  <div className="flex items-center gap-3">
                    <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border text-xs font-bold tabular-nums ${selected ? "border-primary/20 bg-primary text-primary-foreground" : "border-border bg-surface-subtle text-foreground"}`}>{patient.bed}</span>
                    <span className="min-w-0">
                      <span className="flex items-center gap-2">
                        <span className="truncate text-[13px] font-semibold text-foreground">{patient.name}</span>
                        {snapshot.confidence === "UNRELIABLE" && <CircleAlert className="h-3.5 w-3.5 shrink-0 text-warning" aria-label="Telemetry unreliable" />}
                      </span>
                      <span className="mt-1 block truncate text-[11px] text-muted-foreground">{patient.age}{patient.gender} · {patient.admission_diagnosis}</span>
                    </span>
                  </div>
                </td>
                <td className="px-3 py-3.5">
                  <div className="flex items-center justify-center gap-2">
                    <span className={`flex h-8 w-8 items-center justify-center rounded-full text-sm font-bold tabular-nums ${risk === "high" ? "bg-critical-soft text-critical" : risk === "watch" ? "bg-warning-soft text-warning" : "bg-muted text-foreground"}`} title={getRiskLabel(score)}>{score}</span>
                    <span className="hidden xl:block">
                      <span className={`flex items-center text-[10px] font-semibold tabular-nums ${delta > 0 ? "text-critical" : delta < 0 ? "text-success" : "text-muted-foreground"}`}>
                        {delta > 0 ? <TrendingUp className="mr-0.5 h-3 w-3" /> : delta < 0 ? <TrendingDown className="mr-0.5 h-3 w-3" /> : null}
                        {delta > 0 ? `+${delta}` : delta}
                      </span>
                      <Sparkline data={patient.trend.map((point) => point.score)} className={risk === "high" ? "text-critical" : "text-primary"} />
                    </span>
                  </div>
                </td>
                <td className="px-3 py-3.5 text-right"><Vital value={vitals.heart_rate === null ? "—" : String(Math.round(vitals.heart_rate))} alert={vitals.heart_rate !== null && (vitals.heart_rate >= 111 || vitals.heart_rate <= 40)} /></td>
                <td className="px-3 py-3.5 text-right"><Vital value={vitals.systolic_bp === null || vitals.diastolic_bp === null ? "—" : `${Math.round(vitals.systolic_bp)}/${Math.round(vitals.diastolic_bp)}`} alert={vitals.systolic_bp !== null && vitals.systolic_bp <= 100} /></td>
                <td className="px-3 py-3.5 text-right">
                  <span className="inline-flex items-center gap-1.5">
                    <Vital value={vitals.spo2 === null ? "—" : String(Math.round(vitals.spo2))} alert={vitals.spo2 !== null && vitals.spo2 <= 93} />
                    {vitals.on_supplemental_o2 && <span className="rounded bg-info-soft px-1 py-0.5 text-[8px] font-bold text-info" title="Supplemental oxygen">O₂</span>}
                  </span>
                </td>
                <td className="px-3 py-3.5 text-right"><Vital value={vitals.resp_rate === null ? "—" : String(Math.round(vitals.resp_rate))} alert={vitals.resp_rate !== null && (vitals.resp_rate >= 21 || vitals.resp_rate <= 8)} /></td>
                <td className="px-3 py-3.5 text-right">
                  {unacknowledged ? (
                    <button
                      type="button"
                      onClick={(event) => { event.stopPropagation(); onAcknowledge(unacknowledged.id); }}
                      className="rounded-lg border border-border bg-card p-2 text-muted-foreground shadow-xs transition-colors hover:border-primary/30 hover:bg-primary hover:text-primary-foreground"
                      title={`Acknowledge: ${unacknowledged.title}`}
                      aria-label={`Acknowledge alert for ${patient.name}`}
                    ><Check className="h-3.5 w-3.5" /></button>
                  ) : (
                    <ChevronRight className="ml-auto h-4 w-4 text-muted-foreground" />
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
