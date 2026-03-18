// ─────────────────────────────────────────
//  IndexedDB 래퍼  –  SkylifeAR
// ─────────────────────────────────────────
const DB = (() => {
  const DB_NAME = 'SkylifeAR';
  const DB_VER  = 1;
  let _db = null;

  function open() {
    return new Promise((res, rej) => {
      if (_db) return res(_db);
      const req = indexedDB.open(DB_NAME, DB_VER);
      req.onupgradeneeded = e => {
        const db = e.target.result;
        // 점검 기록
        if (!db.objectStoreNames.contains('inspections')) {
          const s = db.createObjectStore('inspections', { keyPath: 'id' });
          s.createIndex('rackId', 'rackId'); s.createIndex('date', 'date');
        }
        // 랙 사진 (base64)
        if (!db.objectStoreNames.contains('photos')) {
          db.createObjectStore('photos', { keyPath: 'id' });
        }
        // 랙 상태 overrides
        if (!db.objectStoreNames.contains('rackStatus')) {
          db.createObjectStore('rackStatus', { keyPath: 'rackId' });
        }
      };
      req.onsuccess = e => { _db = e.target.result; res(_db); };
      req.onerror   = e => rej(e.target.error);
    });
  }

  function tx(storeName, mode = 'readonly') {
    return _db.transaction(storeName, mode).objectStore(storeName);
  }

  function p(req) { return new Promise((res, rej) => { req.onsuccess = e => res(e.target.result); req.onerror = e => rej(e.target.error); }); }

  return {
    init: open,

    // ── 점검 기록 ──
    saveInspection: async (record) => { await open(); return p(tx('inspections','readwrite').put(record)); },
    getInspections: async (rackId) => {
      await open();
      return new Promise((res, rej) => {
        const idx = tx('inspections').index('rackId');
        const req = idx.getAll(rackId);
        req.onsuccess = e => res(e.target.result.sort((a,b)=> b.date - a.date));
        req.onerror   = e => rej(e.target.error);
      });
    },
    getAllInspections: async () => {
      await open();
      return new Promise((res, rej) => {
        const req = tx('inspections').getAll();
        req.onsuccess = e => res(e.target.result.sort((a,b)=> b.date - a.date));
        req.onerror   = e => rej(e.target.error);
      });
    },
    deleteInspection: async (id) => { await open(); return p(tx('inspections','readwrite').delete(id)); },

    // ── 사진 ──
    savePhoto: async (rackId, base64) => { await open(); return p(tx('photos','readwrite').put({ id: rackId, data: base64, ts: Date.now() })); },
    getPhoto:  async (rackId) => { await open(); const r = await p(tx('photos').get(rackId)); return r ? r.data : null; },
    deletePhoto: async (rackId) => { await open(); return p(tx('photos','readwrite').delete(rackId)); },
    getAllPhotoIds: async () => {
      await open();
      return new Promise((res,rej) => { const r = tx('photos').getAllKeys(); r.onsuccess=e=>res(e.target.result); r.onerror=e=>rej(e.target.error); });
    },

    // ── 랙 상태 ──
    setRackStatus: async (rackId, status) => { await open(); return p(tx('rackStatus','readwrite').put({ rackId, status, ts: Date.now() })); },
    getRackStatus: async (rackId) => { await open(); const r = await p(tx('rackStatus').get(rackId)); return r ? r.status : 'normal'; },
    getAllRackStatuses: async () => {
      await open();
      return new Promise((res,rej) => { const r=tx('rackStatus').getAll(); r.onsuccess=e=>{ const m={}; e.target.result.forEach(i=>m[i.rackId]=i.status); res(m); }; r.onerror=e=>rej(e.target.error); });
    }
  };
})();
