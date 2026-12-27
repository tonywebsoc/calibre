# Catálogo web estático de Calibre

Genera y publica una página web estática de solo consulta (sin archivos `.epub`/`.pdf`, sin rutas locales y sin servidor 24/7) a partir de tu biblioteca local de Calibre.

- **Catálogo online:** https://tonywebsoc.github.io/calibre/
- **Repositorio de publicación:** https://github.com/tonywebsoc/calibre

## Qué incluye
- **Búsqueda instantánea** (sin distinguir tildes ni mayúsculas) por título, autor, serie, etiqueta, editorial, ISBN o sinopsis.
- **Filtros combinables** por etiqueta, idioma, serie y editorial, con conteo de libros.
- **Ordenación** por fecha de añadido, título, autor, año de publicación, valoración y serie.
- **Vista en cuadrícula (portadas) o lista compacta**, además de **modo claro/oscuro**.
- **Ficha de detalle** con navegación por teclado (`Esc`, `←`, `→`), sinopsis sanitizada, botón para copiar ISBN y enlaces rápidos a Open Library y Goodreads.
- **Seguro para tu biblioteca:** lee una copia temporal de `metadata.db` (nunca modifica la original) y funciona incluso con Calibre abierto.
- **Funciona en local y en la web:** además de `dist/data/books.json`, genera `dist/data/books.js` para poder abrir `dist/index.html` con doble clic.

## Estructura del proyecto
- `config.json` — Configuración local (ruta de la biblioteca, título, subtítulo, calidad/tamaño de portadas y datos del repositorio de GitHub). **No se sube al repositorio público.**
- `build_catalog.py` — Extrae los metadatos desde `metadata.db` y optimiza las portadas a WebP usando el Pillow incluido en `calibre-debug.exe` (sin instalar dependencias extra).
- `site/` — Plantilla web fuente (`index.html`, `styles.css`, `app.js`).
- `dist/` — Resultado generado listo para publicar (`index.html`, `styles.css`, `app.js`, `data/`, `covers/`).
- `publish_to_github.ps1` — Sincroniza **únicamente** los archivos generados de `dist/` con la raíz de `tonywebsoc/calibre` mediante `.deploy_repo/`, conservando `.git/` y `.github/workflows/static.yml` y eliminando portadas de libros borrados en Calibre.
- `.deploy_repo/` — Clon local de `tonywebsoc/calibre` usado exclusivamente para la publicación automática (ignorado en `.gitignore`).
- `actualizar_catalogo.bat` — Lanzador en 1 clic: regenera `dist/` y ejecuta `publish_to_github.ps1`.

## Cómo actualizar el catálogo online
Cada vez que añadas, edites o elimines libros en Calibre, haz doble clic en:
```text
actualizar_catalogo.bat
```
El proceso hace dos pasos:
1. **Regenera `dist/`** leyendo la copia temporal de `metadata.db` y optimizando portadas a WebP.
2. **Publica los cambios en GitHub** desde `.deploy_repo/` (si detecta cambios reales, crea el commit `Actualizar catalogo (YYYY-MM-DD HH:MM)` y ejecuta `git push`).

La primera vez que haya cambios para subir, Windows abrirá una ventana de inicio de sesión de GitHub (Git Credential Manager); después queda guardado para las siguientes ejecuciones. Tras el `push`, GitHub Actions tarda unos 30–60 segundos en actualizar https://tonywebsoc.github.io/calibre/.

### Comandos manuales opcionales
Regenerar solo en local:
```powershell
& "C:\Program Files\Calibre2\calibre-debug.exe" build_catalog.py
```
Simular la publicación sin hacer commit ni push:
```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File publish_to_github.ps1 -DryRun
```

## Cómo está configurado GitHub Pages
- El repositorio público `tonywebsoc/calibre` contiene en su raíz únicamente el contenido de `dist/` (`index.html`, `styles.css`, `app.js`, `data/`, `covers/`).
- En **Settings → Pages → Source** está activado **GitHub Actions**.
- El workflow `.github/workflows/static.yml` del repositorio despliega la raíz (`path: '.'`) directamente a GitHub Pages cada vez que se hace `push` a `main`.

> **Privacidad:** `config.json` (que contiene la ruta local `C:\Users\...`) permanece solo en tu ordenador. El catálogo publicado contiene únicamente metadatos, sinopsis y portadas optimizadas.

## Notas y recuperación
- Si en algún momento quieres re-vincular `.deploy_repo/` desde cero, borra la carpeta `.deploy_repo/` y vuelve a ejecutar `actualizar_catalogo.bat`: se clonará de nuevo automáticamente.
- El catálogo también puede subirse manualmente a **Cloudflare Pages** (*Upload assets* con la carpeta `dist/`) o **Netlify Drop** (https://app.netlify.com/drop) arrastrando `dist/`.
