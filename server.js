import http from 'http';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

import multer from 'multer';
import dotenv from 'dotenv';
import { storage } from './config/cloudinary.js';

dotenv.config();

const upload = multer({ storage });

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DEFAULT_PORT = Number(process.env.PORT || 3001);
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'Swasthik@Abj';
const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, 'data');
const DB_PATH = process.env.DB_PATH || path.join(DATA_DIR, 'catalogue.json');

fs.mkdirSync(DATA_DIR, { recursive: true });

const defaultState = () => ({
  categories: [
    { id: 'gold-rings', name: 'Gold Rings', description: 'Exquisite collection of gold rings featuring traditional and contemporary designs', image: 'https://images.pexels.com/photos/1191531/pexels-photo-1191531.jpeg?auto=compress&cs=tinysrgb&w=400', timestamp: Date.now() - 5000 },
    { id: 'diamond-necklaces', name: 'Diamond Necklaces', description: 'Stunning diamond necklaces that add elegance to any occasion', image: 'https://images.pexels.com/photos/1454171/pexels-photo-1454171.jpeg?auto=compress&cs=tinysrgb&w=400', timestamp: Date.now() - 4000 },
    { id: 'pearl-jewelry', name: 'Pearl Jewelry', description: 'Classic pearl jewelry pieces that embody refined sophistication', image: 'https://images.pexels.com/photos/1454172/pexels-photo-1454172.jpeg?auto=compress&cs=tinysrgb&w=400', timestamp: Date.now() - 3000 },
    { id: 'silver-bracelets', name: 'Silver Bracelets', description: 'Handcrafted silver bracelets with intricate designs and patterns', image: 'https://images.pexels.com/photos/1454173/pexels-photo-1454173.jpeg?auto=compress&cs=tinysrgb&w=400', timestamp: Date.now() - 2000 },
    { id: 'gemstone-earrings', name: 'Gemstone Earrings', description: 'Colorful gemstone earrings featuring precious and semi-precious stones', image: 'https://images.pexels.com/photos/1454174/pexels-photo-1454174.jpeg?auto=compress&cs=tinysrgb&w=400', timestamp: Date.now() - 1000 }
  ],
  subcategories: [],
  images: [],
  productMetadata: []
});

function loadState() {
  if (!fs.existsSync(DB_PATH)) {
    const state = defaultState();
    saveState(state);
    return state;
  }
  return { ...defaultState(), ...JSON.parse(fs.readFileSync(DB_PATH, 'utf8')) };
}

function saveState(state) {
  fs.writeFileSync(DB_PATH, JSON.stringify(state, null, 2));
}

let state = loadState();

function now() { return Date.now(); }
function makeId() { return `${Date.now()}-${Math.random().toString(16).slice(2)}`; }
function normalizeTagNumber(value) { return value ? String(value).trim().toUpperCase() : ''; }
function normalizeSubcategoryName(value) { return String(value || '').trim().toLowerCase(); }

function sendJson(res, status, payload) {
  const body = payload === undefined || payload === null ? '' : JSON.stringify(payload);
  const headers = {
    'Content-Type': 'application/json',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Content-Type, x-admin-password',
    'Access-Control-Allow-Methods': 'GET,POST,PUT,PATCH,DELETE,OPTIONS'
  };

  if (status === 204) {
    res.writeHead(status, headers);
    res.end();
    return;
  }

  res.writeHead(status, headers);
  res.end(body);
}

function sendError(res, status, message) {
  sendJson(res, status, { error: message });
}

function isAdmin(req) {
  return req.headers['x-admin-password'] === ADMIN_PASSWORD;
}

function requireAdmin(req, res) {
  if (!isAdmin(req)) {
    sendError(res, 401, 'Unauthorized');
    return false;
  }
  return true;
}

async function readBody(req) {
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  if (!chunks.length) return {};
  return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}

function sortByTimestampAsc(rows) {
  return [...rows].sort((a, b) => (a.timestamp || 0) - (b.timestamp || 0));
}

function sortByTimestampDesc(rows) {
  return [...rows].sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
}

function routePattern(pathname, pattern) {
  const a = pathname.split('/').filter(Boolean);
  const b = pattern.split('/').filter(Boolean);
  if (a.length !== b.length) return null;

  const params = {};
  for (let i = 0; i < b.length; i++) {
    if (b[i].startsWith(':')) params[b[i].slice(1)] = decodeURIComponent(a[i]);
    else if (a[i] !== b[i]) return null;
  }
  return params;
}

function contentType(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  return ({
    '.html': 'text/html; charset=utf-8',
    '.js': 'text/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.json': 'application/json',
    '.webp': 'image/webp',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.svg': 'image/svg+xml',
    '.ico': 'image/x-icon'
  })[ext] || 'application/octet-stream';
}

function serveStatic(req, res, pathname) {
  const safePath = path.normalize(pathname === '/' ? '/index.html' : pathname).replace(/^([.][.][\/])+/, '');
  const filePath = path.join(__dirname, safePath);

  if (!filePath.startsWith(__dirname) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    res.writeHead(404, { 'Content-Type': 'text/plain' });
    res.end('Not found');
    return;
  }

  res.writeHead(200, { 'Content-Type': contentType(filePath) });
  fs.createReadStream(filePath).pipe(res);
}

async function handleApi(req, res, url) {
  const { pathname, searchParams } = url;
  const method = req.method;

  if (method === 'OPTIONS') return sendJson(res, 204, null);

  try {
    if (method === 'GET' && pathname === '/api/health') {
      return sendJson(res, 200, { status: 'ok' });
    }

    if (method === 'POST' && pathname === '/api/upload') {
      if (!requireAdmin(req, res)) return;

      upload.single('image')(req, res, function (error) {
        if (error) {
          return sendError(res, 500, error.message || 'Upload failed');
        }

        if (!req.file) {
          return sendError(res, 400, 'No image uploaded');
        }

        const file = req.file;
        const url = file.path || file.secure_url || file.url || '';
        return sendJson(res, 200, {
          url,
          filename: file.filename || file.originalname || '',
          size: file.size || 0,
          type: file.mimetype || file.contentType || ''
        });
      });

      return;
    }

    if (method === 'POST' && pathname === '/api/auth/admin') {
      const body = await readBody(req);
      return sendJson(res, 200, { authenticated: body.password === ADMIN_PASSWORD });
    }

    if (method === 'GET' && pathname === '/api/categories') {
      return sendJson(res, 200, sortByTimestampAsc(state.categories));
    }

    let params = routePattern(pathname, '/api/categories/:id');

    if (params && method === 'PUT') {
      if (!requireAdmin(req, res)) return;
      const body = await readBody(req);
      const existing = state.categories.find((c) => c.id === params.id) || {};
      const record = {
        id: params.id,
        name: body.name || existing.name || '',
        description: body.description || existing.description || '',
        image: body.image || existing.image || '',
        timestamp: body.timestamp || existing.timestamp || now()
      };

      if (!record.name || !record.description) {
        return sendError(res, 400, 'name and description are required');
      }

      state.categories = state.categories.filter((c) => c.id !== params.id).concat(record);
      saveState(state);
      return sendJson(res, 200, record);
    }

    if (params && method === 'DELETE') {
      if (!requireAdmin(req, res)) return;
      state.categories = state.categories.filter((c) => c.id !== params.id);
      state.subcategories = state.subcategories.filter((s) => s.categoryId !== params.id);
      state.images = state.images.filter((i) => i.category !== params.id);
      saveState(state);
      return sendJson(res, 200, { deleted: true });
    }

    params = routePattern(pathname, '/api/categories/:categoryId/subcategories');

    if (params && method === 'GET') {
      return sendJson(
        res,
        200,
        state.subcategories
          .filter((s) => s.categoryId === params.categoryId)
          .sort((a, b) => (a.name || '').localeCompare(b.name || ''))
      );
    }

    if (params && method === 'PUT') {
      if (!requireAdmin(req, res)) return;
      const body = await readBody(req);
      const name = String(body.name || '').trim();

      if (!name) return sendError(res, 400, 'subcategory name is required');

      const normalizedName = normalizeSubcategoryName(name);
      const record = {
        id: `${params.categoryId}::${normalizedName}`,
        categoryId: params.categoryId,
        name,
        description: String(body.description || '').trim(),
        image: body.image || '',
        normalizedName,
        timestamp: now()
      };

      state.subcategories = state.subcategories.filter((s) => s.id !== record.id).concat(record);
      saveState(state);
      return sendJson(res, 200, record);
    }

    if (params && method === 'DELETE') {
      if (!requireAdmin(req, res)) return;
      state.subcategories = state.subcategories.filter((s) => s.categoryId !== params.categoryId);
      saveState(state);
      return sendJson(res, 200, { deleted: true });
    }

    params = routePattern(pathname, '/api/categories/:categoryId/image-count');

    if (params && method === 'GET') {
      return sendJson(res, 200, {
        count: state.images.filter((i) => i.category === params.categoryId).length
      });
    }

    if (pathname === '/api/images' && method === 'GET') {
      const category = searchParams.get('category');
      const rows = category ? state.images.filter((i) => i.category === category) : state.images;
      return sendJson(res, 200, sortByTimestampDesc(rows));
    }

    if (pathname === '/api/images' && method === 'POST') {
      if (!requireAdmin(req, res)) return;
      const body = await readBody(req);

      if (!body.data || !body.category) {
        return sendError(res, 400, 'image data and category are required');
      }

      const record = {
        tagNumber: '',
        title: '',
        description: '',
        price: '',
        goldType: '',
        weight: '',
        gst: '',
        subcategoryId: '',
        subcategoryName: '',
        thumbnail: '',
        size: 0,
        type: '',
        fileName: '',
        ...body,
        id: makeId(),
        timestamp: now()
      };

      state.images.push(record);
      saveState(state);
      return sendJson(res, 200, record);
    }

    params = routePattern(pathname, '/api/images/:id');

    if (params && method === 'PATCH') {
      if (!requireAdmin(req, res)) return;
      const body = await readBody(req);
      const existing = state.images.find((i) => String(i.id) === String(params.id));

      if (!existing) return sendError(res, 404, 'Image not found');

      const updated = { ...existing, ...body, id: existing.id };
      state.images = state.images.map((i) => String(i.id) === String(params.id) ? updated : i);
      saveState(state);
      return sendJson(res, 200, updated);
    }

    if (params && method === 'DELETE') {
      if (!requireAdmin(req, res)) return;
      state.images = state.images.filter((i) => String(i.id) !== String(params.id));
      saveState(state);
      return sendJson(res, 200, { deleted: true });
    }

    if (pathname === '/api/metadata' && method === 'GET') {
      return sendJson(
        res,
        200,
        [...state.productMetadata].sort((a, b) => (a.tagNumber || '').localeCompare(b.tagNumber || ''))
      );
    }

    params = routePattern(pathname, '/api/metadata/:tagNumber');

    if (params && method === 'GET') {
      return sendJson(
        res,
        200,
        state.productMetadata.find((m) => m.tagNumber === normalizeTagNumber(params.tagNumber)) || null
      );
    }

    if (params && method === 'PUT') {
      if (!requireAdmin(req, res)) return;
      const body = await readBody(req);
      const record = {
        tagNumber: normalizeTagNumber(params.tagNumber),
        title: body.title || body.itemTitle || '',
        description: body.description || body.itemDescription || '',
        price: body.price || '',
        goldType: body.goldType || body.gold || '',
        weight: body.weight || '',
        gst: body.gst || '',
        category: body.category || '',
        subCategory: body.subCategory || body.subcategory || '',
        timestamp: now()
      };

      if (!record.tagNumber) return sendError(res, 400, 'tagNumber is required');

      state.productMetadata = state.productMetadata.filter((m) => m.tagNumber !== record.tagNumber).concat(record);
      saveState(state);
      return sendJson(res, 200, record);
    }

    if (pathname === '/api/metadata/bulk' && method === 'POST') {
      if (!requireAdmin(req, res)) return;
      const body = await readBody(req);
      let imported = 0;
      let skipped = 0;

      for (const row of Array.isArray(body.rows) ? body.rows : []) {
        const tagNumber = normalizeTagNumber(row.tagNumber);

        if (!tagNumber) {
          skipped++;
          continue;
        }

        const record = {
          tagNumber,
          title: row.title || row.itemTitle || '',
          description: row.description || row.itemDescription || '',
          price: row.price || '',
          goldType: row.goldType || row.gold || '',
          weight: row.weight || '',
          gst: row.gst || '',
          category: row.category || '',
          subCategory: row.subCategory || row.subcategory || '',
          timestamp: now()
        };

        state.productMetadata = state.productMetadata.filter((m) => m.tagNumber !== tagNumber).concat(record);
        imported++;
      }

      saveState(state);
      return sendJson(res, 200, { imported, skipped });
    }

    return sendError(res, 404, 'API route not found');
  } catch (error) {
    return sendError(res, 500, error.message || 'Server error');
  }
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);

  if (url.pathname.startsWith('/api/')) {
    return handleApi(req, res, url);
  }

  return serveStatic(req, res, url.pathname);
});

let activePort = DEFAULT_PORT;
server.on('error', (error) => {
  if (error.code === 'EADDRINUSE') {
    activePort += 1;
    console.warn(`Port ${activePort - 1} is already in use. Trying port ${activePort}...`);
    server.listen(activePort);
    return;
  }

  console.error('Server error:', error);
  process.exit(1);
});

server.listen(activePort, () => {
  console.log(`Abharan catalogue server running at http://localhost:${activePort}`);
});