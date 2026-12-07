import { queryOptions } from '@tanstack/react-query';
import { getAccount, listStaff } from './staff.functions';
export const accountOptions = queryOptions({ queryKey: ['account'], queryFn: () => getAccount() });
export const staffOptions = queryOptions({ queryKey: ['staff'], queryFn: () => listStaff() });
