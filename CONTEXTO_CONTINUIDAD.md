# Contexto de continuidad: AdoptaUnAmigo

## Objetivo del proyecto

Aplicación académica independiente para conectar personas adoptantes,
refugios y personas que dan mascotas en adopción. El proyecto debe quedar
funcional de punta a punta con Angular en el frontend y Django REST Framework
en el backend, junto con persistencia geoespacial. Mantener el alcance y las
decisiones acordadas; no mezclar este trabajo con otros proyectos.

La apariencia debe seguir el mockup compartido por el usuario, no el mockup
original del informe. La prioridad es entregar un proyecto completo y coherente
con los requisitos académicos, incluyendo base de datos, API y ejecución local.

## Arquitectura actual

- `frontend/`: SPA Angular 20, Leaflet, formularios, radar y filtros.
- `backend/`: Django REST Framework, autenticación JWT y GeoDjango.
- Base de datos: PostgreSQL con PostGIS mediante Docker Compose.
- Fotos: SeaweedFS con API compatible con S3 en la red local de Compose.
- `infra/nginx/`: proxy inverso local; entrada de la app en
  `http://localhost:8080`.
- `docker-compose.yml`: servicios `db`, `storage`, `storage-init`, `api`,
  `frontend` y `nginx`.

El README raíz contiene los pasos de instalación y ejecución. El flujo
recomendado es Docker Desktop y `docker compose up --build`; no leer ni copiar
el `.env` en mensajes, documentación, commits o herramientas externas.

## Decisiones de producto y UX que se deben preservar

- El mapa usa Leaflet y CARTO Voyager si `CARTO_API_KEY` está configurada;
  OpenStreetMap queda como alternativa si no lo está. No migrar a Google Maps
  sin una solicitud explícita: se eligió CARTO para evitar depender de
  facturación de Google.
- La clave CARTO es pública en el cliente, se guarda solo en `.env` local y se
  genera `frontend/public/runtime-config.js` durante `prestart`/`prebuild`.
  Ese archivo generado está ignorado por Git. No pedir que peguen la clave en
  el chat.
- La ubicación del usuario solo se solicita con consentimiento. El usuario
  puede explorar sin compartir GPS.
- Para publicar una mascota se permite usar ubicación actual o colocar el pin
  manualmente en el mapa. No pedir coordenadas crudas a personas usuarias.
- Proteger la ubicación de quien publica: la API no debe revelar sus
  coordenadas exactas; el radar muestra áreas aproximadas. El agrupamiento de
  varias mascotas de un mismo refugio usa un identificador HMAC derivado de
  ubicación redondeada, no coordenadas públicas.
- Iconos del mapa: perro para perros, gato para gatos y combinación perro/gato
  para conejo u otras especies. Publicaciones del mismo refugio y ubicación se
  agrupan en una casita con lista de mascotas.
- Adoptantes también pueden publicar mascotas en adopción.
- Mantener mejoras de formularios existentes: validaciones visibles encima del
  botón de crear cuenta, campos ordenados verticalmente y medidor de seguridad
  debajo de la contraseña. En publicaciones: nombre alfanumérico de hasta 15
  caracteres, edad en meses de hasta 3 dígitos y selector de especie
  perro/gato/conejo/otros.

## Estado conocido

- La configuración CARTO se agregó a `.env.example`, Compose, README y al
  runtime del frontend.
- En la sesión anterior se configuró la clave local sin mostrarla y se validó
  una tesela CARTO con HTTP 200. No incluir ni reconstruir esa clave en este
  documento.
- Migración `backend/pets/migrations/0004_pet_location_group.py` añadida para
  la agrupación privada por ubicación.
- Verificaciones previas: build Angular exitoso, 11 pruebas frontend
  exitosas, 8 pruebas Django exitosas y migraciones sin pendientes. El build y
  las 11 pruebas frontend también se volvieron a ejecutar tras el cambio de
  runtime CARTO.
- En la última revisión, Docker se encontraba detenido; se inició y la SPA
  respondió HTTP 200 en `http://localhost:8080`.
- No se ha hecho una verificación completa del proyecto para este envío; antes
  de nuevas entregas repetir las pruebas pertinentes, especialmente backend si
  se modifica.

## Git y entrega

- Estado al preparar este contexto: rama local `master`, sin commits y sin
  remoto configurado.
- El usuario pidió subir el trabajo a su repositorio, pero aún no se conoce su
  URL. Antes de hacer push, pedir la URL (HTTPS o SSH), configurar `origin`,
  revisar el staging y confirmar que solo se incluyan archivos del proyecto.
- `.env` debe permanecer sin seguimiento; `.gitignore` lo excluye. No usar
  `git add -f` para secretos. No incluir `frontend/public/runtime-config.js`,
  `node_modules`, `dist`, `.angular` ni entornos virtuales.
- Configuración Git local detectada para crear commits: nombre `scott` y
  correo `daniel.scott.aguilar.aguirre@gmail.com`. No cambiarla sin consultar.
- Si se crea un commit, añadir el trailer:
  `Co-authored-by: Copilot <223556219+Copilot@users.noreply.github.com>`

## Guía para la siguiente IA

1. Leer este documento y `README.md`; inspeccionar el código real antes de
   modificarlo. No asumir que el resumen reemplaza al código.
2. Continuar en la carpeta actual y preservar los cambios del usuario. Hacer
   cambios acotados, validar con los comandos existentes y no arreglar asuntos
   ajenos al pedido.
3. Mantener la privacidad de ubicaciones y credenciales como requisitos
   esenciales, no como detalles opcionales.
4. No iniciar sesión en servicios externos, publicar datos ni cambiar el
   remoto sin instrucciones claras. Para completar el push pendiente, obtener
   primero la URL del repositorio del usuario y revisar el contenido a subir.
