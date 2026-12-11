#!/usr/bin/env python3
"""Modelo de bloques -> estaciones de veta para Structiar Voladura Pro (barrenación larga).

Lee un modelo de bloques regular en CSV (centroides) u OMF v1 (Open Mining Format: Leapfrog, Vulcan, Datamine...),
recorta el tajo definido por su galería inferior (punto de inicio, azimut del rumbo, largo, cota del piso
y altura entre niveles) y, cada `paso` metros a lo largo del rumbo, mide en el modelo:

  w    ancho horizontal de la veta (m)         = volumen de veta del tramo / (largo del tramo x alto del bloque), por nivel
  dip  buzamiento (°)                          = pendiente del centro de la veta entre niveles (ajuste lineal)
  off  desplazamiento del centro de la veta respecto del eje de la galería inferior, en su piso (m)
  ley  ley ponderada por tonelaje de los bloques de veta (unidad de la columna de ley)

La salida (JSON o CSV) se importa en Pro: paso 1 «Veta variable a lo largo del tajo» > Importar.
Usa MiningPy (MIT, https://github.com/miningpy/miningpy) para validar el modelo (dimensiones,
regularidad) y para la curva ley-tonelaje del tajo.

Ejemplo:
  python bm_a_veta.py modelo.csv --ley AU --dens DENS --dominio ZONA=VETA \
      --inicio 500120,8600340 --azimut 30 --largo 60 --z-piso 4200 --altura 15 --paso 5 \
      --salida tajo_520.json --curva tajo_520_ley_tonelaje.png
"""
import argparse, json, math, sys
import numpy as np
import pandas as pd

try:
    import miningpy  # noqa: F401  (registra métodos en pandas y da utilidades de modelo de bloques)
except ImportError:  # el conversor funciona sin MiningPy, solo sin validación ni curva
    miningpy = None


def leer_args(argv=None):
    a = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    a.add_argument('csv', help='modelo de bloques: CSV con centroides u OMF v1 (.omf)')
    a.add_argument('--elemento', help='OMF: nombre del modelo de bloques si el archivo trae varios')
    a.add_argument('--xyz', default=None, help='columnas de coordenadas del centroide (por defecto x,y,z; en OMF X,Y,Z)')
    a.add_argument('--dims', default='auto', help='dimensiones del bloque "dx,dy,dz" o "auto" (MiningPy las estima)')
    a.add_argument('--ley', required=True, help='columna de ley')
    a.add_argument('--dens', help='columna de densidad (t/m3)')
    a.add_argument('--dens-fija', type=float, default=2.8, help='densidad si no hay columna (t/m3)')
    g = a.add_mutually_exclusive_group(required=True)
    g.add_argument('--dominio', help='bloques de veta por dominio, p. ej. ZONA=VETA (admite varios: ZONA=V1,V2)')
    g.add_argument('--corte', type=float, help='bloques de veta por ley de corte (ley >= corte)')
    a.add_argument('--inicio', required=True, help='"X,Y" del inicio del tajo sobre el eje de la galería inferior')
    a.add_argument('--azimut', type=float, required=True, help='azimut del rumbo (°, desde el norte, horario)')
    a.add_argument('--largo', type=float, required=True, help='largo del tajo a lo largo del rumbo (m)')
    a.add_argument('--z-piso', type=float, required=True, help='cota del piso de la galería inferior (m)')
    a.add_argument('--altura', type=float, required=True, help='altura entre niveles, piso a piso (m)')
    a.add_argument('--paso', type=float, default=5.0, help='separación entre estaciones (m)')
    a.add_argument('--busqueda', type=float, default=30.0, help='distancia máxima a cada lado del eje para buscar la veta (m)')
    a.add_argument('--salida', default='estaciones.json', help='archivo de salida .json o .csv')
    a.add_argument('--curva', help='PNG con la curva ley-tonelaje del tajo (requiere MiningPy)')
    return a.parse_args(argv)


def leer_modelo(args):
    if args.csv.lower().endswith('.omf'):
        from omf_lector import leer_omf, ErrorOMF
        try:
            df = leer_omf(args.csv, args.elemento)
        except ErrorOMF as e:
            sys.exit(f'OMF: {e}')
        if args.xyz is None:
            args.xyz = 'X,Y,Z'
        if args.dims == 'auto':
            args.dims = 'DX,DY,DZ'   # cada bloque trae sus dimensiones
        return df
    if args.xyz is None:
        args.xyz = 'x,y,z'
    return pd.read_csv(args.csv)


def preparar(df, args):
    xc, yc, zc = [c.strip() for c in args.xyz.split(',')]
    for c in (xc, yc, zc, args.ley):
        if c not in df.columns:
            sys.exit(f'Falta la columna "{c}" en el modelo. Columnas: {", ".join(df.columns)}')
    partes = [v.strip() for v in args.dims.split(',')]
    por_bloque = args.dims != 'auto' and all(p in df.columns for p in partes)
    if por_bloque:      # dimensiones por bloque (OMF, sub-bloques, columnas DX/DY/DZ)
        ddx, ddy, ddz = (df[p].astype(float) for p in partes)
        dims = (float(ddx.median()), float(ddy.median()), float(ddz.median()))
    elif args.dims == 'auto':
        if miningpy is None:
            sys.exit('Sin MiningPy indica --dims dx,dy,dz')
        dims = tuple(float(v) for v in miningpy.block_dims(df, xyz_cols=(xc, yc, zc)))
    else:
        dims = tuple(float(v) for v in partes)
    if not por_bloque:
        ddx, ddy, ddz = (pd.Series(v, index=df.index) for v in dims)
    avisos = []
    if miningpy is not None and not por_bloque:
        try:
            org = tuple(float(df[c].min()) - d / 2 for c, d in zip((xc, yc, zc), dims))
            if not miningpy.check_regular(df, xyz_cols=(xc, yc, zc), origin=org, dims=dims, tolerance=1e-3):
                avisos.append('El modelo no parece regular (sub-bloques o bloques fuera de grilla): el ancho se estima por volumen y sigue siendo válido, pero revisa las dimensiones.')
        except Exception as e:  # la validación nunca bloquea la conversión
            avisos.append(f'No se pudo validar la regularidad del modelo: {e}')
    dens = df[args.dens].astype(float) if args.dens else pd.Series(args.dens_fija, index=df.index)
    if args.dominio:
        col, vals = args.dominio.split('=', 1)
        if col not in df.columns:
            sys.exit(f'Falta la columna de dominio "{col}"')
        veta = df[col].astype(str).str.strip().isin([v.strip() for v in vals.split(',')])
    else:
        veta = df[args.ley].astype(float) >= args.corte
    ley = pd.to_numeric(df[args.ley], errors='coerce')
    dens = pd.to_numeric(dens, errors='coerce')
    m = pd.DataFrame({'x': df[xc].astype(float), 'y': df[yc].astype(float), 'z': df[zc].astype(float),
                      'ley': ley.fillna(0.0), 'dens': dens.where(dens > 0, args.dens_fija),
                      'veta': veta & ley.notna(), 'dz': ddz.values, 'vol': (ddx * ddy * ddz).values})
    return m, dims, avisos


def estaciones(m, dims, args):
    x0, y0 = (float(v) for v in args.inicio.split(','))
    az = math.radians(args.azimut)
    u = np.array([math.sin(az), math.cos(az)])     # a lo largo del rumbo
    p = np.array([math.cos(az), -math.sin(az)])    # perpendicular (a la derecha del rumbo)
    rel = np.c_[m['x'] - x0, m['y'] - y0]
    m = m.assign(s=rel @ u, t=rel @ p, h=m['z'] - args.z_piso)
    m['ton'] = m['vol'] * m['dens']
    tajo = m[(m['s'] >= 0) & (m['s'] <= args.largo) & (m['h'] >= 0) & (m['h'] <= args.altura) & (m['t'].abs() <= args.busqueda)]
    v = tajo[tajo['veta']]
    if v.empty:
        sys.exit('No hay bloques de veta dentro del tajo: revisa inicio, azimut, cotas, dominio o ley de corte.')
    # sentido de buzamiento: la Pro mide x creciente hacia donde la veta sube (contacto x = off ± w/2 + y·cot(dip))
    b_glob = np.polyfit(v['h'], v['t'], 1, w=v['vol'])[0] if v['h'].nunique() > 1 else 0.0
    signo = -1.0 if b_glob < 0 else 1.0
    v = v.assign(t=v['t'] * signo)

    xs = list(np.arange(0, args.largo + 1e-9, args.paso))
    if xs[-1] < args.largo - 1e-6:
        xs.append(args.largo)
    out, avisos = [], []
    for s in xs:
        a, b = max(0.0, s - args.paso / 2), min(args.largo, s + args.paso / 2)
        tramo = v[(v['s'] >= a) & (v['s'] < b + (1e-9 if b >= args.largo else 0))]
        if tramo.empty or b - a <= 0:
            avisos.append(f'Estación {s:.1f} m: sin veta en el modelo.')
            continue
        niveles = tramo.groupby(tramo['z'].round(2))   # un nivel por cota de centroide
        filas = [(g['h'].mean(), g['vol'].sum() / ((b - a) * g['dz'].mean()), np.average(g['t'], weights=g['vol'])) for _, g in niveles]
        hh, ww, cc = (np.array(c) for c in zip(*filas))
        if len(hh) >= 2 and np.ptp(hh) > 0:
            pend, icpt = np.polyfit(hh, cc, 1)
        else:
            pend, icpt = 0.0, float(cc[0])
        dip = 90.0 if pend <= 1e-6 else min(90.0, math.degrees(math.atan(1 / pend)))
        ley = float(np.average(tramo['ley'], weights=tramo['ton']))
        w = float(np.mean(ww))
        out.append({'x': round(float(s), 2), 'w': round(w, 2), 'dip': round(dip, 1), 'off': round(float(icpt), 2),
                    'ley': round(ley, 3), 'potencia': round(w * math.sin(math.radians(dip)), 2), 'niveles': int(len(hh))})
        if dip < 45:
            avisos.append(f'Estación {s:.1f} m: buzamiento {dip:.0f}°, por debajo del rango de diseño de la Pro (≥ 40°).')
    resumen = {'ton_veta': round(float(v['ton'].sum()), 0), 'ley_veta': round(float(np.average(v['ley'], weights=v['ton'])), 3),
               'dens_veta': round(float(np.average(v['dens'], weights=v['vol'])), 2),
               # t·signo apunta hacia donde la veta sube, así que buza hacia el otro lado; la Pro usa buzamiento hacia rumbo + 90
               'sentido_buzamiento': 'izquierda del rumbo' if signo > 0 else 'derecha del rumbo',
               'dir_buzamiento': round((args.azimut - 90 * signo) % 360, 1), 'dims': list(dims)}
    resumen['rumbo_pro'] = round((resumen['dir_buzamiento'] - 90) % 360, 1)
    return out, resumen, avisos, tajo


def main(argv=None):
    args = leer_args(argv)
    df = leer_modelo(args)
    m, dims, avisos = preparar(df, args)
    if df.attrs.get('omf_elemento') is not None:
        avisos.insert(0, f'Leído de OMF: modelo «{df.attrs["omf_elemento"]}», grilla {"x".join(map(str, df.attrs["omf_grilla"]))}' + (', rotada' if df.attrs.get('omf_rotado') else '') + '.')
    est, res, av2, tajo = estaciones(m, dims, args)
    avisos += av2
    doc = {'tipo': 'structiar-estaciones', 'version': 1, 'rumbo': res['rumbo_pro'], 'largo': args.largo, 'H': args.altura,
           'densMin': res['dens_veta'], 'ley': res['ley_veta'], 'resumen': res, 'avisos': avisos,
           'estaciones': [{k: e[k] for k in ('x', 'w', 'dip', 'off', 'ley')} for e in est]}
    if args.salida.lower().endswith('.csv'):
        pd.DataFrame(doc['estaciones']).to_csv(args.salida, index=False)
    else:
        with open(args.salida, 'w', encoding='utf-8') as f:
            json.dump(doc, f, ensure_ascii=False, indent=1)
    if args.curva:
        if miningpy is None:
            avisos.append('Sin MiningPy no se genera la curva ley-tonelaje.')
        else:
            miningpy.grade_tonnage_plot(tajo.assign(LEY=tajo['ley'], TON=tajo['ton']), grade_col='LEY', ton_col='TON', cog_grade_points=12, plot_path=args.curva)
    print(f'Bloques {dims[0]:g}x{dims[1]:g}x{dims[2]:g} m · veta en el tajo {res["ton_veta"]:,.0f} t a {res["ley_veta"]} · buza hacia la {res["sentido_buzamiento"]} (dirección {res["dir_buzamiento"]:g}°, rumbo para la Pro {res["rumbo_pro"]:g}°)')
    print(f'{"x":>6} {"ancho":>6} {"pot.":>6} {"buz":>5} {"despl":>6} {"ley":>7}')
    for e in est:
        print(f'{e["x"]:6.1f} {e["w"]:6.2f} {e["potencia"]:6.2f} {e["dip"]:5.1f} {e["off"]:6.2f} {e["ley"]:7.3f}')
    for a in avisos:
        print('Aviso:', a)
    print('Escrito', args.salida)
    return doc


if __name__ == '__main__':
    main()
