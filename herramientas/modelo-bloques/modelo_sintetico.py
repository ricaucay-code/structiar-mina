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


def generar_omf(ruta='modelo_sintetico.omf'):
    """La misma veta como grilla completa en OMF v1 (u = X más rápido, como lo guarda OMF)."""
    from omf_lector import escribir_omf
    az = math.radians(AZ)
    u, p = np.array([math.sin(az), math.cos(az)]), np.array([math.cos(az), -math.sin(az)])
    o = (X0 - 40, Y0 - 30, Z0 - 4)
    nx, ny, nz = 110, 110, int(H + 8)
    I, J, K = np.meshgrid(np.arange(nx), np.arange(ny), np.arange(nz), indexing='ij')
    I, J, K = (a.ravel(order='F') for a in (I, J, K))
    X, Y, Z = o[0] + (I + 0.5) * D, o[1] + (J + 0.5) * D, o[2] + (K + 0.5) * D
    rel = np.c_[X - X0, Y - Y0]
    s, t, h = rel @ u, rel @ p, Z - Z0
    sc = np.clip(s, 0, LARGO)
    w = 2.0 + 3.0 * sc / LARGO
    dip = np.radians(70.0 + 10.0 * sc / LARGO)
    c = 1.0 + 0.5 * np.sin(sc / 12.0) + h / np.tan(dip)
    en = (np.abs(t - c) <= w / 2) & (s > -8) & (s < LARGO + 8)
    ley = np.where(en, 4.0 + 2.0 * np.sin(sc / 15.0), 0.15)
    escribir_omf(ruta, None, o, (np.full(nx, D), np.full(ny, D), np.full(nz, D)),
                 {'AU': np.round(ley, 3), 'DENS': np.where(en, 3.1, 2.7), 'ZONA': np.where(en, 'VETA', 'CAJA').astype(object)}, nombre='veta_sintetica')
    return ruta, nx * ny * nz


if __name__ == '__main__':
    ruta = sys.argv[1] if len(sys.argv) > 1 else 'modelo_sintetico.csv'
    r, n = (generar_omf if ruta.lower().endswith('.omf') else generar)(ruta)
    print('Escrito', r, n, 'bloques')
