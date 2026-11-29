// Construit l'application React de test (react-dsfr + composant <Honeycomb>) et le script de rendu serveur
// dans tests/react/dist/ ; la page tests/react/index.html est versionnée et charge ces fichiers
import { build } from 'esbuild';
import { mkdir } from 'node:fs/promises';

export default async function globalSetup() {
  const loader = { '.woff2': 'file', '.woff': 'file', '.svg': 'dataurl', '.png': 'file' };
  await mkdir('tests/react/dist', { recursive: true });
  await build({
    entryPoints: ['tests/react/app.tsx'], bundle: true, outdir: 'tests/react/dist', minify: true,
    define: { 'process.env.NODE_ENV': '"production"' }, loader, logLevel: 'warning',
  });
  await build({
    entryPoints: ['tests/react/ssr.tsx'], bundle: true, platform: 'node', format: 'cjs',
    outfile: 'tests/react/dist/ssr.cjs', loader, logLevel: 'warning',
  });
}
