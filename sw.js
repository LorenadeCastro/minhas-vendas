// Guarda o app no celular para funcionar sem internet. Mude VERSAO ao atualizar.
const VERSAO = 'v12';
const ARQUIVOS = ['./', 'index.html', 'style.css', 'logica.js', 'config.js', 'fotos.js', 'drive.js', 'planilha.js', 'app.js', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'icon-maskable.png',
  'ocr/tesseract.min.js', 'ocr/worker.min.js', 'ocr/tesseract-core-lstm.wasm.js', 'ocr/tesseract-core-simd-lstm.wasm.js', 'ocr/por.traineddata.gz'];
self.addEventListener('install', e => e.waitUntil(caches.open(VERSAO).then(c => c.addAll(ARQUIVOS.map(a => new Request(a, { cache: 'reload' }))))));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('v') && k !== VERSAO).map(k => caches.delete(k))))));
self.addEventListener('fetch', e => new URL(e.request.url).origin === location.origin && e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(r => r || fetch(e.request))));
