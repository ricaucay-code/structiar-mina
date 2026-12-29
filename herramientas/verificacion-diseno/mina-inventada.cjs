/* Diseños inventados, con respuesta conocida, para comprobar el reconocimiento. Ninguno es de una mina real. */
function dxf(lineas) {
  const s = ['0', 'SECTION', '2', 'ENTITIES'];
  lineas.forEach(p => {
    s.push('0', 'POLYLINE', '8', 'EJES', '70', '8');
    p.forEach(q => s.push('0', 'VERTEX', '8', 'EJES', '10', q[0], '20', q[1], '30', q[2]));
    s.push('0', 'SEQEND');
  });
  return s.concat(['0', 'ENDSEC', '0', 'EOF']).join('\r\n');
}
/* gira y traslada, para que nada dependa de que la mina esté alineada al norte */
const mueve = (L, g, x, y) =>
  L.map(p =>
    p.map(q => [x + q[0] * Math.cos(g) - q[1] * Math.sin(g), y + q[0] * Math.sin(g) + q[1] * Math.cos(g), q[2]])
  );

/* subniveles transversales: niveles con galería, cruceros cada `paso` m, slots, un nicho, rampa en caracol y chimeneas */
function subniveles({ niveles = 4, dz = 25, n = 10, paso = 15, largo = 80, hueco = 0, giro = 0.4 } = {}) {
  const L = [];
  const ancho = (n - 1) * paso;
  for (let i = 0; i < niveles; i++) {
    const z = 1000 + i * dz;
    L.push([
      [-60, 0, z],
      [ancho + 20, 0, z]
    ]);
    for (let k = 0; k < n; k++) {
      const x = k * paso;
      L.push([
        [x, hueco, z],
        [x, largo, z]
      ]);
      /* el slot cruza el crucero sin compartir vértice, como suele dibujarse */
      [largo - 5, 35].forEach(y =>
        L.push([
          [x - 0.4 * paso, y, z],
          [x + 0.4 * paso, y, z]
        ])
      );
    }
    L.push([
      [-30, 0, z],
      [-30, 12, z]
    ]);
    if (i) {
      L.push([
        [ancho + 20, 0, z - dz],
        [ancho + 20, 0, z]
      ]);
      const c = [];
      for (let a = 0; a <= 24; a++) {
        const t = (a / 24) * 2 * Math.PI;
        c.push([-60 - 30 * Math.sin(t), -30 + 30 * Math.cos(t), z - dz + (dz * a) / 24]);
      }
      L.push(c);
    }
  }
  /* rampa recta de 300 m hasta la boca */
  const z = 1000 + (niveles - 1) * dz;
  L.push([
    [-60, 0, z],
    [-360, 0, z + 36]
  ]);
  return mueve(L, giro, 500000, 4000000);
}
/* cámaras y pilares: malla de 8 × 8 en un solo nivel */
function camaras() {
  const L = [];
  for (let k = 0; k < 8; k++) {
    L.push([
      [k * 14, 0, 500],
      [k * 14, 98, 500]
    ]);
    L.push([
      [0, k * 14, 500],
      [98, k * 14, 500]
    ]);
  }
  return mueve(L, 0.7, 1000, 2000);
}
/* solo desarrollo: una galería, dos ramales distintos y una rampa */
function desarrollo() {
  return [
    [
      [0, 0, 100],
      [300, 0, 100]
    ],
    [
      [100, 0, 100],
      [160, 70, 100]
    ],
    [
      [220, 0, 100],
      [190, -90, 100]
    ],
    [
      [300, 0, 100],
      [500, 30, 124]
    ]
  ];
}
/* cajas cerradas como sólidos «levantados»: eje del piso p→q, ancho w y alto h. malla: poliedro en vez de caras sueltas.
   alReves: mira hacia dentro, como llegan muchas mallas reales */
function solidos(cajas) {
  const s = ['0', 'SECTION', '2', 'ENTITIES'];
  cajas.forEach(({ p, q, w, h, malla, alReves }) => {
    const l = Math.hypot(q[0] - p[0], q[1] - p[1]);
    const n = [(-(q[1] - p[1]) / l) * (w / 2), ((q[0] - p[0]) / l) * (w / 2)];
    const v = [];
    [p, q].forEach(e =>
      [-1, 1].forEach(k => [0, h].forEach(z => v.push([e[0] + k * n[0], e[1] + k * n[1], e[2] + z])))
    );
    let c = [
      [0, 1, 3, 2],
      [4, 6, 7, 5],
      [0, 4, 5, 1],
      [2, 3, 7, 6],
      [0, 2, 6, 4],
      [1, 5, 7, 3]
    ];
    if (alReves) c = c.map(x => x.slice().reverse());
    if (malla) {
      s.push('0', 'POLYLINE', '8', 'REAL', '66', '1', '70', '64');
      v.forEach(x => s.push('0', 'VERTEX', '8', 'REAL', '10', x[0], '20', x[1], '30', x[2], '70', '192'));
      c.forEach(x =>
        s.push('0', 'VERTEX', '70', '128', '71', x[0] + 1, '72', x[1] + 1, '73', x[2] + 1, '74', -(x[3] + 1))
      );
      s.push('0', 'SEQEND');
    } else
      c.forEach(x => {
        s.push('0', '3DFACE', '8', 'REAL');
        x.forEach((i, k) => s.push('' + (10 + k), v[i][0], '' + (20 + k), v[i][1], '' + (30 + k), v[i][2]));
      });
  });
  return s.concat(['0', 'ENDSEC', '0', 'EOF']).join('\r\n');
}
module.exports = { dxf, subniveles, camaras, desarrollo, solidos };
