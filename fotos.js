// Fotos das notinhas ficam no IndexedDB, que aguenta bem mais que o localStorage.
const Fotos = (() => {
  let banco;
  const abrir = () => banco ||= new Promise((ok, erro) => {
    const r = indexedDB.open('notinhas', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('fotos');
    r.onsuccess = () => ok(r.result); r.onerror = () => erro(r.error);
  });
  const op = async (modo, fn) => {
    const b = await abrir();
    return new Promise((ok, erro) => {
      const t = b.transaction('fotos', modo), r = fn(t.objectStore('fotos'));
      t.oncomplete = () => ok(r.result); t.onerror = t.onabort = () => erro(t.error);
    });
  };
  return {
    ler: id => op('readonly', s => s.get(id)),
    gravar: (id, dados) => op('readwrite', s => s.put(dados, id)),
    apagar: id => op('readwrite', s => s.delete(id)),
    async comprimir(url) {
      const img = new Image(); img.src = url; await img.decode();
      const k = Math.min(1, 1600 / Math.max(img.width, img.height)), c = document.createElement('canvas');
      c.width = img.width * k; c.height = img.height * k; c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      return c.toDataURL('image/jpeg', 0.75);
    }
  };
})();
