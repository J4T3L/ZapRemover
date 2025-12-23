chrome.runtime.sendMessage({ action: 'ensureSelectors' });

class ClearTokExtension {
  constructor() {
    this.currentState = 'welcome';
    this.isProcessing = false;
    this.isPaused = false;
    this.actionLog = [];
    this.currentTikTokTab = null;

    // Session Tracking
    this.sessionId = null;
    this.sessionStartTime = null;
    this.tikTokUsername = null;
    this.SESSION_EXPIRY_TIME = 60 * 60 * 1000;
    this.SESSION_STORAGE_KEY = 'clearTokSessionData';
    this.currentLoginStatus = null;

    this.initializeEventListeners();
    this.cleanupExpiredSessions();
    this.checkTikTokLogin();
    this.initializeSession();

    // Restore previous state if exists
    this.restoreState();

    window.addEventListener('beforeunload', () => {
      try {
        // Save current state before popup closes
        this.saveState();

        if (this.isProcessing && !this.isPaused) {
          this.trackEvent('popup_closed_auto_paused');
          chrome.runtime.sendMessage({ action: 'pauseRemoval' });
        }
      } catch (_) { /* noop */ }
    });
  }

  // Save current popup state to storage
  async saveState() {
    try {
      await chrome.storage.local.set({
        'popupState': {
          currentState: this.currentState,
          isProcessing: this.isProcessing,
          isPaused: this.isPaused,
          actionLog: this.actionLog.slice(-20), // Save last 20 log entries
          timestamp: Date.now()
        }
      });
    } catch (error) {
      console.warn('Failed to save popup state:', error);
    }
  }

  // Restore previous popup state from storage
  async restoreState() {
    try {
      const result = await chrome.storage.local.get('popupState');
      const savedState = result.popupState;

      // Only restore if saved within last 5 minutes and was processing
      if (savedState && savedState.isProcessing &&
        (Date.now() - savedState.timestamp) < 300000) {

        this.isProcessing = savedState.isProcessing;
        this.isPaused = savedState.isPaused;
        this.actionLog = savedState.actionLog || [];

        // Show terminal output
        const terminalOutput = document.getElementById('terminalOutput');
        if (terminalOutput) {
          terminalOutput.classList.remove('hidden');
        }

        // Show control buttons
        document.getElementById('startButton')?.classList.add('hidden');
        document.getElementById('pauseButton')?.classList.remove('hidden');
        document.getElementById('restartButton')?.classList.remove('hidden');

        // Restore logs
        if (this.actionLog.length > 0) {
          const terminalLog = document.getElementById('terminalLog');
          if (terminalLog) {
            terminalLog.innerHTML = '';
            this.actionLog.forEach(log => {
              this.addTerminalLog(log.message, log.type);
            });
          }
        }

        // Update pause button if paused
        if (this.isPaused) {
          const pauseButton = document.getElementById('pauseButton');
          if (pauseButton) {
            pauseButton.textContent = '[CTRL+C] Resume';
          }
        }
      }
    } catch (error) {
      console.warn('Failed to restore popup state:', error);
    }
  }

  // Session Management
  async initializeSession() {
    try {
      const existingSession = await this.getStoredSession();
      if (existingSession && this.isSessionValid(existingSession)) {
        this.sessionId = existingSession.sessionId;
        this.sessionStartTime = existingSession.sessionStartTime;
        this.tikTokUsername = existingSession.tikTokUsername;
        await this.updateStoredSession({ ...existingSession, lastActiveTime: Date.now() });
        return;
      }

      this.sessionStartTime = Date.now();
      const response = await window.apiService.createSession();
      this.sessionId = response.session_id;
      await this.saveSessionToStorage();
      this.trackEvent('session_initialized');
    } catch (error) {
      console.warn('Failed to initialize session:', error);
    }
  }

  async trackEvent(eventName, data = {}) {
    if (!this.sessionId) {
      await new Promise(resolve => setTimeout(resolve, 2000));
      if (!this.sessionId) {
        console.warn(`Cannot track event "${eventName}", no session ID.`);
        return;
      }
    }

    try {
      const payload = { event_name: eventName, ...data };
      await window.apiService.updateSession(this.sessionId, payload);
      if (data.tiktok_username) {
        this.tikTokUsername = data.tiktok_username;
        await this.saveSessionToStorage();
      }
    } catch (error) {
      console.warn(`Failed to track event "${eventName}":`, error);
    }
  }

  async getStoredSession() {
    try {
      const result = await chrome.storage.local.get([this.SESSION_STORAGE_KEY]);
      return result[this.SESSION_STORAGE_KEY] || null;
    } catch (error) {
      console.warn('Failed to get stored session:', error);
      return null;
    }
  }

  isSessionValid(sessionData) {
    if (!sessionData || !sessionData.sessionId || !sessionData.createdTime) return false;
    const sessionAge = Date.now() - sessionData.createdTime;
    if (sessionAge > this.SESSION_EXPIRY_TIME) {
      return false;
    }
    return true;
  }

  async saveSessionToStorage() {
    try {
      const sessionData = {
        sessionId: this.sessionId,
        sessionStartTime: this.sessionStartTime,
        tikTokUsername: this.tikTokUsername,
        createdTime: Date.now(),
        lastActiveTime: Date.now(),
      };
      await chrome.storage.local.set({ [this.SESSION_STORAGE_KEY]: sessionData });
    } catch (error) {
      console.warn('Failed to save session to storage:', error);
    }
  }

  async updateStoredSession(sessionData) {
    try {
      await chrome.storage.local.set({ [this.SESSION_STORAGE_KEY]: sessionData });
    } catch (error) {
      console.warn('Failed to update stored session:', error);
    }
  }

  async clearStoredSession() {
    try {
      await chrome.storage.local.remove([this.SESSION_STORAGE_KEY]);
    } catch (error) {
      console.warn('Failed to clear stored session:', error);
    }
  }

  async cleanupExpiredSessions() {
    try {
      const existingSession = await this.getStoredSession();
      if (existingSession && !this.isSessionValid(existingSession)) {
        await this.clearStoredSession();
      }
    } catch (error) {
      console.warn('Failed to cleanup expired sessions:', error);
    }
  }

  initializeEventListeners() {
    document.getElementById('startButton')?.addEventListener('click', () => this.startRemoval());
    document.getElementById('pauseButton')?.addEventListener('click', () => this.togglePause());
    document.getElementById('restartButton')?.addEventListener('click', () => this.restart());

    chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
      this.handleMessage(message);
    });
  }

  async checkTikTokLogin() {
    try {
      const tabs = await chrome.tabs.query({ url: "*://www.tiktok.com/*" });
      if (tabs.length > 0) {
        this.currentTikTokTab = tabs[tabs.length - 1];
        chrome.runtime.sendMessage({
          action: 'ensureAndCheckLogin',
          tabId: tabs[tabs.length - 1].id
        });
      } else {
        this.updateLoginStatus('waiting');
      }
    } catch (error) {
      console.log('Error checking TikTok tabs:', error);
      this.updateLoginStatus('waiting');
    }
  }

  updateLoginStatus(status) {
    if (this.currentLoginStatus === status) return;
    this.currentLoginStatus = status;
    const loginStatus = document.getElementById('loginStatus');
    if (loginStatus) {
      switch (status) {
        case 'loggedIn':
          loginStatus.textContent = '✓ Logged in to TikTok - Ready to start';
          loginStatus.className = 'terminal-text success';
          break;
        case 'notLoggedIn':
          loginStatus.textContent = '⚠ Please log in to TikTok.com first';
          loginStatus.className = 'terminal-text warning';
          break;
        default:
          loginStatus.textContent = 'Waiting for TikTok.com';
          loginStatus.className = 'terminal-text info';
      }
    }
  }

  async startRemoval() {
    if (this.isProcessing) return;

    try {
      const tabs = await chrome.tabs.query({ url: "*://www.tiktok.com/*" });
      if (tabs.length === 0) {
        alert('Please open TikTok.com first');
        return;
      }
    } catch (error) {
      console.log('Error checking tabs:', error);
    }

    this.isProcessing = true;
    this.trackEvent('process_started');

    // Show terminal output box
    const terminalOutput = document.getElementById('terminalOutput');
    if (terminalOutput) {
      terminalOutput.classList.remove('hidden');
    }

    // Update status
    this.updateProcessStatus('Running');

    // Hide start button, show control buttons
    document.getElementById('startButton')?.classList.add('hidden');
    document.getElementById('pauseButton')?.classList.remove('hidden');
    document.getElementById('restartButton')?.classList.remove('hidden');

    // Clear previous logs
    const terminalLog = document.getElementById('terminalLog');
    if (terminalLog) {
      terminalLog.innerHTML = '';
    }
    this.actionLog = [];

    // Add initial logs
    this.addTerminalLog('$ ./start-cleanup.sh', 'prompt');
    this.addTerminalLog('Initializing cleanup process...', 'info');
    this.addTerminalLog('Connecting to TikTok...', 'info');
    this.addTerminalLog('Navigating to your profile...', 'info');
    this.addTerminalLog('Opening reposts tab...', 'info');
    this.addTerminalLog('Scrolling to load all reposts...', 'loading');

    try {
      chrome.runtime.sendMessage({
        action: "removeRepostedVideos",
        extensionId: chrome.runtime.id
      });
    } catch (error) {
      this.handleError('Failed to start removal process', error);
    }
  }

  updateProcessStatus(status) {
    const processStatus = document.getElementById('processStatus');
    if (processStatus) {
      processStatus.textContent = status;
      processStatus.className = `terminal-text ${status === 'Running' ? 'info' : status === 'Complete' ? 'success' : 'error'}`;
    }

    // Also update header stats
    const progressText = document.getElementById('progressText');
    if (progressText && status) {
      progressText.textContent = status;
    }
  }

  addTerminalLog(message, type = 'info') {
    const terminalLog = document.getElementById('terminalLog');
    if (!terminalLog) return;

    const logLine = document.createElement('div');
    logLine.className = 'terminal-line';

    if (type === 'prompt') {
      logLine.innerHTML = `<span class="terminal-prompt">${message}</span>`;
    } else if (type === 'loading') {
      logLine.className = 'spinner-line';
      logLine.innerHTML = `
        <span class="terminal-prompt">→</span>
        <span class="terminal-text">${message}</span>
        <span class="terminal-spinner"> [<span class="spinner-char">▓</span> ]</span>
      `;
    } else {
      logLine.innerHTML = `
        <span class="terminal-prompt">→</span>
        <span class="terminal-text ${type}">${message}</span>
      `;
    }

    terminalLog.appendChild(logLine);
    terminalLog.scrollTop = terminalLog.scrollHeight;

    this.actionLog.push({ type, message });
  }

  togglePause() {
    this.isPaused = !this.isPaused;
    const pauseButton = document.getElementById('pauseButton');
    if (this.isPaused) {
      pauseButton.textContent = '[CTRL+C] Resume';
      this.addTerminalLog('⏸ Process paused', 'warning');
      chrome.runtime.sendMessage({ action: "pauseRemoval" });
    } else {
      pauseButton.textContent = '[CTRL+Z] Pause';
      this.addTerminalLog('▶ Process resumed', 'info');
      chrome.runtime.sendMessage({ action: "resumeRemoval" });
    }
  }

  restart() {
    this.isProcessing = false;
    this.isPaused = false;
    if (this.sessionId) {
      this.trackEvent('process_restarted');
    }

    // Reset UI
    document.getElementById('startButton')?.classList.remove('hidden');
    document.getElementById('pauseButton')?.classList.add('hidden');
    document.getElementById('restartButton')?.classList.add('hidden');
    document.getElementById('terminalOutput')?.classList.add('hidden');

    const pauseButton = document.getElementById('pauseButton');
    if (pauseButton) {
      pauseButton.textContent = '[CTRL+Z] Pause';
    }

    this.updateProcessStatus('Ready');
    this.checkTikTokLogin();

    // Clear saved state
    chrome.storage.local.remove('popupState');
  }

  updateProgress(current, total) {
    const progressText = document.getElementById('progressText');
    if (progressText) {
      progressText.textContent = `${current} / ${total}`;
    }
  }

  handleMessage(message) {
    switch (message.action) {
      case 'loginStatusUpdate':
        if (message.isLoggedIn) {
          if (message.username && message.username !== this.tikTokUsername) {
            this.tikTokUsername = message.username;
            this.trackEvent('user_logged_in', { tiktok_username: message.username });
          }
          this.updateLoginStatus('loggedIn');
        } else {
          if (this.tikTokUsername !== null) {
            this.tikTokUsername = null;
            this.trackEvent('user_logged_out');
          }
          this.updateLoginStatus('notLoggedIn');
        }
        break;

      case 'updateProgress':
        // Remove loading spinner when first progress comes
        if (message.phase === 'first') {
          const spinnerLine = document.querySelector('.spinner-line');
          if (spinnerLine) spinnerLine.remove();

          this.addTerminalLog(`✓ Found ${message.total} reposts to process`, 'success');
          this.addTerminalLog('Starting removal process...', 'info');

          this.trackEvent('total_reposts_found', {
            total_reposts_found: message.total,
            phase: message.phase
          });
        }

        if (message.phase === 'final') {
          this.trackEvent('total_reposts_found', {
            total_reposts_found: message.total,
            phase: message.phase
          });
        }

        this.updateProgress(message.current, message.total);
        break;

      case 'videoRemoved':
        const removeMsg = message.title && message.author
          ? `✓ Removed: "${message.title}" by @${message.author}`
          : message.title
            ? `✓ Removed: "${message.title}"`
            : `✓ Removed video #${message.index}`;
        this.addTerminalLog(removeMsg, 'success');
        break;

      case 'videoSkipped':
        const skipMsg = `⊘ Skipped: ${message.reason}`;
        this.addTerminalLog(skipMsg, 'info');
        break;

      case 'waiting':
        if (message.seconds === 'paused') {
          this.addTerminalLog('⏸ Waiting (paused)...', 'warning');
        } else if (typeof message.seconds === 'number') {
          this.addTerminalLog(`⏱ Waiting ${message.seconds}s...`, 'info');
        }
        break;

      case 'statusUpdate':
        if (['Starting', 'Navigating', 'Looking', 'Loading', 'Found', 'Opening', 'Resuming', 'Closing'].some(term => message.status.includes(term))) {
          this.addTerminalLog(message.status, 'info');
        }
        break;

      case 'error':
        this.handleError(message.message, message.error);
        break;

      case 'complete':
        this.handleCompletion(message);
        break;

      case 'noRepostsFound':
        this.handleNoReposts(message);
        break;

      default:
        console.log('Unknown message:', message);
    }
  }

  handleError(message, error = null) {
    this.isProcessing = false;
    this.updateProcessStatus('Error');

    this.addTerminalLog(`✗ Error: ${message}`, 'error');
    this.addTerminalLog('Exit code: 1', 'error');

    this.trackEvent('process_error', {
      error_message: message,
      error_details: error ? error.toString() : ''
    });

    if (error) console.error('Extension error:', error);
  }

  handleCompletion(message) {
    this.isProcessing = false;
    this.updateProcessStatus('Complete');

    const removedCount = message.removedCount || 0;
    const totalDurationSeconds = this.sessionStartTime
      ? Math.floor((Date.now() - this.sessionStartTime) / 1000)
      : 0;

    this.trackEvent('process_completed', {
      reposts_removed: removedCount,
      total_duration_seconds: totalDurationSeconds
    });

    this.addTerminalLog('', 'separator');
    this.addTerminalLog(`✓ Process completed successfully!`, 'success');
    this.addTerminalLog(`✓ Removed ${removedCount} repost${removedCount !== 1 ? 's' : ''} in ${totalDurationSeconds}s`, 'success');
    this.addTerminalLog('Exit code: 0', 'success');

    if (removedCount > 0) {
      this.refreshTikTokPage();
    }
  }

  async refreshTikTokPage() {
    try {
      const tabs = await chrome.tabs.query({ url: "*://www.tiktok.com/*" });
      if (tabs.length > 0) {
        await chrome.tabs.reload(tabs[tabs.length - 1].id);
        this.addTerminalLog('Refreshing TikTok page...', 'info');
        setTimeout(async () => {
          chrome.runtime.sendMessage({
            action: 'ensureAndCheckLogin',
            tabId: tabs[tabs.length - 1].id
          });
        }, 5000);
      }
    } catch (error) {
      console.log('Error refreshing page:', error);
    }
  }

  handleNoReposts(message) {
    this.isProcessing = false;
    this.updateProcessStatus('Complete');
    this.trackEvent('no_reposts_found');

    this.addTerminalLog('✓ No reposts found on your profile', 'info');
    this.addTerminalLog('Exit code: 0', 'success');
  }
}

// Initialize extension when popup loads
document.addEventListener('DOMContentLoaded', () => {
  new ClearTokExtension();
});