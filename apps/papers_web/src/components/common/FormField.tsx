
import { authClassNames } from "@/features/auth/components/authStyles";
import { Children, isValidElement, type ReactNode } from 'react';

export function FormField({
  id,
  label,
  error,
  help,
  children,
  required: explicitlyRequired,
}: {
  id: string;
  label: string;
  error?: string;
  help?: string;
  children: ReactNode;
  required?: boolean;
}) {
  const required =
    explicitlyRequired ||
    Children.toArray(children).some(
      (child) =>
        isValidElement<{ required?: boolean }>(child) && child.props.required,
    );
  return (
    <div className={authClassNames("pb-components-form-field-field")}>
      <label htmlFor={id}>
        {label}
        {required && (
          <span className={authClassNames("authRequired")} aria-hidden>
            {' '}
            *
          </span>
        )}
      </label>
      {children}
      {(error || help) && (
        <small id={id + '-message'} role={error ? 'alert' : undefined}>
          {error || help}
        </small>
      )}
    </div>
  );
}
