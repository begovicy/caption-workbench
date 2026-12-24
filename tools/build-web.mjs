import { mkdir, copyFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
const root=fileURLToPath(new URL('../',import.meta.url));
const out=join(root,'web-dist');
await mkdir(out,{recursive:true});
for(const file of ['index.html','style.css','caption.js','app.js']) await copyFile(join(root,file),join(out,file));
console.log('Static browser-only release: four application files.');
