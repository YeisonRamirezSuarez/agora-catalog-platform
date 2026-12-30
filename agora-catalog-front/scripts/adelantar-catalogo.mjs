// Corre solo después de `npm run build` (postbuild). El catálogo público es de carga diferida: sin esto el celular baja
// Angular, después el catálogo y después lo que el catálogo importa, uno detrás de otro. Deja anotado en index.html qué
// archivos son, para que en /c/ se pidan todos desde el principio. El panel y el login no los bajan.
import {readFileSync, writeFileSync} from 'node:fs';

const dist = new URL('../dist/agora-catalog-front/', import.meta.url);
const {outputs} = JSON.parse(readFileSync(new URL('stats.json', dist), 'utf8'));
const index = new URL('browser/index.html', dist);
const html = readFileSync(index, 'utf8');

const archivos = new Set(Object.keys(outputs).filter(o => outputs[o].entryPoint?.endsWith('/catalogo-shell.component.ts')));
if (!archivos.size) throw new Error('adelantar-catalogo: no está catalogo-shell.component.ts en stats.json; ¿cambió de nombre?');
for (const a of archivos) {
  for (const {kind, path} of outputs[a].imports) if (kind === 'import-statement' && !html.includes(path)) archivos.add(path);
}

const script = `<script>if(location.pathname.startsWith('/c/'))for(const href of ${JSON.stringify([...archivos])})`
  + `document.head.append(Object.assign(document.createElement('link'),{rel:'modulepreload',href}))</script>`;
writeFileSync(index, html.replace('</head>', () => script + '</head>'));
console.log(`Catálogo adelantado en /c/: ${[...archivos].join(', ')}`);
