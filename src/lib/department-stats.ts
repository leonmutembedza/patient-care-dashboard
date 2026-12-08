import { DEPARTMENTS, getRiskLevel, type Patient } from './clinical';
export function getDepartmentStats(patients: Patient[]) {
  return DEPARTMENTS.map(department => {
    const cohort = patients.filter(patient => patient.department === department.id);
    return { ...department, connected: cohort.length > 0, patients: cohort.length,
      highRisk: cohort.filter(p => getRiskLevel(p.current_snapshot.news2.total) === 'high').length,
      watch: cohort.filter(p => getRiskLevel(p.current_snapshot.news2.total) === 'watch').length,
      alerts: cohort.flatMap(p => p.active_alerts).filter(a => !a.acknowledged).length,
      signalIssues: cohort.filter(p => p.current_snapshot.confidence === 'UNRELIABLE').length };
  });
}
