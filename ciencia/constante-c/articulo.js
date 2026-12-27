{
  const cl = (x, a, b) => Math.max(a, Math.min(b, x)),
    v1 = (Q, R) => 0.1257 * Math.exp(0.0109 * Q) + 0.11 * Math.log(R),
    v2 = (Q, R) => cl(0.635 * Math.pow(Q / 10, 0.08) * Math.pow(R / 90, 0.2), 0.2, 1),
    f2 = x => x.toFixed(2).replace('.', ',');
  const s = document.getElementById('f1');
  const draw = () => {
    const W = s.clientWidth,
      H = s.clientHeight,
      m = { l: 42, r: W < 520 ? 50 : 76, t: 12, b: 36 },
      w = W - m.l - m.r,
      h = H - m.t - m.b,
      lx = q => m.l + ((Math.log10(q) + 2) / 5) * w,
      ly = c => m.t + h - (c / 1.6) * h;
    let g =
      '<rect x="' +
      m.l +
      '" y="' +
      ly(1) +
      '" width="' +
      w +
      '" height="' +
      (ly(0.2) - ly(1)) +
      '" fill="var(--pan)"/>';
    [0, 0.4, 0.8, 1.2, 1.6].forEach(
      c =>
        (g +=
          '<line x1="' +
          m.l +
          '" x2="' +
          (m.l + w) +
          '" y1="' +
          ly(c) +
          '" y2="' +
          ly(c) +
          '" stroke="var(--rule)"/><text x="' +
          (m.l - 6) +
          '" y="' +
          (ly(c) + 4) +
          '" text-anchor="end">' +
          f2(c) +
          '</text>')
    );
    [0.01, 0.1, 1, 10, 100, 1000].forEach((q, i) => {
      if (W < 520 && i % 2) return;
      g +=
        '<text x="' +
        lx(q) +
        '" y="' +
        (m.t + h + 18) +
        '" text-anchor="middle">' +
        String(q).replace('.', ',') +
        '</text>';
    });
    g += '<text x="' + (m.l + w / 2) + '" y="' + (H - 2) + '" text-anchor="middle">Q</text>';
    const cur = (f, R) => {
      let p = '';
      for (let i = 0; i <= 200; i++) {
        const q = Math.pow(10, -2 + (i * 5) / 200),
          c = f(q, R);
        if (c > 1.6) {
          p += (p ? 'L' : 'M') + lx(q).toFixed(1) + ',' + ly(1.6).toFixed(1);
          break;
        }
        p += (p ? 'L' : 'M') + lx(q).toFixed(1) + ',' + ly(c).toFixed(1);
      }
      return p;
    };
    [30, 90, 250].forEach((R, i) => {
      const op = [0.55, 0.8, 1][i];
      g +=
        '<path d="' +
        cur(v1, R) +
        '" fill="none" stroke="var(--sl)" stroke-width="2" stroke-dasharray="6 5" opacity="' +
        op +
        '"/><path d="' +
        cur(v2, R) +
        '" fill="none" stroke="var(--red)" stroke-width="3" opacity="' +
        op +
        '"/><text x="' +
        (m.l + w + 5) +
        '" y="' +
        (ly(v2(1000, R)) + 4) +
        '">RCS ' +
        R +
        '</text>';
    });
    s.innerHTML =
      '<svg viewBox="0 0 ' +
      W +
      ' ' +
      H +
      '" role="img" aria-label="Figura 1: c̄ frente a Q, ecuaciones 1 y 3">' +
      g +
      '</svg>';
  };
  const ro = new ResizeObserver(draw);
  ro.observe(s);
  const P5 = [
    [1, 42.3, -3.6],
    [1.1, 24.6, 1.4],
    [1.2, 14.8, 5.8],
    [1.25, 11.5, 8.1],
    [1.3, 8.8, 10.4],
    [1.4, 5.2, 15.6]
  ];
  document.getElementById('f2').innerHTML =
    '<div><b>Factor</b><b>Sub-cargadas</b><b>Barrenos extra</b></div>' +
    P5.map(
      r =>
        '<div><span>×' +
        String(r[0]).replace('.', ',') +
        '</span><span style="display:flex;gap:6px;align-items:center"><i style="width:' +
        r[1] * 2 +
        '%"></i>' +
        String(r[1]).replace('.', ',') +
        ' %</span><span style="display:flex;gap:6px;align-items:center"><i class="s" style="width:' +
        Math.max(0, r[2]) * 4 +
        '%"></i>' +
        String(r[2]).replace('.', ',') +
        ' %</span></div>'
    ).join('');
}
