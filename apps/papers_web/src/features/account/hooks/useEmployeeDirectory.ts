'use client';
import { z } from 'zod';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { createUserRequestSchema } from '@papers/schemas';
import { useAuthenticatedIdentity } from '@/features/auth/components/WorkspaceAuth';
import {
  deleteUserV2,
  listEmployeesV2,
  createUserV2,
  resetPasswordV2,
  updateUserV2,
} from '../api/users-v2';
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
  deletionDueAt: z.iso.datetime().nullish(),
  version: z.number().int().positive().default(1),
});
export const employeeSchema = storedEmployeeSchema.extend({
  name: createUserRequestSchema.shape.name,
  loginId: createUserRequestSchema.shape.login_id,
  role: createUserRequestSchema.shape.role,
  department: createUserRequestSchema.shape.department_key,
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
    version: 1,
  },
  {
    id: 'lead-service',
    name: '김민서',
    loginId: 'minseo@example.com',
    role: 'LEAD',
    department: 'service',
    active: true,
    version: 1,
  },
  {
    id: 'staff-lab',
    name: '박지우',
    loginId: 'jiwoo@example.com',
    role: 'STAFF',
    department: 'lab',
    active: true,
    version: 1,
  },
];
export function useEmployeeDirectory() {
  const { identity } = usePreviewIdentity();
  const session = useAuthenticatedIdentity();
  const client = useQueryClient();
  const queryKey = ['private', 'employees', session?.user.id];
  const query = useQuery({
    queryKey,
    queryFn: ({ signal }) => listEmployeesV2(signal),
    enabled: session?.user.role === 'ADMIN',
    retry: false,
    refetchInterval: (query) =>
      query.state.data?.some((user) => user.deletion_due_at) ? 60000 : false,
  });
  const [raw, save] = useStored<unknown>('v8-employees', seed);
  const result = z.array(storedEmployeeSchema).safeParse(raw);
  const employees: Employee[] = session
    ? (query.data ?? []).flatMap((user) =>
        user.role === 'ADMIN'
          ? []
          : [
              {
                id: user.id,
                name: user.name,
                loginId: user.login_id,
                role: user.role,
                department: user.department_key,
                active: user.is_active,
                deletionDueAt: user.deletion_due_at,
                version: user.version,
              },
            ],
      )
    : result.success
      ? result.data
      : seed;
  const previewPassword = () =>
    `Pv!${crypto.randomUUID().replaceAll('-', '').slice(0, 8)}9`;
  const refresh = () => {
    void client.invalidateQueries({ queryKey });
  };
  return {
    employees,
    allowed: identity.role === 'ADMIN',
    authenticated: !!session,
    loading: !!session && query.isPending,
    loadError: session && query.isError ? query.error.message : '',
    refresh,
    async remove(employee: Employee, email: string) {
      if (
        employee.active ||
        identity.role !== 'ADMIN' ||
        email.trim().toLowerCase() !== employee.loginId.toLowerCase()
      )
        throw new Error('삭제할 계정을 다시 확인해 주세요.');
      if (session) {
        try {
          await deleteUserV2(
            employee.id,
            { version: employee.version, confirm_login_id: email },
            session,
          );
          await client.cancelQueries({ queryKey });
          client.setQueryData<Awaited<ReturnType<typeof listEmployeesV2>>>(
            queryKey,
            (items) => items?.filter((item) => item.id !== employee.id),
          );
        } finally {
          refresh();
        }
      } else if (!save(employees.filter((item) => item.id !== employee.id)))
        throw new Error('삭제하지 못했어요.');
    },
    async update(
      employee: Employee,
      changes: { name?: string; is_active?: boolean },
    ) {
      if (session) {
        try {
          await updateUserV2(
            employee.id,
            { ...changes, version: employee.version },
            session,
          );
        } finally {
          refresh();
        }
        return;
      }
      if (
        identity.role !== 'ADMIN' ||
        !save(
          employees.map((item) =>
            item.id === employee.id
              ? {
                  ...item,
                  name: changes.name ?? item.name,
                  active: changes.is_active ?? item.active,
                  deletionDueAt:
                    changes.is_active === true
                      ? null
                      : changes.is_active === false && item.active
                        ? new Date(Date.now() + 30 * 86400000).toISOString()
                        : item.deletionDueAt,
                  version: item.version + 1,
                }
              : item,
          ),
        )
      )
        throw new Error('저장하지 못했어요.');
    },
    async create(employee: Employee, key: string) {
      if (session) {
        const input = createUserRequestSchema.parse({
          name: employee.name,
          login_id: employee.loginId,
          role: employee.role,
          department_key: employee.department,
        });
        const response = await createUserV2(input, session, key);
        refresh();
        return response.temporary_password;
      }
      if (identity.role !== 'ADMIN' || !save([...employees, employee]))
        throw new Error('저장하지 못했어요.');
      return previewPassword();
    },
    async resetPassword(employee: Employee, key: string) {
      if (session) {
        const response = await resetPasswordV2(employee.id, session, key);
        refresh();
        return response.temporary_password;
      }
      if (identity.role !== 'ADMIN')
        throw new Error('관리자만 사용할 수 있어요.');
      return previewPassword();
    },
  };
}
