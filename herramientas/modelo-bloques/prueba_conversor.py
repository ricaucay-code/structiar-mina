#!/usr/bin/env python3
"""Prueba: genera la veta sintética (CSV y OMF v1), la convierte y compara con los valores conocidos (en ambos sentidos del rumbo)."""
import math, os, sys, tempfile
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import modelo_sintetico as ms
import bm_a_veta as bm

tmp = tempfile.mkdtemp()
csv, _ = ms.generar(os.path.join(tmp, 'm.csv'))
base = [csv, '--xyz', 'XC,YC,ZC', '--ley', 'AU', '--dens', 'DENS', '--dominio', 'ZONA=VETA', '--largo', str(ms.LARGO),
        '--z-piso', str(ms.Z0), '--altura', str(ms.H), '--paso', '10']
fin = (ms.X0 + ms.LARGO * math.sin(math.radians(ms.AZ)), ms.Y0 + ms.LARGO * math.cos(math.radians(ms.AZ)))
omf_ruta, _ = ms.generar_omf(os.path.join(tmp, 'm.omf'))
base_omf = [omf_ruta, '--ley', 'AU', '--dens', 'DENS', '--dominio', 'ZONA=VETA'] + base[9:]
fallas = 0
for nombre, ini, az, inv, args0 in [('ida', (ms.X0, ms.Y0), ms.AZ, False, base), ('vuelta', fin, ms.AZ + 180, True, base),
                                    ('omf', (ms.X0, ms.Y0), ms.AZ, False, base_omf)]:
    doc = bm.main(args0 + ['--inicio', f'{ini[0]},{ini[1]}', '--azimut', str(az), '--salida', os.path.join(tmp, nombre + '.json')])
    assert doc['rumbo'] == (ms.AZ - 90 - 90) % 360, doc['rumbo']  # buza hacia la izquierda de 30° -> 300°, rumbo Pro 210°
    for e in doc['estaciones']:
        s = ms.LARGO - e['x'] if inv else e['x']
        if 0 < s < ms.LARGO:  # los extremos usan medio tramo
            w, dip, off, ley = ms.verdad(s)
            err = [abs(e['w'] - w) / w, abs(e['dip'] - dip), abs(e['off'] - off), abs(e['ley'] - ley) / ley]
            ok = err[0] < 0.06 and err[1] < 1.5 and err[2] < 0.2 and err[3] < 0.05
            fallas += not ok
            print(nombre, s, 'OK' if ok else 'FALLA', [round(x, 3) for x in err])
print('fallas', fallas)
sys.exit(1 if fallas else 0)
