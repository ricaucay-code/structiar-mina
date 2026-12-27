# Structiar Mina

Plataforma para pequeña y mediana minería subterránea: planificación, gestión y trazabilidad, perforación y voladura (Per&Vol) y ventilación (beta).

## Qué hay en cada carpeta

| Carpeta | Contenido |
| --- | --- |
| `/` | Página de venta |
| `app/` | Aplicación: Planificación y Gestión |
| `app/modulos/` | Un archivo por pantalla o tema de la aplicación |
| `app/pro/` | Per&Vol: diseño avanzado y motores de cálculo (`engine*.js`) |
| `app/vent/` | Ventilación: red, etapas, simulación y control diario |
| `admin/` | Panel de administración |
| `herramientas/` | Verificación de los cálculos, revisión del código y sello de versiones |
| `pruebas/` | Pruebas de pantalla en ordenador, tableta y teléfono |
| `supabase/` | Cambios de la base de datos y funciones |

No hay paso de compilación: el navegador carga los archivos tal como están aquí.

## Cómo se reparten los archivos de `app/modulos/`

Se cargan en el orden de `app/index.html`. Cada uno guarda lo suyo en privado y comparte lo necesario en el objeto `MINA`:

- al principio toma lo que usa de los archivos anteriores (`var esc = MINA.esc`);
- al final ofrece lo que usan otros (`Object.assign(MINA, {…})`);
- los datos que cambian mientras la app funciona se leen siempre como `MINA.nombre`.

## Antes de publicar

```
npm install
npm run formato      # da formato al código
npm run versiones    # actualiza ?v= y la lista de archivos para trabajar sin señal
npm run comprobar    # formato, código, cálculos y pantallas
```

GitHub repite las mismas comprobaciones en cada cambio (`.github/workflows/comprobar.yml`).
