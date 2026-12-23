# Constante de roca c v2 (Q de Barton y RCS)

c̄ = 0,635·(Q/10)^0,08·(RCS/90)^0,20, acotada 0,20–1,00.

| Archivo | Qué es |
|---|---|
| `articulo.html` | Preprint (v1). La app lo enlaza desde el aviso de autorización. |
| `informe.html` | Resumen técnico de una página. |
| `estudio.cjs` → `resultados.json` | Diagnóstico de v1, ajuste multifuente con bootstrap y contraste con el motor. |
| `simulacion.cjs` → `simulacion.json` | Estudio de simulación (casos sintéticos, no son datos de campo). |

Reproducir: `node ciencia/constante-c/estudio.cjs` y `node ciencia/constante-c/simulacion.cjs`.

## Datos de campo con autorización

- La autorización de cada mina se guarda en `docs` con `coll = 'ciencia'` e `id = 'consentimiento'` (`data.acepta`, `data.fecha`, `data.version`).
- Cada disparo registrado con la constante v2 o v1, en una mina que autorizó, lleva `data.sci`: Q, RCS, RMR, estructura, modo, c̄, c, B, E, diámetro, carga lineal, explosivo y área. El resto del disparo (avance, largo perforado, tacos, fallados, sobreexcavación, barrenos, kg) ya está en el registro.
- Para exportar solo datos autorizados, de forma anónima (solo lectura):

```sql
select md5(d.mina_id::text) as mina, d.data
from docs d
join docs c on c.mina_id = d.mina_id and c.coll = 'ciencia' and c.id = 'consentimiento'
where d.coll = 'disparos'
  and (c.data->>'acepta')::boolean
  and d.data ? 'sci';
```

- No exportar nombres de mina, frentes ni notas libres. Si una mina retira la autorización, sus disparos salen de la consulta.

## Contraste con túneles publicados (23-12-2026)

Verma et al. (JRMTT 22(1), 2016) y Maheshwari et al. (IGS, 2017) dan rangos medidos de carga específica en tres túneles de menos de 40 m² y barrenos de más de 3 m. No publican la RCS ni los datos por disparo, así que esto prueba el orden de magnitud, no los exponentes.

| Túnel | Q | Carga medida (kg/m³) | Motor con v2 (kg/m³) |
|---|---|---|---|
| Esquisto de cuarzo y biotita | 2,7–10,7 | 1,6–2,6 | 1,55–2,54 |
| Cuarcita | 6,8–17,8 | 1,6–3,3 | 1,56–2,54 |
| Gneis | 3,6–4,33 | 1,4–2,9 | 1,53–2,15 |

Supuestos del motor: sección cuadrada de 5 y 6 m, RCS de 50 a 150 MPa, emulsión o dinamita encartuchada, Ø45 mm.

**La constante sigue sin validarse con datos de campo.** Hacen falta disparos con Q, RCS, kilos, metros perforados, avance y sección del mismo frente.
