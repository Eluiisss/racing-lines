# Despliegue en Cloudflare

La web se publica como ficheros estáticos en Cloudflare Workers (plan gratuito). La configuración está en `wrangler.jsonc`.

## Primera vez

1. `npm install`
2. `npx wrangler login` y autoriza Wrangler con tu cuenta de Cloudflare en el navegador.
3. `npm run deploy`. Al terminar muestra la URL pública `https://racing-lines.<subdominio>.workers.dev`.

## Cada nueva versión

1. Opcional: `npm run cf:preview` para revisarla en local con las mismas rutas y cabeceras que en producción.
2. `npm run deploy`.

## Opcional

- **Dominio propio:** Workers & Pages → racing-lines → Settings → Domains & Routes.
- **Despliegue en cada push:** Settings → Builds, conecta el repositorio de GitHub. Build command `npm run build`, deploy command `npx wrangler deploy` y variable `NODE_VERSION` con `22.23.4` o superior.

## A tener en cuenta

- Máximo 25 MiB por fichero y 20.000 ficheros por despliegue.
- `public/videos/` (reels de Instagram) no se sube. Lo excluye `public/.assetsignore`.
