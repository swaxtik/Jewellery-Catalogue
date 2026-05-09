class DatabaseManager {
    constructor() {
        const currentOrigin = window.location.origin && window.location.origin !== 'null'
            ? window.location.origin
            : '';
        const backendOrigin = /^(https?:\/\/)(127\.0\.0\.1|localhost):3001$/.test(currentOrigin)
            ? currentOrigin
            : 'http://127.0.0.1:3001';
        this.apiBase = `${backendOrigin}/api`;
        this.ready = Promise.resolve();
    }

    async init() {
        return this.ready;
    }

    adminHeaders() {
        const password = localStorage.getItem('adminPassword') || '';
        return password ? { 'x-admin-password': password } : {};
    }

    async request(path, options = {}) {
        const response = await fetch(`${this.apiBase}${path}`, {
            ...options,
            headers: {
                'Content-Type': 'application/json',
                ...(options.admin ? this.adminHeaders() : {}),
                ...(options.headers || {})
            }
        });

        if (!response.ok) {
            let message = `Request failed (${response.status})`;
            try {
                const body = await response.json();
                message = body.error || message;
            } catch (_) {}
            throw new Error(message);
        }

        if (response.status === 204) return null;
        return response.json();
    }

    async uploadImageToCloudinary(file) {
        const formData = new FormData();
        formData.append('image', file);

        const response = await fetch(`${this.apiBase}/upload`, {
            method: 'POST',
            headers: {
                ...this.adminHeaders()
            },
            body: formData
        });

        if (!response.ok) {
            let message = `Cloudinary upload failed (${response.status})`;
            try {
                const body = await response.json();
                message = body.error || message;
            } catch (_) {}
            throw new Error(message);
        }

        const uploaded = await response.json();

        if (!uploaded.url) {
            throw new Error('Cloudinary did not return an image URL');
        }

        return uploaded;
    }

    normalizeSubcategoryName(name) {
        return String(name || '').trim().toLowerCase();
    }

    normalizeTagNumber(tagNumber) {
        if (!tagNumber) return '';
        return String(tagNumber).trim().toUpperCase();
    }

    async addCategory(categoryData) {
        const id = categoryData.id || Date.now().toString();
        return this.request(`/categories/${encodeURIComponent(id)}`, {
            method: 'PUT',
            admin: true,
            body: JSON.stringify({ ...categoryData, id })
        });
    }

    async getCategories() {
        return this.request('/categories');
    }

    async deleteCategory(id) {
        return this.request(`/categories/${encodeURIComponent(id)}`, {
            method: 'DELETE',
            admin: true
        });
    }

    async addSubcategory(categoryId, name) {
        return this.addSubcategoryWithDetails(categoryId, { name });
    }

    async addSubcategoryWithDetails(categoryId, subcategoryData) {
        return this.request(`/categories/${encodeURIComponent(categoryId)}/subcategories`, {
            method: 'PUT',
            admin: true,
            body: JSON.stringify(subcategoryData)
        });
    }

    async ensureSubcategory(categoryId, name) {
        return this.addSubcategory(categoryId, name);
    }

    async getSubcategories(categoryId) {
        return this.request(`/categories/${encodeURIComponent(categoryId)}/subcategories`);
    }

    async deleteSubcategoriesByCategory(categoryId) {
        return this.request(`/categories/${encodeURIComponent(categoryId)}/subcategories`, {
            method: 'DELETE',
            admin: true
        });
    }

    async addImage(imageData) {
        return this.request('/images', {
            method: 'POST',
            admin: true,
            body: JSON.stringify(imageData)
        });
    }

    async getImages(category = null) {
        const query = category ? `?category=${encodeURIComponent(category)}` : '';
        return this.request(`/images${query}`);
    }

    async updateImage(id, updateData) {
        return this.request(`/images/${encodeURIComponent(id)}`, {
            method: 'PATCH',
            admin: true,
            body: JSON.stringify(updateData)
        });
    }

    async deleteImage(id) {
        return this.request(`/images/${encodeURIComponent(id)}`, {
            method: 'DELETE',
            admin: true
        });
    }

    async getCategoryImageCount(categoryId) {
        const result = await this.request(`/categories/${encodeURIComponent(categoryId)}/image-count`);
        return result.count || 0;
    }

    async addOrUpdateProductMetadata(metadata) {
        const tagNumber = this.normalizeTagNumber(metadata.tagNumber);
        if (!tagNumber) throw new Error('tagNumber is required');
        return this.request(`/metadata/${encodeURIComponent(tagNumber)}`, {
            method: 'PUT',
            admin: true,
            body: JSON.stringify(metadata)
        });
    }

    async addOrUpdateProductMetadataBulk(rows) {
        return this.request('/metadata/bulk', {
            method: 'POST',
            admin: true,
            body: JSON.stringify({ rows })
        });
    }

    async getProductMetadata(tagNumber) {
        const normalizedTag = this.normalizeTagNumber(tagNumber);
        if (!normalizedTag) return null;
        return this.request(`/metadata/${encodeURIComponent(normalizedTag)}`);
    }

    async getAllProductMetadata() {
        return this.request('/metadata');
    }

    fileToBase64(file) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(reader.result);
            reader.onerror = reject;
            reader.readAsDataURL(file);
        });
    }

    async createThumbnail(file, maxWidth = 400, maxHeight = 400) {
        return new Promise((resolve) => {
            const canvas = document.createElement('canvas');
            const ctx = canvas.getContext('2d');
            const img = new Image();

            img.onload = () => {
                const { width, height } = img;
                const ratio = Math.min(maxWidth / width, maxHeight / height);
                canvas.width = width * ratio;
                canvas.height = height * ratio;
                ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
                canvas.toBlob(resolve, 'image/jpeg', 0.9);
            };

            img.src = URL.createObjectURL(file);
        });
    }
}

window.dbManager = new DatabaseManager();

function getAllCategoriesWithSubs() {
    return {};
}