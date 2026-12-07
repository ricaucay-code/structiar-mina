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
