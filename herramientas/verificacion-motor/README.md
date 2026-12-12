# Verificación independiente del motor de cálculo

`verificar.cjs` vuelve a programar desde la bibliografía cada fórmula que usa Structiar Voladura Pro. No reutiliza el código del motor. Después compara su resultado con lo que entrega el motor en miles de casos al azar y en barridos sistemáticos.

```
node herramientas/verificacion-motor/verificar.cjs              # resumen en consola
node herramientas/verificacion-motor/verificar.cjs --json r.json # detalle por grupo
```

El comando sale con código 1 si alguna comprobación falla. Corre en unos 10 s y no necesita instalar nada además de Node 18 o superior.

## Qué se comprueba

| Grupo | Fórmula de referencia | Fuente |
|---|---|---|
| Carga lineal | q = ρ·π·(acopl·d)²/4 | López Jimeno et al. |
| Avance máximo por alivio | L = 0,15 + 34,1·Ø − 39,4·Ø², Ø equivalente = d·√n | Holmberg (1982) |
| Vibración | PPV = K·(D/√Q)^−β, carga admisible inversa | Devine; Holmberg-Persson |
| Geometría | área de herradura y rectangular, perímetro | geometría |
| Geomecánica | Q de Barton, RMR, Q ↔ RMR | Barton (1974); Bieniawski (1976, 1989) |
| Burden por zona | B = 0,9·√(q·s/(c̄·f·S/B)), c̄ de Langefors, error de perforación 0,05 + 0,03·L | Langefors y Kihlström; Holmberg |
| Cuele de barrenos paralelos | a₁ = 1,5·Ø, secciones B = 0,088·√(W·q·s/(d·c)), corrección por error de perforación, parada en W ≥ √L | Holmberg (1982) |
| Carga mínima del arranque | q₁ = 55·d·(a/Ø)^1,5·(a − Ø/2)·(c/0,4)/s: la carga la alcanza, o el motor avisa | Holmberg (1982) |
| Contorno | E = 15·d (precorte 10·d), q mín. = 90·d², reparto del perímetro sin huecos | Persson, Holmberg y Lee (1994) |
| Balance del disparo | Σ kg por barreno, volumen, factor de carga, toneladas, cartuchos, columna + taco ≤ perforación | contable |
| Sección | todos los barrenos dentro del perfil y separados al menos 0,20 m | geometría |
| Fragmentación | X50 de Kuz-Ram, n de Cunningham, P80 | Cunningham (1987) |
| Robustez | 400 diseños al azar sin NaN ni infinitos | — |
| Tendencias físicas | roca más dura → burden menor; alivio mayor → avance mayor; más distancia → menos vibración | — |
| Taladros largos | número de estabilidad N′ y radio hidráulico de Mathews, anillos en abanico | Potvin (1988); Mathews et al. (1981) |

## Límites que conviene conocer

- **Kuz-Ram** se calibró para bancos a cielo abierto. En frentes de desarrollo sirve para comparar diseños, no para predecir el tamaño absoluto. El factor de roca A sale de una tabla propia a partir del RMR y la estructura, no de la suma A = 0,06·(RMD + JF + RDI + HF) de Cunningham. Por eso el registro de fórmulas lo marca como «no validado».
- **Holmberg y Persson** dan el burden y la carga en términos relativos. La constante de roca c se estima desde el RMR o la resistencia, y se ajusta con los disparos reales de la mina (calibración en Pro).
- **Mathews** tiene límites de estabilidad aproximados. Las curvas publicadas se dibujaron con datos de minas canadienses.
- El reparto de barrenos en campo redondea a 5 cm. En tramos cortos, el mejor reparto entero puede dejar el espaciamiento del contorno entre 0,6·E y 1,4·E. El lado corto es conservador: se ponen más barrenos.

## Historial

- 2026-12-12: primera versión. La verificación encontró y corrigió tres puntos del motor:
  1. Faltaba el aviso de carga mínima del arranque q₁ de Holmberg.
  2. Con mallas abiertas (B ≥ 1,4 m), el filtro de duplicados quitaba barrenos de contorno y dejaba el recorte a 2·E.
  3. En herradura, el último barreno de la tabla podía quedar a menos de 15 cm del primero del arco.
