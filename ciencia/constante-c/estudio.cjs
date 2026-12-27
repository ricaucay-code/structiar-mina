/* Estudio de la constante de roca c̄ (Langefors) a partir de Q de Barton y RCS.
   Reproducible:  node ciencia/constante-c/estudio.cjs   → imprime el resumen y escribe resultados.json
   Fuentes de las correlaciones (todas publicadas):
     Langefors y Kihlström (1963): c ≈ 0,4 kg/m³ en granito sueco; c̄ = c + 0,05; rango práctico c 0,2–1,0.
     Barton (2002): Qc = Q·σc/100 ; Em = 10·Qc^(1/3) GPa ; σcm = 5·γ·Qc^(1/3) MPa ; Vp = 3500 + 1000·log10(Qc) m/s.
     Bieniawski (1976): RMR = 9·ln Q + 44.
     Cunningham (1983, 1987) y Lilly (1986): Kuz-Ram X50 = A·K^-0,8·Qe^(1/6)·(115/RWS)^(19/20) ; A = 0,06·(RMD + JF + RDI + HF).
   v1 = propuesta original del autor: c̄ = 0,1257·e^(0,0109·Q) + 0,11·ln(RCS). */
const fs = require('fs'),
  path = require('path');
const ln = Math.log,
  log10 = Math.log10,
  exp = Math.exp,
  clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const Q0 = 10,
  R0 = 90; // punto de referencia de la hoja del autor (Q 10, RCS 90 MPa → c̄ 0,635)

/* ---------- ecuaciones ---------- */
const v1 = (Q, R) => 0.1257 * exp(0.0109 * Q) + 0.11 * ln(R);
function krEngine(rmr, ucs) {
  return clamp((0.75 + 0.005 * clamp(rmr, 10, 95)) * Math.pow(clamp(ucs, 5, 300) / 100, 0.08), 0.6, 1.3);
} // motor, estructura 'moderada'
const auto = (Q, R) => 0.4 * Math.pow(krEngine(9 * ln(Q) + 44, R), 2) + 0.05; // motor (modo auto) con RMR de Bieniawski
function kuzRam(Q, R) {
  // potencia de carga relativa para la misma X50: K ∝ A^1,25
  const lq = clamp(log10(Q), -1, 3),
    RMD = 10 + 10 * (lq + 1),
    JF = 10 + 10 * (lq + 1),
    RDI = 0.025 * 2650 - 50,
    E = 0.4 * R,
    HF = E < 50 ? E / 3 : R / 5;
  return Math.pow(0.06 * (RMD + JF + RDI + HF), 1.25);
}
const energia = (Q, R) => Math.pow((Q * R) / 100, 1 / 3); // u = σcm²/(2Em) ∝ Qc^(1/3): techo físico (toda la energía en deformación)

/* ---------- 1. diagnóstico de v1 ---------- */
const Qs = [0.01, 0.1, 1, 4, 10, 40, 100, 200, 400, 1000],
  Rs = [10, 30, 60, 90, 150, 250];
const tablaV1 = Qs.map(Q => ({ Q, c: Rs.map(R => +v1(Q, R).toFixed(3)) }));
const el = (f, Q, R, var_) => {
  const h = 1e-4;
  return var_ === 'Q'
    ? (ln(f(Q * (1 + h), R)) - ln(f(Q, R))) / ln(1 + h)
    : (ln(f(Q, R * (1 + h))) - ln(f(Q, R))) / ln(1 + h);
};
const elastV1 = Qs.map(Q => ({ Q, eQ: +el(v1, Q, 90, 'Q').toFixed(3), eR: +el(v1, Q, 90, 'R').toFixed(3) }));
let qDisp = null;
for (let Q = 1; Q <= 1000; Q += 1) {
  if (v1(Q, 90) > 1.05) {
    qDisp = Q;
    break;
  }
} // c̄ fuera del rango de Langefors
let qPeso = null;
for (let Q = 1; Q <= 1000; Q += 0.5) {
  if ((v1(Q, 90) - v1(0.001, 90)) / v1(Q, 90) > 0.05) {
    qPeso = Q;
    break;
  }
} // Q empieza a pesar >5 %

/* ---------- 2. ajuste: ln c̄ = ln c0 + α·ln(Q/10) + β·ln(RCS/90) ---------- */
const gQ = [],
  gR = [];
for (let i = 0; i <= 16; i++) gQ.push(Math.pow(10, -1 + (i * (log10(40) + 1)) / 16));
for (let i = 0; i <= 12; i++) gR.push(20 * Math.pow(250 / 20, i / 12));
function muestras(f) {
  const ref = f(Q0, R0),
    o = [];
  gQ.forEach(Q => gR.forEach(R => o.push({ x1: ln(Q / Q0), x2: ln(R / R0), y: ln(f(Q, R) / ref) })));
  return o;
}
function ols(P) {
  // y = a + α x1 + β x2
  let n = P.length,
    S = { 1: 0, x1: 0, x2: 0, y: 0, x1x1: 0, x2x2: 0, x1x2: 0, x1y: 0, x2y: 0 };
  P.forEach(p => {
    S[1]++;
    S.x1 += p.x1;
    S.x2 += p.x2;
    S.y += p.y;
    S.x1x1 += p.x1 * p.x1;
    S.x2x2 += p.x2 * p.x2;
    S.x1x2 += p.x1 * p.x2;
    S.x1y += p.x1 * p.y;
    S.x2y += p.x2 * p.y;
  });
  const M = [
      [S[1], S.x1, S.x2],
      [S.x1, S.x1x1, S.x1x2],
      [S.x2, S.x1x2, S.x2x2]
    ],
    b = [S.y, S.x1y, S.x2y];
  for (let i = 0; i < 3; i++) {
    let p = i;
    for (let r = i + 1; r < 3; r++) if (Math.abs(M[r][i]) > Math.abs(M[p][i])) p = r;
    [M[i], M[p]] = [M[p], M[i]];
    [b[i], b[p]] = [b[p], b[i]];
    for (let r = 0; r < 3; r++)
      if (r !== i) {
        const k = M[r][i] / M[i][i];
        for (let c = i; c < 3; c++) M[r][c] -= k * M[i][c];
        b[r] -= k * b[i];
      }
  }
  const a = b[0] / M[0][0],
    al = b[1] / M[1][1],
    be = b[2] / M[2][2];
  let ss = 0,
    st = 0;
  const my = S.y / n;
  P.forEach(p => {
    const e = p.y - (a + al * p.x1 + be * p.x2);
    ss += e * e;
    st += (p.y - my) ** 2;
  });
  return { a, alfa: al, beta: be, r2: st ? 1 - ss / st : 1, rmse: Math.sqrt(ss / n) };
}
const fuentes = { v1: muestras(v1), motor: muestras(auto), kuzRam: muestras(kuzRam) };
const porFuente = {};
Object.keys(fuentes).forEach(k => {
  const r = ols(fuentes[k]);
  porFuente[k] = { alfa: +r.alfa.toFixed(3), beta: +r.beta.toFixed(3), r2: +r.r2.toFixed(3) };
});
const todas = [].concat(fuentes.v1, fuentes.motor, fuentes.kuzRam),
  fit = ols(todas);
// bootstrap: se remuestrean fuentes y puntos (2000 réplicas, semilla fija)
let seed = 12345;
const rnd = () => {
  seed = (seed * 1103515245 + 12345) % 2147483648;
  return seed / 2147483648;
};
const bs = { alfa: [], beta: [] },
  ks = Object.keys(fuentes);
for (let b = 0; b < 2000; b++) {
  let P = [];
  for (let j = 0; j < ks.length; j++) {
    const F = fuentes[ks[Math.floor(rnd() * ks.length)]];
    for (let i = 0; i < F.length; i++) P.push(F[Math.floor(rnd() * F.length)]);
  }
  const r = ols(P);
  bs.alfa.push(r.alfa);
  bs.beta.push(r.beta);
}
const pct = (a, p) => {
  const s = a.slice().sort((x, y) => x - y);
  return s[Math.floor(p * (s.length - 1))];
};
const IC = {
  alfa: [pct(bs.alfa, 0.05), pct(bs.alfa, 0.95)].map(x => +x.toFixed(3)),
  beta: [pct(bs.beta, 0.05), pct(bs.beta, 0.95)].map(x => +x.toFixed(3))
};

/* ---------- 3. ecuación v2 (coeficientes redondeados) ---------- */
const ALFA = +(Math.round(fit.alfa * 100) / 100).toFixed(2),
  BETA = +(Math.round(fit.beta * 100) / 100).toFixed(2),
  C0 = 0.635,
  CMIN = 0.2,
  CMAX = 1.0;
const v2 = (Q, R) =>
  clamp(C0 * Math.pow(clamp(Q, 0.001, 1000) / Q0, ALFA) * Math.pow(clamp(R, 5, 300) / R0, BETA), CMIN, CMAX);
const tablaV2 = Qs.map(Q => ({ Q, c: Rs.map(R => +v2(Q, R).toFixed(3)) }));
const techo = { alfa: 1 / 3, beta: 1 / 3, cumple: ALFA < 1 / 3 && BETA < 1 / 3 };
// comparación con las clases de la hoja del autor y con Langefors
const clases = [
  { n: 'Rocas medias (hoja del autor: c̄ 0,50)', Q: 4, R: 50, obj: 0.5 },
  { n: 'Rocas duras (hoja del autor: c̄ 0,65)', Q: 10, R: 120, obj: 0.65 },
  { n: 'Granito de Langefors (c̄ 0,45)', Q: 40, R: 180, obj: 0.45 }
].map(o => ({ ...o, v1: +v1(o.Q, o.R).toFixed(3), v2: +v2(o.Q, o.R).toFixed(3), auto: +auto(o.Q, o.R).toFixed(3) }));

/* ---------- 4. validación en el motor de diseño ---------- */
const E = require('../../app/pro/engine.js');
function dis(modo, Q, R, W) {
  const d = E.defaults();
  Object.assign(d.geom, { W, H: W, L: W < 3 ? 1.8 : 3.2 });
  Object.assign(d.roca, { rmr: clamp(9 * ln(Q) + 44, 10, 95), ucs: R, q: Q, cModo: modo });
  return E.disenar(d);
}
const val = {};
for (const modo of ['qrcs1', 'qrcs', 'auto']) {
  let n = 0,
    viol = 0,
    fuera = 0,
    litOk = 0,
    nan = 0,
    cmin = 9,
    cmax = 0,
    jump = 0;
  for (const W of [2.4, 3.5, 5]) {
    for (const R of [20, 50, 90, 150, 250]) {
      let prev = null;
      for (const Q of [0.01, 0.1, 0.5, 1, 2, 4, 10, 20, 40, 100, 200, 400, 1000]) {
        const r = dis(modo, Q, R, W);
        n++;
        const N = r.holes.length;
        if (!isFinite(N) || !isFinite(r.cbar)) {
          nan++;
          continue;
        }
        cmin = Math.min(cmin, r.cbar);
        cmax = Math.max(cmax, r.cbar);
        if (r.cbar < 0.15 || r.cbar > 1.1) fuera++;
        const lit = E.revisionLit(r, r.d);
        const fila = lit.rows.find(f => f.k === 'n');
        if (N >= fila.lo && N <= fila.hi) litOk++;
        if (prev) {
          if (N < prev.N) viol++;
          if (N > prev.N * 1.6 + 3) jump++;
        }
        prev = { N };
      }
    }
  }
  for (const W of [3.5])
    for (const Q of [0.1, 1, 10, 40]) {
      let prev = null;
      for (const R of [10, 20, 40, 60, 90, 120, 150, 200, 250, 300]) {
        const r = dis(modo, Q, R, W);
        n++;
        const N = r.holes.length;
        if (prev && N < prev.N) viol++;
        prev = { N };
      }
    }
  val[modo] = {
    disenos: n,
    violacionesMonotonia: viol,
    saltosBruscos: jump,
    cbarFueraDeRango: fuera,
    cbarMin: +cmin.toFixed(3),
    cbarMax: +cmax.toFixed(3),
    errores: nan,
    dentroRangoBibliografico: litOk
  };
}

const out = {
  referencia: { Q: Q0, RCS: R0, c: C0 },
  tablaV1,
  elastV1,
  qDondeV1SaleDeRango: qDisp,
  qDondeQEmpiezaAPesar: qPeso,
  porFuente,
  ajuste: {
    alfa: +fit.alfa.toFixed(3),
    beta: +fit.beta.toFixed(3),
    r2: +fit.r2.toFixed(3),
    rmse: +fit.rmse.toFixed(3),
    IC90: IC
  },
  v2: { C0, ALFA, BETA, CMIN, CMAX, formula: `c̄ = ${C0}·(Q/10)^${ALFA}·(RCS/90)^${BETA}, acotada ${CMIN}–${CMAX}` },
  tablaV2,
  techoEnergia: techo,
  clases,
  validacionMotor: val
};
fs.writeFileSync(path.join(__dirname, 'resultados.json'), JSON.stringify(out, null, 1));
console.log(
  JSON.stringify(
    {
      diagnostico: { qDisp, qPeso, elastV1: elastV1.filter(e => [1, 10, 100].includes(e.Q)) },
      porFuente,
      ajuste: out.ajuste,
      v2: out.v2.formula,
      clases,
      val
    },
    null,
    1
  )
);
if (require.main === module && process.argv.includes('--tablas')) {
  console.log(tablaV1, tablaV2);
}
