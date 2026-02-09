// ====================================
// CONFIGURAÇÃO - Sem necessidade de chaves!
// ====================================

// Esta API é 100% gratuita e não precisa de cadastro
const BIBLE_API_BASE = 'https://bible-api.com';

// Supabase (opcional - para favoritos)
const SUPABASE_URL = 'https://ylexuyhkeygwpmrxbhvr.supabase.co';
const SUPABASE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InlsZXh1eWhrZXlnd3BtcnhiaHZyIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Mzg5NjI0NTAsImV4cCI6MjA1NDUzODQ1MH0.rQ-_t_2hbGXVn4HcN169SA_ooACGkaz';

let supabase;
try {
    if (window.supabase) {
        supabase = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
        console.log('✅ Supabase conectado (favoritos habilitados)');
    }
} catch (error) {
    console.log('⚠️ Supabase não disponível (favoritos desabilitados)');
}

// ====================================
// STATE
// ====================================
let currentResults = [];
let searchCount = 0;
let favorites = JSON.parse(localStorage.getItem('favorites') || '[]');
let searchHistory = JSON.parse(localStorage.getItem('searchHistory') || '[]');

// ====================================
// DOM ELEMENTS
// ====================================
const searchInput = document.getElementById('searchInput');
const searchBtn = document.getElementById('searchBtn');
const versionSelect = document.getElementById('versionSelect');
const resultsDiv = document.getElementById('results');
const favoritesDiv = document.getElementById('favoritesResults');
const historyDiv = document.getElementById('historyResults');
const loadingDiv = document.getElementById('loading');
const toastDiv = document.getElementById('toast');

// ====================================
// INICIALIZAÇÃO
// ====================================
async function init() {
    console.log('🚀 Iniciando aplicativo...');
    try {
        updateStats();
        setupEventListeners();
        console.log('✅ Aplicativo iniciado com sucesso!');
        showToast('Pronto para buscar! Digite algo e pressione Enter');
    } catch (error) {
        console.error('❌ Erro na inicialização:', error);
    }
}

// ====================================
// EVENT LISTENERS
// ====================================
function setupEventListeners() {
    searchBtn.addEventListener('click', performSearch);
    searchInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') performSearch();
    });

    document.querySelectorAll('.tab').forEach(tab => {
        tab.addEventListener('click', () => {
            switchTab(tab.dataset.tab);
        });
    });
}

// ====================================
// TABS
// ====================================
function switchTab(tabName) {
    document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
    document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
    
    document.querySelector(`[data-tab="${tabName}"]`).classList.add('active');
    document.getElementById(`${tabName}-content`).classList.add('active');

    if (tabName === 'favorites') {
        displayFavorites();
    } else if (tabName === 'history') {
        displayHistory();
    }
}

// ====================================
// BUSCA PRINCIPAL
// ====================================
async function performSearch() {
    const query = searchInput.value.trim();
    console.log('🔍 Buscando:', query);
    
    if (!query) {
        showToast('Digite algo para buscar');
        return;
    }

    loadingDiv.classList.add('active');
    resultsDiv.innerHTML = '';
    currentResults = [];

    try {
        const version = versionSelect.value;
        const url = `${BIBLE_API_BASE}/?translation=${version}&q=${encodeURIComponent(query)}`;
        console.log('📡 Buscando em:', url);
        
        const response = await fetch(url);
        console.log('📥 Status:', response.status);
        
        if (!response.ok) {
            throw new Error(`Erro HTTP: ${response.status}`);
        }
        
        const data = await response.json();
        console.log('📊 Dados recebidos:', data);

        if (data && data.verses && data.verses.length > 0) {
            currentResults = data.verses.map(v => ({
                book: { name: data.reference.split(' ')[0] },
                chapter: data.reference.match(/\d+/)[0],
                number: v.verse,
                text: v.text,
                reference: data.reference
            }));
            
            displayResults(currentResults);
            saveToHistory(query, version, currentResults.length);
            searchCount++;
            updateStats();
            showToast(`✅ ${currentResults.length} versículo(s) encontrado(s)`);
        } else {
            showEmptyState(query);
        }
    } catch (error) {
        console.error('❌ Erro na busca:', error);
        showErrorState(error.message);
    } finally {
        loadingDiv.classList.remove('active');
    }
}

// ====================================
// DISPLAY
// ====================================
function displayResults(verses) {
    resultsDiv.innerHTML = '';
    verses.forEach((verse, index) => {
        const card = createVerseCard(verse, index);
        resultsDiv.appendChild(card);
    });
}

function createVerseCard(verse, index) {
    const card = document.createElement('div');
    card.className = 'verse-card';
    card.style.animationDelay = `${index * 0.1}s`;

    const isFavorited = favorites.some(f => 
        f.reference === verse.reference || 
        (f.book === verse.book.name && f.chapter == verse.chapter && f.number == verse.number)
    );

    const reference = verse.reference || `${verse.book.name} ${verse.chapter}:${verse.number}`;

    card.innerHTML = `
        <div class="verse-reference">
            <span class="verse-location">${reference}</span>
            <span class="verse-version">${versionSelect.value.toUpperCase()}</span>
        </div>
        <p class="verse-text">${verse.text}</p>
        <div class="verse-actions">
            <button class="action-btn ${isFavorited ? 'favorited' : ''}" onclick="toggleFavorite(${index})">
                ${isFavorited ? '★ Favoritado' : '☆ Favoritar'}
            </button>
            <button class="action-btn" onclick="copyVerse(${index})">
                📋 Copiar
            </button>
            <button class="action-btn" onclick="shareVerse(${index})">
                📤 Compartilhar
            </button>
        </div>
    `;

    return card;
}

function showEmptyState(query) {
    resultsDiv.innerHTML = `
        <div class="empty-state">
            <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9.172 16.172a4 4 0 015.656 0M9 10h.01M15 10h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"></path>
            </svg>
            <p>Nenhum versículo encontrado para "${query}"</p>
            <p style="margin-top: 0.5rem; font-size: 0.85rem;">Tente buscar por referência: João 3:16, Salmos 23, Gênesis 1</p>
        </div>
    `;
    showToast('Nenhum resultado. Tente buscar por referência (ex: João 3:16)');
}

function showErrorState(errorMsg) {
    resultsDiv.innerHTML = `
        <div class="empty-state">
            <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"></path>
            </svg>
            <p>Erro ao buscar versículos</p>
            <p style="margin-top: 0.5rem; font-size: 0.85rem;">${errorMsg}</p>
            <p style="margin-top: 0.5rem; font-size: 0.85rem;">Tente buscar por referência: João 3:16</p>
        </div>
    `;
    showToast('Erro na busca. Tente novamente.');
}

// ====================================
// FAVORITOS
// ====================================
function toggleFavorite(index) {
    const verse = currentResults[index];
    const reference = verse.reference || `${verse.book.name} ${verse.chapter}:${verse.number}`;
    
    const existingIndex = favorites.findIndex(f => 
        f.reference === reference || 
        (f.book === verse.book.name && f.chapter == verse.chapter && f.number == verse.number)
    );

    if (existingIndex >= 0) {
        favorites.splice(existingIndex, 1);
        showToast('❌ Removido dos favoritos');
    } else {
        favorites.push({
            book: verse.book.name,
            chapter: verse.chapter,
            number: verse.number,
            text: verse.text,
            reference: reference,
            version: versionSelect.value,
            createdAt: new Date().toISOString()
        });
        showToast('⭐ Adicionado aos favoritos');
    }

    localStorage.setItem('favorites', JSON.stringify(favorites));
    updateStats();
    displayResults(currentResults);
}

function displayFavorites() {
    if (favorites.length === 0) {
        favoritesDiv.innerHTML = `
            <div class="empty-state">
                <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M11.049 2.927c.3-.921 1.603-.921 1.902 0l1.519 4.674a1 1 0 00.95.69h4.915c.969 0 1.371 1.24.588 1.81l-3.976 2.888a1 1 0 00-.363 1.118l1.518 4.674c.3.922-.755 1.688-1.538 1.118l-3.976-2.888a1 1 0 00-1.176 0l-3.976 2.888c-.783.57-1.838-.197-1.538-1.118l1.518-4.674a1 1 0 00-.363-1.118l-3.976-2.888c-.784-.57-.38-1.81.588-1.81h4.914a1 1 0 00.951-.69l1.519-4.674z"></path>
                </svg>
                <p>Nenhum favorito ainda</p>
                <p style="margin-top: 0.5rem; font-size: 0.85rem;">Favorite versículos para salvá-los aqui</p>
            </div>
        `;
        return;
    }

    favoritesDiv.innerHTML = '';
    favorites.forEach((verse, index) => {
        const card = createFavoriteCard(verse, index);
        favoritesDiv.appendChild(card);
    });
}

function createFavoriteCard(verse, index) {
    const card = document.createElement('div');
    card.className = 'verse-card';
    card.style.animationDelay = `${index * 0.05}s`;

    card.innerHTML = `
        <div class="verse-reference">
            <span class="verse-location">${verse.reference}</span>
            <span class="verse-version">${verse.version.toUpperCase()}</span>
        </div>
        <p class="verse-text">${verse.text}</p>
        <div class="verse-actions">
            <button class="action-btn favorited" onclick="removeFavorite(${index})">
                ★ Remover
            </button>
            <button class="action-btn" onclick="copyFavorite(${index})">
                📋 Copiar
            </button>
        </div>
    `;

    return card;
}

function removeFavorite(index) {
    favorites.splice(index, 1);
    localStorage.setItem('favorites', JSON.stringify(favorites));
    updateStats();
    displayFavorites();
    showToast('Removido dos favoritos');
}

// ====================================
// HISTÓRICO
// ====================================
function saveToHistory(query, version, resultsCount) {
    searchHistory.unshift({
        query,
        version,
        results_count: resultsCount,
        searched_at: new Date().toISOString()
    });
    
    if (searchHistory.length > 50) searchHistory.pop();
    localStorage.setItem('searchHistory', JSON.stringify(searchHistory));
}

function displayHistory() {
    if (searchHistory.length === 0) {
        historyDiv.innerHTML = `
            <div class="empty-state">
                <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"></path>
                </svg>
                <p>Nenhuma busca realizada</p>
                <p style="margin-top: 0.5rem; font-size: 0.85rem;">Suas buscas aparecerão aqui</p>
            </div>
        `;
        return;
    }

    historyDiv.innerHTML = '';
    searchHistory.forEach((search, index) => {
        const card = document.createElement('div');
        card.className = 'verse-card';
        card.style.animationDelay = `${index * 0.05}s`;
        card.style.cursor = 'pointer';

        const date = new Date(search.searched_at);
        const formattedDate = date.toLocaleDateString('pt-BR', {
            day: '2-digit',
            month: 'short',
            hour: '2-digit',
            minute: '2-digit'
        });

        card.innerHTML = `
            <div class="verse-reference">
                <span class="verse-location">"${search.query}"</span>
                <span class="verse-version">${search.version.toUpperCase()}</span>
            </div>
            <p class="verse-text" style="font-size: 0.9rem; opacity: 0.8;">
                ${search.results_count} resultado(s) • ${formattedDate}
            </p>
        `;

        card.addEventListener('click', () => {
            searchInput.value = search.query;
            versionSelect.value = search.version;
            switchTab('search');
            performSearch();
        });

        historyDiv.appendChild(card);
    });
}

// ====================================
// UTILITÁRIOS
// ====================================
function copyVerse(index) {
    const verse = currentResults[index];
    const reference = verse.reference || `${verse.book.name} ${verse.chapter}:${verse.number}`;
    const text = `"${verse.text}"\n\n${reference}`;
    navigator.clipboard.writeText(text);
    showToast('📋 Versículo copiado!');
}

function copyFavorite(index) {
    const verse = favorites[index];
    const text = `"${verse.text}"\n\n${verse.reference}`;
    navigator.clipboard.writeText(text);
    showToast('📋 Versículo copiado!');
}

async function shareVerse(index) {
    const verse = currentResults[index];
    const reference = verse.reference || `${verse.book.name} ${verse.chapter}:${verse.number}`;
    const text = `"${verse.text}"\n\n${reference}`;
    
    if (navigator.share) {
        try {
            await navigator.share({
                title: reference,
                text: text
            });
        } catch (err) {
            copyVerse(index);
        }
    } else {
        copyVerse(index);
    }
}

function updateStats() {
    document.getElementById('totalVerses').textContent = currentResults.length;
    document.getElementById('totalSearches').textContent = searchHistory.length;
    document.getElementById('totalFavorites').textContent = favorites.length;
}

function showToast(message) {
    toastDiv.textContent = message;
    toastDiv.classList.add('show');
    setTimeout(() => {
        toastDiv.classList.remove('show');
    }, 3000);
}

// ====================================
// INICIAR
// ====================================
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
} else {
    init();
}