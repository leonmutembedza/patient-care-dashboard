import { describe, expect, it } from 'vitest';
import { cloneInitialPatients } from '@/lib/clinical';
import { getDepartmentStats } from '@/lib/department-stats';
describe('Department overview statistics', () => {
  it('reports ICU patient and alert totals from the current cohort', () => { const stats=getDepartmentStats(cloneInitialPatients()); expect(stats.find(d => d.id==='ICU')).toMatchObject({ patients:8, highRisk:3, watch:1, alerts:4, signalIssues:1, connected:true }); expect(stats).toHaveLength(7); });
  it('updates alert totals after acknowledgement and marks missing feeds disconnected', () => { const patients=cloneInitialPatients(); patients.forEach(p => p.active_alerts.forEach(a => { a.acknowledged=true; })); const stats=getDepartmentStats(patients); expect(stats.find(d => d.id==='ICU')?.alerts).toBe(0); expect(stats.find(d => d.id==='ED')?.connected).toBe(false); });
});
