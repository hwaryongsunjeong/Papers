'use client';
import { z } from 'zod';
import { useStored } from '@/features/workspace/hooks/useStored';
import { usePreviewIdentity } from '@/features/department/hooks/usePreviewIdentity';
const storedEmployeeSchema = z.object({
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
export const employeeSchema = storedEmployeeSchema.extend({
  loginId: z
    .string()
    .trim()
    .email('올바른 이메일 주소를 입력해 주세요.')
    .max(80),
});
export type Employee = z.infer<typeof employeeSchema>;
const seed: Employee[] = [
  {
    id: 'staff-service',
    name: '이서준',
    loginId: 'seojun@example.com',
    role: 'STAFF',
    department: 'service',
    active: true,
  },
  {
    id: 'lead-service',
    name: '김민서',
    loginId: 'minseo@example.com',
    role: 'LEAD',
    department: 'service',
    active: true,
  },
  {
    id: 'staff-lab',
    name: '박지우',
    loginId: 'jiwoo@example.com',
    role: 'STAFF',
    department: 'lab',
    active: true,
  },
];
export function useEmployeeDirectory() {
  const { identity } = usePreviewIdentity();
  const [raw, save] = useStored<unknown>('v8-employees', seed);
  const result = z.array(storedEmployeeSchema).safeParse(raw);
  const employees = result.success ? result.data : seed;
  return {
    employees,
    allowed: identity.role === 'ADMIN',
    save: (next: Employee[]) => identity.role === 'ADMIN' && save(next),
  };
}
