import { describe, expect, it } from 'vitest';
import { canRemoveStaff, staffSchema } from '@/lib/staff-schema';
describe('Staff account rules', () => {
  it('accepts staff and administrator invitations with staff profile fields', () => {
    expect(staffSchema.parse({ email: 'nurse@example.org', displayName: 'Sarah Bennett', jobTitle: 'ICU RN', role: 'staff' }).role).toBe('staff');
    expect(staffSchema.parse({ email: 'admin@example.org', displayName: 'Alex Morgan', jobTitle: '', role: 'admin' }).role).toBe('admin');
  });
  it('rejects invalid email and unsupported roles', () => {
    expect(staffSchema.safeParse({ email: 'invalid', displayName: 'Alex', jobTitle: '', role: 'staff' }).success).toBe(false);
    expect(staffSchema.safeParse({ email: 'alex@example.org', displayName: 'Alex', jobTitle: '', role: 'owner' }).success).toBe(false);
  });
  it('prevents administrator self-removal', () => { expect(canRemoveStaff('admin-1', 'admin-1')).toBe(false); expect(canRemoveStaff('admin-1', 'staff-2')).toBe(true); });
});
