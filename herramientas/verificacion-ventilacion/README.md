# Validación del motor de ventilación con minas reales

Ejecutar: `node verificar.cjs`. Solo se usan datos publicados en tesis de acceso abierto.

| Mina | Qué se compara | Publicado | Motor | Diferencia |
|---|---|---|---|---|
| Milagros, 4248 m s. n. m. | Punto de trabajo del ventilador, contra Ventsim 5.4 | 20 407 cfm y 9,7 pulg H₂O | 20 765 cfm y 10,04 pulg | +1,8 % y +3,5 % |
| Milagros | Resistencia de un tramo de galería, contra Ventsim | 0,00852 | 0,00863 | +1,3 % |
| Cobriza | Caída de presión en 22 estaciones de una galería de 420 m | 0 a 2,60 Pa | igual en cada estación | < 0,015 Pa |
| Cobriza | La misma galería como 21 tramos en serie | 2,60 Pa | 2,67 Pa | +2,7 % |
| San Cristóbal | Requerimiento total (Anexo 38) | 36 143,6 m³/min | 36 143,6 m³/min | 0,0 % |
| Marcapunta Norte | Requerimiento con su lista de equipos | 292,9 m³/s | 292,7 m³/s | −0,1 % |
| Catalina Huanca, cuerpo Melissa | Requerimiento | 1793 m³/min | 1793 m³/min | 0,0 % |

## Qué prueba y qué no

- Milagros es comparación contra otro programa, no contra una medición. La resistencia del sistema (26,043 N·s²/m⁸) es dato de entrada tomado de Ventsim. La curva se leyó a mano del gráfico del fabricante.
- En Cobriza se midieron velocidad y sección. La caída de presión publicada es calculada, no medida.
- En San Cristóbal los HP efectivos se dedujeron del caudal publicado, porque la lista de equipos no es legible. Prueba la suma del requerimiento, no la lista.
- Falta validar una red completa con caudales y presiones medidos. Ninguna de estas fuentes publica resistencias por ramal junto con sus aforos.

## Defecto que encontró esta validación

El motor no corregía por densidad la curva de catálogo. En Milagros habría dado 22 122 cfm (+8,4 %) y 11,4 pulg (+17,5 %). Desde el 22 de diciembre de 2026 se puede cargar la curva del fabricante por puntos y se lleva sola a la densidad de la mina.

## Fuentes

- Milagros: Auccapuma, UNAMBA, 2025. https://repositorio.unamba.edu.pe/server/api/core/bitstreams/e4955f69-7629-48a7-be01-77f125f27398/content
- Cobriza: Jacinto y Romero, Universidad Continental, 2022. https://repositorio.continental.edu.pe/backend/api/core/bitstreams/0a3d7d9c-4853-495b-970b-c43678e92278/content
- San Cristóbal: UNDAC. http://repositorio.undac.edu.pe/bitstream/undac/6213/1/T026_72912797_T.pdf
- Marcapunta Norte: Duran, UNDAC, 2018. http://repositorio.undac.edu.pe/bitstream/undac/512/1/T026_72490254_T.pdf
- Catalina Huanca: Pariona, UNSCH, 2022. https://repositorio.unsch.edu.pe/server/api/core/bitstreams/4e77856c-aaff-479e-af6c-c4fe4fc9eb51/content
