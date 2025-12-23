# ZapRemover

⚡ **RepostZap - TikTok Cleanup Tool**

Instantly zap all TikTok reposts with one click. Fast, clean, powerful Chrome extension to remove reposted videos from your TikTok liked videos.

## 🌟 Features

- **One-Click Cleanup**: Remove all reposted videos from your TikTok liked collection
- **Smart Detection**: Automatically identifies reposted content
- **Pause & Resume**: Control the cleanup process at any time
- **Progress Tracking**: Monitor the cleanup progress in real-time
- **Safe & Secure**: Works directly in your browser without external servers
- **Modern UI**: Clean and intuitive interface

## 📥 Installation

### Install from Chrome Web Store (Recommended)
1. Visit the Chrome Web Store (link coming soon)
2. Click "Add to Chrome"
3. Click "Add extension" to confirm

### Install Manually (Developer Mode)

1. **Download the Extension**
   - Download this repository as ZIP or clone it:
   ```bash
   git clone https://github.com/J4T3L/ZapRemover.git
   cd ZapRemover
   ```

2. **Open Chrome Extensions Page**
   - Open Google Chrome
   - Navigate to `chrome://extensions/`
   - Or click Menu (⋮) → More Tools → Extensions

3. **Enable Developer Mode**
   - Toggle the "Developer mode" switch in the top-right corner

4. **Load the Extension**
   - Click "Load unpacked" button
   - Select the extension folder you downloaded/cloned
   - The RepostZap icon should appear in your extensions toolbar

5. **Pin the Extension (Optional)**
   - Click the puzzle piece icon in Chrome toolbar
   - Find "RepostZap - TikTok Cleanup Tool"
   - Click the pin icon to keep it visible

## 🚀 Usage

1. **Open TikTok**
   - Go to [TikTok](https://www.tiktok.com)
   - Navigate to your liked videos page

2. **Launch RepostZap**
   - Click the RepostZap icon in your Chrome toolbar
   - The extension popup will open

3. **Start Cleanup**
   - Click "Start Processing" button
   - The extension will automatically detect and remove reposts
   - Monitor the progress in real-time

4. **Control Options**
   - **Pause**: Temporarily stop the cleanup process
   - **Resume**: Continue from where you paused
   - **Stop**: End the cleanup process

## ⚙️ How It Works

RepostZap uses advanced DOM manipulation and TikTok's API to:
1. Scan your liked videos
2. Identify reposted content
3. Automatically unlike reposted videos
4. Provide real-time feedback on progress

## 🛠️ Technical Details

- **Manifest Version**: 3
- **Permissions**: `scripting`, `tabs`, `activeTab`, `storage`
- **Supported Sites**: TikTok.com
- **Browser**: Chrome (Chromium-based browsers)

## 📂 Project Structure

```
ZapRemover/
├── manifest.json          # Extension configuration
├── popup.html            # Extension popup UI
├── popup.js              # Popup logic
├── background.js         # Background service worker
├── main.js               # Main content script
├── api-service.js        # API communication
├── styles.css            # Styling
├── icon.png              # Extension icon
├── modules/              # Modular components
│   ├── config.js
│   ├── dom-operations.js
│   ├── helpers.js
│   ├── processing.js
│   └── state-manager.js
└── assets/               # Additional resources
    └── selectors-fallback.json
```

## ⚠️ Important Notes

- This extension requires you to be logged into TikTok
- Make sure you're on the liked videos page before starting
- The process may take time depending on how many videos you have
- You can pause and resume at any time
- State is preserved even if you close the popup

## 🤝 Support the Project

If you find this extension helpful, consider supporting the development!

<div align="center">
  <img src="donate-qr.jpg" alt="Donate via QR Code" width="300">
  <p><i>Scan to donate and support development ❤️</i></p>
</div>

## 🐛 Troubleshooting

**Extension not working?**
- Make sure you're on TikTok.com
- Refresh the TikTok page
- Ensure you're logged into your TikTok account
- Check that you're on the liked videos page

**Process stuck?**
- Try pausing and resuming
- Refresh the page and restart
- Check your internet connection

## 📝 License

This project is open source and available under the MIT License.

## 🔗 Links

- **GitHub Repository**: https://github.com/J4T3L/ZapRemover
- **Report Issues**: https://github.com/J4T3L/ZapRemover/issues
- **Changelog**: See version history in releases

## 📧 Contact

For questions, suggestions, or issues, please open an issue on GitHub.

---

**Made with ⚡ by the ZapRemover Team**

*Remove reposts, keep the originals!*
