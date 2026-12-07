# Aplicación web Angular

SPA de AdoptaUnAmigo: radar Leaflet, filtros, acceso, publicación de mascotas y
gestión de postulaciones. Requiere Node.js 20.19 o superior.

Desde esta carpeta:

```powershell
npm install
npm start
```

La aplicación inicia en <http://localhost:4200>. El proxy local reenvía `/api`
y `/media` a Django en `http://localhost:8000`; para un entorno completo con
PostGIS y almacenamiento compatible con S3, inicia los servicios desde la raíz
con `docker compose up --build` y usa <http://localhost:8080>.

Validaciones del frontend:

```powershell
npm run build
npm test -- --watch=false
```

Las pruebas usan Karma y requieren Chrome o Edge instalado.
