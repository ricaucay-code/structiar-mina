# Modelo de bloques → estaciones de veta (Voladura Pro)

Convierte el modelo de bloques de la mina en las **estaciones de veta** del tajo: ancho, buzamiento, desplazamiento
y ley cada pocos metros a lo largo del rumbo. En Pro (barrenación larga → paso 1 → *Veta variable a lo largo del tajo*)
se cargan con **Importar del modelo de bloques**, y cada anillo se diseña con la veta real en su posición.

## Instalar

```bash
pip install -r requirements.txt
```

Usa [MiningPy](https://github.com/miningpy/miningpy) (licencia MIT) para estimar el tamaño de bloque, validar que el
modelo sea regular y dibujar la curva ley-tonelaje del tajo. Sin MiningPy también convierte si le das `--dims`.

## Usar

1. Exporta el modelo desde Leapfrog, Vulcan, Datamine o Surpac como **OMF v1** (Open Mining Format) o como
   **CSV con centroides** (x, y, z), con ley, densidad y el dominio de la veta (o usa una ley de corte).
2. Define el tajo por su **galería inferior**: punto de inicio sobre su eje, azimut del rumbo, largo, cota del piso y
   altura entre niveles (piso a piso).
3. Corre:

```bash
python bm_a_veta.py modelo.csv --xyz XC,YC,ZC --ley AU --dens DENS --dominio ZONA=VETA \
  --inicio 500120,8600340 --azimut 30 --largo 60 --z-piso 4200 --altura 15 --paso 5 \
  --salida tajo.json --curva tajo_ley_tonelaje.png
```

Con OMF las coordenadas y el tamaño de cada bloque salen del archivo (grillas regulares, con tensor variable o rotadas):

```bash
python bm_a_veta.py modelo.omf --elemento "BM_2026" --ley AU --dens DENS --dominio ZONA=VETA \
  --inicio 500120,8600340 --azimut 30 --largo 60 --z-piso 4200 --altura 15 --salida tajo.json
```

`omf_lector.py` lee OMF v1 directamente (la librería oficial `omf` 1.0.1 ya no instala en Python reciente). OMF v2
(ZIP con parquet) todavía no: expórtalo como OMF v1 o CSV. Sin columna de dominio: `--corte 2.5` (bloques con
ley ≥ 2,5). Sin densidad: `--dens-fija 2.9`.

## Qué mide

| Campo | Cómo |
|---|---|
| `x` | posición a lo largo del rumbo desde el inicio (m) |
| `w` | ancho horizontal = volumen de veta del tramo ÷ (largo del tramo × alto del bloque), promedio de niveles |
| `dip` | buzamiento = pendiente del centro de la veta entre niveles (ajuste lineal) |
| `off` | desplazamiento del centro de la veta respecto del eje de la galería, en su piso (m, positivo hacia donde la veta sube) |
| `ley` | ley ponderada por tonelaje de los bloques de veta |

El JSON también lleva el rumbo con la convención de Pro (buzamiento hacia rumbo + 90°), el largo, la altura entre
niveles, la densidad y ley medias de la veta, y avisos (estaciones sin veta, buzamientos bajo 40°). Pro toma esos datos
al importar. También acepta un CSV simple con columnas `x,w,dip,off,ley`.

## Probar

```bash
python prueba_conversor.py
```

Genera una veta sintética en CSV y en OMF v1 (ancho 2→5 m, buzamiento 70→80°, ley variable; ninguna mina real), la convierte en los dos
sentidos del rumbo y compara con los valores conocidos: ancho ±6 %, buzamiento ±1,5°, desplazamiento ±0,2 m, ley ±5 %.
