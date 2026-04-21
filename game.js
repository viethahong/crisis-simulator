// Game Constants & Scenarios
const SCENARIOS = {
    FB_SCANDAL: {
        title: "Ngộ độc thực phẩm - Ăn Cùng Bà Tuyết",
        initialRep: 80,
        initialCrisis: 20,
        initialSentiment: 60,
        events: [
            { hour: 2, text: "Một TikToker nổi tiếng đăng clip tố cáo sản phẩm có dị vật.", type: "urgent" },
            { hour: 5, text: "Báo chí chính thống bắt đầu đưa tin về vụ việc.", type: "urgent" },
            { hour: 10, text: "Cơ quan chức năng yêu cầu kiểm tra nhà máy.", type: "urgent" },
            { hour: 18, text: "Làn sóng hashtag #TayChayBaTuyet đạt 1M lượt xem.", type: "urgent" }
        ],
        actions: [
            { id: 1, name: "Đăng thông cáo xin lỗi", icon: "file-text", cooldown: 15, effects: { rep: 12, crisis: -10, sentiment: 15 }, limit: 2, decay: true },
            { id: 2, name: "Tạm dừng sản xuất", icon: "pause-circle", cooldown: 40, effects: { rep: 25, crisis: -35, sentiment: 30 }, once: true },
            { id: 3, name: "Họp báo trực tuyến", icon: "video", cooldown: 60, effects: { rep: 20, crisis: -25, sentiment: 25 }, once: true },
            { id: 4, name: "Xóa các bình luận tiêu cực", icon: "trash-2", cooldown: 8, effects: { rep: -10, crisis: 5, sentiment: -20 }, limit: 5, decay: true },
            { id: 5, name: "Mời chuyên gia kiểm định", icon: "search", cooldown: 25, effects: { rep: 30, crisis: -15, sentiment: 35 }, once: true },
            { id: 6, name: "Im lặng quan sát", icon: "eye", cooldown: 10, effects: { rep: -8, crisis: 8, sentiment: -12 }, limit: 3 }
        ]
    }
};

// Game State
let state = {
    isPlaying: false,
    timer: 0,
    hour: 1,
    rep: 80,
    crisis: 20,
    sentiment: 60,
    stock: -0.5,
    virality: 1.2,
    cooldowns: {},
    actionCounts: {}, // Track how many times each action was used
    feed: []
};

// UI Elements
const els = {
    timer: document.getElementById('timer'),
    hour: document.getElementById('hour-display'),
    repVal: document.getElementById('rep-value'),
    repBar: document.getElementById('rep-bar'),
    crisisVal: document.getElementById('crisis-value'),
    crisisBar: document.getElementById('crisis-bar'),
    sentimentVal: document.getElementById('sentiment-value'),
    sentimentBar: document.getElementById('sentiment-bar'),
    stockVal: document.getElementById('stock-value'),
    viralityVal: document.getElementById('virality-value'),
    feed: document.getElementById('feed'),
    actionsGrid: document.getElementById('actions-grid'),
    overlay: document.getElementById('modal-overlay'),
    modal: document.getElementById('modal-content'),
    startScreen: document.getElementById('start-screen'),
    startBtn: document.getElementById('start-btn'),
    gameContainer: document.getElementById('game-container')
};

// Initialize Lucide
lucide.createIcons();

// Helper: Format Time
function formatTime(seconds) {
    const m = Math.floor(seconds / 60).toString().padStart(2, '0');
    const s = (seconds % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
}

// Update UI
function updateUI() {
    els.timer.innerText = formatTime(state.timer);
    els.hour.innerText = `H-${state.hour.toString().padStart(2, '0')}`;
    
    // Stats
    els.repVal.innerText = `${Math.round(state.rep)}%`;
    els.repBar.style.width = `${state.rep}%`;
    
    els.crisisVal.innerText = `${Math.round(state.crisis)}%`;
    els.crisisBar.style.width = `${state.crisis}%`;
    
    els.sentimentVal.innerText = `${Math.round(state.sentiment)}%`;
    els.sentimentBar.style.width = `${state.sentiment}%`;
    
    els.stockVal.innerText = `${state.stock.toFixed(1)}%`;
    els.viralityVal.innerText = `${state.virality.toFixed(1)}x`;

    // Colors
    if (state.rep < 30) els.repBar.classList.add('bg-red-500');
    else els.repBar.classList.remove('bg-red-500');
}

// Add to Feed
function addToFeed(text, type = 'update') {
    const div = document.createElement('div');
    div.className = 'feed-item p-4 rounded-2xl bg-white/5 border border-white/5 flex gap-3 items-start';
    
    const icon = type === 'urgent' ? 'alert-circle' : 'info';
    const color = type === 'urgent' ? 'text-red-500' : 'text-blue-400';
    
    div.innerHTML = `
        <div class="mt-1"><i data-lucide="${icon}" class="w-4 h-4 ${color}"></i></div>
        <div class="flex-1">
            <div class="flex justify-between items-center mb-1">
                <span class="status-tag tag-${type}">${type}</span>
                <span class="text-[10px] text-gray-500 font-mono">${formatTime(state.timer)}</span>
            </div>
            <p class="text-sm leading-relaxed">${text}</p>
        </div>
    `;
    
    els.feed.prepend(div);
    lucide.createIcons();
    
    // Limit feed items
    if (els.feed.children.length > 15) els.feed.lastChild.remove();
}

// Action Handlers
function performAction(action) {
    if (state.cooldowns[action.id]) return;

    // Increment count
    state.actionCounts[action.id] = (state.actionCounts[action.id] || 0) + 1;
    const usageCount = state.actionCounts[action.id];

    // Calculate dynamic effects
    let finalEffects = { ...action.effects };
    
    if (action.decay && usageCount > 1) {
        // Diminishing returns: each subsequent use is 50% less effective and adds a penalty
        const multiplier = Math.pow(0.5, usageCount - 1);
        finalEffects.rep = Math.round(finalEffects.rep * multiplier) - (5 * usageCount);
        finalEffects.sentiment = Math.round(finalEffects.sentiment * multiplier) - (5 * usageCount);
        finalEffects.crisis = Math.round(finalEffects.crisis * multiplier) + (5 * usageCount);
        
        addToFeed(`Cảnh báo: Việc lặp lại hành động [${action.name}] đang gây phản tác dụng.`, 'urgent');
    }

    // Apply effects
    state.rep = Math.min(100, Math.max(0, state.rep + finalEffects.rep));
    state.crisis = Math.min(100, Math.max(0, state.crisis + finalEffects.crisis));
    state.sentiment = Math.min(100, Math.max(0, state.sentiment + finalEffects.sentiment));
    
    addToFeed(`Hành động: [${action.name}] (Lần ${usageCount}).`, 'update');
    
    // Set Cooldown
    state.cooldowns[action.id] = action.cooldown;
    const btn = document.getElementById(`btn-${action.id}`);
    const overlay = btn.querySelector('.cooldown-overlay');
    btn.disabled = true;
    
    overlay.style.width = '100%';
    overlay.style.transition = `width ${action.cooldown}s linear`;
    setTimeout(() => {
        overlay.style.width = '0%';
    }, 50);

    setTimeout(() => {
        state.cooldowns[action.id] = 0;
        // Re-render to check limits
        renderActions();
    }, action.cooldown * 1000);

    updateUI();
}

// Render Actions
function renderActions() {
    const scenario = SCENARIOS.FB_SCANDAL;
    els.actionsGrid.innerHTML = '';
    scenario.actions.forEach(action => {
        const count = state.actionCounts[action.id] || 0;
        const isDisabled = (action.once && count >= 1) || (action.limit && count >= action.limit);
        
        const btn = document.createElement('button');
        btn.id = `btn-${action.id}`;
        btn.className = `action-btn group ${isDisabled ? 'opacity-40 cursor-not-allowed grayscale' : ''}`;
        btn.disabled = isDisabled;
        
        btn.innerHTML = `
            <div class="flex items-center gap-3">
                <div class="w-10 h-10 rounded-xl bg-white/5 flex items-center justify-center group-hover:bg-white/10 transition-colors">
                    <i data-lucide="${action.icon}" class="w-5 h-5 text-gray-400 group-hover:text-white"></i>
                </div>
                <div class="flex-1">
                    <div class="flex justify-between items-center">
                        <h4 class="text-sm font-bold">${action.name}</h4>
                        <span class="text-[9px] font-mono opacity-50">${action.once ? 'ONCE' : `${count}/${action.limit || '∞'}`}</span>
                    </div>
                    <p class="text-[10px] text-gray-500 uppercase">CD: ${action.cooldown}s</p>
                </div>
            </div>
            <div class="cooldown-overlay"></div>
        `;
        
        if (!isDisabled) {
            btn.onclick = () => performAction(action);
        }
        
        els.actionsGrid.appendChild(btn);
    });
    lucide.createIcons();
}

// Game Loop
function startGame() {
    state.isPlaying = true;
    els.startScreen.classList.add('hidden');
    els.gameContainer.classList.remove('opacity-0');
    renderActions();
    addToFeed("Khủng hoảng bắt đầu! Bạn có 24 giờ để kiểm soát tình hình.", "urgent");

    const loop = setInterval(() => {
        if (!state.isPlaying) {
            clearInterval(loop);
            return;
        }

        state.timer++;
        
        // Every 5 seconds = 1 hour in game
        if (state.timer % 5 === 0) {
            state.hour++;
            
            // Natural decay
            state.crisis += 1.5;
            state.rep -= 0.5;
            state.stock -= 0.1;
            
            // Trigger Events
            const scenario = SCENARIOS.FB_SCANDAL;
            const event = scenario.events.find(e => e.hour === state.hour);
            if (event) {
                addToFeed(event.text, event.type);
            }
        }

        updateUI();

        // Check End Conditions
        if (state.rep <= 0 || state.hour >= 24) {
            endGame(state.rep > 0);
            clearInterval(loop);
        }
    }, 1000);
}

function endGame(isVictory) {
    state.isPlaying = false;
    els.overlay.classList.remove('pointer-events-none', 'opacity-0');
    els.modal.classList.remove('scale-90');
    
    els.modal.innerHTML = `
        <div class="text-center">
            <div class="mb-6 inline-block p-4 ${isVictory ? 'bg-green-500' : 'bg-red-600'} rounded-2xl">
                <i data-lucide="${isVictory ? 'trophy' : 'x-circle'}" class="w-12 h-12 text-white"></i>
            </div>
            <h2 class="text-3xl font-black font-outfit uppercase mb-2">${isVictory ? 'CHIẾN THẮNG!' : 'THẤT BẠI!'}</h2>
            <p class="text-gray-400 mb-8">${isVictory ? 'Bạn đã bảo vệ thành công uy tín của công ty qua cơn bão truyền thông.' : 'Công ty đã sụp đổ. Uy tín của bạn đã chạm đáy.'}</p>
            
            <div class="grid grid-cols-2 gap-4 mb-8">
                <div class="p-4 bg-white/5 rounded-2xl border border-white/5">
                    <p class="text-[10px] text-gray-500 uppercase">Reputation</p>
                    <p class="text-2xl font-bold">${Math.round(state.rep)}%</p>
                </div>
                <div class="p-4 bg-white/5 rounded-2xl border border-white/5">
                    <p class="text-[10px] text-gray-500 uppercase">Crisis Level</p>
                    <p class="text-2xl font-bold">${Math.round(state.crisis)}%</p>
                </div>
            </div>
            
            <button onclick="location.reload()" class="w-full py-4 bg-white text-black font-black uppercase tracking-widest rounded-xl hover:bg-gray-200 transition-all">
                Chơi lại
            </button>
        </div>
    `;
    lucide.createIcons();
}

// Start Button
els.startBtn.onclick = startGame;
