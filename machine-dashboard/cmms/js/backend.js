// Integrated CMMS backend for Production Technology (pt-job-request)
// Uses THIS app's existing Firebase Auth session and Firestore (store/md__cmms__*),
// with zero separate login and a fresh, separate CMMS dataset.

const HOUR = 3600000;
const DAY = 24 * HOUR;

export function startOfToday() {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

export function workOrderId(seq, now = Date.now()) {
  const d = new Date(now);
  const ym = String(d.getFullYear()).slice(2) + String(d.getMonth() + 1).padStart(2, '0');
  return `WO-${ym}-${String(seq).padStart(3, '0')}`;
}

export const COLLECTIONS = ['assets', 'workOrders', 'pmPlans', 'parts', 'gauges', 'checklists', 'stockMoves'];
const ALL_COLLS = [...COLLECTIONS, 'maps', 'inspections'];
const SHARDS = { assets: 16, workOrders: 16, pmPlans: 8, parts: 8, gauges: 8, checklists: 8, stockMoves: 8, inspections: 8 };

export const EMP_RE = /^[A-Z0-9][A-Z0-9._-]{1,19}$/;
export const normEmpId = (s) => String(s || '').trim().toUpperCase();
export function checkEmpId(s) {
  const id = normEmpId(s);
  if (!EMP_RE.test(id)) throw new Error('รหัสพนักงานใช้ได้เฉพาะ A-Z 0-9 . _ - ความยาว 2–20 ตัวอักษร');
  return id;
}
export const tempPassword = () => '';

const hashN = (s) => [...String(s || '')].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
const safeId = (s) => String(s || '').replace(/[^A-Za-z0-9_-]/g, '_').slice(0, 120) || 'item';

function mergeParts(list = [], id, qty) {
  const found = list.find((x) => x.id === id);
  return found ? list.map((x) => (x.id === id ? { ...x, qty: x.qty + qty } : x)) : [...list, { id, qty }];
}

function calibrationPatch(g, pass, note) {
  const now = Date.now();
  return pass
    ? { status: 'ok', lastCal: now, dueDate: startOfToday() + g.intervalDays * DAY, note: note || '' }
    : { status: 'hold', note: note || 'ไม่ผ่านการสอบเทียบ' };
}

function normalizeWorkOrder(data, id) {
  const now = Date.now();
  return {
    id, asset: data.asset, type: data.type, title: data.title, priority: data.priority || '',
    status: data.status ?? 'pending', startAt: data.startAt ?? now, endAt: data.endAt ?? null,
    tech: data.tech ?? '', requestedBy: data.requestedBy ?? '', requestedUid: data.requestedUid ?? '', approvedBy: '', approvedAt: null,
    team: data.team ?? (data.tech ? [data.tech] : []), dueDate: data.dueDate ?? null, checks: data.checks ?? [], note: data.note ?? '', photo: data.photo ?? '',
    cause: '', action: '', partsUsed: [], log: data.log ?? [{ at: now, text: `${data.requestedBy || 'ผู้ใช้'} แจ้งซ่อม` }]
  };
}

function pmWorkOrder(plan, doneBy, id) {
  const now = Date.now();
  return {
    id, asset: plan.asset, type: 'pm', title: plan.task, status: 'done', startAt: now, endAt: now,
    tech: doneBy, requestedBy: 'แผน PM', approvedBy: doneBy, approvedAt: now, cause: 'PM', action: 'ทำตามแผน',
    partsUsed: [], onTime: plan.dueDate >= startOfToday(), planDue: plan.dueDate,
    log: [{ at: now, text: `${doneBy} บันทึก PM ตามแผน` }]
  };
}

function mapPtUser(u) {
  if (!u) return null;
  const roles = Array.isArray(u.roles) ? u.roles : [];
  const isAdm = roles.includes('admin');
  const isSup = roles.includes('supervisor');
  const isTch = roles.includes('tech');
  const role = (isAdm || isSup) ? 'admin' : isTch ? 'tech' : 'operator';
  const position = isAdm ? 'admin_web' : isSup ? 'advisor' : isTch ? 'machine' : 'document';
  return {
    uid: u.uid || u.code,
    empId: u.code || '',
    name: (u.team || u.name || u.code || 'ผู้ใช้'),
    role,
    position,
    disabled: u.active === false,
    mustChange: false
  };
}

function loadScript(src) {
  return new Promise((ok, no) => {
    const s = document.createElement('script');
    s.src = src;
    s.onload = ok;
    s.onerror = () => no(new Error(`โหลดสคริปต์ไม่สำเร็จ: ${src}`));
    document.head.appendChild(s);
  });
}

async function resolveFB() {
  try {
    if (window.parent && window.parent !== window && window.parent.__ptHost) {
      const h = window.parent.__ptHost();
      if (h && h.FB && h.FB.db) return { FB: h.FB, host: window.parent.__ptHost, hostWin: window.parent, firebase: h.firebase || window.parent.firebase };
    }
  } catch { /* cross-origin fallback */ }
  if (!window.FB) {
    if (!window.firebase) {
      await loadScript('https://www.gstatic.com/firebasejs/10.14.1/firebase-app-compat.js');
      await loadScript('https://www.gstatic.com/firebasejs/10.14.1/firebase-auth-compat.js');
      await loadScript('https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore-compat.js');
    }
    await loadScript('../../shared/firebase-config.js?v=20261204f');
    await loadScript('../../shared/fb.js?v=20261205a');
  }
  return { FB: window.FB, host: null, hostWin: window, firebase: window.firebase };
}

class PtFirestoreBackend {
  mode = 'firebase';
  integrated = true;
  projectId = 'pt-job-request';

  constructor(FB, host, hostWin, firebaseSdk) {
    this.FB = FB;
    this.hostWin = hostWin || window;
    this.firebase = firebaseSdk || window.firebase;
    this.db = FB.db;
    this.auth = FB.auth;
    this.FP = FB.FP;
    this.FV = FB.FV;
    this.host = host;
    this.col = this.db.collection('store');
    this.cache = Object.fromEntries(ALL_COLLS.map((c) => [c, []]));
    this.tpmStates = {};
    this.meta = { seq: 0, legacyClearedV1: false, setup: { plant: 'Orbray (Thailand)', dept: 'Production Technology' } };
    this.subs = {};
    this.storeUnsub = null;
    this.storeReady = false;
    this.legacyClearPromise = null;
  }

  plain(v) {
    return this.hostWin && this.hostWin !== window ? this.hostWin.JSON.parse(JSON.stringify(v)) : v;
  }

  mergeOpt() {
    return this.plain({ merge: true });
  }

  fieldsOpt(fields) {
    if (!this.hostWin || this.hostWin === window) return { mergeFields: fields };
    const arr = new this.hostWin.Array();
    fields.forEach((f) => arr.push(f));
    const opt = new this.hostWin.Object();
    opt.mergeFields = arr;
    return opt;
  }

  shardDoc(coll, id) {
    if (coll === 'maps') return this.col.doc(`md__cmms__map__${safeId(id)}`);
    const n = SHARDS[coll] || 8;
    return this.col.doc(`md__cmms__${coll}__${hashN(id) % n}`);
  }

  metaDoc() {
    return this.col.doc('md__cmms__meta');
  }

  tpmDoc() {
    return this.col.doc('md__cmms__tpmState');
  }

  ensureStoreListener(onError) {
    if (this.storeUnsub) return;
    this.storeUnsub = this.col.where('app', '==', 'cmms').onSnapshot((snap) => {
      const next = Object.fromEntries(ALL_COLLS.map((c) => [c, []]));
      const nextTpm = {};
      let nextMeta = { ...this.meta };
      const legacyRefs = [];
      snap.forEach((docSnap) => {
        const d = docSnap.data() || {};
        if (d.coll === 'meta') {
          nextMeta = {
            seq: Number(d.seq) || 0,
            legacyClearedV1: !!d.legacyClearedV1,
            setup: { plant: 'Orbray (Thailand)', dept: 'Production Technology', ...(d.setup || {}) }
          };
          return;
        }
        if (d.coll === 'tpmState') {
          Object.assign(nextTpm, d.states || {});
          return;
        }
        if (d.coll === 'maps' || docSnap.id.startsWith('md__cmms__map__')) {
          legacyRefs.push(docSnap.ref);
          if (d.map) next.maps.push(d.map);
          return;
        }
        if (d.coll === 'assets' || docSnap.id.startsWith('md__cmms__assets__')) {
          legacyRefs.push(docSnap.ref);
        }
        if (next[d.coll] && d.items && typeof d.items === 'object') {
          Object.entries(d.items).forEach(([id, obj]) => {
            if (obj && typeof obj === 'object') next[d.coll].push({ ...obj, id: obj.id || id });
          });
        }
      });
      if (!nextMeta.legacyClearedV1) {
        next.maps = [];
        next.assets = [];
        if (!this.legacyClearPromise) {
          this.legacyClearPromise = this.clearLegacyLayoutDocs(legacyRefs);
        }
      }
      next.workOrders.sort((a, b) => (b.startAt || 0) - (a.startAt || 0));
      next.stockMoves.sort((a, b) => (b.at || 0) - (a.at || 0));
      next.assets.sort((a, b) => String(a.id || '').localeCompare(String(b.id || '')));
      next.maps.sort((a, b) => (a.order ?? 99) - (b.order ?? 99));
      this.cache = next;
      this.tpmStates = nextTpm;
      this.meta = nextMeta;
      this.storeReady = true;
      Object.entries(this.subs).forEach(([c, list]) => {
        const rows = this.cache[c] || [];
        list.forEach(({ cb }) => cb(rows.map((x) => ({ ...x }))));
      });
    }, (err) => {
      console.error('CMMS store listener error:', err);
      Object.values(this.subs).forEach((list) => list.forEach(({ onErr }) => onErr && onErr(err)));
      if (onError) onError(err);
    });
  }

  onAuth(cb) {
    let emitted = false;
    if (this.host) {
      const h = this.host();
      const u = h && typeof h.user === 'function' ? h.user() : null;
      if (u) {
        emitted = true;
        queueMicrotask(() => cb(mapPtUser(u)));
      }
    }
    return this.auth.onAuthStateChanged(async (fbUser) => {
      if (!fbUser) {
        if (this.storeUnsub) { this.storeUnsub(); this.storeUnsub = null; this.storeReady = false; }
        cb(null);
        return;
      }
      if (emitted && this.host) {
        const h = this.host();
        const u = h && typeof h.user === 'function' ? h.user() : null;
        if (u) return;
      }
      const code = this.FB.codeOf(fbUser);
      if (!code) { cb(null); return; }
      try {
        const snap = await this.db.collection('users').doc(code).get();
        const u = snap.exists ? snap.data() : null;
        if (!u || !u.active || u.uid !== fbUser.uid) { cb(null); return; }
        cb(mapPtUser(u));
      } catch (err) {
        console.warn('CMMS read user failed:', err);
        cb(null);
      }
    });
  }

  async getSetup() {
    try {
      const snap = await this.metaDoc().get();
      if (snap.exists && snap.data()?.setup) {
        this.meta.setup = { ...this.meta.setup, ...snap.data().setup };
      }
    } catch { /* default setup */ }
    return { ...this.meta.setup };
  }

  async updateSetup(patch) {
    this.meta.setup = { ...this.meta.setup, ...patch };
    await this.metaDoc().set(this.plain({ app: 'cmms', coll: 'meta', seq: this.meta.seq || 0, setup: this.meta.setup }), this.mergeOpt());
  }

  async signIn() {}
  async signOut() {}
  async refreshUser() {}
  async setupFirstAdmin() {}
  async changePassword() { throw new Error('เปลี่ยน PIN ได้ที่เมนูบัญชีมุมขวาบนของระบบหลัก'); }
  async createUser() { throw new Error('จัดการบัญชีผู้ใช้ได้ที่เมนู "จัดการผู้ใช้" ของระบบหลัก'); }
  async updateUser() { throw new Error('จัดการสิทธิ์ผู้ใช้ได้ที่เมนู "จัดการผู้ใช้" ของระบบหลัก'); }
  async resetUser() { throw new Error('รีเซ็ต PIN ได้ที่เมนู "จัดการผู้ใช้" ของระบบหลัก'); }
  async deleteUser() { throw new Error('ลบบัญชีผู้ใช้ได้ที่เมนู "จัดการผู้ใช้" ของระบบหลัก'); }

  subscribeUsers(cb, onError) {
    const mapList = (list) => (list || [])
      .filter((u) => u && u.active !== false)
      .map((u) => {
        const m = mapPtUser(u);
        return { id: u.code, name: m.name, empId: u.code, role: m.role, position: m.position };
      });
    if (this.host) {
      const h = this.host();
      if (h && Array.isArray(h.users) && h.users.length) {
        queueMicrotask(() => cb(mapList(h.users)));
      }
    }
    return this.db.collection('users').onSnapshot(
      (snap) => cb(mapList(snap.docs.map((d) => d.data()))),
      (err) => onError && onError(err)
    );
  }

  subscribe(coll, cb, onError) {
    const entry = { cb, onErr: onError };
    (this.subs[coll] ||= []).push(entry);
    this.ensureStoreListener(onError);
    if (this.storeReady) {
      queueMicrotask(() => cb((this.cache[coll] || []).map((x) => ({ ...x }))));
    }
    return () => {
      this.subs[coll] = (this.subs[coll] || []).filter((x) => x !== entry);
    };
  }

  async nextWorkOrderId() {
    const ref = this.metaDoc();
    return this.db.runTransaction(async (tx) => {
      const snap = await tx.get(ref);
      const cur = snap.exists ? (Number(snap.data()?.seq) || 0) : 0;
      const next = cur + 1;
      tx.set(ref, this.plain({ app: 'cmms', coll: 'meta', seq: next, setup: this.meta.setup }), this.mergeOpt());
      this.meta.seq = next;
      return workOrderId(next);
    });
  }

  async createWorkOrder(data) {
    const id = await this.nextWorkOrderId();
    const rec = normalizeWorkOrder(data, id);
    await this.put('workOrders', id, rec);
    return id;
  }

  async updateWorkOrder(id, patch) {
    await this.update('workOrders', id, patch);
  }

  async clearLegacyLayoutDocs(refs) {
    try {
      for (let i = 0; i < refs.length; i += 400) {
        const batch = this.db.batch();
        refs.slice(i, i + 400).forEach((r) => batch.delete(r));
        await batch.commit();
      }
      this.meta.legacyClearedV1 = true;
      await this.metaDoc().set(
        this.plain({ app: 'cmms', coll: 'meta', seq: this.meta.seq || 0, legacyClearedV1: true, setup: this.meta.setup }),
        this.mergeOpt()
      );
    } catch (err) {
      // non-staff cannot delete; leave legacyClearPromise reset so staff clears on login
      this.legacyClearPromise = null;
      console.warn('Legacy layout auto-clear skipped:', err);
    }
  }

  async ensureLegacyCleared() {
    if (this.legacyClearPromise) await this.legacyClearPromise;
    if (!this.meta.legacyClearedV1) {
      this.meta.legacyClearedV1 = true;
      await this.metaDoc().set(
        this.plain({ app: 'cmms', coll: 'meta', seq: this.meta.seq || 0, legacyClearedV1: true, setup: this.meta.setup }),
        this.mergeOpt()
      );
    }
  }

  async put(coll, id, data) {
    if (coll === 'maps' || coll === 'assets') await this.ensureLegacyCleared();
    const docId = id ?? `${coll}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const rec = { ...data, id: docId };
    if (coll === 'maps') {
      await this.shardDoc('maps', docId).set(this.plain({ app: 'cmms', coll: 'maps', map: rec }));
      return docId;
    }
    const ref = this.shardDoc(coll, docId);
    await ref.set(
      this.plain({ app: 'cmms', coll, items: { [docId]: rec } }),
      this.fieldsOpt(['app', 'coll', new this.FP('items', docId)])
    );
    return docId;
  }

  async update(coll, id, patch) {
    const existing = (this.cache[coll] || []).find((x) => x.id === id);
    if (coll === 'maps') {
      const merged = { ...(existing || {}), ...patch, id };
      await this.shardDoc('maps', id).set(this.plain({ app: 'cmms', coll: 'maps', map: merged }));
      return;
    }
    const merged = { ...(existing || {}), ...patch, id };
    const ref = this.shardDoc(coll, id);
    await ref.set(
      this.plain({ app: 'cmms', coll, items: { [id]: merged } }),
      this.fieldsOpt(['app', 'coll', new this.FP('items', id)])
    );
  }

  async remove(coll, id) {
    if (coll === 'maps') {
      await this.shardDoc('maps', id).delete();
      return;
    }
    const ref = this.shardDoc(coll, id);
    try {
      await ref.update(new this.FP('items', id), this.FV.delete());
    } catch (err) {
      if (!/not-found/i.test(err?.code || '')) throw err;
    }
  }

  async importRows(coll, rows) {
    if (!rows || !rows.length) return;
    if (coll === 'maps' || coll === 'assets') await this.ensureLegacyCleared();
    if (coll === 'maps') {
      for (const r of rows) await this.put('maps', r.id, r);
      return;
    }
    const existingMap = new Map((this.cache[coll] || []).map((x) => [x.id, x]));
    const byShard = new Map();
    const n = SHARDS[coll] || 8;
    rows.forEach((r) => {
      const id = r.id;
      const merged = { ...(existingMap.get(id) || {}), ...r, id };
      const shard = hashN(id) % n;
      if (!byShard.has(shard)) byShard.set(shard, {});
      byShard.get(shard)[id] = merged;
    });
    const batch = this.db.batch();
    byShard.forEach((items, shard) => {
      const ref = this.col.doc(`md__cmms__${coll}__${shard}`);
      const fields = ['app', 'coll', ...Object.keys(items).map((id) => new this.FP('items', id))];
      batch.set(ref, this.plain({ app: 'cmms', coll, items }), this.fieldsOpt(fields));
    });
    await batch.commit();
  }

  async adjustPart(id, delta) {
    const part = (this.cache.parts || []).find((p) => p.id === id);
    if (!part) throw new Error('ไม่พบอะไหล่');
    await this.update('parts', id, { qty: Math.max(0, (Number(part.qty) || 0) + delta) });
  }

  async moveStock({ part: id, dir, qty, ref: refNo, note, by }) {
    const part = (this.cache.parts || []).find((p) => p.id === id);
    if (!part) throw new Error('ไม่พบอะไหล่');
    const cur = Number(part.qty) || 0;
    if (dir === 'out' && cur < qty) throw new Error(`คงเหลือ ${cur} ไม่เพียงพอสำหรับการเบิก ${qty}`);
    const after = dir === 'in' ? cur + qty : cur - qty;
    const mvId = `mv-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
    const mv = { id: mvId, part: id, dir, qty, ref: refNo, note, by, at: Date.now(), after };
    const batch = this.db.batch();
    const pRef = this.shardDoc('parts', id);
    batch.set(pRef, this.plain({ app: 'cmms', coll: 'parts', items: { [id]: { ...part, qty: after } } }), this.fieldsOpt(['app', 'coll', new this.FP('items', id)]));
    const mRef = this.shardDoc('stockMoves', mvId);
    batch.set(mRef, this.plain({ app: 'cmms', coll: 'stockMoves', items: { [mvId]: mv } }), this.fieldsOpt(['app', 'coll', new this.FP('items', mvId)]));
    await batch.commit();
  }

  async issuePart(woId, partId, qty, text) {
    const part = (this.cache.parts || []).find((p) => p.id === partId);
    const wo = (this.cache.workOrders || []).find((w) => w.id === woId);
    if (!part || !wo) throw new Error('ไม่พบอะไหล่หรือใบงาน');
    const cur = Number(part.qty) || 0;
    if (cur < qty) throw new Error(`คงเหลือ ${cur} ไม่เพียงพอสำหรับการเบิก ${qty}`);
    const after = cur - qty;
    const nextWo = {
      ...wo,
      partsUsed: mergeParts(wo.partsUsed, partId, qty),
      log: [...(wo.log || []), { at: Date.now(), text }]
    };
    const mvId = `mv-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
    const mv = { id: mvId, part: partId, dir: 'out', qty, ref: woId, note: 'เบิกเข้าใบงาน', by: text.split(' เบิก')[0], at: Date.now(), after };
    const batch = this.db.batch();
    batch.set(this.shardDoc('parts', partId), this.plain({ app: 'cmms', coll: 'parts', items: { [partId]: { ...part, qty: after } } }), this.fieldsOpt(['app', 'coll', new this.FP('items', partId)]));
    batch.set(this.shardDoc('workOrders', woId), this.plain({ app: 'cmms', coll: 'workOrders', items: { [woId]: nextWo } }), this.fieldsOpt(['app', 'coll', new this.FP('items', woId)]));
    batch.set(this.shardDoc('stockMoves', mvId), this.plain({ app: 'cmms', coll: 'stockMoves', items: { [mvId]: mv } }), this.fieldsOpt(['app', 'coll', new this.FP('items', mvId)]));
    await batch.commit();
  }

  async completePM(id, doneBy) {
    const plan = (this.cache.pmPlans || []).find((p) => p.id === id);
    if (!plan) throw new Error('ไม่พบแผน PM');
    const woId = await this.nextWorkOrderId();
    const wo = pmWorkOrder(plan, doneBy, woId);
    const nextPlan = { ...plan, dueDate: startOfToday() + plan.intervalDays * DAY, lastDone: Date.now() };
    const batch = this.db.batch();
    batch.set(this.shardDoc('pmPlans', id), this.plain({ app: 'cmms', coll: 'pmPlans', items: { [id]: nextPlan } }), this.fieldsOpt(['app', 'coll', new this.FP('items', id)]));
    batch.set(this.shardDoc('workOrders', woId), this.plain({ app: 'cmms', coll: 'workOrders', items: { [woId]: wo } }), this.fieldsOpt(['app', 'coll', new this.FP('items', woId)]));
    await batch.commit();
  }

  async calibrate(id, pass, note) {
    const g = (this.cache.gauges || []).find((x) => x.id === id);
    if (!g) throw new Error('ไม่พบเครื่องมือวัด');
    await this.update('gauges', id, calibrationPatch(g, pass, note));
  }

  async getTpmState(asset) {
    const cur = this.tpmStates[asset];
    return cur ? structuredClone({ last: {}, ...cur }) : { last: {} };
  }

  async recordInspection(rec) {
    const inspId = `insp-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
    const prev = this.tpmStates[rec.asset] || { last: {} };
    const last = { ...(prev.last || {}) };
    rec.results.forEach((r) => { last[r.i] = rec.at; });
    const nextState = { last, lastAt: rec.at, lastBy: rec.by, ng: rec.results.filter((r) => !r.ok).length };
    this.tpmStates[rec.asset] = nextState;
    const batch = this.db.batch();
    batch.set(this.shardDoc('inspections', inspId), this.plain({ app: 'cmms', coll: 'inspections', items: { [inspId]: { ...rec, id: inspId } } }), this.fieldsOpt(['app', 'coll', new this.FP('items', inspId)]));
    batch.set(this.tpmDoc(), this.plain({ app: 'cmms', coll: 'tpmState', states: { [rec.asset]: nextState } }), this.fieldsOpt(['app', 'coll', new this.FP('states', rec.asset)]));
    await batch.commit();
  }

  async clearAllLayouts() {
    const snap = await this.col.where('app', '==', 'cmms').get();
    const refs = snap.docs
      .filter((d) => {
        const data = d.data() || {};
        return data.coll === 'maps' || data.coll === 'assets' || d.id.startsWith('md__cmms__map__') || d.id.startsWith('md__cmms__assets__');
      })
      .map((d) => d.ref);
    for (let i = 0; i < refs.length; i += 400) {
      const batch = this.db.batch();
      refs.slice(i, i + 400).forEach((r) => batch.delete(r));
      await batch.commit();
    }
    this.meta.legacyClearedV1 = true;
    await this.metaDoc().set(
      this.plain({ app: 'cmms', coll: 'meta', seq: this.meta.seq || 0, legacyClearedV1: true, setup: this.meta.setup }),
      this.mergeOpt()
    );
    return refs.length;
  }

  async importHostAssets() {
    const h = this.host ? this.host() : null;
    const raw = (h && Array.isArray(h.assets)) ? h.assets : [];
    const zones = (h && h.zones) || { A: 'Ferrule Production Area', B: 'Optical (Fiber) Production Area', E: 'Motor Production Area' };
    if (!raw.length) throw new Error('ไม่พบรายชื่อเครื่องจักรจากระบบหลัก');
    const rows = raw.map((a) => ({
      id: a.id,
      name: a.name || '',
      model: a.model || '',
      line: zones[a.z] || a.z || '',
      wi: a.tpm || '',
      use: 'inuse',
      cls: 'B'
    }));
    await this.importRows('assets', rows);
    return rows.length;
  }

  async isEmpty() { return false; }
  async seed() {}
  reset() {}
}

export function savedConfig() { return null; }
export function saveConfig() {}
export function clearConfig() {}
export function parseConfig() { return null; }

export async function createBackend() {
  const { FB, host, hostWin, firebase } = await resolveFB();
  return new PtFirestoreBackend(FB, host, hostWin, firebase);
}
