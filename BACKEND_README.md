# Abharan Catalogue Backend

This project now includes a Node.js backend that serves the existing frontend and stores catalogue data in `data/catalogue.json`.

## Run locally

```bash
npm start
```

Open:

```text
http://localhost:3001
```

## Admin password

Default admin password:

```text
Swasthik@Abj
```

For production, set it through an environment variable:

```bash
ADMIN_PASSWORD="your-secure-password" npm start
```

## API summary

- `GET /api/health`
- `POST /api/auth/admin`
- `GET /api/categories`
- `PUT /api/categories/:id`
- `DELETE /api/categories/:id`
- `GET /api/categories/:categoryId/subcategories`
- `PUT /api/categories/:categoryId/subcategories`
- `DELETE /api/categories/:categoryId/subcategories`
- `GET /api/images?category=:categoryId`
- `POST /api/images`
- `PATCH /api/images/:id`
- `DELETE /api/images/:id`
- `GET /api/metadata`
- `GET /api/metadata/:tagNumber`
- `PUT /api/metadata/:tagNumber`
- `POST /api/metadata/bulk`

Admin write requests require the `x-admin-password` header. The frontend sends it automatically after admin login.

## Notes

- No external backend packages are required. `server.js` uses Node's built-in HTTP and filesystem modules.
- Uploaded images are currently stored as base64 strings in `data/catalogue.json`, matching the existing frontend image flow.
- This is deployable on any Node.js host. For heavy production usage, move images to object storage and replace the JSON file datastore with PostgreSQL or MongoDB.
