import { cp, mkdir, readFile } from 'node:fs/promises';
const assets = new URL('../public/', import.meta.url);
const destination = new URL('../dist/', import.meta.url);
for (const path of ['index.html','app.js','material.js','style.css','icons.svg']) {
  await readFile(new URL(path, assets));
}
await mkdir(destination, { recursive: true });
await cp(assets, destination, { recursive: true });
console.log('Aplicación web preparada en dist/.');
