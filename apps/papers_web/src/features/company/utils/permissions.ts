type Capability =
  | {
      role?: string;
      isAdministrator?: boolean | number;
      employeeEnabled?: boolean | number;
    }
  | null
  | undefined;

/** Management remains independent of the role assigned for document work. */
export function canManageCompany<T extends Capability>(
  value: T,
): value is NonNullable<T> {
  return !!value && (!!value.isAdministrator || value.role === 'admin');
}

export function canWorkInSpace(value: Capability) {
  return (
    !!value &&
    value.role !== 'admin' &&
    value.employeeEnabled !== false &&
    value.employeeEnabled !== 0
  );
}
