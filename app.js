/* 
  =========================================
  MINDFLOW OS - APPLICATION CORE LOGIC
  =========================================
*/

// --- Quotes Database ---
const QUOTES = [
  { text: "Cách tốt nhất để dự đoán tương lai là tự kiến tạo ra nó.", author: "Alan Kay" },
  { text: "Đừng đếm ngày, hãy làm cho những ngày đáng được đếm.", author: "Muhammad Ali" },
  { text: "Sự tập trung là bí mật lớn nhất của mọi thành công.", author: "Ralph Waldo Emerson" },
  { text: "Hành trình vạn dặm khởi đầu từ một bước chân.", author: "Lão Tử" },
  { text: "Hiệu suất không phải là làm nhiều hơn, mà là làm có chủ đích hơn.", author: "Gary Keller" },
  { text: "Chúng ta là những gì chúng ta thường xuyên làm. Sự xuất sắc do đó không phải là một hành động mà là một thói quen.", author: "Aristotle" },
  { text: "Thời gian của bạn là có hạn, đừng lãng phí nó để sống cuộc đời của người khác.", author: "Steve Jobs" }
];

// --- State Management ---
const AppState = {
  data: {
    theme: 'dark',
    tasks: [],
    habits: [],
    finance: [],
    journal: {}, // Format: { "YYYY-MM-DD": { mood: 3, note: "..." } }
  },

  load() {
    const saved = localStorage.getItem('mindflow_os_state');
    if (saved) {
      try {
        this.data = JSON.parse(saved);
        // Ensure data structures are backward compatible
        if (!this.data.tasks) this.data.tasks = [];
        if (!this.data.habits) this.data.habits = [];
        if (!this.data.finance) this.data.finance = [];
        if (!this.data.journal) this.data.journal = {};
      } catch (e) {
        console.error("Lỗi khi tải dữ liệu từ localStorage", e);
      }
    }
  },

  save() {
    localStorage.setItem('mindflow_os_state', JSON.stringify(this.data));
    this.syncDashboard();
  },

  syncDashboard() {
    // We update global stats on dashboard when saving state
    renderDashboardStats();
  }
};

// --- Custom Procedural Audio Engine (Web Audio API) ---
const SoundEngine = {
  ctx: null,
  activeSounds: {}, // Tracks running nodes: { lofi: { synthInterval, gainNode }, rain: { sourceNode, gainNode } }

  init() {
    if (!this.ctx) {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
    }
  },

  createNoiseBuffer(type = 'pink') {
    const bufferSize = this.ctx.sampleRate * 2;
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      
      if (type === 'pink') {
        b0 = 0.99886 * b0 + white * 0.0555179;
        b1 = 0.99332 * b1 + white * 0.0750759;
        b2 = 0.96900 * b2 + white * 0.1538520;
        b3 = 0.86650 * b3 + white * 0.3104856;
        b4 = 0.55000 * b4 + white * 0.5329522;
        b5 = -0.7616 * b5 - white * 0.0168980;
        data[i] = b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362;
        data[i] *= 0.11; // Normalization
        b6 = white * 0.115926;
      } else if (type === 'brown') {
        b0 = (b0 + (0.02 * white)) / 1.02;
        data[i] = b0 * 3.5;
      } else {
        data[i] = white * 0.25;
      }
    }
    return buffer;
  },

  startSound(name, volume) {
    this.init();
    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }

    if (this.activeSounds[name]) return; // Already playing

    const gainNode = this.ctx.createGain();
    gainNode.gain.setValueAtTime(volume, this.ctx.currentTime);
    gainNode.connect(this.ctx.destination);

    if (name === 'rain') {
      // Rain uses pink noise with lowpass filter
      const bufferNode = this.ctx.createBufferSource();
      bufferNode.buffer = this.createNoiseBuffer('pink');
      bufferNode.loop = true;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(900, this.ctx.currentTime);

      bufferNode.connect(filter);
      filter.connect(gainNode);
      bufferNode.start(0);

      this.activeSounds[name] = { source: bufferNode, gain: gainNode };
    } 
    else if (name === 'cafe') {
      // Cafe uses brown noise (rumble) and simulated high-passed clicks
      const bufferNode = this.ctx.createBufferSource();
      bufferNode.buffer = this.createNoiseBuffer('brown');
      bufferNode.loop = true;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(250, this.ctx.currentTime);
      filter.Q.setValueAtTime(0.7, this.ctx.currentTime);

      bufferNode.connect(filter);
      filter.connect(gainNode);
      bufferNode.start(0);

      // Procedural cafe cup clinks
      const clinkInterval = setInterval(() => {
        if (!this.activeSounds[name]) return;
        this.triggerCafeClink(gainNode);
      }, 3500);

      this.activeSounds[name] = { source: bufferNode, interval: clinkInterval, gain: gainNode };
    } 
    else if (name === 'forest') {
      // Forest combines low wind noise with bird chirps
      const bufferNode = this.ctx.createBufferSource();
      bufferNode.buffer = this.createNoiseBuffer('pink');
      bufferNode.loop = true;

      const windFilter = this.ctx.createBiquadFilter();
      windFilter.type = 'lowpass';
      windFilter.frequency.setValueAtTime(300, this.ctx.currentTime);

      // LFO to modulate wind strength
      const lfo = this.ctx.createOscillator();
      lfo.frequency.value = 0.1; // slow wind gusts
      const lfoGain = this.ctx.createGain();
      lfoGain.gain.value = 0.15;
      lfo.connect(lfoGain);
      lfoGain.connect(gainNode.gain);
      lfo.start();

      bufferNode.connect(windFilter);
      windFilter.connect(gainNode);
      bufferNode.start(0);

      // Random bird chirps
      const chirpInterval = setInterval(() => {
        if (!this.activeSounds[name]) return;
        this.triggerBirdChirp(gainNode);
      }, 5000);

      this.activeSounds[name] = { source: bufferNode, lfo: lfo, interval: chirpInterval, gain: gainNode };
    } 
    else if (name === 'lofi') {
      // Procedural Lofi synthesizer progression
      const synthInterval = this.startLofiSynthLoop(gainNode);
      this.activeSounds[name] = { interval: synthInterval, gain: gainNode };
    }

    this.updateVisualizer();
  },

  stopSound(name) {
    if (!this.activeSounds[name]) return;

    const sound = this.activeSounds[name];
    if (sound.source) {
      try { sound.source.stop(); } catch (e) {}
    }
    if (sound.lfo) {
      try { sound.lfo.stop(); } catch (e) {}
    }
    if (sound.interval) {
      clearInterval(sound.interval);
    }
    
    sound.gain.disconnect();
    delete this.activeSounds[name];

    this.updateVisualizer();
  },

  setVolume(name, volume) {
    if (this.activeSounds[name]) {
      this.activeSounds[name].gain.gain.setValueAtTime(volume, this.ctx.currentTime);
    }
  },

  updateVisualizer() {
    const visualizer = document.getElementById('focus-sound-visualizer');
    if (visualizer) {
      const isAnyPlaying = Object.keys(this.activeSounds).length > 0;
      if (isAnyPlaying) {
        visualizer.classList.add('active');
      } else {
        visualizer.classList.remove('active');
      }
    }
  },

  triggerCafeClink(outputNode) {
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(2000 + Math.random() * 800, this.ctx.currentTime);

    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(2500, this.ctx.currentTime);

    gain.gain.setValueAtTime(0, this.ctx.currentTime);
    gain.gain.linearRampToValueAtTime(0.04 * Math.random(), this.ctx.currentTime + 0.05);
    gain.gain.exponentialRampToValueAtTime(0.0001, this.ctx.currentTime + 0.8);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(outputNode);

    osc.start();
    osc.stop(this.ctx.currentTime + 0.9);
  },

  triggerBirdChirp(outputNode) {
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'sine';
    const now = this.ctx.currentTime;
    
    // Quick bird frequency sweep
    const baseFreq = 2200 + Math.random() * 600;
    osc.frequency.setValueAtTime(baseFreq, now);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.6, now + 0.15);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.9, now + 0.25);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.5, now + 0.35);

    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(0.03, now + 0.05);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.4);

    osc.connect(gain);
    gain.connect(outputNode);

    osc.start();
    osc.stop(now + 0.45);
  },

  startLofiSynthLoop(outputNode) {
    const chords = [
      [110.00, 164.81, 196.00, 261.63], // Am7 (A2, E3, G3, C4)
      [146.83, 185.00, 220.00, 277.18], // D7 (D3, F#3, A3, C#4)
      [196.00, 246.94, 293.66, 369.99], // Gmaj7 (G3, B3, D4, F#4)
      [130.81, 164.81, 196.00, 246.94]  // Cmaj7 (C3, E3, G3, B3)
    ];
    let chordIndex = 0;

    const playChord = () => {
      const now = this.ctx.currentTime;
      const notes = chords[chordIndex];
      chordIndex = (chordIndex + 1) % chords.length;

      // Play each note in the chord with slight strum delay
      notes.forEach((freq, i) => {
        const osc = this.ctx.createOscillator();
        const filter = this.ctx.createBiquadFilter();
        const gain = this.ctx.createGain();

        // Warm triangle wave
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now + i * 0.04);
        
        // Lowpass to make it warm and soft (Lofi)
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(600, now);

        // Smooth volume envelope
        gain.gain.setValueAtTime(0, now + i * 0.04);
        gain.gain.linearRampToValueAtTime(0.12, now + i * 0.04 + 0.1);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.04 + 3.8);

        osc.connect(filter);
        filter.connect(gain);
        gain.connect(outputNode);

        osc.start(now + i * 0.04);
        osc.stop(now + i * 0.04 + 4);
      });
    };

    // Trigger first chord immediately
    playChord();
    return setInterval(playChord, 4000);
  },

  playAlertTone() {
    this.init();
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const now = this.ctx.currentTime;

    osc.type = 'sine';
    osc.frequency.setValueAtTime(880, now);
    osc.frequency.exponentialRampToValueAtTime(1200, now + 0.15);
    osc.frequency.exponentialRampToValueAtTime(880, now + 0.3);

    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(0.3, now + 0.05);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.6);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start();
    osc.stop(now + 0.6);
  }
};

// --- Box Breathing Guided Module ---
const BreathingGuide = {
  intervalId: null,
  isRunning: false,
  stage: 0, // 0: Inhale, 1: Hold, 2: Exhale, 3: Hold
  instructions: ["Hít Vào...", "Giữ Hơi...", "Thở Ra...", "Giữ Hơi..."],

  init() {
    const toggleBtn = document.getElementById('btn-breathing-toggle');
    if (toggleBtn) {
      toggleBtn.addEventListener('click', () => this.toggle());
    }
  },

  toggle() {
    if (this.isRunning) {
      this.stop();
    } else {
      this.start();
    }
  },

  start() {
    this.isRunning = true;
    const toggleBtn = document.getElementById('btn-breathing-toggle');
    const bubble = document.getElementById('breathing-bubble');
    const text = document.getElementById('breathing-instruction');

    if (toggleBtn) toggleBtn.innerText = "Dừng Tập";
    if (bubble) bubble.classList.add('breathing-active');
    
    this.stage = 0;
    if (text) text.innerText = this.instructions[this.stage];

    this.intervalId = setInterval(() => {
      this.stage = (this.stage + 1) % 4;
      if (text) text.innerText = this.instructions[this.stage];
    }, 4000);
  },

  stop() {
    this.isRunning = false;
    clearInterval(this.intervalId);
    
    const toggleBtn = document.getElementById('btn-breathing-toggle');
    const bubble = document.getElementById('breathing-bubble');
    const text = document.getElementById('breathing-instruction');

    if (toggleBtn) toggleBtn.innerText = "Bắt Đầu Tập (4-4-4-4)";
    if (bubble) bubble.classList.remove('breathing-active');
    if (text) text.innerText = "Bắt đầu";
  }
};

// --- Navigation Controller ---
const Navigation = {
  init() {
    document.querySelectorAll('.nav-menu li').forEach(item => {
      item.addEventListener('click', (e) => {
        e.preventDefault();
        const tabName = item.getAttribute('data-tab');
        this.switchTab(tabName);
      });
    });

    // Handle dashboard link widgets shortcut
    document.querySelectorAll('.shortcut-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const href = btn.getAttribute('href');
        if (href && href.startsWith('#')) {
          e.preventDefault();
          this.switchTab(href.substring(1));
        }
      });
    });

    // Default tab check from hash
    const hash = window.location.hash.substring(1);
    if (hash && ['dashboard', 'tasks', 'focus', 'habits', 'finance', 'journal'].includes(hash)) {
      this.switchTab(hash);
    }
  },

  switchTab(tabName) {
    // Toggle active classes on nav
    document.querySelectorAll('.nav-menu li').forEach(li => {
      if (li.getAttribute('data-tab') === tabName) {
        li.classList.add('active');
      } else {
        li.classList.remove('active');
      }
    });

    // Toggle active classes on section layouts
    document.querySelectorAll('.tab-content').forEach(section => {
      if (section.id === `tab-${tabName}`) {
        section.classList.add('active');
      } else {
        section.classList.remove('active');
      }
    });

    // Update location hash silently
    window.history.pushState(null, null, `#${tabName}`);
    
    // Custom triggers upon switching
    if (tabName === 'tasks') renderTasks();
    if (tabName === 'habits') renderHabits();
    if (tabName === 'finance') {
      renderFinanceLedger();
      renderFinanceChart();
    }
    if (tabName === 'journal') renderJournalTimeline();
    if (tabName === 'dashboard') {
      renderDashboardStats();
      renderDashboardMiniWidgets();
    }
  }
};

// --- Time and Greeting Helper ---
function initGreetings() {
  const greetingEl = document.getElementById('app-greeting');
  const subGreetingEl = document.getElementById('app-sub-greeting');
  const dateTextEl = document.getElementById('current-date-text');

  const now = new Date();
  const hrs = now.getHours();

  let greetingText = "Xin chào!";
  let subGreetingText = "Chúc bạn một ngày tràn đầy năng lượng.";

  if (hrs < 12) {
    greetingText = "Chào buổi sáng!";
    subGreetingText = "Đầu ngày tỉnh táo, lập kế hoạch hoàn hảo nhé.";
  } else if (hrs < 18) {
    greetingText = "Chào buổi chiều!";
    subGreetingText = "Hãy giữ ngọn lửa tập trung và làm việc năng suất.";
  } else {
    greetingText = "Chào buổi tối!";
    subGreetingText = "Thư giãn đầu óc, tổng kết ngày dài và ngủ ngon.";
  }

  greetingEl.innerText = greetingText;
  subGreetingEl.innerText = subGreetingText;

  // Options for Vietnamese date formatting
  const daysOfWeek = ["Chủ Nhật", "Thứ Hai", "Thứ Ba", "Thứ Tư", "Thứ Năm", "Thứ Sáu", "Thứ Bảy"];
  const dayName = daysOfWeek[now.getDay()];
  const dateStr = `${dayName}, Ngày ${now.getDate()} Thg ${now.getMonth() + 1}`;
  dateTextEl.innerText = dateStr;
}

// --- Theme Controller ---
function initTheme() {
  const btnDark = document.getElementById('btn-theme-dark');
  const btnLight = document.getElementById('btn-theme-light');
  const btnMobile = document.getElementById('btn-mobile-theme');

  const setTheme = (theme) => {
    document.documentElement.setAttribute('data-theme', theme);
    AppState.data.theme = theme;
    AppState.save();

    if (theme === 'light') {
      if (btnLight) btnLight.classList.add('active');
      if (btnDark) btnDark.classList.remove('active');
    } else {
      if (btnDark) btnDark.classList.add('active');
      if (btnLight) btnLight.classList.remove('active');
    }
  };

  if (btnDark) btnDark.addEventListener('click', () => setTheme('dark'));
  if (btnLight) btnLight.addEventListener('click', () => setTheme('light'));
  if (btnMobile) {
    btnMobile.addEventListener('click', () => {
      const nextTheme = AppState.data.theme === 'light' ? 'dark' : 'light';
      setTheme(nextTheme);
    });
  }

  // Load theme from saved state
  setTheme(AppState.data.theme || 'dark');
}

// --- Random Quote Generator ---
function loadQuote() {
  const quoteEl = document.getElementById('dashboard-quote');
  const quoteAuthorEl = document.getElementById('dashboard-quote-author');
  
  // Pick random quote
  const idx = Math.floor(Math.random() * QUOTES.length);
  const q = QUOTES[idx];
  
  quoteEl.innerText = `"${q.text}"`;
  quoteAuthorEl.innerText = `- ${q.author}`;
}

// =========================================
// 1. DASHBOARD CONTROLS & RENDERS
// =========================================
function renderDashboardStats() {
  // Tasks Stats
  const totalTasks = AppState.data.tasks.length;
  const completedTasks = AppState.data.tasks.filter(t => t.completed).length;
  document.getElementById('stat-tasks-completed').innerText = `${completedTasks}/${totalTasks}`;

  // Habits score today
  const totalHabits = AppState.data.habits.length;
  if (totalHabits === 0) {
    document.getElementById('stat-habits-score').innerText = "0%";
  } else {
    const today = getTodayString();
    const completedToday = AppState.data.habits.filter(h => h.history && h.history[today]).length;
    const percentage = Math.round((completedToday / totalHabits) * 100);
    document.getElementById('stat-habits-score').innerText = `${percentage}%`;
  }
}

function renderDashboardMiniWidgets() {
  // 1. Urgent Q1 Tasks
  const urgentTasksContainer = document.getElementById('db-urgent-tasks-list');
  const urgentTasks = AppState.data.tasks.filter(t => t.quadrant === 'q1' && !t.completed).slice(0, 3);
  
  if (urgentTasks.length === 0) {
    urgentTasksContainer.innerHTML = `<p class="text-muted" style="font-size: 0.85rem; text-align: center; margin-top: 1rem;">Không có task khẩn cấp nào!</p>`;
  } else {
    urgentTasksContainer.innerHTML = urgentTasks.map(t => `
      <div class="mini-task-item">
        <input type="checkbox" data-id="${t.id}" class="db-task-checkbox">
        <span class="task-text">${escapeHTML(t.text)}</span>
      </div>
    `).join('');
    
    // Bind listeners to complete task directly from dashboard
    urgentTasksContainer.querySelectorAll('.db-task-checkbox').forEach(chk => {
      chk.addEventListener('change', () => {
        const taskId = chk.getAttribute('data-id');
        const task = AppState.data.tasks.find(t => t.id === taskId);
        if (task) {
          task.completed = true;
          AppState.save();
          renderDashboardMiniWidgets();
        }
      });
    });
  }

  // 2. Habits Completed Today
  const habitsContainer = document.getElementById('db-habits-list');
  const habits = AppState.data.habits;
  const today = getTodayString();

  if (habits.length === 0) {
    habitsContainer.innerHTML = `<p class="text-muted" style="font-size: 0.85rem; text-align: center; margin-top: 1rem;">Chưa cài đặt thói quen nào.</p>`;
  } else {
    habitsContainer.innerHTML = habits.map(h => {
      const isDoneToday = h.history && h.history[today];
      return `
        <div class="mini-habit-item">
          <div class="mini-habit-left">
            <span class="mini-habit-color" style="background-color: ${h.color}; box-shadow: 0 0 6px ${h.color};"></span>
            <span>${escapeHTML(h.name)}</span>
            <span class="mini-habit-streak">🔥 ${h.streak || 0}d</span>
          </div>
          <button class="btn btn-primary db-habit-toggle-btn" data-id="${h.id}" style="padding: 0.25rem 0.6rem; font-size: 0.75rem; background: ${isDoneToday ? 'var(--success)' : 'var(--primary)'}; border-color: ${isDoneToday ? 'var(--success)' : 'var(--primary)'};">
            ${isDoneToday ? 'Xong' : 'Làm'}
          </button>
        </div>
      `;
    }).join('');

    // Toggle habit directly from dashboard
    habitsContainer.querySelectorAll('.db-habit-toggle-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const habitId = btn.getAttribute('data-id');
        toggleHabitDay(habitId, today);
        renderDashboardMiniWidgets();
      });
    });
  }

  // 3. Finance Ledger Balance & progress bar
  const balanceEl = document.getElementById('db-finance-balance');
  const fillEl = document.getElementById('db-finance-bar-fill');
  const incomeEl = document.getElementById('db-finance-income');
  const expenseEl = document.getElementById('db-finance-expense');

  let totalIncome = 0;
  let totalExpense = 0;
  
  AppState.data.finance.forEach(f => {
    if (f.type === 'income') totalIncome += Number(f.amount);
    else totalExpense += Number(f.amount);
  });

  const balance = totalIncome - totalExpense;
  balanceEl.innerText = formatCurrency(balance);
  balanceEl.style.color = balance >= 0 ? 'var(--success)' : 'var(--danger)';

  incomeEl.innerText = `Thu: ${formatCurrency(totalIncome)}`;
  expenseEl.innerText = `Chi: ${formatCurrency(totalExpense)}`;

  // Bar progress: percentage of budget spent
  if (totalIncome === 0 && totalExpense === 0) {
    fillEl.style.width = '0%';
  } else if (totalIncome === 0) {
    fillEl.style.width = '100%';
    fillEl.style.background = 'var(--danger)';
  } else {
    const percentage = Math.min((totalExpense / totalIncome) * 100, 100);
    fillEl.style.width = `${percentage}%`;
    fillEl.style.background = percentage > 85 ? 'var(--danger)' : 'linear-gradient(90deg, var(--success), var(--warning))';
  }

  // 4. Mood Summary
  const moodIcon = document.getElementById('db-mood-icon');
  const moodText = document.getElementById('db-mood-text');
  const journalStatus = document.getElementById('db-journal-status');

  const todayJournal = AppState.data.journal[today];
  const moodMap = {
    1: { emoji: '😢', text: 'Tồi tệ', color: '#ef4444' },
    2: { emoji: '🙁', text: 'Kém vui', color: '#f97316' },
    3: { emoji: '😐', text: 'Bình thường', color: '#eab308' },
    4: { emoji: '🙂', text: 'Khá tốt', color: '#3b82f6' },
    5: { emoji: '😄', text: 'Tuyệt vời', color: '#10b981' }
  };

  if (todayJournal) {
    const m = moodMap[todayJournal.mood] || moodMap[3];
    moodIcon.innerText = m.emoji;
    moodIcon.style.color = m.color;
    moodIcon.style.background = `${m.color}15`;
    moodIcon.style.boxShadow = `0 0 10px ${m.color}33`;
    moodText.innerText = m.text;
    journalStatus.innerText = todayJournal.note ? truncateString(todayJournal.note, 30) : "Đã cập nhật tâm trạng";
  } else {
    // Default
    moodIcon.innerText = '😐';
    moodIcon.style.color = 'var(--accent-purple)';
    moodIcon.style.background = 'rgba(139, 92, 246, 0.1)';
    moodIcon.style.boxShadow = 'none';
    moodText.innerText = 'Bình thường';
    journalStatus.innerText = "Chưa ghi chép nhật ký hôm nay";
  }
}

// =========================================
// 2. EISENHOWER TASK MATRIX
// =========================================
// Helper to extract hashtags
function extractTaskTags(text) {
  const matches = text.match(/#([\p{L}\w_-]+)/ug);
  return matches ? matches.map(m => m.substring(1).toLowerCase()) : [];
}

// Helper to clean task text from hashtags
function cleanTaskText(text) {
  return text.replace(/#([\p{L}\w_-]+)/ug, '').replace(/\s+/g, ' ').trim();
}

function renderTasks() {
  const quadrants = ['q1', 'q2', 'q3', 'q4'];
  const filterSelect = document.getElementById('task-tag-filter');
  const currentFilter = filterSelect ? filterSelect.value : 'all';

  // 1. Gather all unique tags to populate the drop-down
  const uniqueTags = new Set();
  AppState.data.tasks.forEach(t => {
    const tags = extractTaskTags(t.text);
    tags.forEach(tag => uniqueTags.add(tag));
  });

  if (filterSelect) {
    filterSelect.innerHTML = `<option value="all" ${currentFilter === 'all' ? 'selected' : ''}>Tất cả</option>` +
      Array.from(uniqueTags).map(tag => `<option value="${tag}" ${currentFilter === tag ? 'selected' : ''}>#${tag}</option>`).join('');
  }
  
  quadrants.forEach(q => {
    const container = document.getElementById(`list-${q}`);
    let qTasks = AppState.data.tasks.filter(t => t.quadrant === q);
    
    // Apply tag filter if selected
    if (currentFilter !== 'all') {
      qTasks = qTasks.filter(t => {
        const tags = extractTaskTags(t.text);
        return tags.includes(currentFilter);
      });
    }

    if (qTasks.length === 0) {
      container.innerHTML = `<p class="text-muted" style="font-size: 0.8rem; text-align: center; padding: 2rem 0;">Chưa có nhiệm vụ.</p>`;
      return;
    }

    container.innerHTML = qTasks.map(t => {
      const clean = cleanTaskText(t.text);
      const tags = extractTaskTags(t.text);
      const tagBadgesHtml = tags.map(tag => `<span class="task-tag">#${tag}</span>`).join('');

      return `
        <div class="task-item ${t.completed ? 'completed' : ''}" draggable="true" data-id="${t.id}">
          <div class="task-item-left">
            <input type="checkbox" class="task-checkbox" data-id="${t.id}" ${t.completed ? 'checked' : ''}>
            <span class="task-text">
              ${escapeHTML(clean)}
              ${tagBadgesHtml}
            </span>
          </div>
          <div class="task-actions">
            <button class="btn-icon task-delete-btn" data-id="${t.id}" title="Xoá Task">
              <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>
            </button>
          </div>
        </div>
      `;
    }).join('');
  });

  bindTaskEvents();
}

function bindTaskEvents() {
  // Checkbox complete triggers
  document.querySelectorAll('.task-checkbox').forEach(chk => {
    chk.addEventListener('change', () => {
      const id = chk.getAttribute('data-id');
      const task = AppState.data.tasks.find(t => t.id === id);
      if (task) {
        task.completed = chk.checked;
        AppState.save();
        renderTasks();
      }
    });
  });

  // Delete triggers
  document.querySelectorAll('.task-delete-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const id = btn.getAttribute('data-id');
      AppState.data.tasks = AppState.data.tasks.filter(t => t.id !== id);
      AppState.save();
      renderTasks();
    });
  });

  // Drag and Drop implementation
  const taskItems = document.querySelectorAll('.task-item');
  const matrixQuadrants = document.querySelectorAll('.matrix-quadrant');

  taskItems.forEach(item => {
    item.addEventListener('dragstart', () => {
      item.classList.add('dragging');
    });

    item.addEventListener('dragend', () => {
      item.classList.remove('dragging');
    });
  });

  matrixQuadrants.forEach(quadrant => {
    quadrant.addEventListener('dragover', (e) => {
      e.preventDefault();
      quadrant.classList.add('drag-over');
    });

    quadrant.addEventListener('dragleave', () => {
      quadrant.classList.remove('drag-over');
    });

    quadrant.addEventListener('drop', (e) => {
      e.preventDefault();
      quadrant.classList.remove('drag-over');
      const draggingItem = document.querySelector('.dragging');
      if (draggingItem) {
        const taskId = draggingItem.getAttribute('data-id');
        const targetQuadrant = quadrant.getAttribute('data-quadrant');
        
        const task = AppState.data.tasks.find(t => t.id === taskId);
        if (task && task.quadrant !== targetQuadrant) {
          task.quadrant = targetQuadrant;
          AppState.save();
          renderTasks();
        }
      }
    });
  });
}

// Global Tasks events (adding, clearing)
function initTaskControls() {
  const quadrants = ['q1', 'q2', 'q3', 'q4'];

  quadrants.forEach(q => {
    const input = document.getElementById(`input-${q}`);
    const btn = document.getElementById(`btn-add-${q}`);

    const addTask = () => {
      const text = input.value.trim();
      if (!text) return;

      const newTask = {
        id: generateId(),
        text: text,
        completed: false,
        quadrant: q
      };

      AppState.data.tasks.push(newTask);
      AppState.save();
      input.value = '';
      renderTasks();
    };

    btn.addEventListener('click', addTask);
    input.addEventListener('keypress', (e) => {
      if (e.key === 'Enter') addTask();
    });
  });

  // Tag filter dropdown change listener
  const filterSelect = document.getElementById('task-tag-filter');
  if (filterSelect) {
    filterSelect.addEventListener('change', () => {
      renderTasks();
    });
  }

  // Clear completed
  document.getElementById('btn-clear-completed-tasks').addEventListener('click', () => {
    AppState.data.tasks = AppState.data.tasks.filter(t => !t.completed);
    AppState.save();
    renderTasks();
  });
}

// =========================================
// 3. POMODORO FOCUS TIMER
// =========================================
const FocusTimer = {
  timeLeft: 1500, // 25 minutes default
  totalDuration: 1500,
  intervalId: null,
  isRunning: false,
  phase: 'focus', // 'focus' | 'short-break' | 'long-break'

  init() {
    const playBtn = document.getElementById('btn-timer-toggle');
    const resetBtn = document.getElementById('btn-timer-reset');
    const skipBtn = document.getElementById('btn-timer-skip');

    playBtn.addEventListener('click', () => this.toggle());
    resetBtn.addEventListener('click', () => this.reset());
    skipBtn.addEventListener('click', () => this.skip());

    // Dashboard overlay connection
    const dbPlayBtn = document.getElementById('db-timer-toggle-btn');
    if (dbPlayBtn) {
      dbPlayBtn.addEventListener('click', () => {
        this.toggle();
      });
    }

    // Phase selectors
    document.querySelectorAll('.timer-mode-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const duration = Number(btn.getAttribute('data-duration'));
        const phase = btn.getAttribute('data-phase');

        document.querySelectorAll('.timer-mode-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');

        this.setPhase(phase, duration);
      });
    });

    // Soundboard controllers
    document.querySelectorAll('.play-ambient-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const soundName = btn.getAttribute('data-sound');
        const parent = document.getElementById(`sound-${soundName}`);
        const volSlider = document.getElementById(`vol-${soundName}`);

        if (parent.classList.contains('playing')) {
          // Pause
          SoundEngine.stopSound(soundName);
          parent.classList.remove('playing');
          btn.innerHTML = `<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor"><polygon points="5 3 19 12 5 21 5 3"></polygon></svg>`;
        } else {
          // Play
          SoundEngine.startSound(soundName, Number(volSlider.value));
          parent.classList.add('playing');
          btn.innerHTML = `<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor"><rect x="6" y="4" width="4" height="16"></rect><rect x="14" y="4" width="4" height="16"></rect></svg>`;
        }
      });
    });

    // Volume change triggers
    document.querySelectorAll('.sound-volume').forEach(slider => {
      slider.addEventListener('input', (e) => {
        const soundName = slider.id.replace('vol-', '');
        SoundEngine.setVolume(soundName, Number(e.target.value));
      });
    });

    // Mindfulness bubble breathing guide init
    BreathingGuide.init();

    this.updateUI();
  },

  setPhase(phase, mins) {
    this.pause();
    this.phase = phase;
    this.timeLeft = mins * 60;
    this.totalDuration = mins * 60;
    this.updateUI();
  },

  toggle() {
    if (this.isRunning) {
      this.pause();
    } else {
      this.start();
    }
  },

  start() {
    if (this.isRunning) return;
    
    SoundEngine.init(); // Initialize Web Audio contexts
    this.isRunning = true;
    
    // Sync buttons
    document.getElementById('play-icon').innerHTML = `<rect x="6" y="4" width="4" height="16"></rect><rect x="14" y="4" width="4" height="16"></rect>`;
    const dbPlayBtn = document.getElementById('db-timer-toggle-btn');
    if (dbPlayBtn) dbPlayBtn.innerText = "Tạm dừng";

    this.intervalId = setInterval(() => {
      this.timeLeft--;
      if (this.timeLeft <= 0) {
        this.alarm();
      }
      this.updateUI();
    }, 1000);
  },

  pause() {
    if (!this.isRunning) return;
    this.isRunning = false;
    clearInterval(this.intervalId);

    // Sync buttons
    document.getElementById('play-icon').innerHTML = `<polygon points="5 3 19 12 5 21 5 3"></polygon>`;
    const dbPlayBtn = document.getElementById('db-timer-toggle-btn');
    if (dbPlayBtn) dbPlayBtn.innerText = "Bắt đầu";
  },

  reset() {
    this.pause();
    this.timeLeft = this.totalDuration;
    this.updateUI();
  },

  skip() {
    this.pause();
    // Swap phase automatically
    if (this.phase === 'focus') {
      // Go to short break
      document.getElementById('btn-mode-short').click();
    } else {
      // Go to focus
      document.getElementById('btn-mode-pomodoro').click();
    }
  },

  alarm() {
    this.pause();
    SoundEngine.playAlertTone();
    
    // Alert notify
    setTimeout(() => {
      alert(this.phase === 'focus' ? "Focus session hoàn tất! Nghỉ ngơi chút nhé." : "Thời gian nghỉ kết thúc! Quay lại làm việc nào.");
      this.skip();
    }, 100);
  },

  updateUI() {
    const mins = Math.floor(this.timeLeft / 60);
    const secs = this.timeLeft % 60;
    const formatted = `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;

    // Full screen view
    document.getElementById('timer-time-text').innerText = formatted;
    
    const phaseLabelMap = {
      'focus': 'Tập trung',
      'short-break': 'Nghỉ ngắn',
      'long-break': 'Nghỉ dài'
    };
    document.getElementById('timer-phase-text').innerText = phaseLabelMap[this.phase] || 'Tập trung';

    // Dashboard mini view
    document.getElementById('db-timer-digits').innerText = formatted;
    document.getElementById('db-timer-phase').innerText = phaseLabelMap[this.phase] || 'Tập trung';
    
    // Progress calculation
    const progressPercent = (this.totalDuration - this.timeLeft) / this.totalDuration;

    // Outer ring calculations (radius = 128, circumference = 804.24)
    const strokeOffset = 804.2 - (progressPercent * 804.2);
    document.getElementById('timer-progress-ring').style.strokeDashoffset = strokeOffset;

    // Mini ring calculations (radius = 34, circumference = 213.6)
    const miniStrokeOffset = 213.6 - (progressPercent * 213.6);
    document.getElementById('db-timer-progress').style.strokeDashoffset = miniStrokeOffset;

    // Dynamic browser tab title
    document.title = `(${formatted}) MindFlow OS`;
  }
};

// =========================================
// 4. HABITS TRACKER
// =========================================
function renderHabits() {
  const container = document.getElementById('habits-list-container');
  if (AppState.data.habits.length === 0) {
    container.innerHTML = `
      <div class="glass-panel" style="padding: 3rem; text-align: center;">
        <p class="text-muted">Bạn chưa cài đặt thói quen nào cả. Hãy nhấn "+ Thêm Thói Quen" để bắt đầu hành trình mới!</p>
      </div>
    `;
    return;
  }

  // Generate date markers for the past 30 days (arranged in grid)
  const last30Days = [];
  for (let i = 29; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    last30Days.push({
      dateStr: getFormattedDateString(d),
      dayNum: d.getDate(),
      dayLabel: d.toLocaleDateString('vi-VN', { weekday: 'narrow', day: 'numeric', month: 'numeric' })
    });
  }

  container.innerHTML = AppState.data.habits.map(h => {
    return `
      <div class="glass-panel habit-card" style="border-left: 4px solid ${h.color};">
        <div class="habit-details">
          <span class="habit-circle-indicator" style="color: ${h.color};"></span>
          <div class="habit-meta">
            <h3>${escapeHTML(h.name)}</h3>
            <p>${escapeHTML(h.desc || 'Kiên trì mỗi ngày')}</p>
          </div>
        </div>
        
        <div class="habit-days-row">
          ${last30Days.map(day => {
            const isDone = h.history && h.history[day.dateStr];
            return `
              <div class="habit-day-cell" title="${day.dayLabel}">
                <button class="habit-heatmap-cell ${isDone ? 'checked' : ''}" 
                        data-id="${h.id}" 
                        data-date="${day.dateStr}" 
                        style="--habit-color: ${h.color}; --habit-glow: ${h.color}55;">
                  ${day.dayNum}
                </button>
              </div>
            `;
          }).join('')}
        </div>
        
        <div class="habit-stats-view">
          <div class="habit-streak-badge">
            <svg viewBox="0 0 24 24"><path d="M12 2c0 0-7 3.5-7 10s5 10 7 10 7-3.5 7-10-7-10-7-10z"></path></svg>
            <span>${h.streak || 0}</span>
          </div>
          <p class="habit-streak-label">ngày liên tục</p>
          <button class="btn btn-secondary habit-del-btn" data-id="${h.id}" style="padding: 0.15rem 0.5rem; font-size: 0.7rem; margin-top: 0.5rem; color: var(--danger); border-color: rgba(244,63,94,0.15);">Xoá</button>
        </div>
      </div>
    `;
  }).join('');

  bindHabitEvents();
}

function bindHabitEvents() {
  // Day click toggling
  document.querySelectorAll('.habit-heatmap-cell').forEach(btn => {
    btn.addEventListener('click', () => {
      const habitId = btn.getAttribute('data-id');
      const dateStr = btn.getAttribute('data-date');
      toggleHabitDay(habitId, dateStr);
      renderHabits();
    });
  });

  // Habit deleting
  document.querySelectorAll('.habit-del-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const id = btn.getAttribute('data-id');
      if (confirm("Bạn có chắc chắn muốn xoá thói quen này không?")) {
        AppState.data.habits = AppState.data.habits.filter(h => h.id !== id);
        AppState.save();
        renderHabits();
      }
    });
  });
}

function toggleHabitDay(habitId, dateStr) {
  const habit = AppState.data.habits.find(h => h.id === habitId);
  if (!habit) return;

  if (!habit.history) habit.history = {};

  // Toggle
  if (habit.history[dateStr]) {
    delete habit.history[dateStr];
  } else {
    habit.history[dateStr] = true;
  }

  // Recalculate streak
  habit.streak = calculateHabitStreak(habit.history);
  AppState.save();
}

function calculateHabitStreak(history) {
  if (!history) return 0;

  let streak = 0;
  const d = new Date();
  
  // Start check from today
  let checkStr = getFormattedDateString(d);
  
  // If not done today, check if yesterday was done to preserve streak
  if (!history[checkStr]) {
    d.setDate(d.getDate() - 1);
    checkStr = getFormattedDateString(d);
  }

  // Walk backward while completed
  while (history[checkStr]) {
    streak++;
    d.setDate(d.getDate() - 1);
    checkStr = getFormattedDateString(d);
  }

  return streak;
}

function initHabitModal() {
  const modal = document.getElementById('habit-modal-overlay');
  const openBtn = document.getElementById('btn-open-habit-modal');
  const closeBtn = document.getElementById('btn-close-habit-modal');
  const saveBtn = document.getElementById('btn-save-new-habit');
  const colorOptions = document.querySelectorAll('.color-option');

  let selectedColor = "#6366f1"; // default

  openBtn.addEventListener('click', () => {
    modal.classList.add('active');
  });

  const closeModal = () => {
    modal.classList.remove('active');
    document.getElementById('habit-name').value = '';
    document.getElementById('habit-desc').value = '';
  };

  closeBtn.addEventListener('click', closeModal);

  colorOptions.forEach(opt => {
    opt.addEventListener('click', () => {
      colorOptions.forEach(o => o.classList.remove('selected'));
      opt.classList.add('selected');
      selectedColor = opt.getAttribute('data-color');
    });
  });

  saveBtn.addEventListener('click', () => {
    const name = document.getElementById('habit-name').value.trim();
    const desc = document.getElementById('habit-desc').value.trim();

    if (!name) {
      alert("Vui lòng điền tên thói quen!");
      return;
    }

    const newHabit = {
      id: generateId(),
      name: name,
      desc: desc,
      color: selectedColor,
      streak: 0,
      history: {}
    };

    AppState.data.habits.push(newHabit);
    AppState.save();
    closeModal();
    renderHabits();
  });
}

// =========================================
// 5. WALLET LEDGER (FINANCE)
// =========================================
function initFinanceControls() {
  const form = document.getElementById('finance-form');

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const desc = document.getElementById('fin-desc').value.trim();
    const amount = Number(document.getElementById('fin-amount').value);
    const type = document.getElementById('fin-type').value;
    const category = document.getElementById('fin-category').value;

    const transaction = {
      id: generateId(),
      description: desc,
      amount: amount,
      type: type,
      category: category,
      date: getTodayString()
    };

    AppState.data.finance.push(transaction);
    AppState.save();

    form.reset();
    renderFinanceLedger();
    renderFinanceChart();
  });
}

function renderFinanceLedger() {
  const tbody = document.getElementById('finance-ledger-tbody');
  
  let incomeSum = 0;
  let expenseSum = 0;
  
  AppState.data.finance.forEach(f => {
    if (f.type === 'income') incomeSum += Number(f.amount);
    else expenseSum += Number(f.amount);
  });

  document.getElementById('ledger-total-income').innerText = formatCurrency(incomeSum);
  document.getElementById('ledger-total-expense').innerText = formatCurrency(expenseSum);

  if (AppState.data.finance.length === 0) {
    tbody.innerHTML = `<tr><td colspan="5" class="text-muted" style="text-align: center; padding: 2rem;">Chưa ghi chép giao dịch nào.</td></tr>`;
    return;
  }

  // Sort: newest first
  const sortedLedger = [...AppState.data.finance].reverse().slice(0, 30); // show last 30

  tbody.innerHTML = sortedLedger.map(f => `
    <tr>
      <td>${escapeHTML(f.description)}</td>
      <td>${escapeHTML(f.category)}</td>
      <td class="ledger-amount ${f.type}">
        ${f.type === 'income' ? '+' : '-'}${formatCurrency(f.amount)}
      </td>
      <td>
        <span class="ledger-type-badge ${f.type}">
          ${f.type === 'income' ? 'Thu' : 'Chi'}
        </span>
      </td>
      <td>
        <button class="btn-icon ledger-del-btn" data-id="${f.id}" title="Xoá">
          <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>
        </button>
      </td>
    </tr>
  `).join('');

  // Delete transaction triggers
  tbody.querySelectorAll('.ledger-del-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const transId = btn.getAttribute('data-id');
      AppState.data.finance = AppState.data.finance.filter(f => f.id !== transId);
      AppState.save();
      renderFinanceLedger();
      renderFinanceChart();
    });
  });
}

function renderFinanceChart() {
  const svgLine = document.getElementById('finance-chart-svg');
  const svgDonut = document.getElementById('finance-donut-svg');
  const donutTotal = document.getElementById('donut-total-val');
  const tooltip = document.getElementById('finance-chart-tooltip');
  
  if (AppState.data.finance.length === 0) {
    if (svgLine) {
      svgLine.innerHTML = `
        <text x="175" y="90" text-anchor="middle" fill="var(--text-muted)" font-size="12">
          Nhập giao dịch để bắt đầu vẽ biểu đồ
        </text>
      `;
    }
    if (svgDonut) {
      svgDonut.innerHTML = `
        <circle cx="50" cy="50" r="38" fill="none" stroke="var(--border-color)" stroke-width="8"></circle>
      `;
    }
    if (donutTotal) donutTotal.innerText = "0đ";
    return;
  }

  // --- 1. Draw Donut Category Chart (Expenses only) ---
  const expenses = AppState.data.finance.filter(f => f.type === 'expense');
  let totalExpense = 0;
  
  const categoryTotals = {
    "Sinh hoạt": 0,
    "Ăn uống": 0,
    "Giải trí": 0,
    "Khác": 0
  };

  expenses.forEach(e => {
    const amt = Number(e.amount);
    totalExpense += amt;
    const cat = e.category;
    if (categoryTotals[cat] !== undefined) {
      categoryTotals[cat] += amt;
    } else {
      categoryTotals["Khác"] += amt;
    }
  });

  if (donutTotal) donutTotal.innerText = formatCurrency(totalExpense);

  if (svgDonut) {
    if (totalExpense === 0) {
      svgDonut.innerHTML = `
        <circle cx="50" cy="50" r="38" fill="none" stroke="var(--border-color)" stroke-width="8"></circle>
      `;
    } else {
      const r = 38;
      const circumference = 2 * Math.PI * r; // 238.76
      const colors = {
        "Sinh hoạt": "#8b5cf6",
        "Ăn uống": "#f59e0b",
        "Giải trí": "#f43f5e",
        "Khác": "#06b6d4"
      };

      let donutContent = '';
      let accumulatedOffset = 0;

      Object.entries(categoryTotals).forEach(([cat, val]) => {
        if (val === 0) return;
        
        const percent = val / totalExpense;
        const segmentLength = percent * circumference;
        const dashArray = `${segmentLength} ${circumference}`;
        const dashOffset = accumulatedOffset;

        accumulatedOffset -= segmentLength; // Clockwise segment addition
        const color = colors[cat] || colors["Khác"];

        donutContent += `
          <circle class="donut-segment" 
                  cx="50" cy="50" r="${r}" 
                  stroke="${color}" 
                  stroke-dasharray="${dashArray}" 
                  stroke-dashoffset="${dashOffset}"
                  data-info="${cat}: ${formatCurrency(val)} (${Math.round(percent * 100)}%)">
          </circle>
        `;
      });
      svgDonut.innerHTML = donutContent;

      // Donut mouse triggers
      const segments = svgDonut.querySelectorAll('.donut-segment');
      segments.forEach(seg => {
        seg.addEventListener('mouseenter', (e) => {
          const info = seg.getAttribute('data-info');
          const rect = svgDonut.getBoundingClientRect();
          
          tooltip.innerText = info;
          tooltip.style.opacity = '1';
          tooltip.style.left = `${rect.left - 130}px`;
          tooltip.style.top = `${rect.top - 80}px`;
        });

        seg.addEventListener('mouseleave', () => {
          tooltip.style.opacity = '0';
        });
      });
    }
  }

  // --- 2. Draw Line Trend Chart (Last 7 Days) ---
  if (svgLine) {
    const last7Days = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      last7Days.push({
        dateStr: getFormattedDateString(d),
        label: d.getDate() + '/' + (d.getMonth() + 1),
        expense: 0,
        income: 0
      });
    }

    AppState.data.finance.forEach(f => {
      const matchedDay = last7Days.find(d => d.dateStr === f.date);
      if (matchedDay) {
        if (f.type === 'income') matchedDay.income += Number(f.amount);
        else matchedDay.expense += Number(f.amount);
      }
    });

    // Calculate scale
    let maxAmount = 10000;
    last7Days.forEach(d => {
      if (d.expense > maxAmount) maxAmount = d.expense;
      if (d.income > maxAmount) maxAmount = d.income;
    });

    const width = 350;
    const height = 180;
    const paddingLeft = 40;
    const paddingRight = 10;
    const paddingTop = 20;
    const paddingBottom = 25;

    const graphWidth = width - paddingLeft - paddingRight;
    const graphHeight = height - paddingTop - paddingBottom;

    let htmlContent = '';
    
    // Y grid
    const gridLines = 3;
    for (let i = 0; i <= gridLines; i++) {
      const y = paddingTop + (graphHeight / gridLines) * i;
      const value = maxAmount - (maxAmount / gridLines) * i;
      htmlContent += `
        <line x1="${paddingLeft}" y1="${y}" x2="${width - paddingRight}" y2="${y}" stroke="var(--border-color)" stroke-dasharray="2 3"></line>
        <text x="${paddingLeft - 6}" y="${y + 4}" text-anchor="end" fill="var(--text-muted)" font-size="8">
          ${formatCurrencyAbbr(value)}
        </text>
      `;
    }

    const pointsExpense = [];
    const pointsIncome = [];
    const stepX = graphWidth / (last7Days.length - 1);

    last7Days.forEach((day, i) => {
      const x = paddingLeft + i * stepX;
      const yExpense = paddingTop + graphHeight - (day.expense / maxAmount) * graphHeight;
      const yIncome = paddingTop + graphHeight - (day.income / maxAmount) * graphHeight;

      pointsExpense.push({ x, y: yExpense, val: day.expense, label: day.label });
      pointsIncome.push({ x, y: yIncome, val: day.income, label: day.label });

      htmlContent += `
        <text x="${x}" y="${height - 8}" text-anchor="middle" fill="var(--text-muted)" font-size="8">
          ${day.label}
        </text>
      `;
    });

    // Draw Expense Path
    let dExpense = '';
    pointsExpense.forEach((p, idx) => {
      dExpense += `${idx === 0 ? 'M' : 'L'} ${p.x} ${p.y} `;
    });
    htmlContent += `
      <path d="${dExpense}" fill="none" stroke="var(--danger)" stroke-width="2.5" stroke-linecap="round"></path>
    `;

    // Draw Income Path
    let dIncome = '';
    pointsIncome.forEach((p, idx) => {
      dIncome += `${idx === 0 ? 'M' : 'L'} ${p.x} ${p.y} `;
    });
    htmlContent += `
      <path d="${dIncome}" fill="none" stroke="var(--success)" stroke-width="2.5" stroke-linecap="round"></path>
    `;

    // Interactive dots
    const drawDots = (points, colorClass, typeText) => {
      points.forEach(p => {
        htmlContent += `
          <circle cx="${p.x}" cy="${p.y}" r="4" fill="${colorClass}" class="chart-dot" 
                  data-info="${typeText} (${p.label}): ${formatCurrency(p.val)}" 
                  style="cursor: pointer; transition: transform 0.1s ease;"></circle>
        `;
      });
    };

    drawDots(pointsExpense, 'var(--danger)', 'Chi');
    drawDots(pointsIncome, 'var(--success)', 'Thu');

    svgLine.innerHTML = htmlContent;

    // Dot tooltips triggers
    const dots = svgLine.querySelectorAll('.chart-dot');
    dots.forEach(dot => {
      dot.addEventListener('mouseenter', () => {
        dot.setAttribute('r', '6');
        const info = dot.getAttribute('data-info');
        const rect = svgLine.getBoundingClientRect();
        const dotX = Number(dot.getAttribute('cx'));
        const dotY = Number(dot.getAttribute('cy'));

        tooltip.innerText = info;
        tooltip.style.opacity = '1';
        tooltip.style.left = `${rect.left + dotX - 220}px`;
        tooltip.style.top = `${rect.top + dotY - 180}px`;
      });

      dot.addEventListener('mouseleave', () => {
        dot.setAttribute('r', '4');
        tooltip.style.opacity = '0';
      });
    });
  }
}

// =========================================
// 6. DAILY JOURNAL & MOOD
// =========================================
function initJournalControls() {
  const moodBtns = document.querySelectorAll('#journal-mood-selector .mood-btn');
  let selectedMood = 3; // Default stable

  moodBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      moodBtns.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      selectedMood = Number(btn.getAttribute('data-mood'));
    });
  });

  document.getElementById('btn-save-journal').addEventListener('click', () => {
    const note = document.getElementById('journal-note').value.trim();
    const today = getTodayString();

    const entry = {
      mood: selectedMood,
      note: note,
      timestamp: new Date().getTime()
    };

    AppState.data.journal[today] = entry;
    AppState.save();

    document.getElementById('journal-note').value = '';
    alert("Nhật ký hôm nay đã được ghi lại thành công!");
    
    renderJournalTimeline();
    renderDashboardMiniWidgets();
  });
}

function renderJournalTimeline() {
  const container = document.getElementById('journal-timeline-container');
  const entries = Object.entries(AppState.data.journal);

  if (entries.length === 0) {
    container.innerHTML = `<p class="text-muted" style="font-size: 0.85rem; text-align: center; margin-top: 3rem;">Chưa có nhật ký nào được lưu.</p>`;
    return;
  }

  // Sort entries: newest first
  entries.sort((a, b) => b[1].timestamp - a[1].timestamp);

  const moodEmojiMap = {
    1: { emoji: '😢', label: 'Tồi tệ', color: '#ef4444' },
    2: { emoji: '🙁', label: 'Kém vui', color: '#f97316' },
    3: { emoji: '😐', label: 'Bình thường', color: '#eab308' },
    4: { emoji: '🙂', label: 'Khá tốt', color: '#3b82f6' },
    5: { emoji: '😄', label: 'Tuyệt vời', color: '#10b981' }
  };

  container.innerHTML = entries.map(([dateKey, data]) => {
    const dateObj = new Date(dateKey);
    const dateString = dateObj.toLocaleDateString('vi-VN', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
    const moodInfo = moodEmojiMap[data.mood] || moodEmojiMap[3];

    return `
      <div class="glass-panel journal-entry-card" style="border-left: 3px solid ${moodInfo.color};">
        <div class="entry-header">
          <span>${dateString}</span>
          <span class="entry-mood-tag" style="color: ${moodInfo.color}">
            <span>${moodInfo.emoji}</span>
            <strong>${moodInfo.label}</strong>
          </span>
        </div>
        ${data.note ? `<p class="entry-text">${escapeHTML(data.note)}</p>` : `<p class="entry-text text-muted"><em>Chỉ ghi nhận cảm xúc</em></p>`}
      </div>
    `;
  }).join('');
}

// =========================================
// GENERAL UTILITY FUNCTIONS
// =========================================
function generateId() {
  return Math.random().toString(36).substring(2, 9);
}

function getTodayString() {
  return getFormattedDateString(new Date());
}

function getFormattedDateString(date) {
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

function formatCurrency(amount) {
  return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' })
    .format(amount)
    .replace('₫', 'đ');
}

function formatCurrencyAbbr(amount) {
  if (amount >= 1000000) {
    return (amount / 1000000).toFixed(1) + 'M';
  }
  if (amount >= 1000) {
    return (amount / 1000).toFixed(0) + 'K';
  }
  return amount;
}

function escapeHTML(str) {
  if (!str) return '';
  return str.replace(/[&<>'"]/g, 
    tag => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      "'": '&#39;',
      '"': '&quot;'
    }[tag] || tag)
  );
}

function truncateString(str, len) {
  if (!str) return '';
  if (str.length <= len) return str;
  return str.substring(0, len) + '...';
}

// --- Donate Modal Controller ---
function initDonateModal() {
  const modal = document.getElementById('donate-modal-overlay');
  const openBtn = document.getElementById('btn-open-donate-modal');
  const mobileOpenBtn = document.getElementById('btn-mobile-donate');
  const closeBtn = document.getElementById('btn-close-donate-modal');
  const copyBtn = document.getElementById('btn-copy-acc');
  const accNumNode = document.getElementById('donate-account-num');

  const openModal = () => {
    if (modal) modal.classList.add('active');
  };

  if (openBtn) openBtn.addEventListener('click', openModal);
  if (mobileOpenBtn) mobileOpenBtn.addEventListener('click', openModal);

  const closeModal = () => {
    if (modal) modal.classList.remove('active');
  };

  if (closeBtn) closeBtn.addEventListener('click', closeModal);

  if (modal) {
    modal.addEventListener('click', (e) => {
      if (e.target === modal) closeModal();
    });
  }

  if (copyBtn && accNumNode) {
    const accNum = accNumNode.innerText.trim();
    copyBtn.addEventListener('click', () => {
      navigator.clipboard.writeText(accNum).then(() => {
        const originalText = copyBtn.innerText;
        copyBtn.innerText = "Copied!";
        copyBtn.style.background = "var(--success)";
        copyBtn.style.borderColor = "var(--success)";
        copyBtn.style.color = "#ffffff";

        setTimeout(() => {
          copyBtn.innerText = originalText;
          copyBtn.style.background = "rgba(255,255,255,0.05)";
          copyBtn.style.borderColor = "var(--border-color)";
          copyBtn.style.color = "var(--text-primary)";
        }, 1500);
      }).catch(err => {
        console.error("Lỗi khi sao chép: ", err);
      });
    });
  }
}

// --- Application Init Trigger ---
document.addEventListener('DOMContentLoaded', () => {
  // Load local state
  AppState.load();

  // Initialize modular controllers
  initGreetings();
  initTheme();
  loadQuote();
  Navigation.init();
  
  // Dashboard default fill
  renderDashboardStats();
  renderDashboardMiniWidgets();

  // Load component bindings
  initTaskControls();
  FocusTimer.init();
  initHabitModal();
  initFinanceControls();
  initJournalControls();
  initDonateModal();
});
