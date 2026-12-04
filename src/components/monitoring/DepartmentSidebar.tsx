import type { ComponentType } from "react";
import {
  Activity,
  Brain,
  Building2,
  ChevronLeft,
  ChevronRight,
  HeartPulse,
  Hospital,
  Scissors,
  Siren,
  Stethoscope,
  Wifi,
} from "lucide-react";
import type { DepartmentId, Patient } from "@/lib/clinical";
import { DEPARTMENTS, getRiskLevel } from "@/lib/clinical";

const icons: Record<DepartmentId, ComponentType<{ className?: string }>> = {
  ICU: Activity,
  ED: Siren,
  WARD: Stethoscope,
  SURG: Scissors,
  CARD: HeartPulse,
  NEURO: Brain,
  OTHER: Building2,
};

interface DepartmentSidebarProps {
  patients: Patient[];
  selected: DepartmentId;
  onSelect: (department: DepartmentId) => void;
  collapsed: boolean;
  onToggle: () => void;
}

export function DepartmentSidebar({ patients, selected, onSelect, collapsed, onToggle }: DepartmentSidebarProps) {
  return (
    <aside className={`hidden shrink-0 flex-col bg-sidebar text-sidebar-foreground transition-[width] duration-200 lg:flex ${collapsed ? "w-[68px]" : "w-[224px]"}`}>
      <div className={`flex h-12 shrink-0 items-center border-b border-sidebar-border ${collapsed ? "justify-center px-2" : "justify-between px-4"}`}>
        {!collapsed && <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-sidebar-muted">Hospital units</span>}
        <button
          type="button"
          onClick={onToggle}
          className="rounded-md p-1.5 text-sidebar-muted transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
          aria-label={collapsed ? "Expand department navigation" : "Collapse department navigation"}
        >
          {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
        </button>
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto p-2" aria-label="Hospital departments">
        {DEPARTMENTS.map((department) => {
          const departmentPatients = patients.filter((patient) => patient.department === department.id);
          const critical = departmentPatients.filter((patient) => getRiskLevel(patient.current_snapshot.news2.total) === "high").length;
          const Icon = icons[department.id];
          const active = selected === department.id;
          return (
            <button
              key={department.id}
              type="button"
              onClick={() => onSelect(department.id)}
              title={collapsed ? `${department.name}${departmentPatients.length ? ` · ${departmentPatients.length} patients` : " · No active feed"}` : undefined}
              className={`group flex w-full items-center rounded-lg border text-left transition-colors ${
                active
                  ? "border-sidebar-border bg-sidebar-accent text-sidebar-accent-foreground"
                  : "border-transparent text-sidebar-muted hover:bg-sidebar-accent/60 hover:text-sidebar-accent-foreground"
              } ${collapsed ? "justify-center px-2 py-3" : "gap-3 px-3 py-2.5"}`}
              aria-current={active ? "page" : undefined}
            >
              <span className="relative shrink-0">
                <Icon className={`h-[18px] w-[18px] ${active ? "text-sidebar-primary" : ""}`} />
                {collapsed && critical > 0 && <span className="absolute -right-1.5 -top-1.5 h-2 w-2 rounded-full bg-critical ring-2 ring-sidebar" />}
              </span>
              {!collapsed && (
                <>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13px] font-medium">{department.shortName}</span>
                    <span className="mt-0.5 block text-[11px] text-sidebar-muted">
                      {departmentPatients.length ? `${departmentPatients.length} active patients` : "No active feed"}
                    </span>
                  </span>
                  {critical > 0 ? (
                    <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-critical px-1.5 text-[10px] font-bold text-critical-foreground">{critical}</span>
                  ) : departmentPatients.length > 0 ? (
                    <span className="text-[11px] tabular-nums text-sidebar-muted">{departmentPatients.length}</span>
                  ) : null}
                </>
              )}
            </button>
          );
        })}
      </nav>

      <div className={`border-t border-sidebar-border py-4 ${collapsed ? "px-2 text-center" : "px-4"}`}>
        <div className={`flex items-center ${collapsed ? "justify-center" : "gap-2"}`} title="Hospital network connected">
          <Wifi className="h-3.5 w-3.5 text-success" />
          {!collapsed && <span className="text-[11px] text-sidebar-muted">Hospital network</span>}
        </div>
        {!collapsed && (
          <div className="mt-3 flex items-center gap-2 rounded-lg bg-sidebar-accent/60 p-2.5">
            <Hospital className="h-4 w-4 shrink-0 text-sidebar-primary" />
            <div className="min-w-0">
              <p className="truncate text-[11px] font-medium">Central Hospital</p>
              <p className="text-[10px] text-sidebar-muted">Clinical network 01</p>
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}
