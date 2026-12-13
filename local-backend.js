// Демо-режим без Firebase: данные хранятся в этом браузере (localStorage).
// Две вкладки браузера = два разных пользователя, чат и голос между ними работают.
// Подключается автоматически, если firebase-config.js не заполнен, либо по адресу .../index.html?demo=1
export function createLocalBackend() {
  const KEY = 'skdemo_v1';
  const SESS = 'skdemo_uid';
  const TR = {'а':'a','б':'b','в':'v','г':'g','д':'d','е':'e','ё':'e','ж':'zh','з':'z','и':'i','й':'y','к':'k','л':'l','м':'m','н':'n','о':'o','п':'p','р':'r','с':'s','т':'t','у':'u','ф':'f','х':'h','ц':'c','ч':'ch','ш':'sh','щ':'sch','ъ':'','ы':'y','ь':'','э':'e','ю':'yu','я':'ya'};
  const keyOf = (s) => String(s || '').trim().toLowerCase().replace(/[а-яё]/g, (c) => TR[c] || '').replace(/\s+/g, '_').replace(/[^a-z0-9_.-]/g, '').slice(0, 40);
  const toEmail = (s) => { s = String(s || '').trim(); return s.indexOf('@') > 0 ? s.toLowerCase() : keyOf(s) + '@sk-academy.example.com'; };
  const load = () => { let d = {}; try { d = JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (e) {} d.d = d.d || {}; d.users = d.users || {}; return d; };
  let data = load();
  const bc = ('BroadcastChannel' in window) ? new BroadcastChannel('skdemo') : null;
  const subs = new Set();
  const clone = (x) => (x === undefined ? undefined : JSON.parse(JSON.stringify(x)));
  const notify = () => { subs.forEach((f) => { try { f(); } catch (e) { console.error(e); } }); };
  const mutate = (fn) => {
    data = load();
    const r = fn();
    try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (e) { console.error('localStorage', e); }
    notify();
    if (bc) bc.postMessage('c');
    return r;
  };
  const reload = () => { data = load(); notify(); };
  if (bc) bc.onmessage = reload;
  window.addEventListener('storage', (e) => { if (e.key === KEY) reload(); });

  const err = (code, message) => { const e = new Error(message || code); e.code = code; return e; };
  const wrap = (id, v) => ({ id, exists: v !== undefined, data: () => clone(v) });
  const colDocs = (p) => {
    const pre = p + '/';
    return Object.keys(data.d).filter((k) => k.indexOf(pre) === 0 && k.indexOf('/', pre.length) < 0)
      .map((k) => ({ id: k.slice(pre.length), v: data.d[k] }));
  };
  const cmp = (a, o, b) => {
    switch (o) {
      case '==': return a === b; case '!=': return a !== b;
      case '<': return a < b; case '<=': return a <= b; case '>': return a > b; case '>=': return a >= b;
      case 'in': return Array.isArray(b) && b.indexOf(a) >= 0;
      case 'array-contains': return Array.isArray(a) && a.indexOf(b) >= 0;
    }
    return false;
  };
  const watch = (compute, cb) => {
    let last = null;
    const run = (force) => { const r = compute(); const s = JSON.stringify(r.sig); if (force || s !== last) { last = s; cb(r.out); } };
    const f = () => run(false);
    subs.add(f);
    setTimeout(() => run(true), 0);
    return () => subs.delete(f);
  };

  const db = {
    doc: (p) => ({
      id: p.split('/').pop(), path: p,
      get: async () => wrap(p.split('/').pop(), data.d[p]),
      set: async (d) => { mutate(() => { data.d[p] = clone(d); }); },
      update: async (d) => { mutate(() => {
        if (data.d[p] === undefined) throw err('not-found', 'Документ не найден: ' + p);
        Object.keys(d).forEach((k) => { data.d[p][k] = clone(d[k]); });
      }); },
      delete: async () => { mutate(() => { delete data.d[p]; }); },
      onSnapshot: (n) => watch(() => { const v = data.d[p]; return { sig: v === undefined ? null : v, out: wrap(p.split('/').pop(), v) }; }, n)
    }),
    collection: (p) => {
      const build = (cs) => ({
        where: (f, o, v) => build(cs.concat([{ t: 'w', f, o, v }])),
        orderBy: (f, d) => build(cs.concat([{ t: 'o', f, d: d || 'asc' }])),
        limit: (n) => build(cs.concat([{ t: 'l', n }])),
        onSnapshot: (n) => watch(() => {
          let rows = colDocs(p);
          cs.filter((c) => c.t === 'w').forEach((c) => { rows = rows.filter((r) => cmp(r.v[c.f], c.o, c.v)); });
          const ob = cs.filter((c) => c.t === 'o');
          if (ob.length) rows.sort((x, y) => { for (const c of ob) { const a = x.v[c.f], b = y.v[c.f]; if (a === b) continue; const r = a < b ? -1 : 1; return c.d === 'desc' ? -r : r; } return 0; });
          const lim = cs.filter((c) => c.t === 'l')[0];
          if (lim) rows = rows.slice(0, lim.n);
          return { sig: rows, out: { docs: rows.map((r) => ({ id: r.id, data: () => clone(r.v) })) } };
        }, n)
      });
      return build([]);
    }
  };

  const authCbs = [];
  const curUser = () => {
    const uid = sessionStorage.getItem(SESS); if (!uid) return null;
    const em = Object.keys(data.users).filter((e) => data.users[e].uid === uid)[0];
    return em ? { uid, email: em } : null;
  };
  const fireAuth = () => { const u = curUser(); authCbs.forEach((cb) => cb(u)); };
  const newUid = () => 'u' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

  return {
    db, synth: toEmail, demo: true,
    onAuth: (cb) => { authCbs.push(cb); setTimeout(() => cb(curUser()), 0); },
    signIn: async (login, pw) => {
      data = load(); const em = toEmail(login), u = data.users[em];
      if (!u || u.pw !== pw) throw err('auth/invalid-credential');
      sessionStorage.setItem(SESS, u.uid); fireAuth();
    },
    signOut: async () => { sessionStorage.removeItem(SESS); fireAuth(); },
    resetPassword: async () => { throw err('auth/network-request-failed', 'В демо-режиме восстановление пароля недоступно'); },
    changePassword: async (oldPw, newPw) => {
      const u = curUser(); if (!u) throw err('auth/invalid-credential');
      mutate(() => { if (data.users[u.email].pw !== oldPw) throw err('auth/invalid-credential'); if (String(newPw).length < 6) throw err('auth/weak-password'); data.users[u.email].pw = newPw; });
    },
    createAccount: async (email, pw) => mutate(() => {
      email = String(email).toLowerCase(); if (data.users[email]) throw err('auth/email-already-in-use');
      if (String(pw).length < 6) throw err('auth/weak-password');
      const uid = newUid(); data.users[email] = { uid, pw }; return uid;
    }),
    createFirst: async (login, pw, rec) => {
      const email = toEmail(login);
      mutate(() => {
        if (data.d['meta/init']) throw new Error('already');
        if (String(pw).length < 6) throw err('auth/weak-password');
        const uid = newUid(); data.users[email] = { uid, pw };
        data.d['meta/init'] = { adminUid: uid, at: Date.now() };
        data.d['staff/' + uid] = Object.assign({}, clone(rec), { email });
        sessionStorage.setItem(SESS, uid);
      });
      fireAuth();
    },
    nextNumber: async (key) => mutate(() => {
      const p = 'counters/' + key, n = ((data.d[p] && data.d[p].n) || 0) + 1; data.d[p] = { n }; return n;
    }),
    reset: () => { localStorage.removeItem(KEY); sessionStorage.removeItem(SESS); location.reload(); }
  };
}
