# Recorte de three.js

`app/vendor/three-0.188.0.recorte.min.js` trae solo las clases listadas en `entrada.js`. Para rehacerlo:

```
npm i three@0.188.0 esbuild
npx esbuild entrada.js --bundle --minify --format=iife --global-name=THREE --outfile=three.js
```

Se agrega a mano la primera línea con la licencia MIT. Se carga solo cuando una pantalla muestra un modelo 3D (`app/motor3d.js`).
