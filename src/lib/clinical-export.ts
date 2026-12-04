import type { Patient } from "./clinical";
import { formatSimulationTime, getRiskLabel } from "./clinical";

function downloadCsv(rows: Array<Array<string | number>>, filename: string) {
  const content = rows
    .map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(","))
    .join("\n");
  const url = URL.createObjectURL(new Blob([content], { type: "text/csv;charset=utf-8" }));
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

export function exportPatientCsv(patient: Patient, simulationMinute: number) {
  const { current_snapshot: snapshot } = patient;
  const vitals = snapshot.vitals;
  downloadCsv([
    ["PMS patient clinical summary"],
    ["Simulation time", formatSimulationTime(simulationMinute)],
    ["Patient ID", patient.id],
    ["Bed", patient.bed],
    ["Name", patient.name],
    ["Age / gender", `${patient.age} / ${patient.gender}`],
    ["Diagnosis", patient.admission_diagnosis],
    [],
    ["Parameter", "Value", "NEWS2 points"],
    ["Heart rate", vitals.heart_rate === null ? "Unavailable" : `${Math.round(vitals.heart_rate)} bpm`, snapshot.news2.hr_score],
    ["Respiration rate", vitals.resp_rate === null ? "Unavailable" : `${Math.round(vitals.resp_rate)} /min`, snapshot.news2.rr_score],
    ["Systolic BP", vitals.systolic_bp === null ? "Unavailable" : `${Math.round(vitals.systolic_bp)} mmHg`, snapshot.news2.sbp_score],
    ["SpO2", vitals.spo2 === null ? "Unavailable" : `${Math.round(vitals.spo2)}%`, snapshot.news2.spo2_score],
    ["Temperature", vitals.temp_c === null ? "Unavailable" : `${vitals.temp_c.toFixed(1)} C`, snapshot.news2.temp_score],
    ["Total NEWS2", snapshot.news2.total, getRiskLabel(snapshot.news2.total)],
    ["Data confidence", snapshot.confidence, `${snapshot.staleness_minutes} min since observation`],
  ], `PMS_${patient.bed}_${patient.name.replace(/\s+/g, "_")}.csv`);
}

export function exportDepartmentCsv(patients: Patient[], simulationMinute: number) {
  downloadCsv([
    ["PMS ICU department report"],
    ["Simulation time", formatSimulationTime(simulationMinute)],
    ["Total patients", patients.length],
    [],
    ["Bed", "Patient ID", "Name", "Age", "Gender", "Diagnosis", "NEWS2", "Risk", "Heart rate", "Respiration", "Systolic BP", "SpO2", "Confidence"],
    ...patients.map((patient) => {
      const snapshot = patient.current_snapshot;
      return [
        patient.bed, patient.id, patient.name, patient.age, patient.gender, patient.admission_diagnosis,
        snapshot.news2.total, getRiskLabel(snapshot.news2.total), snapshot.vitals.heart_rate ?? "Unavailable",
        snapshot.vitals.resp_rate ?? "Unavailable", snapshot.vitals.systolic_bp ?? "Unavailable",
        snapshot.vitals.spo2 ?? "Unavailable", snapshot.confidence,
      ];
    }),
  ], `PMS_ICU_${formatSimulationTime(simulationMinute).replace(":", "")}.csv`);
}
