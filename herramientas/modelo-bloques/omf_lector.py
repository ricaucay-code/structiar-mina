#!/usr/bin/env python3
"""Lector mínimo de OMF v1 (Open Mining Format, https://omf.readthedocs.io) para modelos de bloques.

OMF es el formato abierto que exportan Leapfrog, Vulcan, Datamine y otros. La librería oficial `omf` 1.0.1 ya no se
mantiene y no instala en Python reciente, así que aquí se lee el archivo directamente (solo numpy y pandas):

  encabezado de 60 bytes: magia 84 83 82 81 · versión 'OMF-v0.9.0' (32 bytes) · uid del proyecto (16) · inicio del JSON (uint64)
  bloque binario con los arreglos comprimidos con zlib (float64 '<f8' o int64 '<i8')
  JSON con todos los objetos por uid: Project → VolumeElement → VolumeGridGeometry + datos (ScalarData, MappedData, StringData)

Cada VolumeElement es una grilla de bloques: origen, ejes u, v, w y anchos de celda (tensor_u, tensor_v, tensor_w).
Los datos en 'cells' vienen con u variando más rápido (orden Fortran). Devuelve un DataFrame con el centroide X, Y, Z,
las dimensiones DX, DY, DZ de cada bloque y una columna por atributo.

OMF v2 (ZIP con parquet) todavía no se lee: exporta en OMF v1 o en CSV.
"""
import json, struct, zipfile, zlib
import numpy as np
import pandas as pd

MAGIA = b'\x84\x83\x82\x81'


class ErrorOMF(ValueError):
    pass


def _arreglo(f, v):
    """Un arreglo OMF es una lista en el JSON o un índice {start, length, dtype} al bloque comprimido."""
    if v is None:
        return None
    if isinstance(v, list):
        return np.asarray(v)
    if isinstance(v, dict) and 'start' in v:
        if v.get('dtype') not in ('<f8', '<i8'):
            raise ErrorOMF(f'Tipo de arreglo no soportado: {v.get("dtype")}')
        f.seek(v['start'])
        return np.frombuffer(zlib.decompress(f.read(v['length'])), v['dtype'])
    raise ErrorOMF('Arreglo OMF ilegible')


def _leer_json(f):
    if f.read(4) != MAGIA:
        raise ErrorOMF('No es un archivo OMF v1 (falta la firma del formato).')
    ver = struct.unpack('<32s', f.read(32))[0].rstrip(b'\x00').decode('ascii', 'replace')
    if not ver.startswith('OMF-v0.9') and not ver.startswith('OMF-v1'):
        raise ErrorOMF(f'Versión OMF no soportada: {ver}')
    f.read(16)
    ini = struct.unpack('<Q', f.read(8))[0]
    f.seek(ini)
    return json.loads(f.read().decode('utf-8'))


def elementos(ruta):
    """Nombres de los modelos de bloques (VolumeElement) que trae el archivo."""
    with open(ruta, 'rb') as f:
        J = _leer_json(f)
    return [o.get('name', '') for o in J.values() if o.get('__class__') == 'VolumeElement']


def leer_omf(ruta, elemento=None):
    if zipfile.is_zipfile(ruta):
        raise ErrorOMF('Es un OMF v2 (ZIP). Expórtalo como OMF v1 o como CSV de centroides.')
    with open(ruta, 'rb') as f:
        J = _leer_json(f)
        proj = next((o for o in J.values() if o.get('__class__') == 'Project'), {})
        p0 = np.asarray(proj.get('origin') or [0, 0, 0], float)
        vols = [o for o in J.values() if o.get('__class__') == 'VolumeElement']
        if not vols:
            raise ErrorOMF('El archivo no trae modelos de bloques (VolumeElement).')
        if elemento:
            vols = [o for o in vols if o.get('name') == elemento]
            if not vols:
                raise ErrorOMF(f'No hay un modelo llamado «{elemento}». Modelos: {", ".join(elementos(ruta))}')
        elif len(vols) > 1:
            raise ErrorOMF(f'El archivo trae {len(vols)} modelos; elige uno con --elemento: {", ".join(o.get("name", "") for o in vols)}')
        el = vols[0]
        g = J[el['geometry']]
        if g.get('__class__') != 'VolumeGridGeometry':
            raise ErrorOMF('Geometría de bloques no soportada')
        tu, tv, tw = (np.asarray(_arreglo(f, g[k]), float) for k in ('tensor_u', 'tensor_v', 'tensor_w'))
        au, av, aw = (np.asarray(g.get(k) or d, float) for k, d in (('axis_u', [1, 0, 0]), ('axis_v', [0, 1, 0]), ('axis_w', [0, 0, 1])))
        org = np.asarray(g.get('origin') or [0, 0, 0], float) + np.asarray(el.get('origin') or [0, 0, 0], float) + p0
        nu, nv, nw = len(tu), len(tv), len(tw)
        cu, cv, cw = (np.cumsum(t) - t / 2 for t in (tu, tv, tw))
        I, Jv, K = np.meshgrid(np.arange(nu), np.arange(nv), np.arange(nw), indexing='ij')
        I, Jv, K = (a.ravel(order='F') for a in (I, Jv, K))   # u más rápido, como guarda OMF
        P = org + np.outer(cu[I], au) + np.outer(cv[Jv], av) + np.outer(cw[K], aw)
        df = pd.DataFrame({'X': P[:, 0], 'Y': P[:, 1], 'Z': P[:, 2], 'DX': tu[I], 'DY': tv[Jv], 'DZ': tw[K]})
        n = len(df)
        for uid in el.get('data', []):
            d = J.get(uid, {})
            if d.get('location') != 'cells':
                continue
            nom, cls = d.get('name') or uid[:8], d.get('__class__')
            if cls == 'ScalarData':
                a = _arreglo(f, J[d['array']]['array']).astype(float)
            elif cls == 'MappedData':
                idx = _arreglo(f, J[d['array']]['array']).astype(int)
                leg = J[d['legends'][0]] if d.get('legends') else None
                vals = J[leg['values']]['array'] if leg and isinstance(J.get(leg['values'], {}).get('array'), list) else None
                if vals is None:
                    a = idx.astype(float)
                else:
                    vals = np.asarray(vals, dtype=object)
                    a = np.where(idx >= 0, vals[np.clip(idx, 0, len(vals) - 1)], None)
            elif cls == 'StringData':
                a = np.asarray(J[d['array']]['array'], dtype=object)
            else:
                continue
            if len(a) != n:
                raise ErrorOMF(f'El atributo «{nom}» tiene {len(a)} valores para {n} bloques')
            df[nom] = a
    rot = not (np.allclose(au, [1, 0, 0]) and np.allclose(av, [0, 1, 0]) and np.allclose(aw, [0, 0, 1]))
    df.attrs.update({'omf_elemento': el.get('name', ''), 'omf_rotado': rot, 'omf_grilla': (nu, nv, nw)})
    return df


def escribir_omf(ruta, df_grilla, origen, tensores, atributos, nombre='modelo'):
    """Escribe un OMF v1 con un modelo de bloques regular (para pruebas). `atributos`: {nombre: arreglo en orden u-rápido};
    los arreglos de texto se guardan como MappedData con su leyenda."""
    import uuid
    u = lambda: str(uuid.uuid4())
    objs, blob = {}, bytearray()

    def arr(a, dt):
        st = 60 + len(blob)
        c = zlib.compress(np.asarray(a).astype(dt).tobytes())
        blob.extend(c)
        return {'start': st, 'dtype': dt, 'length': len(c)}
    g = u()
    objs[g] = {'__class__': 'VolumeGridGeometry', 'origin': list(map(float, origen)), 'axis_u': [1.0, 0, 0], 'axis_v': [0, 1.0, 0], 'axis_w': [0, 0, 1.0],
               'tensor_u': list(map(float, tensores[0])), 'tensor_v': list(map(float, tensores[1])), 'tensor_w': list(map(float, tensores[2]))}
    datos = []
    for nom, a in atributos.items():
        a = np.asarray(a)
        ua, ud = u(), u()
        if a.dtype.kind in 'OUS':
            vals = sorted(set(a.tolist()))
            ls, lg = u(), u()
            objs[ls] = {'__class__': 'StringArray', 'array': vals}
            objs[lg] = {'__class__': 'Legend', 'name': nom, 'values': ls}
            objs[ua] = {'__class__': 'ScalarArray', 'array': arr([vals.index(x) for x in a.tolist()], '<i8')}
            objs[ud] = {'__class__': 'MappedData', 'name': nom, 'location': 'cells', 'array': ua, 'legends': [lg]}
        else:
            objs[ua] = {'__class__': 'ScalarArray', 'array': arr(a, '<f8')}
            objs[ud] = {'__class__': 'ScalarData', 'name': nom, 'location': 'cells', 'array': ua}
        datos.append(ud)
    ve, pr = u(), u()
    objs[ve] = {'__class__': 'VolumeElement', 'name': nombre, 'subtype': 'volume', 'geometry': g, 'data': datos, 'color': [200, 200, 200]}
    objs[pr] = {'__class__': 'Project', 'name': nombre, 'elements': [ve], 'origin': [0.0, 0.0, 0.0]}
    import datetime as _dt
    hoy = _dt.datetime.now(_dt.timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ')
    for ob in objs.values():   # campos que exige el lector oficial
        ob.setdefault('date_created', hoy)
        ob.setdefault('date_modified', hoy)
        if ob['__class__'] in ('VolumeElement', 'Project', 'ScalarData', 'MappedData', 'Legend'):
            ob.setdefault('description', '')
    objs[pr].update({'author': '', 'revision': '', 'units': ''})
    with open(ruta, 'wb') as f:
        f.write(MAGIA + struct.pack('<32s', b'OMF-v0.9.0'.ljust(32, b'\x00')) + uuid.UUID(pr).bytes)
        f.write(struct.pack('<Q', 60 + len(blob)))
        f.write(bytes(blob))
        f.write(json.dumps(objs).encode('utf-8'))
    return ruta
