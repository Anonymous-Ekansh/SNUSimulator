import { cp, mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { defineConfig, type Plugin } from 'vite';

function copyStaticResearchData(): Plugin {
  return {
    name: 'copy-static-research-data',
    apply: 'build',
    async closeBundle() {
      const outData = resolve('dist/data');
      await mkdir(outData, { recursive: true });
      await cp(resolve('data/campus.geojson'), resolve(outData, 'campus.geojson'));
      await cp(resolve('data/landmarks.json'), resolve(outData, 'landmarks.json'));
      await writeFile(
        resolve('dist/_headers'),
        '/assets/*\n  Cache-Control: public, max-age=31536000, immutable\n/data/*\n  Cache-Control: public, max-age=3600\n',
      );
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [copyStaticResearchData()],
  build: {
    target: 'es2022',
    sourcemap: false,
  },
});
