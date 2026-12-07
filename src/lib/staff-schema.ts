import { z } from 'zod';
export const staffSchema = z.object({ email: z.email().max(254), displayName: z.string().trim().min(1).max(100), jobTitle: z.string().trim().max(100), role: z.enum(['staff', 'admin']) });
export const removeStaffSchema = z.object({ userId: z.uuid() });
export function canRemoveStaff(actorId: string, targetId: string) { return actorId !== targetId; }
