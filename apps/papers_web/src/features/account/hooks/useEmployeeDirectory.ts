'use client';
import { z } from 'zod';
import { useStored } from '@/features/workspace/hooks/useStored';
import { usePreviewIdentity } from '@/features/department/hooks/usePreviewIdentity';
export const employeeSchema = z.object({
  id: z.string(),
  name: z.string().trim().min(1).max(40),
  loginId: z
    .string()
    .trim()
    .min(3)
    .max(80)
    .regex(/^[a-zA-Z0-9@._-]+$/),
  role: z.enum(['STAFF', 'LEAD']),
  department: z.enum(['service', 'lab']),
  active: z.boolean(),
});
export type Employee = z.infer<typeof employeeSchema>;
const seed: Employee[] = [
  {
    id: 'staff-service',
    name: '이서준',
    loginId: 'seojun',
    role: 'STAFF',
    department: 'service',
    active: true,
  },
  {
    id: 'lead-service',
    name: '김민서',
    loginId: 'minseo',
    role: 'LEAD',
    department: 'service',
    active: true,
  },
  {
    id: 'staff-lab',
    name: '박지우',
    loginId: 'jiwoo',
    role: 'STAFF',
    department: 'lab',
    active: true,
  },
];
export function useEmployeeDirectory() {
  const { identity } = usePreviewIdentity();
  const [raw, save] = useStored<unknown>('v8-employees', seed);
  const result = z.array(employeeSchema).safeParse(raw);
  const employees = result.success ? result.data : seed;
  return {
    employees,
    allowed: identity.role === 'CEO',
    save: (next: Employee[]) => identity.role === 'CEO' && save(next),
  };
}
