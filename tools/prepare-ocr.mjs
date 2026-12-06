import { mkdirSync, copyFileSync, readdirSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
const root = fileURLToPath(new URL('../', import.meta.url));
const dir = join(root, 'tools', 'ocr');
const nm = join(dir, 'node_modules');
const bundle = join(nm, 'tesseract.js', 'dist');
const core = join(nm, 'tesseract.js-core');
const model = join(nm, '@tesseract.js-data', 'por', '4.0.0_best_int', 'por.traineddata.gz');
if (![join(bundle,'tesseract.min.js'), join(bundle,'worker.min.js'), join(core,'tesseract-core-lstm.wasm.js'), model].every(existsSync)) {
  const result = spawnSync(process.platform === 'win32' ? 'npm.cmd' : 'npm', ['install','--prefix',dir,'--no-audit','--no-fund','--ignore-scripts','--fetch-retries=1'], {stdio:'inherit', shell:process.platform === 'win32'});
  if (result.status !== 0) throw new Error('Não foi possível instalar os arquivos locais do OCR.');
}
const target = join(root, 'public', 'ocr');
mkdirSync(join(target,'core'), {recursive:true});
mkdirSync(join(target,'lang'), {recursive:true});
for (const file of ['tesseract.min.js','worker.min.js']) copyFileSync(join(bundle,file),join(target,file));
const coreFiles = readdirSync(core).filter(f => /^tesseract-core.*\.(?:wasm|wasm\.js|js)$/.test(f));
if (!coreFiles.length) throw new Error('Núcleo OCR ausente.');
for (const file of coreFiles) copyFileSync(join(core,file),join(target,'core',file));
copyFileSync(model,join(target,'lang','por.traineddata.gz'));
for (const [pkg, name] of [[join(nm,'tesseract.js'),'tesseract'],[core,'core'],[join(nm,'@tesseract.js-data','por'),'por']]) {
  const license = readdirSync(pkg).find(f=>/^licen[cs]e(?:\..*)?$/i.test(f));
  if (license) copyFileSync(join(pkg,license),join(target,`LICENSE-${name}.txt`));
}
console.log('Arquivos OCR preparados para hospedagem local.');
