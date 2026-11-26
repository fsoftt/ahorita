# Ahorita · Hábitos

Un habit tracker simple, instalable y sin servidor.

- Marca tus hábitos de cada día con un toque.
- Rachas, mejor racha, % de los últimos 30 días y mapa de 16 semanas por hábito.
- Días de la semana configurables por hábito.
- Funciona sin conexión y se instala como app (PWA).
- Tus datos viven solo en tu dispositivo (`localStorage`); puedes exportarlos e importarlos como JSON.
- Tema claro y oscuro automático.

## Desarrollo

No hay build ni dependencias: es HTML, CSS y JavaScript plano.

```sh
python3 -m http.server 8000
# abre http://localhost:8000
```

Al cambiar cualquier archivo de la app, sube la versión de `CACHE` en `sw.js` para que los clientes instalados se actualicen.

## Despliegue

Cada push a `main` publica el sitio con GitHub Pages (`.github/workflows/pages.yml`).
Solo hay que activarlo una vez: **Settings → Pages → Source: GitHub Actions**.
