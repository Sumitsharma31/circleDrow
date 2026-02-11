/* ========================================
   PERFECT CIRCLE CHALLENGE
   A viral browser game for drawing perfect circles
   ======================================== */

// ========================================
// CANVAS SETUP
// ========================================
const canvas = document.getElementById('drawingCanvas');
const ctx = canvas.getContext('2d');

// ========================================
// GAME STATE - Declare before use
// ========================================
let isDrawing = false;
let currentDrawing = []; // Array of {x, y} points
let analysisResult = null;

// Set canvas size to match container
function resizeCanvas() {
    const container = canvas.parentElement;
    const size = Math.min(container.clientWidth, container.clientHeight);
    canvas.width = size;
    canvas.height = size;

    // Redraw if we have stored data
    if (currentDrawing.length > 0) {
        drawStoredPath();
    }
}

// Initialize canvas size
resizeCanvas();
window.addEventListener('resize', resizeCanvas);

// ========================================
// DOM ELEMENTS
// ========================================
const instruction = document.getElementById('instruction');
const resultsPanel = document.getElementById('resultsPanel');
const scoreNumber = document.getElementById('scoreNumber');
const rankLabel = document.getElementById('rankLabel');
const bestScoreDisplay = document.getElementById('bestScore');
const attemptsDisplay = document.getElementById('attempts');
const retryBtn = document.getElementById('retryBtn');
const shareBtn = document.getElementById('shareBtn');
const downloadBtn = document.getElementById('downloadBtn');

// LocalStorage keys
const STORAGE_KEYS = {
    BEST_SCORE: 'perfectCircle_bestScore',
    ATTEMPTS: 'perfectCircle_attempts'
};

// ========================================
// DRAWING INPUT CAPTURE
// How we capture mouse and touch input
// ========================================

/**
 * Get the correct position from mouse or touch event
 * Handles both desktop and mobile input
 */
function getInputPosition(e) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;

    let clientX, clientY;

    // Touch event
    if (e.touches && e.touches.length > 0) {
        clientX = e.touches[0].clientX;
        clientY = e.touches[0].clientY;
    }
    // Mouse event
    else {
        clientX = e.clientX;
        clientY = e.clientY;
    }

    return {
        x: (clientX - rect.left) * scaleX,
        y: (clientY - rect.top) * scaleY
    };
}

/**
 * Start drawing
 */
function startDrawing(e) {
    e.preventDefault();
    isDrawing = true;
    currentDrawing = [];

    // Clear canvas
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Hide instruction and results
    instruction.style.opacity = '0';
    resultsPanel.classList.add('hidden');

    // Add first point
    const pos = getInputPosition(e);
    currentDrawing.push(pos);
}

/**
 * Continue drawing
 */
function draw(e) {
    if (!isDrawing) return;
    e.preventDefault();

    const pos = getInputPosition(e);
    currentDrawing.push(pos);

    // Draw the line segment
    if (currentDrawing.length > 1) {
        const prevPoint = currentDrawing[currentDrawing.length - 2];

        ctx.strokeStyle = '#6366f1';
        ctx.lineWidth = 3;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';

        ctx.beginPath();
        ctx.moveTo(prevPoint.x, prevPoint.y);
        ctx.lineTo(pos.x, pos.y);
        ctx.stroke();
    }
}

/**
 * Stop drawing and analyze
 */
function stopDrawing(e) {
    if (!isDrawing) return;
    e.preventDefault();

    isDrawing = false;

    // Need at least 10 points for analysis
    if (currentDrawing.length < 10) {
        resetDrawing();
        instruction.textContent = 'Draw a bigger circle!';
        instruction.style.opacity = '0.8';
        setTimeout(() => {
            instruction.textContent = 'Click and drag to draw a circle';
        }, 2000);
        return;
    }

    // Analyze the drawing
    analyzeCircle();
}

/**
 * Redraw the stored path (used after resize)
 */
function drawStoredPath() {
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    if (currentDrawing.length > 1) {
        ctx.strokeStyle = '#6366f1';
        ctx.lineWidth = 3;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';

        ctx.beginPath();
        ctx.moveTo(currentDrawing[0].x, currentDrawing[0].y);

        for (let i = 1; i < currentDrawing.length; i++) {
            ctx.lineTo(currentDrawing[i].x, currentDrawing[i].y);
        }

        ctx.stroke();
    }
}

// ========================================
// EVENT LISTENERS
// Support both mouse and touch
// ========================================

// Mouse events
canvas.addEventListener('mousedown', startDrawing);
canvas.addEventListener('mousemove', draw);
canvas.addEventListener('mouseup', stopDrawing);
canvas.addEventListener('mouseleave', stopDrawing);

// Touch events
canvas.addEventListener('touchstart', startDrawing, { passive: false });
canvas.addEventListener('touchmove', draw, { passive: false });
canvas.addEventListener('touchend', stopDrawing, { passive: false });
canvas.addEventListener('touchcancel', stopDrawing, { passive: false });

// Button events
retryBtn.addEventListener('click', resetDrawing);
shareBtn.addEventListener('click', shareScore);
downloadBtn.addEventListener('click', downloadImage);

// ========================================
// CIRCLE ANALYSIS ALGORITHM
// Mathematical analysis of the drawn shape
// ========================================

/**
 * Main analysis function
 * Calculates how close the drawing is to a perfect circle
 */
function analyzeCircle() {
    // Step 1: Find the geometric center
    // Average of all x and y coordinates
    const center = calculateCenter(currentDrawing);

    // Step 2: Calculate distances from center
    const distances = currentDrawing.map(point => {
        const dx = point.x - center.x;
        const dy = point.y - center.y;
        return Math.sqrt(dx * dx + dy * dy);
    });

    // Step 3: Calculate average radius
    const avgRadius = distances.reduce((sum, d) => sum + d, 0) / distances.length;

    // Step 4: Calculate deviation (standard deviation)
    // Measures how much the distances vary from the average
    const variance = distances.reduce((sum, d) => {
        const diff = d - avgRadius;
        return sum + (diff * diff);
    }, 0) / distances.length;

    const standardDeviation = Math.sqrt(variance);

    // Step 5: Calculate accuracy score (0-100%)
    // Lower deviation = higher accuracy
    // We normalize the deviation relative to the radius
    const deviationRatio = standardDeviation / avgRadius;

    // Convert to percentage (exponential curve for better scoring)
    // Perfect circle has deviation ratio near 0
    const accuracy = Math.max(0, Math.min(100,
        100 * Math.exp(-deviationRatio * 10)
    ));

    // Step 6: Store analysis result
    analysisResult = {
        center,
        avgRadius,
        accuracy: parseFloat(accuracy.toFixed(1)),
        standardDeviation,
        pointCount: currentDrawing.length
    };

    // Step 7: Display results
    displayResults();

    // Step 8: Draw results on canvas
    drawResultsOnCanvas();
}

/**
 * Calculate the geometric center (centroid)
 * Average position of all points
 */
function calculateCenter(points) {
    const sum = points.reduce((acc, point) => {
        acc.x += point.x;
        acc.y += point.y;
        return acc;
    }, { x: 0, y: 0 });

    return {
        x: sum.x / points.length,
        y: sum.y / points.length
    };
}

/**
 * Draw results overlay on canvas
 * Shows score and rank directly on the canvas
 */
function drawResultsOnCanvas() {
    const { accuracy } = analysisResult;
    const rank = getRank(accuracy);

    // Draw semi-transparent overlay
    ctx.fillStyle = 'rgba(0, 0, 0, 0.75)';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Draw the user's circle again (semi-transparent)
    if (currentDrawing.length > 1) {
        ctx.strokeStyle = 'rgba(99, 102, 241, 0.4)';
        ctx.lineWidth = 2;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';

        ctx.beginPath();
        ctx.moveTo(currentDrawing[0].x, currentDrawing[0].y);

        for (let i = 1; i < currentDrawing.length; i++) {
            ctx.lineTo(currentDrawing[i].x, currentDrawing[i].y);
        }

        ctx.stroke();
    }

    // Calculate center position for text
    const centerX = canvas.width / 2;
    const centerY = canvas.height / 2;

    // Draw accuracy score
    ctx.fillStyle = '#ffffff';
    ctx.font = `bold ${canvas.width * 0.15}px Arial`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = rank.color;
    ctx.shadowBlur = 20;
    ctx.fillText(`${accuracy}%`, centerX, centerY - canvas.height * 0.08);

    // Draw rank label
    ctx.font = `bold ${canvas.width * 0.06}px Arial`;
    ctx.fillStyle = rank.color;
    ctx.shadowColor = rank.color;
    ctx.shadowBlur = 15;
    ctx.fillText(rank.label, centerX, centerY + canvas.height * 0.08);

    // Draw "YOUR SCORE" label above
    ctx.font = `${canvas.width * 0.04}px Arial`;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
    ctx.shadowBlur = 5;
    ctx.fillText('YOUR SCORE', centerX, centerY - canvas.height * 0.18);

    // Reset shadow
    ctx.shadowBlur = 0;
}

// ========================================
// RANKING SYSTEM
// Fun labels based on accuracy
// ========================================
function getRank(accuracy) {
    if (accuracy >= 99) return { label: '🏆 Circle God', color: '#fbbf24' };
    if (accuracy >= 95) return { label: '✨ Almost Perfect', color: '#a78bfa' };
    if (accuracy >= 90) return { label: '🎯 Excellent', color: '#34d399' };
    if (accuracy >= 80) return { label: '👍 Very Good', color: '#60a5fa' };
    if (accuracy >= 70) return { label: '😊 Good', color: '#818cf8' };
    if (accuracy >= 60) return { label: '🙂 Not Bad', color: '#94a3b8' };
    if (accuracy >= 50) return { label: '😐 Human', color: '#cbd5e1' };
    if (accuracy >= 30) return { label: '😅 Needs Practice', color: '#fb923c' };
    if (accuracy >= 10) return { label: '🥔 Potato', color: '#f87171' };
    return { label: '🌀 Abstract Art', color: '#e879f9' };
}

// ========================================
// DISPLAY FUNCTIONS
// ========================================

/**
 * Display analysis results to user
 */
function displayResults() {
    const { accuracy } = analysisResult;
    const rank = getRank(accuracy);

    // Update score display
    scoreNumber.textContent = `${accuracy}%`;
    rankLabel.textContent = rank.label;
    rankLabel.style.color = rank.color;

    // Update stats
    updateStats(accuracy);

    // Show results panel
    resultsPanel.classList.remove('hidden');
}

/**
 * Update and display statistics
 * Manages localStorage for best score and attempts
 */
function updateStats(currentScore) {
    // Get stored values
    let bestScore = parseFloat(localStorage.getItem(STORAGE_KEYS.BEST_SCORE)) || 0;
    let attempts = parseInt(localStorage.getItem(STORAGE_KEYS.ATTEMPTS)) || 0;

    // Increment attempts
    attempts++;
    localStorage.setItem(STORAGE_KEYS.ATTEMPTS, attempts);

    // Update best score if current is better
    if (currentScore > bestScore) {
        bestScore = currentScore;
        localStorage.setItem(STORAGE_KEYS.BEST_SCORE, bestScore.toFixed(1));

        // Add celebration effect for new record
        scoreNumber.style.animation = 'none';
        setTimeout(() => {
            scoreNumber.style.animation = 'pulse 0.5s ease';
        }, 10);
    }

    // Display stats
    bestScoreDisplay.textContent = `${bestScore.toFixed(1)}%`;
    attemptsDisplay.textContent = attempts;
}

/**
 * Reset drawing and UI
 */
function resetDrawing() {
    currentDrawing = [];
    analysisResult = null;

    // Clear canvas
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Reset UI
    instruction.style.opacity = '0.8';
    instruction.textContent = 'Click and drag to draw a circle';
    resultsPanel.classList.add('hidden');
}

// ========================================
// SHARING FEATURES
// Web Share API and download functionality
// ========================================

/**
 * Share score using Web Share API or clipboard
 */
async function shareScore() {
    if (!analysisResult) return;

    const { accuracy } = analysisResult;
    const rank = getRank(accuracy);
    const shareText = `🎯 I drew a ${accuracy}% perfect circle! ${rank.label}\n\nCan you beat me? Try the Perfect Circle Challenge!`;

    // Try Web Share API (mobile)
    if (navigator.share) {
        try {
            await navigator.share({
                title: 'Perfect Circle Challenge',
                text: shareText,
                url: window.location.href
            });
        } catch (error) {
            // User cancelled or error occurred
            if (error.name !== 'AbortError') {
                fallbackShare(shareText);
            }
        }
    } else {
        // Fallback to clipboard
        fallbackShare(shareText);
    }
}

/**
 * Fallback sharing method - copy to clipboard
 */
function fallbackShare(text) {
    navigator.clipboard.writeText(text).then(() => {
        // Show feedback
        const originalText = shareBtn.innerHTML;
        shareBtn.innerHTML = '<span class="btn-icon">✅</span> Copied!';
        shareBtn.style.background = '#10b981';

        setTimeout(() => {
            shareBtn.innerHTML = originalText;
            shareBtn.style.background = '';
        }, 2000);
    }).catch(() => {
        // If clipboard also fails, show alert
        alert('Share text:\n\n' + text);
    });
}

/**
 * Download canvas as image
 */
function downloadImage() {
    if (!analysisResult) return;

    // Add score overlay to canvas
    const tempCanvas = document.createElement('canvas');
    tempCanvas.width = canvas.width;
    tempCanvas.height = canvas.height;
    const tempCtx = tempCanvas.getContext('2d');

    // Copy current canvas
    tempCtx.drawImage(canvas, 0, 0);

    // Add score text
    tempCtx.fillStyle = 'rgba(0, 0, 0, 0.7)';
    tempCtx.fillRect(0, 0, tempCanvas.width, 80);

    tempCtx.fillStyle = '#fff';
    tempCtx.font = 'bold 32px Arial';
    tempCtx.textAlign = 'center';
    tempCtx.fillText(`${analysisResult.accuracy}% Perfect`, tempCanvas.width / 2, 50);

    // Convert to image and download
    tempCanvas.toBlob((blob) => {
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.download = `perfect-circle-${analysisResult.accuracy}.png`;
        link.href = url;
        link.click();
        URL.revokeObjectURL(url);

        // Show feedback
        const originalText = downloadBtn.innerHTML;
        downloadBtn.innerHTML = '<span class="btn-icon">✅</span> Saved!';
        downloadBtn.style.background = '#10b981';

        setTimeout(() => {
            downloadBtn.innerHTML = originalText;
            downloadBtn.style.background = '';
        }, 2000);
    });
}

// ========================================
// PULSE ANIMATION (for new records)
// ========================================
const style = document.createElement('style');
style.textContent = `
    @keyframes pulse {
        0%, 100% { transform: scale(1); }
        50% { transform: scale(1.1); }
    }
`;
document.head.appendChild(style);

// ========================================
// INITIALIZE
// Load stored stats on page load
// ========================================
window.addEventListener('DOMContentLoaded', () => {
    const bestScore = parseFloat(localStorage.getItem(STORAGE_KEYS.BEST_SCORE)) || 0;
    const attempts = parseInt(localStorage.getItem(STORAGE_KEYS.ATTEMPTS)) || 0;

    bestScoreDisplay.textContent = `${bestScore.toFixed(1)}%`;
    attemptsDisplay.textContent = attempts;
});

// ========================================
// PREVENT ACCIDENTAL NAVIGATION
// ========================================
window.addEventListener('beforeunload', (e) => {
    if (isDrawing) {
        e.preventDefault();
        e.returnValue = '';
    }
});
