import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig, type Plugin} from 'vite';

const CLEAN_ROUTES: Record<string, string> = {
  '/style-guide': '/style-guide.html',
  '/style-guide/': '/style-guide.html',
  '/licenses': '/licenses.html',
  '/licenses/': '/licenses.html',
  '/changelog': '/changelog.html',
  '/changelog/': '/changelog.html',
  '/work/aura': '/work-aura.html',
  '/work/aura/': '/work-aura.html',
  '/work/form': '/work-form.html',
  '/work/form/': '/work-form.html',
  '/work/afterimage': '/work-afterimage.html',
  '/work/afterimage/': '/work-afterimage.html',
  '/work/forma': '/work-forma.html',
  '/work/forma/': '/work-forma.html',
};

function cleanMultiPageRoutes(): Plugin {
  const rewriteMiddleware = (
    req: {url?: string},
    _res: unknown,
    next: () => void,
  ) => {
    if (req.url) {
      const [pathname, query] = req.url.split('?');
      const mapped = CLEAN_ROUTES[pathname];
      if (mapped) {
        req.url = query ? `${mapped}?${query}` : mapped;
      }
    }
    next();
  };

  return {
    name: 'clean-multipage-routes',
    configureServer(server) {
      server.middlewares.use(rewriteMiddleware);
    },
    configurePreviewServer(server) {
      server.middlewares.use(rewriteMiddleware);
    },
    closeBundle(error?: Error) {
      if (error) {
        return;
      }
      const distDir = path.resolve(__dirname, 'dist');
      for (const slug of ['style-guide', 'licenses', 'changelog']) {
        const htmlFile = path.join(distDir, `${slug}.html`);
        const dirIndex = path.join(distDir, slug, 'index.html');
        if (fs.existsSync(htmlFile)) {
          fs.mkdirSync(path.dirname(dirIndex), {recursive: true});
          fs.copyFileSync(htmlFile, dirIndex);
        }
      }
      for (const workSlug of ['aura', 'form', 'afterimage', 'forma']) {
        const htmlFile = path.join(distDir, `work-${workSlug}.html`);
        const dirIndex = path.join(distDir, 'work', workSlug, 'index.html');
        if (fs.existsSync(htmlFile)) {
          fs.mkdirSync(path.dirname(dirIndex), {recursive: true});
          fs.copyFileSync(htmlFile, dirIndex);
        }
      }
    },
  };
}

export default defineConfig(() => {
  return {
    plugins: [
      react(),
      tailwindcss(),
      cleanMultiPageRoutes(),
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
        },
      },
    ],
    build: {
      rollupOptions: {
        input: {
          main: path.resolve(__dirname, 'index.html'),
          styleGuide: path.resolve(__dirname, 'style-guide.html'),
          licenses: path.resolve(__dirname, 'licenses.html'),
          changelog: path.resolve(__dirname, 'changelog.html'),
          workAura: path.resolve(__dirname, 'work-aura.html'),
          workForm: path.resolve(__dirname, 'work-form.html'),
          workAfterimage: path.resolve(__dirname, 'work-afterimage.html'),
          workForma: path.resolve(__dirname, 'work-forma.html'),
        },
      },
    },
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
