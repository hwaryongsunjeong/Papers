import type { StorybookConfig } from '@storybook/react-vite';
import { fileURLToPath } from 'node:url';
import tailwind from '@tailwindcss/postcss';
import postcss from 'postcss';
export default {
  framework: '@storybook/react-vite',
  stories: ['../stories/*.stories.tsx', '../stories/generated/*.stories.jsx'],
  staticDirs: [{ from: '../../papers_web/public/images', to: '/images' }],
  core: { disableTelemetry: true },
  viteFinal(config) {
    config.define = {
      ...config.define,
      'process.env.NEXT_PUBLIC_API_MODE': JSON.stringify('preview'),
      'process.env.NEXT_PUBLIC_IDENTITY_API_MODE': JSON.stringify('legacy'),
    };
    config.resolve ??= {};
    config.resolve.alias = {
      ...config.resolve.alias,
      'next/navigation': fileURLToPath(
        new URL('../stories/navigation.ts', import.meta.url),
      ),
      'next/link': fileURLToPath(
        new URL('../stories/Link.tsx', import.meta.url),
      ),
      'next/image': fileURLToPath(
        new URL('../stories/Image.tsx', import.meta.url),
      ),
      '@': fileURLToPath(new URL('../../papers_web/src', import.meta.url)),
    };
    // Compile the layered theme before Vite expands its CSS imports.
    config.css = { ...config.css, postcss: { plugins: [] } };
    config.plugins ??= [];
    config.plugins.push({
      name: 'papers-theme',
      enforce: 'pre',
      async transform(code, id) {
        if (id.includes('/lms_web/src/') && /\.tsx?$/.test(id)) {
          const src = fileURLToPath(
            new URL('../../lms_web/src/', import.meta.url),
          );
          return code.replaceAll("'@/", "'" + src).replaceAll('"@/', '"' + src);
        }
        if (
          !id.endsWith('/src/styles/tokens.css') &&
          !id.includes('/lms_web/src/app/globals.css')
        )
          return;
        id = id.split('?')[0];
        const result = await postcss([
          tailwind({
            base: id.includes('/lms_web/')
              ? fileURLToPath(new URL('../../lms_web', import.meta.url))
              : fileURLToPath(new URL('../../papers_web', import.meta.url)),
          }),
        ]).process(code, { from: id });
        return result.css;
      },
    });
    return config;
  },
} satisfies StorybookConfig;
