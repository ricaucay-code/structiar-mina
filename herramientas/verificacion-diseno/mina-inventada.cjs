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
module.exports = { dxf, subniveles, camaras, desarrollo };
