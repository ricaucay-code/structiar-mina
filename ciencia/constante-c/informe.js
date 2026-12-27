{
  const v1 = (Q, R) => 0.1257 * Math.exp(0.0109 * Q) + 0.11 * Math.log(R);
  const cl = (x, a, b) => Math.max(a, Math.min(b, x));
  const v2 = (Q, R) => cl(0.635 * Math.pow(cl(Q, 0.001, 1000) / 10, 0.08) * Math.pow(cl(R, 5, 300) / 90, 0.2), 0.2, 1);
  const auto = (Q, R) => {
    const rmr = cl(9 * Math.log(Q) + 44, 10, 95),
      kr = cl((0.75 + 0.005 * rmr) * Math.pow(cl(R, 5, 300) / 100, 0.08), 0.6, 1.3);
    return 0.4 * kr * kr + 0.05;
  };
  const f2 = x => x.toFixed(2).replace('.', ',');
  const Rs = [10, 30, 60, 90, 150, 250],
    Qs = [0.01, 0.1, 1, 4, 10, 40, 100, 200, 400, 1000];
  document.getElementById('tb').innerHTML =
    '<thead><tr><th>Q \\ RCS (MPa)</th>' +
    Rs.map(r => '<th>' + r + '</th>').join('') +
    '</tr></thead><tbody>' +
    Qs.map(
      q =>
        '<tr><td>' +
        String(q).replace('.', ',') +
        '</td>' +
        Rs.map(r => '<td>' + f2(v2(q, r)) + '</td>').join('') +
        '</tr>'
    ).join('') +
    '</tbody>';
  const iq = document.getElementById('iq'),
    ir = document.getElementById('ir');
  function calc() {
    const q = +iq.value,
      r = +ir.value,
      ok = q > 0 && r > 0;
    document.getElementById('o2').textContent = ok ? f2(v2(q, r)) : '–';
    const a = ok ? v1(q, r) : NaN;
    document.getElementById('o1').textContent = ok
      ? (a > 9.99 ? Math.round(a).toLocaleString('es') : f2(a)) + (a > 1.05 ? ' ✕' : '')
      : '–';
    document.getElementById('oa').textContent = ok ? f2(auto(q, r)) : '–';
  }
  iq.addEventListener('input', calc);
  ir.addEventListener('input', calc);
  calc();
  const s = document.getElementById('fg');
  const draw = () => {
    const W = s.clientWidth,
      H = s.clientHeight,
      m = { l: 46, r: W < 520 ? 58 : 92, t: 18, b: 40 },
      w = W - m.l - m.r,
      h = H - m.t - m.b;
    const lx = q => m.l + ((Math.log10(q) + 2) / 5) * w,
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
    [0, 0.4, 0.8, 1.2, 1.6].forEach(c => {
      g +=
        '<line x1="' +
        m.l +
        '" x2="' +
        (m.l + w) +
        '" y1="' +
        ly(c) +
        '" y2="' +
        ly(c) +
        '" stroke="var(--rule)"/><text x="' +
        (m.l - 8) +
        '" y="' +
        (ly(c) + 4) +
        '" text-anchor="end">' +
        f2(c) +
        '</text>';
    });
    [0.01, 0.1, 1, 10, 100, 1000].forEach((q, i) => {
      if (W < 520 && i % 2) return;
      g +=
        '<text x="' +
        lx(q) +
        '" y="' +
        (m.t + h + 20) +
        '" text-anchor="middle">' +
        String(q).replace('.', ',') +
        '</text>';
    });
    g +=
      '<text x="' +
      (m.l + w / 2) +
      '" y="' +
      (H - 4) +
      '" text-anchor="middle" fill="var(--mut)">Q de Barton (escala log)</text>';
    g += '<text x="' + (m.l + 6) + '" y="' + (m.t + 12) + '">c̄</text>';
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
        '"/>';
      g += '<path d="' + cur(v2, R) + '" fill="none" stroke="var(--red)" stroke-width="3" opacity="' + op + '"/>';
      g += '<text x="' + (m.l + w + 6) + '" y="' + (ly(v2(1000, R)) + 4) + '" fill="var(--red)">RCS ' + R + '</text>';
    });
    const qx = 137;
    g +=
      '<line x1="' +
      lx(qx) +
      '" x2="' +
      lx(qx) +
      '" y1="' +
      ly(1.05) +
      '" y2="' +
      ly(1.45) +
      '" stroke="var(--sl)"/><text x="' +
      (lx(qx) - 6) +
      '" y="' +
      (ly(1.45) - 6) +
      '" text-anchor="end" fill="var(--sl)">v1 sale del rango en Q ≈ 137</text>';
    s.innerHTML =
      '<svg viewBox="0 0 ' +
      W +
      ' ' +
      H +
      '" role="img" aria-label="c̄ en función de Q para RCS 30, 90 y 250 MPa, v1 y v2">' +
      g +
      '</svg>';
  };
  const ro = new ResizeObserver(draw);
  ro.observe(s);
}
