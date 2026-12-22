import { forwardRef, type ComponentProps } from 'react';
const PreviewLink = forwardRef<HTMLAnchorElement, ComponentProps<'a'>>(
  function PreviewLink({ children, onClick, ...props }, ref) {
    const attrs = { ...props };
    for (const key of [
      'prefetch',
      'replace',
      'scroll',
      'shallow',
      'legacyBehavior',
      'passHref',
    ])
      Reflect.deleteProperty(attrs, key);
    return (
      <a
        {...attrs}
        href="#"
        ref={ref}
        onClick={(event) => {
          event.preventDefault();
          onClick?.(event);
        }}
      >
        {children}
      </a>
    );
  },
);
export default PreviewLink;
