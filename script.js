class ImageGallery {
    constructor() {
        this.images = JSON.parse(localStorage.getItem('galleryImages')) || [];
        this.currentFilter = 'all';
        this.currentSort = 'date-desc';
        this.currentView = 'grid';
        this.currentGridSize = 'medium';
        this.currentImageIndex = 0;
        this.filteredImages = [];
        this.pendingUploads = [];
        
        this.init();
    }

    init() {
        this.bindEvents();
        this.renderGallery();
        this.updateStats();
    }

    bindEvents() {
        // Upload functionality
        document.getElementById('upload-btn').addEventListener('click', () => this.openUploadModal());
        document.getElementById('close-upload').addEventListener('click', () => this.closeUploadModal());
        document.getElementById('cancel-upload').addEventListener('click', () => this.closeUploadModal());
        document.getElementById('browse-btn').addEventListener('click', () => document.getElementById('file-input').click());
        document.getElementById('file-input').addEventListener('change', (e) => this.handleFileSelect(e));
        document.getElementById('confirm-upload').addEventListener('click', () => this.confirmUpload());

        // Drag and drop
        const uploadArea = document.getElementById('upload-area');
        uploadArea.addEventListener('dragover', (e) => this.handleDragOver(e));
        uploadArea.addEventListener('dragleave', (e) => this.handleDragLeave(e));
        uploadArea.addEventListener('drop', (e) => this.handleDrop(e));

        // Search
        document.getElementById('search-input').addEventListener('input', (e) => this.handleSearch(e.target.value));

        // Filters
        document.querySelectorAll('.filter-btn').forEach(btn => {
            btn.addEventListener('click', (e) => this.handleFilter(e.target.dataset.category));
        });

        // Sort
        document.getElementById('sort-select').addEventListener('change', (e) => this.handleSort(e.target.value));

        // View controls
        document.getElementById('grid-view').addEventListener('click', () => this.setView('grid'));
        document.getElementById('list-view').addEventListener('click', () => this.setView('list'));
        document.getElementById('grid-size').addEventListener('change', (e) => this.setGridSize(e.target.value));

        // Preview modal
        document.getElementById('close-preview').addEventListener('click', () => this.closePreviewModal());
        document.getElementById('prev-image').addEventListener('click', () => this.navigateImage(-1));
        document.getElementById('next-image').addEventListener('click', () => this.navigateImage(1));
        document.getElementById('delete-image-btn').addEventListener('click', () => this.deleteCurrentImage());
        document.getElementById('download-image-btn').addEventListener('click', () => this.downloadCurrentImage());
        document.getElementById('edit-image-btn').addEventListener('click', () => this.saveImageEdits());

        // Close modals on outside click
        document.getElementById('upload-modal').addEventListener('click', (e) => {
            if (e.target.id === 'upload-modal') this.closeUploadModal();
        });
        document.getElementById('preview-modal').addEventListener('click', (e) => {
            if (e.target.id === 'preview-modal') this.closePreviewModal();
        });
    }

    openUploadModal() {
        document.getElementById('upload-modal').classList.add('show');
        this.pendingUploads = [];
        document.getElementById('upload-preview').innerHTML = '';
    }

    closeUploadModal() {
        document.getElementById('upload-modal').classList.remove('show');
        this.pendingUploads = [];
        document.getElementById('upload-preview').innerHTML = '';
        document.getElementById('file-input').value = '';
    }

    handleDragOver(e) {
        e.preventDefault();
        e.currentTarget.classList.add('dragover');
    }

    handleDragLeave(e) {
        e.currentTarget.classList.remove('dragover');
    }

    handleDrop(e) {
        e.preventDefault();
        e.currentTarget.classList.remove('dragover');
        const files = Array.from(e.dataTransfer.files).filter(file => file.type.startsWith('image/'));
        this.processFiles(files);
    }

    handleFileSelect(e) {
        const files = Array.from(e.target.files);
        this.processFiles(files);
    }

    processFiles(files) {
        files.forEach(file => {
            const reader = new FileReader();
            reader.onload = (e) => {
                const imageData = {
                    id: Date.now() + Math.random(),
                    name: file.name.split('.')[0],
                    originalName: file.name,
                    src: e.target.result,
                    size: file.size,
                    type: file.type,
                    category: 'other',
                    description: '',
                    tags: [],
                    uploadDate: new Date().toISOString()
                };
                this.pendingUploads.push(imageData);
                this.renderUploadPreview();
            };
            reader.readAsDataURL(file);
        });
    }

    renderUploadPreview() {
        const container = document.getElementById('upload-preview');
        container.innerHTML = this.pendingUploads.map(image => `
            <div class="preview-item">
                <img src="${image.src}" alt="${image.name}">
                <div class="preview-info">
                    <div class="preview-name">${image.name}</div>
                    <div class="preview-size">${this.formatFileSize(image.size)}</div>
                </div>
                <div class="preview-category">
                    <select onchange="gallery.updatePendingCategory('${image.id}', this.value)">
                        <option value="nature" ${image.category === 'nature' ? 'selected' : ''}>Nature</option>
                        <option value="people" ${image.category === 'people' ? 'selected' : ''}>People</option>
                        <option value="travel" ${image.category === 'travel' ? 'selected' : ''}>Travel</option>
                        <option value="food" ${image.category === 'food' ? 'selected' : ''}>Food</option>
                        <option value="architecture" ${image.category === 'architecture' ? 'selected' : ''}>Architecture</option>
                        <option value="other" ${image.category === 'other' ? 'selected' : ''}>Other</option>
                    </select>
                </div>
            </div>
        `).join('');
    }

    updatePendingCategory(imageId, category) {
        const image = this.pendingUploads.find(img => img.id == imageId);
        if (image) image.category = category;
    }

    confirmUpload() {
        if (this.pendingUploads.length === 0) {
            this.showNotification('Please select images to upload first!');
            return;
        }
        
        this.images.push(...this.pendingUploads);
        this.saveToStorage();
        this.renderGallery();
        this.updateStats();
        this.closeUploadModal();
        this.showNotification(`${this.pendingUploads.length} images uploaded successfully!`);
    }

    handleSearch(query) {
        this.searchQuery = query.toLowerCase();
        this.renderGallery();
    }

    handleFilter(category) {
        this.currentFilter = category;
        document.querySelectorAll('.filter-btn').forEach(btn => btn.classList.remove('active'));
        document.querySelector(`[data-category="${category}"]`).classList.add('active');
        document.getElementById('section-title').textContent = category === 'all' ? 'All Images' : category.charAt(0).toUpperCase() + category.slice(1);
        this.renderGallery();
    }

    handleSort(sortType) {
        this.currentSort = sortType;
        this.renderGallery();
    }

    setView(viewType) {
        this.currentView = viewType;
        document.querySelectorAll('.view-btn').forEach(btn => btn.classList.remove('active'));
        document.getElementById(`${viewType}-view`).classList.add('active');
        this.renderGallery();
    }

    setGridSize(size) {
        this.currentGridSize = size;
        this.renderGallery();
    }

    getFilteredAndSortedImages() {
        let filtered = this.images;

        // Apply category filter
        if (this.currentFilter !== 'all') {
            filtered = filtered.filter(img => img.category === this.currentFilter);
        }

        // Apply search filter
        if (this.searchQuery) {
            filtered = filtered.filter(img => 
                img.name.toLowerCase().includes(this.searchQuery) ||
                img.description.toLowerCase().includes(this.searchQuery) ||
                img.tags.some(tag => tag.toLowerCase().includes(this.searchQuery))
            );
        }

        // Apply sorting
        filtered.sort((a, b) => {
            switch (this.currentSort) {
                case 'date-desc':
                    return new Date(b.uploadDate) - new Date(a.uploadDate);
                case 'date-asc':
                    return new Date(a.uploadDate) - new Date(b.uploadDate);
                case 'name-asc':
                    return a.name.localeCompare(b.name);
                case 'name-desc':
                    return b.name.localeCompare(a.name);
                case 'size-desc':
                    return b.size - a.size;
                case 'size-asc':
                    return a.size - b.size;
                default:
                    return 0;
            }
        });

        this.filteredImages = filtered;
        return filtered;
    }

    renderGallery() {
        const container = document.getElementById('gallery-container');
        const images = this.getFilteredAndSortedImages();

        if (images.length === 0) {
            container.innerHTML = `
                <div class="empty-state">
                    <div class="empty-icon">🖼️</div>
                    <h3>No images found</h3>
                    <p>${this.searchQuery ? 'Try adjusting your search or filters' : 'Upload your first image to get started'}</p>
                </div>
            `;
            return;
        }

        if (this.currentView === 'grid') {
            container.className = `gallery-grid ${this.currentGridSize}`;
            container.innerHTML = images.map((image, index) => `
                <div class="image-card" onclick="gallery.openPreview(${index})">
                    <img src="${image.src}" alt="${image.name}" loading="lazy">
                    <div class="image-info">
                        <div class="image-title">${image.name}</div>
                        <div class="image-meta">
                            <span class="category-badge">${image.category}</span>
                            <span>${this.formatFileSize(image.size)}</span>
                        </div>
                    </div>
                </div>
            `).join('');
        } else {
            container.className = 'gallery-list';
            container.innerHTML = images.map((image, index) => `
                <div class="list-item" onclick="gallery.openPreview(${index})">
                    <img src="${image.src}" alt="${image.name}" loading="lazy">
                    <div class="list-info">
                        <div class="list-title">${image.name}</div>
                        <div class="list-meta">
                            <span class="category-badge">${image.category}</span>
                            <span>${this.formatFileSize(image.size)}</span>
                            <span>${new Date(image.uploadDate).toLocaleDateString()}</span>
                        </div>
                    </div>
                </div>
            `).join('');
        }
    }

    openPreview(index) {
        this.currentImageIndex = index;
        const image = this.filteredImages[index];
        
        document.getElementById('preview-title').textContent = image.name;
        document.getElementById('preview-image').src = image.src;
        document.getElementById('edit-category').value = image.category;
        document.getElementById('edit-name').value = image.name;
        document.getElementById('edit-description').value = image.description || '';
        document.getElementById('edit-tags').value = image.tags.join(', ');
        document.getElementById('image-date').textContent = new Date(image.uploadDate).toLocaleString();
        document.getElementById('image-size').textContent = this.formatFileSize(image.size);
        
        // Get image dimensions
        const img = new Image();
        img.onload = () => {
            document.getElementById('image-dimensions').textContent = `${img.width} × ${img.height}`;
        };
        img.src = image.src;
        
        this.updateNavigationButtons();
        document.getElementById('preview-modal').classList.add('show');
    }

    closePreviewModal() {
        document.getElementById('preview-modal').classList.remove('show');
    }

    navigateImage(direction) {
        this.currentImageIndex += direction;
        if (this.currentImageIndex < 0) this.currentImageIndex = this.filteredImages.length - 1;
        if (this.currentImageIndex >= this.filteredImages.length) this.currentImageIndex = 0;
        this.openPreview(this.currentImageIndex);
    }

    updateNavigationButtons() {
        const prevBtn = document.getElementById('prev-image');
        const nextBtn = document.getElementById('next-image');
        const counter = document.getElementById('image-counter');
        
        prevBtn.disabled = this.filteredImages.length <= 1;
        nextBtn.disabled = this.filteredImages.length <= 1;
        counter.textContent = `${this.currentImageIndex + 1} of ${this.filteredImages.length}`;
    }

    saveImageEdits() {
        const image = this.filteredImages[this.currentImageIndex];
        const originalImage = this.images.find(img => img.id === image.id);
        
        originalImage.category = document.getElementById('edit-category').value;
        originalImage.name = document.getElementById('edit-name').value;
        originalImage.description = document.getElementById('edit-description').value;
        originalImage.tags = document.getElementById('edit-tags').value.split(',').map(tag => tag.trim()).filter(tag => tag);
        
        this.saveToStorage();
        this.renderGallery();
        this.updateStats();
        this.showNotification('Image updated successfully!');
    }

    deleteCurrentImage() {
        if (confirm('Are you sure you want to delete this image?')) {
            const image = this.filteredImages[this.currentImageIndex];
            this.images = this.images.filter(img => img.id !== image.id);
            this.saveToStorage();
            this.renderGallery();
            this.updateStats();
            this.closePreviewModal();
            this.showNotification('Image deleted successfully!');
        }
    }

    downloadCurrentImage() {
        const image = this.filteredImages[this.currentImageIndex];
        const link = document.createElement('a');
        link.href = image.src;
        link.download = image.originalName || `${image.name}.jpg`;
        link.click();
    }

    updateStats() {
        const categories = [...new Set(this.images.map(img => img.category))];
        const totalSize = this.images.reduce((sum, img) => sum + img.size, 0);
        
        document.getElementById('total-images').textContent = this.images.length;
        document.getElementById('total-categories').textContent = categories.length;
        document.getElementById('storage-used').textContent = this.formatFileSize(totalSize);
    }

    formatFileSize(bytes) {
        if (bytes === 0) return '0 Bytes';
        const k = 1024;
        const sizes = ['Bytes', 'KB', 'MB', 'GB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
    }

    saveToStorage() {
        localStorage.setItem('galleryImages', JSON.stringify(this.images));
    }

    showNotification(message) {
        const notification = document.createElement('div');
        notification.style.cssText = `
            position: fixed;
            top: 20px;
            right: 20px;
            background: #667eea;
            color: white;
            padding: 1rem 2rem;
            border-radius: 8px;
            box-shadow: 0 4px 15px rgba(0,0,0,0.2);
            z-index: 10000;
            animation: slideInRight 0.3s ease-out;
        `;
        notification.textContent = message;
        document.body.appendChild(notification);
        
        setTimeout(() => {
            notification.style.animation = 'slideOutRight 0.3s ease-out';
            setTimeout(() => notification.remove(), 300);
        }, 3000);
    }
}

// Add CSS animations for notifications
const style = document.createElement('style');
style.textContent = `
    @keyframes slideInRight {
        from {
            opacity: 0;
            transform: translateX(100%);
        }
        to {
            opacity: 1;
            transform: translateX(0);
        }
    }
    
    @keyframes slideOutRight {
        from {
            opacity: 1;
            transform: translateX(0);
        }
        to {
            opacity: 0;
            transform: translateX(100%);
        }
    }
`;
document.head.appendChild(style);

// Initialize gallery when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    window.gallery = new ImageGallery();
});