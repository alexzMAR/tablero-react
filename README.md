# Tablero

Gestor de tareas Kanban responsive hecho con React, TypeScript, Vite, Node.js, Express y PostgreSQL. Incluye registro e inicio de sesión con contraseñas hash y un tablero independiente por usuario.

## Requisitos

- Node.js 20.19 o posterior (o 22.12+)
- PostgreSQL 13 o posterior

## Configuración local

1. Instala dependencias:

   ```bash
   npm install
   ```

2. Copia `.env.example` como `.env` y configura `DATABASE_URL` y un `JWT_SECRET` aleatorio de al menos 32 caracteres. No subas `.env` al repositorio.
3. Crea la base de datos `tablero` en PostgreSQL y aplica el esquema:

   ```bash
   npm run db:setup
   ```

4. En una terminal, inicia la API:

   ```bash
   npm run start:api
   ```

5. En otra terminal, inicia Vite:

   ```bash
   npm run dev
   ```

   Abre la URL que imprime Vite (por defecto `http://localhost:5173`). La API expone `http://localhost:3001/api/health`.

## Validación

```bash
npm test       # pruebas unitarias del reducer
npm run build  # comprobación de TypeScript + build de producción
```

## API

- `POST /api/auth/register` y `POST /api/auth/login` entregan un JWT.
- `GET /api/board` devuelve el tablero del usuario autenticado.
- `PUT /api/board` valida y guarda el tablero en una transacción PostgreSQL.
- Las tablas `users`, `boards` y `tasks` se crean con `npm run db:setup`.

En despliegue configura `DATABASE_URL`, `JWT_SECRET`, `CLIENT_ORIGIN` y `VITE_API_URL`. `CLIENT_ORIGIN` debe ser el origen público del frontend y `VITE_API_URL` el de la API. Cambiar variables `VITE_*` requiere reconstruir el frontend.

## Estructura principal

```
src/
  api.ts                    cliente HTTP autenticado
  store/boardReducer.ts     estado puro del tablero
  store/boardReducer.test.ts pruebas del reducer con Vitest
  components/AuthForm.tsx   registro e inicio de sesión
  components/Board.tsx      arrastre y columnas Kanban
server/
  index.js                  API Express y autenticación
  schema.sql                esquema PostgreSQL
  migrate.js                configuración inicial de la base de datos
```
