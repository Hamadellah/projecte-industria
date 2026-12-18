# INDUSTRIA — Front-end cinématique

React + Vite, Three.js (machine de forage procédurale), GSAP ScrollTrigger, React Router, Lucide.
Tailwind CSS est chargé par CDN dans `index.html` (aucune configuration PostCSS).

## Lancer
    npm install
    npm run dev       # http://localhost:5173
    npm run build     # production -> dist/
    npm run preview

## Notes
- Machine 3D générée par code (`src/3d/drillScene.js`) : aucun modèle externe, donc aucune licence tierce.
- Produits, prix, stocks : données de démonstration (`src/data/products.js`). Aucun backend.
- Les visuels produits sont des illustrations techniques générées (aucune photo n'est fournie).
- Connexion internet requise pour Tailwind (CDN) et les polices Google Fonts.

## Séquence d'images du hero (scroll cinématique)
Tout est piloté par `src/data/heroSequence.js` (nombre d'images, préfixe, padding, formats, longueur de scroll, zoom, lissage).
Les images sont dans `public/hero/<variante>/frame-0001.webp …` :
- `xl` 2560x1440 (écrans > 1920 px réels), `hd` 1920x1080, `mobile` 810x1440 (portrait).
- Seules les images proches de la position de scroll sont gardées en mémoire (fenêtre par variante) ; le reste est chargé à la demande.

Remplacer par de vraies images haute résolution :
1. Rendre une vidéo 4K, puis : `ffmpeg -i video.mp4 -vf fps=24 -c:v libwebp -q:v 85 public/hero/xl/frame-%04d.webp`
2. Mettre `frameCount` (et `variants.xl.width/height`) à jour dans `heroSequence.js`.
3. `node scripts/build-hero-frames.mjs` génère `hd` et `mobile` (ffmpeg requis ; options `--ext jpg`, `--q`, `--focal`).
4. AVIF/JPG : générer les fichiers avec la même numérotation et placer le format préféré en premier dans `formats` (repli automatique sur le suivant).

## Production (Vercel + backend Laravel)
Vercel (Project > Settings > Environment Variables, puis redéployer) :
- `VITE_API_URL=https://<votre-backend>/api` (https obligatoire). Les valeurs pointant vers l'ancien domaine `*.ethiodeploy.app` sont ignorées (domaine mort) : le défaut `https://projecte-industria.ethiodeploy.xyz/api` est utilisé.
- optionnel : `VITE_STORAGE_URL=https://<votre-backend>` si les fichiers sont servis depuis une autre origine

Backend `.env` : `APP_ENV=production`, `APP_URL=https://<votre-backend>`, `FILESYSTEM_DISK=public`.
Commandes sur l'hébergeur : `php artisan storage:link` (ou rien : la route `/storage/{path}` sert les fichiers si le lien manque), puis `php artisan config:clear && php artisan route:clear && php artisan optimize:clear`.
Les images envoyées sont écrites dans `backend/storage/app/public` : ce dossier doit être persistant (volume) sinon elles disparaissent à chaque redéploiement. Les images du seeder ne sont pas versionnées : réuploadez-les depuis l'admin. Attention à la casse des noms de fichiers sous Linux.

### Images en production : diagnostic
- Les images du dossier `backend/database/seed-images/` (versionné) sont recopiées vers `storage/app/public` à chaque `php artisan db:seed --force`.
- `GET https://<backend>/api/health/images` ou `php artisan images:check [--sync]` liste les images référencées en base mais absentes du disque (`missing`), l'APP_URL et la présence de `public/storage`.
- Pour qu'un fichier existe en production : ajoutez-le (même chemin que celui en base, ex. `categories/xxx.jpg`) dans `backend/database/seed-images/`, commitez, redéployez.
