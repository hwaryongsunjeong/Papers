import type { ComponentProps } from 'react';
import { createElement } from 'react';
export default function PreviewImage({
  alt,
  src,
  ...props
}: ComponentProps<'img'>) {
  const attrs = { ...props };
  for (const key of [
    'priority',
    'fill',
    'unoptimized',
    'placeholder',
    'blurDataURL',
    'loader',
  ])
    Reflect.deleteProperty(attrs, key);
  return createElement('img', {
    ...attrs,
    alt,
    src: typeof src === 'string' && src.startsWith('/') ? src : undefined,
  });
}
