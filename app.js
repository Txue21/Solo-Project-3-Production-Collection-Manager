// Auto-detect if we're on localhost or production
const API_URL = window.location.hostname === 'localhost' 
    ? 'http://localhost/Solo-Project-3-Production-Collection-Manager/api.php' 
    : 'https://tian-game-vault.com/api.php';

// Debug: Log which API URL is being used
console.log('Using API URL:', API_URL, '(hostname:', window.location.hostname + ')');

const gameForm = document.getElementById('game-form');
let allGames = [];
let currentPage = 1;
let pageSize = getCookie('pageSize') || 10;
let currentSearch = '';
let currentPlatform = '';
let currentGenre = '';
let currentStatus = '';
let currentSortBy = 'id';
let currentSortOrder = 'ASC';
let totalGames = 0;

// Cookie utilities
function setCookie(name, value, days = 365) {
    const expires = new Date(Date.now() + days * 864e5).toUTCString();
    document.cookie = `${name}=${value}; expires=${expires}; path=/`;
}

function getCookie(name) {
    return document.cookie.split('; ').reduce((r, c) => {
        const [key, val] = c.split('=');
        return key === name ? decodeURIComponent(val) : r;
    }, '');
}

// READ: Fetch games from SQL database with pagination, filtering, and sorting
async function loadGames() {
    try {
        const params = new URLSearchParams({
            page: currentPage,
            pageSize: pageSize,
            sortBy: currentSortBy,
            sortOrder: currentSortOrder
        });
        
        if (currentSearch) params.append('search', currentSearch);
        if (currentPlatform) params.append('platform', currentPlatform);
        if (currentGenre) params.append('genre', currentGenre);
        if (currentStatus) params.append('status', currentStatus);
        
        const fullURL = `${API_URL}?${params}`;
        console.log('🔍 Fetching games with:', {
            search: currentSearch,
            platform: currentPlatform,
            genre: currentGenre,
            status: currentStatus,
            url: fullURL
        });
        
        const response = await fetch(fullURL);
        
        // Check if the response is OK
        if (!response.ok) {
            // Try to get error details from JSON response
            let errorDetails;
            try {
                errorDetails = await response.json();
            } catch (e) {
                errorDetails = null;
            }
            
            if (errorDetails && errorDetails.error) {
                throw new Error(`${errorDetails.error}: ${errorDetails.details || ''}`);
            } else {
                throw new Error(`Server returned ${response.status}: ${response.statusText}`);
            }
        }
        
        const data = await response.json();
        
        // Validate response data
        if (!data || typeof data !== 'object') {
            throw new Error('Invalid response format from server');
        }
        
        console.log('📦 API Response:', {
            gamesCount: data.games?.length || 0,
            total: data.total,
            page: data.page,
            totalPages: data.totalPages
        });
        
        allGames = data.games || [];
        totalGames = data.total || 0;
        
        renderTable();
        updatePagination();
        updateStats();
    } catch (error) {
        console.error("Error loading games:", error);
        
        // More specific error messages
        let errorMsg = error.message;
        if (error instanceof TypeError && error.message.includes('fetch')) {
            errorMsg = 'Cannot connect to server. Check your internet connection or server status.';
        }
        
        const tbody = document.getElementById('game-list-body');
        tbody.innerHTML = `<tr><td colspan="9" style="text-align:center; padding:40px; color:#e74c3c;">
            <strong>⚠️ Error Loading Games</strong><br>
            ${errorMsg}<br>
            <small style="color:#666; display:block; margin-top:10px;">API: ${API_URL}</small>
            <button onclick="loadGames()" class="btn-primary" style="margin-top:15px;">🔄 Retry</button>
        </td></tr>`;
    }
}

// RENDER: Display games in table
function renderTable() {
    const tbody = document.getElementById('game-list-body');
    tbody.innerHTML = '';

    if (allGames.length === 0) {
        tbody.innerHTML = '<tr><td colspan="9" style="text-align:center; padding:40px;">No games found. Try adjusting your filters or add a new game!</td></tr>';
        return;
    }

    allGames.forEach(game => {
        const row = document.createElement('tr');
        const imageHtml = game.image_url 
            ? `<img src="${escapeHtml(game.image_url)}" alt="${escapeHtml(game.title)}" class="game-cover" onerror="this.src='data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 width=%2250%22 height=%2260%22%3E%3Crect fill=%22%23ddd%22 width=%22100%25%22 height=%22100%25%22/%3E%3Ctext x=%2250%25%22 y=%2250%25%22 text-anchor=%22middle%22 fill=%22%23999%22 font-size=%2212%22%3ENo Image%3C/text%3E%3C/svg%3E'">` 
            : '<div class="no-image">🎮</div>';
        const genreDisplay = game.genre || '-';
        const ratingDisplay = game.rating ? `⭐ ${parseFloat(game.rating).toFixed(1)}` : '-';
        const priceDisplay = game.price ? `$${parseFloat(game.price).toFixed(2)}` : '-';
        
        row.innerHTML = `
            <td class="cover-cell">${imageHtml}</td>
            <td><strong>${escapeHtml(game.title)}</strong></td>
            <td>${escapeHtml(game.platform)}</td>
            <td>${escapeHtml(genreDisplay)}</td>
            <td>${ratingDisplay}</td>
            <td>${priceDisplay}</td>
            <td>${game.hours_played}</td>
            <td><span class="status-badge status-${game.status.replace(' ', '-').toLowerCase()}">${escapeHtml(game.status)}</span></td>
            <td>
                <button class="btn-edit" onclick="editGame(${game.id})">Edit</button>
                <button class="btn-delete" onclick="confirmDelete(${game.id}, '${escapeHtml(game.title)}')">Delete</button>
            </td>
        `;
        tbody.appendChild(row);
    });
}

// Update pagination info and buttons
function updatePagination() {
    const totalPages = Math.ceil(totalGames / pageSize);
    document.getElementById('page-info').innerText = `Page ${currentPage} of ${totalPages} (${totalGames} total games)`;
    
    // Enable/disable pagination buttons
    const prevBtn = document.querySelector('[onclick="prevPage()"]');
    const nextBtn = document.querySelector('[onclick="nextPage()"]');
    
    if (prevBtn) prevBtn.disabled = currentPage <= 1;
    if (nextBtn) nextBtn.disabled = currentPage >= totalPages;
}

// Paging Controls
function nextPage() {
    const totalPages = Math.ceil(totalGames / pageSize);
    if (currentPage < totalPages) {
        currentPage++;
        loadGames();
    }
}

function prevPage() {
    if (currentPage > 1) {
        currentPage--;
        loadGames();
    }
}

function changePageSize(newSize) {
    pageSize = parseInt(newSize);
    setCookie('pageSize', pageSize);
    currentPage = 1; // Reset to first page
    loadGames();
}

// Search and Filter
function searchGames() {
    currentSearch = document.getElementById('search-input')?.value || '';
    console.log('🔎 Search triggered with term:', currentSearch);
    currentPage = 1;
    loadGames();
}

function filterByPlatform(platform) {
    currentPlatform = platform;
    currentPage = 1;
    loadGames();
}

function filterByGenre(genre) {
    currentGenre = genre;
    currentPage = 1;
    loadGames();
}

function filterByStatus(status) {
    currentStatus = status;
    currentPage = 1;
    loadGames();
}

function clearFilters() {
    currentSearch = '';
    currentPlatform = '';
    currentGenre = '';
    currentStatus = '';
    currentPage = 1;
    if (document.getElementById('search-input')) document.getElementById('search-input').value = '';
    if (document.getElementById('filter-platform')) document.getElementById('filter-platform').value = '';
    if (document.getElementById('filter-genre')) document.getElementById('filter-genre').value = '';
    if (document.getElementById('filter-status')) document.getElementById('filter-status').value = '';
    loadGames();
}

// Sorting
function sortGames(column) {
    if (currentSortBy === column) {
        currentSortOrder = currentSortOrder === 'ASC' ? 'DESC' : 'ASC';
    } else {
        currentSortBy = column;
        currentSortOrder = 'ASC';
    }
    loadGames();
}

// Stats Calculation
async function updateStats() {
    try {
        const response = await fetch(`${API_URL}?action=stats`);
        const stats = await response.json();
        
        document.getElementById('stat-total-count').innerText = stats.total_games || 0;
        document.getElementById('stat-total-hours').innerText = Math.round(stats.total_hours || 0);
        document.getElementById('stat-avg-hours').innerText = stats.avg_hours ? parseFloat(stats.avg_hours).toFixed(1) : 0;
        
        if (document.getElementById('stat-avg-rating')) {
            document.getElementById('stat-avg-rating').innerText = stats.avg_rating ? parseFloat(stats.avg_rating).toFixed(1) : 'N/A';
        }
        if (document.getElementById('stat-total-value')) {
            document.getElementById('stat-total-value').innerText = stats.total_value ? '$' + parseFloat(stats.total_value).toFixed(2) : '$0.00';
        }
        if (document.getElementById('stat-page-size')) {
            document.getElementById('stat-page-size').innerText = pageSize;
        }
    } catch (error) {
        console.error("Error loading stats:", error);
    }
}

// CREATE & UPDATE: Send data to the PHP server
gameForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const id = document.getElementById('game-id').value;
    const gameData = {
        title: document.getElementById('title').value,
        platform: document.getElementById('platform').value,
        hours_played: document.getElementById('hours').value,
        status: document.getElementById('status').value,
        genre: document.getElementById('genre')?.value || null,
        rating: document.getElementById('rating')?.value || null,
        price: document.getElementById('price')?.value || null,
        image_url: document.getElementById('image_url')?.value || null,
        notes: document.getElementById('notes')?.value || null,
        release_date: document.getElementById('release_date')?.value || null
    };

    try {
        let response;
        if (id) {
            gameData.id = id;
            response = await fetch(API_URL, { method: 'PUT', body: JSON.stringify(gameData) });
        } else {
            response = await fetch(API_URL, { method: 'POST', body: JSON.stringify(gameData) });
        }

        if (!response.ok) {
            const error = await response.json();
            alert('Error: ' + (error.details ? error.details.join(', ') : error.error));
            return;
        }

        showSuccess(id ? 'Game updated successfully!' : 'Game added successfully!');
        gameForm.reset();
        document.getElementById('game-id').value = '';
        document.getElementById('form-title').innerText = 'Add New Game';
        showView('list-view');
        loadGames();
    } catch (error) {
        console.error("Error saving game:", error);
        alert('Failed to save game. Please try again.');
    }
});

// DELETE with confirmation modal
function confirmDelete(id, title) {
    if (confirm(`Are you sure you want to delete "${title}"? This action cannot be undone.`)) {
        deleteGame(id);
    }
}

async function deleteGame(id) {
    try {
        const response = await fetch(`${API_URL}?id=${id}`, { method: 'DELETE' });
        if (!response.ok) {
            throw new Error('Failed to delete game');
        }
        showSuccess('Game deleted successfully!');
        loadGames();
    } catch (error) {
        console.error("Error deleting game:", error);
        alert('Failed to delete game. Please try again.');
    }
}

function editGame(id) {
    const game = allGames.find(g => g.id == id);
    if (!game) return;
    
    document.getElementById('game-id').value = game.id;
    document.getElementById('title').value = game.title;
    document.getElementById('platform').value = game.platform;
    document.getElementById('hours').value = game.hours_played;
    document.getElementById('status').value = game.status;
    
    if (document.getElementById('genre')) document.getElementById('genre').value = game.genre || '';
    if (document.getElementById('rating')) document.getElementById('rating').value = game.rating || '';
    if (document.getElementById('price')) document.getElementById('price').value = game.price || '';
    if (document.getElementById('image_url')) document.getElementById('image_url').value = game.image_url || '';
    if (document.getElementById('notes')) document.getElementById('notes').value = game.notes || '';
    if (document.getElementById('release_date')) document.getElementById('release_date').value = game.release_date || '';
    
    document.getElementById('form-title').innerText = "Edit Game";
    showView('form-view');
}

function showView(viewId) {
    document.querySelectorAll('.view').forEach(v => v.style.display = 'none');
    document.getElementById(viewId).style.display = 'block';
    
    // If showing stats view, update stats
    if (viewId === 'stats-view') {
        updateStats();
    }
}

// Utility functions
function escapeHtml(text) {
    if (!text) return '';
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

function showSuccess(message) {
    // Create simple toast notification
    const toast = document.createElement('div');
    toast.className = 'toast-success';
    toast.textContent = message;
    toast.style.cssText = 'position:fixed;top:20px;right:20px;background:#4CAF50;color:white;padding:15px 20px;border-radius:4px;box-shadow:0 2px 5px rgba(0,0,0,0.2);z-index:10000;';
    document.body.appendChild(toast);
    setTimeout(() => toast.remove(), 3000);
}

window.onload = () => {
    loadGames();
    
    // Set page size selector if it exists
    const pageSizeSelect = document.getElementById('page-size-select');
    if (pageSizeSelect) {
        pageSizeSelect.value = pageSize;
    }
};