# AdoptaUnAmigo

Plataforma para conectar personas adoptantes con refugios, hogares temporales y
personas que ofrecen mascotas en adopción.
Este repositorio es independiente y contiene un frontend Angular, una API Django
REST Framework y una base de datos PostgreSQL con PostGIS.

## Requisitos

- Docker Desktop con Docker Compose
- Node.js 20.19 o superior para trabajar en el frontend fuera de Docker
- Python 3.12+ si se desea ejecutar el backend fuera de Docker

## Inicio rápido

```powershell
Copy-Item .env.example .env
docker compose up --build
```

La aplicación estará disponible en <http://localhost:8080>; la API en
<http://localhost:8080/api/v1/> y el panel de administración Django en
<http://localhost:8080/admin/>.
SeaweedFS ofrece la API compatible con S3 para almacenar las fotografías; su
puerto solo está disponible dentro de la red de Docker y las imágenes públicas
se sirven mediante el proxy de la aplicación.

En la primera ejecución, cree un administrador con:

```powershell
docker compose exec api python manage.py createsuperuser
```

El mapa usa Leaflet y CARTO Voyager cuando se configura una clave. Para obtener
una clave gratuita para uso no comercial, visita
<https://carto.com/basemaps/> y agrega `CARTO_API_KEY=tu-clave` a `.env`.
Restringe la clave al dominio local en CARTO. Sin clave, el mapa conserva
OpenStreetMap como alternativa. La ubicación GPS del visitante solo se solicita
tras aceptar el consentimiento explícito; se puede explorar el radar sin
compartir ubicación.

## Estructura

- `frontend/`: SPA Angular con radar, filtros y acceso.
- `backend/`: API Django REST, autenticación JWT y modelos GeoDjango.
- `infra/nginx/`: proxy inverso de desarrollo.
- `docker-compose.yml`: API, frontend, PostGIS, almacenamiento S3 y Nginx.

## Seguridad y privacidad

- Las contraseñas se guardan mediante los hashers de Django (PBKDF2 por defecto).
- La API nunca serializa las coordenadas privadas de quien publica. El radar solo
  expone polígonos públicos aproximados de 500 m.
- Cada publicación pertenece a su cuenta creadora; las personas adoptantes
  pueden publicar y gestionar solicitudes sin mostrar su identidad en el radar.
- Los secretos y credenciales locales se configuran mediante `.env` y no se
  deben subir al repositorio.
- El almacenamiento S3 de Compose es solo para desarrollo: no aplica
  autenticación S3 y solo debe ser accesible dentro de la red de Docker. Las
  credenciales `.env` configuran al cliente, no protegen el servidor.
- El proxy incluido es para desarrollo local. Antes de publicar el servicio se
  deben configurar autenticación S3, TLS, dominios, almacenamiento privado,
  copias de seguridad, limitación de solicitudes y una clave secreta fuerte.

## Desarrollo local sin Docker

El frontend puede iniciarse con `cd frontend`, `npm install` y `npm start`.
El backend requiere Python, PostgreSQL con PostGIS y las bibliotecas nativas de
GeoDjango configuradas para el sistema operativo. Docker Compose es la ruta
recomendada para el equipo.
