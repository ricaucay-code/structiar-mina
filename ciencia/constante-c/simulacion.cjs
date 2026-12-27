/* Estudio de simulación (casos sintéticos, NO son datos de campo) para la constante c̄ v2.
   node ciencia/constante-c/simulacion.cjs   → imprime resumen y escribe simulacion.json
   Preguntas:
     P1 ¿El protocolo de campo recupera α y β? Sesgo, cobertura del IC 90 % y ancho del IC según el número de voladuras.
     P2 ¿La forma de v2 generaliza mejor que la de v1 cuando la "verdad" es otra? Validación cruzada por mina.
     P3 ¿Cuánto sesga el error de medición de Q al exponente α (atenuación)?
     P4 ¿Qué consecuencia tiene el error del modelo en el diseño? (motor: barrenos y voladuras sub-cargadas)
   Verdades simuladas (todas valen 0,635 en Q 10, RCS 90): T1 ley de potencias v2 · T2 Kuz-Ram/Lilly · T3 motor RMR–Kr² · T4 forma v1 (Q ≤ 100). */
const fs = require('fs'),
  path = require('path');
const ln = Math.log,
  exp = Math.exp,
  clamp = (x, a, b) => Math.max(a, Math.min(b, x));
let seed = 20261207;
const rnd = () => {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
};
const gauss = () => {
  let u = 0,
    v = 0;
  while (!u) u = rnd();
  v = rnd();
  return Math.sqrt(-2 * ln(u)) * Math.cos(2 * Math.PI * v);
};
const Phi = x => {
  const t = 1 / (1 + 0.2316419 * Math.abs(x)),
    d = 0.3989423 * exp((-x * x) / 2),
    p = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274))));
  return x > 0 ? 1 - p : p;
};

/* ---------- modelos ---------- */
const v1 = (Q, R) => 0.1257 * exp(0.0109 * Q) + 0.11 * ln(R);
const v2 = (Q, R) => clamp(0.635 * Math.pow(Q / 10, 0.08) * Math.pow(R / 90, 0.2), 0.2, 1);
function krE(rmr, u) {
  return clamp((0.75 + 0.005 * clamp(rmr, 10, 95)) * Math.pow(clamp(u, 5, 300) / 100, 0.08), 0.6, 1.3);
}
const motor = (Q, R) => 0.4 * Math.pow(krE(9 * ln(Q) + 44, R), 2) + 0.05;
function kuz(Q, R) {
  const lq = clamp(Math.log10(Q), -1, 3),
    RMD = 10 + 10 * (lq + 1),
    JF = RMD,
    E = 0.4 * R,
    HF = E < 50 ? E / 3 : R / 5;
  return Math.pow(0.06 * (RMD + JF + 16.25 + HF), 1.25);
}
const norm = f => {
  const k = 0.635 / f(10, 90);
  return (Q, R) => k * f(Q, R);
};
const VERDADES = { T1: norm(v2), T2: norm(kuz), T3: norm(motor), T4: norm((Q, R) => v1(Math.min(Q, 100), R)) };

/* ---------- minas y voladuras virtuales ---------- */
function minas(nM, nB, sig) {
  const o = [];
  for (let m = 0; m < nM; m++) {
    const mQ = exp(ln(0.3) + rnd() * ln(100)),
      mR = exp(ln(30) + rnd() * ln(200 / 30)),
      efM = gauss() * sig.mina;
    for (let b = 0; b < nB; b++) {
      const Q = clamp(mQ * exp(gauss() * 0.8), 0.01, 1000),
        R = clamp(mR * exp(gauss() * 0.3), 10, 300);
      o.push({
        m,
        Q,
        R,
        Qo: Q * exp(gauss() * sig.q),
        Ro: R * exp(gauss() * sig.r),
        eps: efM + gauss() * sig.campo,
        dis: exp(ln(0.8) + rnd() * ln(1.25 / 0.8))
      });
    }
  }
  return o;
}
function observar(B, T) {
  return B.map(b => {
    const ct = T(b.Q, b.R) * exp(b.eps),
      cd = v2(b.Qo, b.Ro) * b.dis;
    return Object.assign({}, b, { ct, cd, ok: cd >= ct });
  });
}

/* ---------- ajustes ---------- */
function ols(P) {
  let S = [
      [0, 0, 0],
      [0, 0, 0],
      [0, 0, 0]
    ],
    y = [0, 0, 0];
  P.forEach(p => {
    const x = [1, p.x1, p.x2];
    for (let i = 0; i < 3; i++) {
      y[i] += x[i] * p.y;
      for (let j = 0; j < 3; j++) S[i][j] += x[i] * x[j];
    }
  });
  const M = S.map((r, i) => r.concat([y[i]]));
  for (let i = 0; i < 3; i++) {
    let p = i;
    for (let r = i + 1; r < 3; r++) if (Math.abs(M[r][i]) > Math.abs(M[p][i])) p = r;
    [M[i], M[p]] = [M[p], M[i]];
    for (let r = 0; r < 3; r++)
      if (r !== i) {
        const k = M[r][i] / M[i][i];
        for (let c = i; c < 4; c++) M[r][c] -= k * M[i][c];
      }
  }
  return [M[0][3] / M[0][0], M[1][3] / M[1][1], M[2][3] / M[2][2]];
}
function nm(f, x0, it = 600) {
  let n = x0.length,
    S = [x0.slice()];
  for (let i = 0; i < n; i++) {
    const x = x0.slice();
    x[i] += x[i] ? 0.2 * Math.abs(x[i]) : 0.1;
    S.push(x);
  }
  let F = S.map(f);
  for (let k = 0; k < it; k++) {
    const id = F.map((v, i) => i).sort((a, b) => F[a] - F[b]);
    S = id.map(i => S[i]);
    F = id.map(i => F[i]);
    const c = Array(n).fill(0);
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) c[j] += S[i][j] / n;
    const r = c.map((v, j) => v + (v - S[n][j])),
      fr = f(r);
    if (fr < F[0]) {
      const e = c.map((v, j) => v + 2 * (v - S[n][j])),
        fe = f(e);
      if (fe < fr) {
        S[n] = e;
        F[n] = fe;
      } else {
        S[n] = r;
        F[n] = fr;
      }
    } else if (fr < F[n - 1]) {
      S[n] = r;
      F[n] = fr;
    } else {
      const ct = c.map((v, j) => v + 0.5 * (S[n][j] - v)),
        fc = f(ct);
      if (fc < F[n]) {
        S[n] = ct;
        F[n] = fc;
      } else {
        for (let i = 1; i <= n; i++) {
          S[i] = S[i].map((v, j) => S[0][j] + 0.5 * (v - S[0][j]));
          F[i] = f(S[i]);
        }
      }
    }
  }
  return S[F.indexOf(Math.min(...F))];
}
// (a) directo: c̄ real despejada de voladuras exitosas → MCO en logaritmos
const fitDir = D => {
  const r = ols(D.map(d => ({ x1: ln(d.Qo / 10), x2: ln(d.Ro / 90), y: ln(d.ct) })));
  return { c0: exp(r[0]), alfa: r[1], beta: r[2] };
};
// (b) binario: solo se sabe si la carga de diseño alcanzó (avance ≥ 90 %, sin tacos) → probit por máxima verosimilitud
function fitBin(D) {
  const nll = p => {
    const s = exp(p[3]);
    let L = 0;
    for (const d of D) {
      const z = (ln(d.cd) - (p[0] + p[1] * ln(d.Qo / 10) + p[2] * ln(d.Ro / 90))) / s,
        P = clamp(Phi(z), 1e-9, 1 - 1e-9);
      L -= d.ok ? ln(P) : ln(1 - P);
    }
    return L;
  };
  const p = nm(nll, [ln(0.6), 0.05, 0.15, ln(0.2)], 900);
  return { c0: exp(p[0]), alfa: p[1], beta: p[2], sigma: exp(p[3]) };
}
// forma v1 re-ajustada (a·e^(bQ) + k·ln RCS)
function fitV1(D) {
  const sse = p => {
    let s = 0;
    for (const d of D) {
      const c = p[0] * exp(p[1] * d.Qo) + p[2] * ln(d.Ro);
      s += c > 0.01 ? (ln(d.ct) - ln(c)) ** 2 : 9;
    }
    return s;
  };
  const p = nm(sse, [0.1257, 0.0109, 0.11], 900);
  return (Q, R) => p[0] * exp(p[1] * Q) + p[2] * ln(R);
}
const pred2 = f => (Q, R) => f.c0 * Math.pow(Q / 10, f.alfa) * Math.pow(R / 90, f.beta);
const pct = (a, p) => {
  const s = a.slice().sort((x, y) => x - y);
  return s[Math.floor(p * (s.length - 1))];
};
const r3 = x => Math.round(x * 1000) / 1000;

const SIG = { mina: 0.1, campo: 0.15, q: 0.4, r: 0.2 };

/* ---------- P1 recuperación de α y β (verdad T1) ---------- */
const P1 = [];
for (const nTot of [20, 40, 80, 160, 320]) {
  const nM = Math.max(2, Math.round(nTot / 20)),
    nB = Math.round(nTot / nM);
  const A = { d: [], b: [] },
    Bv = { d: [], b: [] };
  let cobD = 0,
    cobB = 0;
  const REP = 60;
  for (let r = 0; r < REP; r++) {
    const D = observar(minas(nM, nB, SIG), VERDADES.T1);
    const fd = fitDir(D.filter(d => d.ok).length >= 8 ? D.filter(d => d.ok) : D),
      fb = fitBin(D);
    A.d.push(fd.alfa);
    Bv.d.push(fd.beta);
    A.b.push(fb.alfa);
    Bv.b.push(fb.beta);
  }
  const res = k => ({
    alfaMed: r3(pct(A[k], 0.5)),
    alfaIC90: [r3(pct(A[k], 0.05)), r3(pct(A[k], 0.95))],
    betaMed: r3(pct(Bv[k], 0.5)),
    betaIC90: [r3(pct(Bv[k], 0.05)), r3(pct(Bv[k], 0.95))]
  });
  P1.push({ voladuras: nM * nB, minas: nM, directo: res('d'), binario: res('b') });
}

/* ---------- P2 validación cruzada por mina: ¿qué forma generaliza? ---------- */
const P2 = {};
for (const k of Object.keys(VERDADES)) {
  const T = VERDADES[k];
  const acc = { v2fijo: [], v1fijo: [], v2ajust: [], v1ajust: [] };
  for (let r = 0; r < 20; r++) {
    const D = observar(minas(12, 25, SIG), T);
    for (let f = 0; f < 4; f++) {
      const tr = D.filter(d => d.m % 4 !== f),
        te = D.filter(d => d.m % 4 === f);
      const f2 = pred2(fitDir(tr)),
        f1 = fitV1(tr);
      const e = g =>
        Math.sqrt(
          te.reduce((s, d) => {
            const c = g(d.Qo, d.Ro);
            return s + (c > 0.01 ? (ln(d.ct) - ln(Math.min(c, 20))) ** 2 : 9);
          }, 0) / te.length
        );
      acc.v2fijo.push(e(v2));
      acc.v1fijo.push(e((Q, R) => clamp(v1(Q, R), 0.15, 1.5)));
      acc.v2ajust.push(e(f2));
      acc.v1ajust.push(e(f1));
    }
  }
  P2[k] = {};
  Object.keys(acc).forEach(m => (P2[k][m] = r3(acc[m].reduce((a, b) => a + b, 0) / acc[m].length)));
}

/* ---------- P3 atenuación de α por error en Q ---------- */
const P3 = [];
for (const sq of [0, 0.2, 0.4, 0.6]) {
  const a = [];
  for (let r = 0; r < 40; r++) {
    const D = observar(minas(12, 25, Object.assign({}, SIG, { q: sq })), VERDADES.T1);
    a.push(fitDir(D).alfa);
  }
  P3.push({
    errorQ_sigmaLn: sq,
    factorTipico: r3(exp(sq)),
    alfaEstimado: r3(pct(a, 0.5)),
    alfaReal: 0.08,
    atenuacion: r3(pct(a, 0.5) / 0.08)
  });
}

/* ---------- P4 consecuencia en el diseño (motor) ---------- */
const E = require('../../app/pro/engine.js');
function N(c, W) {
  const d = E.defaults();
  Object.assign(d.geom, { W, H: W, L: W < 3 ? 1.8 : 3.2 });
  d.roca.cModo = 'manual';
  d.roca.c = Math.max(0.05, c - 0.05);
  return E.disenar(d);
}
const P4 = {};
seed = 777;
for (const k of Object.keys(VERDADES)) {
  const T = VERDADES[k];
  const D = observar(minas(8, 15, SIG), T);
  const out = { v2: { sub: 0, dN: [] }, v1: { sub: 0, dN: [] } };
  D.forEach((b, i) => {
    const W = [2.4, 3, 3.5, 4.5][i % 4],
      Nt = N(b.ct, W).holes.length;
    [
      ['v2', v2(b.Qo, b.Ro)],
      ['v1', clamp(v1(b.Qo, b.Ro), 0.15, 1.5)]
    ].forEach(([m, c]) => {
      if (c < 0.9 * b.ct) out[m].sub++;
      out[m].dN.push((N(c, W).holes.length - Nt) / Nt);
    });
  });
  P4[k] = { voladuras: D.length };
  ['v2', 'v1'].forEach(m => {
    const a = out[m].dN.map(Math.abs);
    P4[k][m] = {
      subCargadasPct: r3((100 * out[m].sub) / D.length),
      errorBarrenosMedioPct: r3((100 * a.reduce((x, y) => x + y, 0)) / a.length),
      errorBarrenosP90Pct: r3(100 * pct(a, 0.9))
    };
  });
}

/* ---------- P5 factor de diseño sobre v2: sub-carga frente a barrenos extra ---------- */
const P5 = [];
seed = 999;
{
  const D = [];
  Object.keys(VERDADES).forEach(k => observar(minas(8, 15, SIG), VERDADES[k]).forEach(b => D.push(b)));
  for (const F of [1, 1.1, 1.2, 1.25, 1.3, 1.4]) {
    let sub = 0,
      dN = [];
    D.forEach((b, i) => {
      const c = v2(b.Qo, b.Ro) * F;
      if (c < 0.9 * b.ct) sub++;
      if (i % 4 === 0) {
        const W = 3.5,
          Nt = N(b.ct, W).holes.length;
        dN.push((N(Math.min(c, 1.2), W).holes.length - Nt) / Nt);
      }
    });
    P5.push({
      factor: F,
      subCargadasPct: r3((100 * sub) / D.length),
      barrenosExtraMedioPct: r3((100 * dN.reduce((x, y) => x + y, 0)) / dN.length)
    });
  }
}
const out = {
  aviso: 'Casos sintéticos generados por simulación; no son datos de campo.',
  supuestos: SIG,
  P1,
  P2,
  P3,
  P4,
  P5
};
fs.writeFileSync(path.join(__dirname, 'simulacion.json'), JSON.stringify(out, null, 1));
console.log(JSON.stringify(out, null, 1));
