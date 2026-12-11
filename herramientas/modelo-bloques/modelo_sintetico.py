#!/usr/bin/env python3
"""Genera un modelo de bloques sintético de una veta (sin datos de ninguna mina) para probar bm_a_veta.py.
La veta tiene ancho, buzamiento, desplazamiento y ley conocidos a lo largo del rumbo; la prueba compara lo recuperado."""
import math, sys
import numpy as np
import pandas as pd

X0, Y0, Z0, AZ, LARGO, H, D = 500120.0, 8600340.0, 4200.0, 30.0, 60.0, 15.0, 1.0


def verdad(s):
    w = 2.0 + 3.0 * s / LARGO                    # ancho horizontal 2 -> 5 m
    dip = 70.0 + 10.0 * s / LARGO                # 70 -> 80°
    off = 1.0 + 0.5 * math.sin(s / 12.0)         # desplazamiento del centro en el piso
    ley = 4.0 + 2.0 * math.sin(s / 15.0)         # g/t
    return w, dip, off, ley


def generar(ruta='modelo_sintetico.csv'):
    az = math.radians(AZ)
    u, p = np.array([math.sin(az), math.cos(az)]), np.array([math.cos(az), -math.sin(az)])
    xs = np.arange(X0 - 40, X0 + 70, D) + D / 2
    ys = np.arange(Y0 - 30, Y0 + 80, D) + D / 2
    zs = np.arange(Z0 - 4, Z0 + H + 4, D) + D / 2
    X, Y, Z = np.meshgrid(xs, ys, zs, indexing='ij')
    X, Y, Z = X.ravel(), Y.ravel(), Z.ravel()
    rel = np.c_[X - X0, Y - Y0]
    s, t, h = rel @ u, rel @ p, Z - Z0
    keep = (s > -8) & (s < LARGO + 8) & (np.abs(t) < 25)
    X, Y, Z, s, t, h = X[keep], Y[keep], Z[keep], s[keep], t[keep], h[keep]
    sc = np.clip(s, 0, LARGO)
    w = 2.0 + 3.0 * sc / LARGO
    dip = np.radians(70.0 + 10.0 * sc / LARGO)
    off = 1.0 + 0.5 * np.sin(sc / 12.0)
    c = off + h / np.tan(dip)
    en = np.abs(t - c) <= w / 2
    ley = np.where(en, 4.0 + 2.0 * np.sin(sc / 15.0), 0.15)
    df = pd.DataFrame({'XC': X, 'YC': Y, 'ZC': Z, 'AU': np.round(ley, 3), 'DENS': np.where(en, 3.1, 2.7), 'ZONA': np.where(en, 'VETA', 'CAJA')})
    df.to_csv(ruta, index=False)
    return ruta, len(df)


if __name__ == '__main__':
    r, n = generar(sys.argv[1] if len(sys.argv) > 1 else 'modelo_sintetico.csv')
    print('Escrito', r, n, 'bloques')
