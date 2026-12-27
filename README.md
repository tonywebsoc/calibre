# Catálogo web estático de Calibre

Genera una página web estática (solo consulta: sin archivos `.epub`/`.pdf`, sin rutas locales y sin servidor 24/7) a partir de tu biblioteca local de Calibre.

## Qué incluye
- **Búsqueda instantánea** (sin distinguir tildes ni mayúsculas) por título, autor, serie, etiqueta, editorial, ISBN o sinopsis.
- **Filtros combinables** por etiqueta, idioma, serie y editorial, con conteo de libros.
- **Ordenación** por fecha de añadido, título, autor, año de publicación, valoración y serie.
- **Vista en cuadrícula (portadas) o lista compacta**, además de **modo claro/oscuro**.
- **Ficha de detalle** con navegación por teclado (`Esc`, `←`, `→`), sinopsis sanitizada, botón para copiar ISBN y enlaces rápidos a Open Library y Goodreads.
- **Seguro para tu biblioteca:** lee una copia temporal de `metadata.db` (nunca modifica la original) y funciona incluso con Calibre abierto.
- **Funciona en local y en la web:** además de `dist/data/books.json`, genera `dist/data/books.js` para que puedas abrir `dist/index.html` con doble clic.

## Estructura
- `config.json` — Ruta a tu biblioteca, título, subtítulo y calidad/tamaño de portadas.
- `build_catalog.py` — Script que extrae metadatos y optimiza portadas a WebP (usando Pillow incluido en Calibre, sin instalar nada).
- `site/` — Plantilla web (`index.html`, `styles.css`, `app.js`).
- `actualizar_catalogo.bat` — Doble clic para regenerar `dist/` (y si configuras un repositorio Git, también hace `commit` y `push`).
- `dist/` — Carpeta final lista para publicar en internet tal cual.

## Cómo actualizar el catálogo
Cada vez que añadas o edites libros en Calibre, haz doble clic en:
```
actualizar_catalogo.bat
```
O desde PowerShell:
```powershell
& "C:\Program Files\Calibre2\calibre-debug.exe" build_catalog.py
```

## Cómo publicarlo gratis en internet

### Opción A — Cloudflare Pages (la más rápida, sin usar Git)
1. Crea una cuenta gratuita en https://dash.cloudflare.com
2. Ve a **Workers & Pages → Create → Pages → Upload assets**.
3. Arrastra la carpeta `dist/` y pulsa **Deploy**.
4. Obtendrás una URL `https://tu-catalogo.pages.dev` accesible desde cualquier móvil o ordenador.

### Opción B — Netlify Drop (igual de rápido)
1. Entra en https://app.netlify.com/drop
2. Arrastra la carpeta `dist/`.
3. Te dará una URL pública al instante; puedes actualizarla arrastrando de nuevo `dist/` cuando quieras.

### Opción C — GitHub Pages (actualización automática en 1 clic)
1. Crea un repositorio nuevo en GitHub (por ejemplo `mi-biblioteca`).
2. Inicializa Git en esta carpeta y sube los archivos:
   ```powershell
   git init
   git add .
   git commit -m "Primera version del catalogo"
   git branch -M main
   git remote add origin https://github.com/TU_USUARIO/mi-biblioteca.git
   git push -u origin main
   ```
3. En GitHub, ve a **Settings → Pages → Source: GitHub Actions**. El repositorio ya incluye `.github/workflows/pages.yml`, que publicará automáticamente la carpeta `dist/`.
4. A partir de ahí, cada vez que ejecutes `actualizar_catalogo.bat`, regenerará `dist/` y subirá automáticamente los cambios.

> **Nota de privacidad:** Si solo quieres el catálogo en un enlace privado o protegido con contraseña, Cloudflare Pages permite añadir **Cloudflare Access** (gratis hasta 50 usuarios) o Netlify ofrece protección con contraseña en planes de pago.
