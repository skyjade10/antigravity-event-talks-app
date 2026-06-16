// Global Application State
const state = {
    releases: [],
    loading: false,
    activeFilter: 'all',
    searchQuery: '',
    selectedUpdate: null
};

// UI Selectors
const elements = {
    refreshBtn: document.getElementById('refresh-btn'),
    themeToggle: document.getElementById('theme-toggle'),
    feedStatusText: document.querySelector('#feed-status .status-text'),
    feedStatusIndicator: document.querySelector('#feed-status .status-indicator'),
    searchInput: document.getElementById('search-input'),
    clearSearchBtn: document.getElementById('clear-search-btn'),
    filterChips: document.querySelectorAll('.filter-chips .chip'),
    statsSummary: document.getElementById('stats-summary'),
    exportCsvBtn: document.getElementById('export-csv-btn'),
    visibleCount: document.getElementById('visible-count'),
    totalCount: document.getElementById('total-count'),
    timeline: document.getElementById('releases-timeline'),
    loadingState: document.getElementById('loading-state'),
    errorState: document.getElementById('error-state'),
    errorMessage: document.getElementById('error-message'),
    emptyState: document.getElementById('empty-state'),
    retryBtn: document.getElementById('retry-btn'),
    
    // Modal Selectors
    tweetModal: document.getElementById('tweet-modal'),
    closeModalBtn: document.getElementById('close-modal-btn'),
    cancelTweetBtn: document.getElementById('cancel-tweet-btn'),
    publishTweetBtn: document.getElementById('publish-tweet-btn'),
    tweetTextarea: document.getElementById('tweet-textarea'),
    charCounter: document.getElementById('char-counter'),
    progressRingIndicator: document.getElementById('progress-ring-indicator'),
    tweetLengthWarning: document.getElementById('tweet-length-warning'),
    
    // Toast
    toast: document.getElementById('toast'),
    toastMessage: document.getElementById('toast-message')
};

// SVG progress ring configuration
const RING_RADIUS = 11;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS; // ~69.115

// Initialize Application
document.addEventListener('DOMContentLoaded', () => {
    initTheme();
    setupEventListeners();
    fetchReleases();
    
    // Initialize progress ring
    if (elements.progressRingIndicator) {
        elements.progressRingIndicator.style.strokeDasharray = `${RING_CIRCUMFERENCE} ${RING_CIRCUMFERENCE}`;
        elements.progressRingIndicator.style.strokeDashoffset = RING_CIRCUMFERENCE;
    }
});

// Bind Event Listeners
function setupEventListeners() {
    // Refresh and Theme buttons
    elements.refreshBtn.addEventListener('click', fetchReleases);
    elements.retryBtn.addEventListener('click', fetchReleases);
    if (elements.themeToggle) {
        elements.themeToggle.addEventListener('click', toggleTheme);
    }
    if (elements.exportCsvBtn) {
        elements.exportCsvBtn.addEventListener('click', exportToCSV);
    }
    
    // Search inputs
    elements.searchInput.addEventListener('input', handleSearchInput);
    elements.clearSearchBtn.addEventListener('click', clearSearch);
    
    // Filter chips
    elements.filterChips.forEach(chip => {
        chip.addEventListener('click', () => {
            elements.filterChips.forEach(c => c.classList.remove('active'));
            chip.classList.add('active');
            state.activeFilter = chip.getAttribute('data-type');
            renderTimeline();
        });
    });
    
    // Modal interactions
    elements.closeModalBtn.addEventListener('click', hideTweetModal);
    elements.cancelTweetBtn.addEventListener('click', hideTweetModal);
    elements.tweetTextarea.addEventListener('input', handleTweetTextareaInput);
    elements.publishTweetBtn.addEventListener('click', publishTweet);
    
    // Close modal on outside click
    elements.tweetModal.addEventListener('click', (e) => {
        if (e.target === elements.tweetModal) {
            hideTweetModal();
        }
    });
}

// Fetch releases from Flask API
async function fetchReleases() {
    if (state.loading) return;
    
    setLoadingState(true);
    
    try {
        const response = await fetch('/api/releases');
        if (!response.ok) {
            throw new Error(`Server returned status ${response.status}`);
        }
        
        const data = await response.json();
        
        state.releases = data.releases || [];
        
        // Update header last updated timestamp
        if (data.updated) {
            const formattedDate = formatFeedDate(data.updated);
            elements.feedStatusText.textContent = `Updated: ${formattedDate}`;
            elements.feedStatusIndicator.className = 'status-indicator';
        } else {
            elements.feedStatusText.textContent = 'Live Feed Connected';
            elements.feedStatusIndicator.className = 'status-indicator';
        }
        
        renderTimeline();
        
    } catch (error) {
        console.error('Error fetching release notes:', error);
        elements.feedStatusText.textContent = 'Connection Error';
        elements.feedStatusIndicator.className = 'status-indicator error';
        
        elements.errorMessage.textContent = error.message || 'Unable to connect to the server. Please check your network or try again.';
        setUIState('error');
    } finally {
        setLoadingState(false);
    }
}

// UI State Management helpers
function setLoadingState(isLoading) {
    state.loading = isLoading;
    if (isLoading) {
        elements.refreshBtn.classList.add('syncing');
        elements.refreshBtn.disabled = true;
        elements.feedStatusIndicator.className = 'status-indicator syncing';
        elements.feedStatusText.textContent = 'Syncing latest notes...';
        setUIState('loading');
    } else {
        elements.refreshBtn.classList.remove('syncing');
        elements.refreshBtn.disabled = false;
    }
}

function setUIState(mode) {
    elements.loadingState.classList.add('hidden');
    elements.errorState.classList.add('hidden');
    elements.emptyState.classList.add('hidden');
    elements.timeline.classList.add('hidden');
    
    if (mode === 'loading') {
        elements.loadingState.classList.remove('hidden');
    } else if (mode === 'error') {
        elements.errorState.classList.remove('hidden');
    } else if (mode === 'empty') {
        elements.emptyState.classList.remove('hidden');
    } else if (mode === 'timeline') {
        elements.timeline.classList.remove('hidden');
    }
}

// Handle Search Input
function handleSearchInput(e) {
    state.searchQuery = e.target.value.toLowerCase().trim();
    if (state.searchQuery) {
        elements.clearSearchBtn.style.display = 'flex';
    } else {
        elements.clearSearchBtn.style.display = 'none';
    }
    renderTimeline();
}

// Clear Search Input
function clearSearch() {
    elements.searchInput.value = '';
    state.searchQuery = '';
    elements.clearSearchBtn.style.display = 'none';
    elements.searchInput.focus();
    renderTimeline();
}

// Format the Atom feed ISO dates to reader-friendly format
function formatFeedDate(isoString) {
    try {
        const date = new Date(isoString);
        if (isNaN(date.getTime())) return isoString;
        
        return date.toLocaleDateString(undefined, {
            month: 'short',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
        });
    } catch {
        return isoString;
    }
}

// Render Timeline Feed with filters and search applied
function renderTimeline() {
    elements.timeline.innerHTML = '';
    
    let totalItemsCount = 0;
    let visibleItemsCount = 0;
    
    state.releases.forEach(release => {
        // Calculate items for stats
        totalItemsCount += release.updates.length;
        
        // Filter updates in this entry
        const filteredUpdates = release.updates.filter(update => {
            // Filter by type chip
            if (state.activeFilter !== 'all') {
                // Perform case-insensitive match for type
                if (update.type.toLowerCase() !== state.activeFilter.toLowerCase()) {
                    return false;
                }
            }
            
            // Filter by search query
            if (state.searchQuery) {
                const typeMatches = update.type.toLowerCase().includes(state.searchQuery);
                const contentMatches = update.content_text.toLowerCase().includes(state.searchQuery);
                const dateMatches = release.date.toLowerCase().includes(state.searchQuery);
                return typeMatches || contentMatches || dateMatches;
            }
            
            return true;
        });
        
        if (filteredUpdates.length > 0) {
            visibleItemsCount += filteredUpdates.length;
            
            // Render Day Block
            const dayBlock = document.createElement('div');
            dayBlock.className = 'day-block';
            
            // Day Header (Date Node & Date Title)
            const dayHeader = document.createElement('div');
            dayHeader.className = 'day-header';
            
            const dayNode = document.createElement('div');
            dayNode.className = 'day-node';
            
            const dayDate = document.createElement('h2');
            dayDate.className = 'day-date';
            dayDate.textContent = release.date;
            
            dayHeader.appendChild(dayNode);
            dayHeader.appendChild(dayDate);
            dayBlock.appendChild(dayHeader);
            
            // Day Cards container
            const dayCards = document.createElement('div');
            dayCards.className = 'day-cards';
            
            // Render each filtered update as a card
            filteredUpdates.forEach(update => {
                const card = document.createElement('div');
                card.className = 'update-card';
                card.setAttribute('data-type', update.type);
                
                // Card Header
                const cardHeader = document.createElement('div');
                cardHeader.className = 'card-header';
                
                const badge = document.createElement('span');
                badge.className = `update-badge ${getBadgeClass(update.type)}`;
                badge.textContent = update.type;
                
                const cardActions = document.createElement('div');
                cardActions.className = 'card-actions';
                
                // Copy Action Button
                const copyBtn = document.createElement('button');
                copyBtn.className = 'action-btn';
                copyBtn.title = 'Copy text to clipboard';
                copyBtn.innerHTML = `
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                        <rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect>
                        <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path>
                    </svg>
                `;
                copyBtn.addEventListener('click', () => copyToClipboard(update.content_text, release.date, update.type));
                
                // Tweet Action Button
                const tweetBtn = document.createElement('button');
                tweetBtn.className = 'action-btn btn-tweet';
                tweetBtn.title = 'Tweet about this update';
                tweetBtn.innerHTML = `
                    <svg viewBox="0 0 24 24" fill="currentColor">
                        <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/>
                    </svg>
                `;
                tweetBtn.addEventListener('click', () => showTweetModal(update, release));
                
                cardActions.appendChild(copyBtn);
                cardActions.appendChild(tweetBtn);
                
                cardHeader.appendChild(badge);
                cardHeader.appendChild(cardActions);
                card.appendChild(cardHeader);
                
                // Card HTML Content
                const cardContent = document.createElement('div');
                cardContent.className = 'card-content';
                cardContent.innerHTML = update.content_html;
                card.appendChild(cardContent);
                
                // Card Footer (Source Link)
                if (release.link) {
                    const cardFooter = document.createElement('div');
                    cardFooter.className = 'card-footer';
                    
                    const sourceLink = document.createElement('a');
                    sourceLink.href = release.link;
                    sourceLink.target = '_blank';
                    sourceLink.rel = 'noopener noreferrer';
                    sourceLink.innerHTML = `
                        <span>Google Documentation</span>
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                            <line x1="7" y1="17" x2="17" y2="7"></line>
                            <polyline points="7 7 17 7 17 17"></polyline>
                        </svg>
                    `;
                    cardFooter.appendChild(sourceLink);
                    card.appendChild(cardFooter);
                }
                
                dayCards.appendChild(card);
            });
            
            dayBlock.appendChild(dayCards);
            elements.timeline.appendChild(dayBlock);
        }
    });
    
    // Update count labels
    elements.visibleCount.textContent = visibleItemsCount;
    elements.totalCount.textContent = totalItemsCount;
    
    if (visibleItemsCount === 0) {
        setUIState('empty');
    } else {
        setUIState('timeline');
    }
}

// Get matching CSS class for badges
function getBadgeClass(type) {
    const t = type.toLowerCase();
    if (t.includes('feature')) return 'feature';
    if (t.includes('issue')) return 'issue';
    if (t.includes('breaking')) return 'breaking';
    if (t.includes('deprecation')) return 'deprecation';
    return 'general';
}

// Open tweet composer modal and prepare pre-filled content
function showTweetModal(update, release) {
    state.selectedUpdate = { update, release };
    
    // Format draft text
    // Format: 📢 BigQuery Release ([Date]): [Type]
    //         [Text description]
    //         Read more: [Link] #BigQuery #GCP
    const dateStr = release.date;
    const typeStr = update.type;
    const descText = update.content_text;
    const linkStr = release.link || 'https://cloud.google.com/bigquery';
    
    const intro = `📢 BigQuery Update (${dateStr}) | ${typeStr}\n\n`;
    const outro = `\n\nRead more: ${linkStr} #BigQuery #GCP`;
    
    // Limit description size to make sure it doesn't break character limits
    const maxDescLength = 280 - intro.length - outro.length;
    let finalDesc = descText;
    
    if (finalDesc.length > maxDescLength) {
        finalDesc = finalDesc.substring(0, maxDescLength - 3) + '...';
    }
    
    const draftText = `${intro}${finalDesc}${outro}`;
    
    elements.tweetTextarea.value = draftText;
    updateTweetCounter(draftText.length);
    
    elements.tweetModal.classList.remove('hidden');
    elements.tweetTextarea.focus();
}

function hideTweetModal() {
    elements.tweetModal.classList.add('hidden');
    state.selectedUpdate = null;
}

// Textarea input event handler
function handleTweetTextareaInput(e) {
    const textLength = e.target.value.length;
    updateTweetCounter(textLength);
}

// Update the character counter and circular progress ring
function updateTweetCounter(length) {
    const remaining = 280 - length;
    elements.charCounter.textContent = remaining;
    
    const percent = Math.min(length / 280, 1);
    const offset = RING_CIRCUMFERENCE - (percent * RING_CIRCUMFERENCE);
    
    elements.progressRingIndicator.style.strokeDashoffset = offset;
    
    // Update color states and button states
    if (length > 280) {
        elements.progressRingIndicator.style.stroke = '#f4212e'; // Red
        elements.charCounter.style.color = '#f4212e';
        elements.tweetLengthWarning.classList.remove('hidden');
        elements.publishTweetBtn.disabled = true;
        elements.publishTweetBtn.style.opacity = '0.5';
        elements.publishTweetBtn.style.cursor = 'not-allowed';
    } else if (length >= 260) {
        elements.progressRingIndicator.style.stroke = '#ffd400'; // Orange
        elements.charCounter.style.color = '#ffd400';
        elements.tweetLengthWarning.classList.add('hidden');
        elements.publishTweetBtn.disabled = false;
        elements.publishTweetBtn.style.opacity = '1';
        elements.publishTweetBtn.style.cursor = 'pointer';
    } else {
        elements.progressRingIndicator.style.stroke = '#1d9bf0'; // Twitter Blue
        elements.charCounter.style.color = '#71767b';
        elements.tweetLengthWarning.classList.add('hidden');
        elements.publishTweetBtn.disabled = false;
        elements.publishTweetBtn.style.opacity = '1';
        elements.publishTweetBtn.style.cursor = 'pointer';
    }
}

// Launch Twitter Web Intent to publish the tweet
function publishTweet() {
    const text = elements.tweetTextarea.value;
    if (text.length > 280) return;
    
    const intentUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}`;
    window.open(intentUrl, '_blank', 'noopener,noreferrer');
    hideTweetModal();
    showToast('Redirected to Twitter composer');
}

// Copy plain text content to clipboard
function copyToClipboard(text, date, type) {
    const fullText = `BigQuery Release (${date}) - [${type}]\n${text}`;
    
    navigator.clipboard.writeText(fullText).then(() => {
        showToast('Copied release notes to clipboard!');
    }).catch(err => {
        console.error('Failed to copy: ', err);
        showToast('Failed to copy to clipboard.');
    });
}

// Display temporary Toast notifications
function showToast(message) {
    elements.toastMessage.textContent = message;
    elements.toast.classList.remove('hidden');
    
    // Clear any existing timeouts to prevent overlapping
    if (state.toastTimeout) {
        clearTimeout(state.toastTimeout);
    }
    
    state.toastTimeout = setTimeout(() => {
        elements.toast.classList.add('hidden');
    }, 3000);
}

// Light/Dark Theme Toggling
function toggleTheme() {
    const isLight = document.body.classList.toggle('light-theme');
    localStorage.setItem('theme', isLight ? 'light' : 'dark');
}

function initTheme() {
    const savedTheme = localStorage.getItem('theme');
    if (savedTheme === 'light') {
        document.body.classList.add('light-theme');
    }
}

// Export Filtered Release Notes to CSV
function exportToCSV() {
    const filteredReleases = [];
    
    state.releases.forEach(release => {
        const updates = release.updates.filter(update => {
            // Apply chip filter
            if (state.activeFilter !== 'all' && update.type.toLowerCase() !== state.activeFilter.toLowerCase()) {
                return false;
            }
            // Apply search filter
            if (state.searchQuery) {
                const typeMatches = update.type.toLowerCase().includes(state.searchQuery);
                const contentMatches = update.content_text.toLowerCase().includes(state.searchQuery);
                const dateMatches = release.date.toLowerCase().includes(state.searchQuery);
                if (!typeMatches && !contentMatches && !dateMatches) return false;
            }
            return true;
        });
        
        updates.forEach(update => {
            filteredReleases.push({
                date: release.date,
                type: update.type,
                content: update.content_text,
                link: release.link
            });
        });
    });
    
    if (filteredReleases.length === 0) {
        showToast('No releases to export!');
        return;
    }
    
    // Construct CSV String
    const csvRows = [];
    csvRows.push(['Date', 'Type', 'Content', 'Link'].map(h => `"${h.replace(/"/g, '""')}"`).join(','));
    
    filteredReleases.forEach(row => {
        const values = [
            row.date,
            row.type,
            row.content,
            row.link
        ];
        csvRows.push(values.map(val => `"${(val || '').replace(/"/g, '""')}"`).join(','));
    });
    
    const csvContent = csvRows.join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    
    // Download Blob
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `bigquery_releases_${state.activeFilter}_${new Date().toISOString().slice(0, 10)}.csv`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    
    showToast('Exported CSV successfully!');
}
