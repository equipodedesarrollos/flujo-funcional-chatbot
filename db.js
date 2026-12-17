/* Almacenamiento local en IndexedDB (soporta pantallazos grandes).
   v2: además de las pruebas guarda los usuarios y la bitácora de trazabilidad. */
const DB = (() => {
  const NAME = "salvia-pruebas-chatbot", VERSION = 2;
  const RUNS = "ejecuciones", USERS = "usuarios", LOG = "bitacora";
  let dbp = null;

  function open() {
    if (dbp) return dbp;
    dbp = new Promise((res, rej) => {
      const req = indexedDB.open(NAME, VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(RUNS)) db.createObjectStore(RUNS, { keyPath: "id" });
        if (!db.objectStoreNames.contains(USERS)) db.createObjectStore(USERS, { keyPath: "correo" });
        if (!db.objectStoreNames.contains(LOG)) db.createObjectStore(LOG, { keyPath: "id" });
      };
      req.onsuccess = () => res(req.result);
      req.onerror = () => rej(req.error);
    });
    return dbp;
  }

  async function tx(store, mode, fn) {
    const db = await open();
    return new Promise((res, rej) => {
      const t = db.transaction(store, mode);
      const r = fn(t.objectStore(store));
      t.oncomplete = () => res(r && r.result);
      t.onerror = () => rej(t.error);
    });
  }

  async function close() { if (dbp) { (await dbp).close(); dbp = null; } }

  return {
    close,
    // pruebas
    put: (run) => tx(RUNS, "readwrite", s => s.put(run)),
    get: (id) => tx(RUNS, "readonly", s => s.get(id)),
    all: () => tx(RUNS, "readonly", s => s.getAll()),
    del: (id) => tx(RUNS, "readwrite", s => s.delete(id)),
    clear: () => tx(RUNS, "readwrite", s => s.clear()),
    // usuarios de este navegador
    users: {
      put: (u) => tx(USERS, "readwrite", s => s.put(u)),
      get: (correo) => tx(USERS, "readonly", s => s.get(correo)),
      all: () => tx(USERS, "readonly", s => s.getAll()),
      del: (correo) => tx(USERS, "readwrite", s => s.delete(correo)),
    },
    // bitácora: solo se agrega, nunca se edita ni se borra desde la app
    log: {
      add: (e) => tx(LOG, "readwrite", s => s.add(e)),
      all: () => tx(LOG, "readonly", s => s.getAll()),
    },
  };
})();
