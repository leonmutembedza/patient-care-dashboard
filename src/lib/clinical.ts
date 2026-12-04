export type DepartmentId = "ICU" | "ED" | "WARD" | "SURG" | "CARD" | "NEURO" | "OTHER";
export type RiskLevel = "high" | "watch" | "low" | "stable";
export type FilterType = "ALL" | "CRITICAL" | "UNRELIABLE";

export interface VitalSigns {
  heart_rate: number | null;
  resp_rate: number | null;
  systolic_bp: number | null;
  diastolic_bp: number | null;
  mean_arterial_pressure: number | null;
  spo2: number | null;
  temp_c: number | null;
  on_supplemental_o2: boolean;
  consciousness: string;
}

export interface LabResults {
  lactate: number | null;
  wbc: number | null;
  creatinine: number | null;
  platelets: number | null;
  bilirubin: number | null;
  ph: number | null;
}

export interface News2Score {
  total: number;
  hr_score: number;
  rr_score: number;
  sbp_score: number;
  spo2_score: number;
  temp_score: number;
  o2_score: number;
  consciousness_score: number;
}

export interface ContributingFactor {
  parameter: string;
  impact: "HIGH" | "MODERATE" | "LOW";
  description: string;
  points: number;
}

export interface PatientSnapshot {
  time_offset_min: number;
  vitals: VitalSigns;
  labs: LabResults;
  news2: News2Score;
  sofa_est: number;
  confidence: "HIGH" | "MODERATE" | "UNRELIABLE";
  staleness_minutes: number;
  contributing_factors: ContributingFactor[];
}

export interface PatientAlert {
  id: string;
  patient_id: string;
  severity: "CRITICAL" | "WARNING" | "ADVISORY";
  title: string;
  explanation: string;
  timestamp_min: number;
  acknowledged: boolean;
  snoozed_until_min: number | null;
}

export interface TrendPoint {
  minute: number;
  score: number;
  hr: number;
  sbp: number;
  spo2: number;
  rr: number;
  lactate: number;
}

export interface MedicationEvent {
  name: string;
  dose: string;
  route: string;
  category: string;
  time: string;
}

export interface Patient {
  id: string;
  bed: string;
  name: string;
  age: number;
  gender: string;
  department: DepartmentId;
  admission_diagnosis: string;
  current_snapshot: PatientSnapshot;
  previous_score: number;
  active_alerts: PatientAlert[];
  trend: TrendPoint[];
  medications: MedicationEvent[];
}

export interface Department {
  id: DepartmentId;
  name: string;
  shortName: string;
  description: string;
}

export const DEPARTMENTS: Department[] = [
  { id: "ICU", name: "Intensive Care Unit", shortName: "ICU", description: "Continuous high-acuity telemetry" },
  { id: "ED", name: "Emergency Department", shortName: "ED", description: "Acute triage and stabilization" },
  { id: "WARD", name: "General Medical Ward", shortName: "Ward", description: "Periodic inpatient observations" },
  { id: "SURG", name: "Surgical Inpatient Ward", shortName: "Surgical", description: "Post-surgical monitoring" },
  { id: "CARD", name: "Cardiovascular Care Unit", shortName: "Cardiology", description: "Hemodynamic and rhythm surveillance" },
  { id: "NEURO", name: "Neurological Care Unit", shortName: "Neurology", description: "Consciousness and stroke protocol" },
  { id: "OTHER", name: "Other Hospital Units", shortName: "Other", description: "Specialty and auxiliary units" },
];

export function getRiskLevel(score: number): RiskLevel {
  if (score >= 7) return "high";
  if (score >= 5) return "watch";
  if (score >= 1) return "low";
  return "stable";
}

export function getRiskLabel(score: number) {
  const level = getRiskLevel(score);
  return level === "high" ? "High risk" : level === "watch" ? "Watch list" : level === "low" ? "Low risk" : "Stable";
}

export function formatSimulationTime(minute: number) {
  const hours = Math.floor(minute / 60) % 24;
  const minutes = minute % 60;
  return `${hours.toString().padStart(2, "0")}:${minutes.toString().padStart(2, "0")}`;
}

export function filterAndSortPatients(patients: Patient[], filter: FilterType, query = "") {
  const normalizedQuery = query.trim().toLowerCase();
  return patients
    .filter((patient) => {
      if (filter === "CRITICAL" && patient.current_snapshot.news2.total < 7) return false;
      if (filter === "UNRELIABLE" && patient.current_snapshot.confidence !== "UNRELIABLE") return false;
      if (!normalizedQuery) return true;
      return [patient.name, patient.bed, patient.id, patient.admission_diagnosis]
        .some((value) => value.toLowerCase().includes(normalizedQuery));
    })
    .sort((a, b) => b.current_snapshot.news2.total - a.current_snapshot.news2.total);
}

function makeTrend(score: number, hr: number, sbp: number, spo2: number, rr: number, lactate: number, delta: number): TrendPoint[] {
  const offsets = [-3, -2, -2, -1, -1, 0, 0, delta];
  return offsets.map((scoreOffset, index) => ({
    minute: index * 60,
    score: Math.max(0, score + scoreOffset),
    hr: Math.round(hr - (7 - index) * Math.sign(delta || 1) * 1.4),
    sbp: Math.round(sbp + (7 - index) * Math.sign(delta || 1) * 1.1),
    spo2: Math.min(100, Math.round(spo2 + (7 - index) * 0.35)),
    rr: Math.max(6, Math.round(rr - (7 - index) * 0.45)),
    lactate: Math.max(0.5, Number((lactate - (7 - index) * 0.08).toFixed(1))),
  }));
}

interface PatientSeed {
  id: string;
  bed: string;
  name: string;
  age: number;
  gender: string;
  diagnosis: string;
  score: number;
  previous: number;
  hr: number | null;
  rr: number | null;
  sbp: number | null;
  dbp: number | null;
  map: number | null;
  spo2: number | null;
  temp: number | null;
  o2?: boolean;
  consciousness?: string;
  confidence?: PatientSnapshot["confidence"];
  stale?: number;
  labs?: Partial<LabResults>;
  factors?: ContributingFactor[];
  alerts?: Array<Omit<PatientAlert, "patient_id" | "timestamp_min" | "acknowledged" | "snoozed_until_min"> & { acknowledged?: boolean }>;
  medications?: MedicationEvent[];
}

function makePatient(seed: PatientSeed): Patient {
  const delta = seed.score - seed.previous;
  const score = seed.score;
  const componentScores: News2Score = {
    total: score,
    rr_score: seed.rr !== null && seed.rr >= 25 ? 3 : seed.rr !== null && seed.rr >= 21 ? 2 : 0,
    spo2_score: seed.spo2 !== null && seed.spo2 <= 91 ? 3 : seed.spo2 !== null && seed.spo2 <= 93 ? 2 : 0,
    sbp_score: seed.sbp !== null && seed.sbp <= 90 ? 3 : seed.sbp !== null && seed.sbp <= 100 ? 2 : 0,
    hr_score: seed.hr !== null && seed.hr >= 131 ? 3 : seed.hr !== null && seed.hr >= 111 ? 2 : 0,
    temp_score: seed.temp !== null && seed.temp >= 39.1 ? 2 : seed.temp !== null && seed.temp >= 38.1 ? 1 : 0,
    o2_score: seed.o2 ? 2 : 0,
    consciousness_score: seed.consciousness && seed.consciousness !== "Alert" ? 3 : 0,
  };
  const labs: LabResults = {
    lactate: 1.4,
    wbc: 8.2,
    creatinine: 0.9,
    platelets: 240,
    bilirubin: 0.8,
    ph: 7.4,
    ...seed.labs,
  };
  return {
    id: seed.id,
    bed: seed.bed,
    name: seed.name,
    age: seed.age,
    gender: seed.gender,
    department: "ICU",
    admission_diagnosis: seed.diagnosis,
    previous_score: seed.previous,
    current_snapshot: {
      time_offset_min: 420,
      vitals: {
        heart_rate: seed.hr,
        resp_rate: seed.rr,
        systolic_bp: seed.sbp,
        diastolic_bp: seed.dbp,
        mean_arterial_pressure: seed.map,
        spo2: seed.spo2,
        temp_c: seed.temp,
        on_supplemental_o2: seed.o2 ?? false,
        consciousness: seed.consciousness ?? "Alert",
      },
      labs,
      news2: componentScores,
      sofa_est: Math.max(0, Math.round(score * 0.75)),
      confidence: seed.confidence ?? "HIGH",
      staleness_minutes: seed.stale ?? 2,
      contributing_factors: seed.factors ?? [],
    },
    active_alerts: (seed.alerts ?? []).map((alert, index) => ({
      ...alert,
      patient_id: seed.id,
      timestamp_min: 420 - index * 12,
      acknowledged: alert.acknowledged ?? false,
      snoozed_until_min: null,
    })),
    trend: makeTrend(score, seed.hr ?? 72, seed.sbp ?? 120, seed.spo2 ?? 98, seed.rr ?? 16, labs.lactate ?? 1.4, delta),
    medications: seed.medications ?? [],
  };
}

export const INITIAL_PATIENTS: Patient[] = [
  makePatient({
    id: "MRN-84021", bed: "03", name: "Eleanor Brooks", age: 68, gender: "F", diagnosis: "Septic shock · Day 2",
    score: 11, previous: 7, hr: 128, rr: 28, sbp: 86, dbp: 54, map: 65, spo2: 91, temp: 38.9, o2: true,
    labs: { lactate: 4.2, wbc: 16.8, creatinine: 1.8, platelets: 112, ph: 7.31 },
    factors: [
      { parameter: "Respiration", impact: "HIGH", description: "Respiratory rate increased to 28 breaths/min", points: 3 },
      { parameter: "Blood pressure", impact: "HIGH", description: "Systolic pressure remains below 90 mmHg", points: 3 },
      { parameter: "Oxygenation", impact: "MODERATE", description: "SpO₂ 91% while receiving supplemental oxygen", points: 3 },
    ],
    alerts: [{ id: "ALT-031", severity: "CRITICAL", title: "Rapid deterioration detected", explanation: "NEWS2 increased by 4 points in 30 minutes. Hemodynamic and respiratory review recommended." }],
    medications: [
      { name: "Norepinephrine", dose: "0.12 mcg/kg/min", route: "IV infusion", category: "Vasopressor", time: "06:30" },
      { name: "Piperacillin–tazobactam", dose: "4.5 g", route: "IV", category: "Antibiotic", time: "08:00" },
    ],
  }),
  makePatient({
    id: "MRN-72518", bed: "07", name: "Marcus Reed", age: 54, gender: "M", diagnosis: "Post-cardiac arrest · Day 1",
    score: 9, previous: 10, hr: 112, rr: 24, sbp: 94, dbp: 58, map: 70, spo2: 94, temp: 37.8, o2: true,
    labs: { lactate: 3.1, wbc: 12.4, creatinine: 1.4 },
    factors: [
      { parameter: "Blood pressure", impact: "HIGH", description: "Systolic pressure trending down over two hours", points: 2 },
      { parameter: "Respiration", impact: "MODERATE", description: "Respiratory rate elevated at 24 breaths/min", points: 2 },
    ],
    alerts: [{ id: "ALT-027", severity: "CRITICAL", title: "Sustained high acuity", explanation: "NEWS2 remains above the high-risk threshold. Continue bedside monitoring." }],
    medications: [{ name: "Norepinephrine", dose: "0.06 mcg/kg/min", route: "IV infusion", category: "Vasopressor", time: "05:45" }],
  }),
  makePatient({
    id: "MRN-61904", bed: "01", name: "Sofia Ramirez", age: 72, gender: "F", diagnosis: "Community-acquired pneumonia",
    score: 7, previous: 5, hr: 118, rr: 26, sbp: 108, dbp: 66, map: 80, spo2: 92, temp: 38.4, o2: true,
    labs: { lactate: 2.3, wbc: 14.1, creatinine: 1.0 },
    factors: [{ parameter: "Oxygenation", impact: "HIGH", description: "SpO₂ 92% with increasing oxygen requirement", points: 2 }],
    alerts: [{ id: "ALT-019", severity: "CRITICAL", title: "High-risk threshold crossed", explanation: "NEWS2 reached 7. A prompt clinical review is required." }],
    medications: [{ name: "Ceftriaxone", dose: "2 g", route: "IV", category: "Antibiotic", time: "07:15" }],
  }),
  makePatient({
    id: "MRN-90244", bed: "05", name: "David Kim", age: 61, gender: "M", diagnosis: "Upper gastrointestinal bleed",
    score: 5, previous: 6, hr: null, rr: 21, sbp: 102, dbp: 62, map: 75, spo2: null, temp: 36.8,
    confidence: "UNRELIABLE", stale: 8,
    labs: { lactate: 1.9, wbc: 9.8, creatinine: 1.1, platelets: 98 },
    factors: [{ parameter: "Telemetry", impact: "MODERATE", description: "ECG and SpO₂ signals are currently unavailable", points: 0 }],
    alerts: [{ id: "ALT-014", severity: "WARNING", title: "Telemetry signal interrupted", explanation: "Check ECG leads and pulse oximeter. Displayed values may be incomplete." }],
  }),
  makePatient({
    id: "MRN-55182", bed: "02", name: "Amara Osei", age: 46, gender: "F", diagnosis: "Diabetic ketoacidosis · Resolving",
    score: 4, previous: 6, hr: 96, rr: 19, sbp: 118, dbp: 72, map: 87, spo2: 97, temp: 37.2,
    labs: { lactate: 1.2, wbc: 10.2, creatinine: 1.2, ph: 7.34 },
    factors: [{ parameter: "Heart rate", impact: "LOW", description: "Mild tachycardia, improving from prior observations", points: 1 }],
    medications: [{ name: "Insulin aspart", dose: "4 units/hr", route: "IV infusion", category: "Endocrine", time: "04:00" }],
  }),
  makePatient({
    id: "MRN-39017", bed: "08", name: "Thomas Wright", age: 79, gender: "M", diagnosis: "COPD exacerbation",
    score: 3, previous: 3, hr: 92, rr: 22, sbp: 132, dbp: 78, map: 96, spo2: 93, temp: 37.0, o2: true,
    labs: { lactate: 1.1, wbc: 11.2, creatinine: 0.8 },
    factors: [{ parameter: "Respiration", impact: "MODERATE", description: "Respiratory rate mildly elevated; trend is stable", points: 2 }],
  }),
  makePatient({
    id: "MRN-11863", bed: "04", name: "Priya Nair", age: 38, gender: "F", diagnosis: "Post-operative monitoring",
    score: 1, previous: 3, hr: 82, rr: 16, sbp: 124, dbp: 76, map: 92, spo2: 99, temp: 37.4,
    factors: [{ parameter: "Temperature", impact: "LOW", description: "Single low-grade temperature observation", points: 1 }],
  }),
  makePatient({
    id: "MRN-46620", bed: "06", name: "James Miller", age: 65, gender: "M", diagnosis: "Heart failure · Stable",
    score: 0, previous: 1, hr: 74, rr: 15, sbp: 126, dbp: 74, map: 91, spo2: 98, temp: 36.7,
    medications: [{ name: "Furosemide", dose: "40 mg", route: "IV", category: "Diuretic", time: "08:00" }],
  }),
];

export function cloneInitialPatients() {
  return structuredClone(INITIAL_PATIENTS);
}
