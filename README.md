# 📊 BigQuery Release Notes Explorer

A modern, responsive, and ambient web application built with Python Flask and vanilla HTML, CSS, and JavaScript. This application fetches, parses, and formats the official Google Cloud BigQuery RSS/Atom release notes feed, offering real-time search, category-based filtering, and a custom interactive X (Twitter) draft composer.

---

## ✨ Features

- **Granular Timeline**: Parses daily release notes and splits them by entry type (Features, Issues, Breaking Changes, Deprecations, General) into clean, readable cards.
- **Ambient UI Design**: Sleek dark mode with glassmorphic cards, color-coded status badges, glowing backdrops, and interactive animations.
- **Instant Search**: Lightweight search indexing matching keywords across title headings, release body contents, and dates.
- **Category Filter Chips**: Filter releases instantly by type (e.g. show only *Features* or *Issues*).
- **Interactive X (Twitter) Composer**:
  - Automatically structures a formatted tweet featuring update category, release date, content summary, and hashtags (`#BigQuery #GCP`).
  - Circular SVG progress indicator validating the 280-character limit in real-time.
  - One-click launch to the X Web Intent composing portal.
- **One-Click Copy**: Formats and copies plain text release updates to the clipboard with source attribution.
- **Live Feed Status**: Visual status indicator showing synchronization state (active, syncing, or offline).

---

## 🛠️ Technology Stack

- **Backend**: Python 3.14+ / Flask 3.1.3
- **Frontend**: Vanilla HTML5, CSS3, and ES6 JavaScript
- **API Integration**: Google Cloud Platform RSS Atom Feed

---

## 📁 Project Structure

```text
bq-releases-notes/
├── templates/
│   └── index.html             # HTML layout, custom SVGs, & modals
├── static/
│   ├── css/
│   │   └── style.css          # Glassmorphic themes & glow effects
│   └── js/
│       └── app.js             # State engine, AJAX fetches, filters, & composer
├── app.py                     # Python Flask backend & feed parser
├── .gitignore                 # Excluded environments and caches
└── README.md                  # Project overview and instructions
```

---

## 🚀 Getting Started

### Prerequisites
Make sure Python 3.10+ and Git are installed on your local machine.

### Installation & Setup

1. **Clone the Repository**:
   ```bash
   git clone https://github.com/skyjade10/antigravity-event-talks-app.git
   cd antigravity-event-talks-app
   ```

2. **Set up Python Virtual Environment**:
   ```bash
   python -m venv venv
   ```

3. **Activate the Virtual Environment**:
   - **On Windows (PowerShell)**:
     ```powershell
     .\venv\Scripts\Activate.ps1
     ```
   - **On macOS/Linux (Bash/Zsh)**:
     ```bash
     source venv/bin/activate
     ```

4. **Install Dependencies**:
   ```bash
   pip install flask
   ```

5. **Run the Server**:
   ```bash
   python app.py
   ```

6. **Open in Browser**:
   Open your browser and navigate to [http://127.0.0.1:5000/](http://127.0.0.1:5000/).

---

## 🔄 How It Works (Request Flow)

The application pulls the Google BigQuery XML feed directly through the Flask backend to avoid cross-origin (CORS) blocks, processes the elements, and maps them to a responsive frontend UI.

```mermaid
sequenceDiagram
    autonumber
    Client (app.js)->>Flask Server (app.py): Request GET /api/releases
    Flask Server (app.py)->>Google Cloud Feed: Fetch XML Release Notes
    Google Cloud Feed-->>Flask Server (app.py): Returns XML feed data
    Flask Server (app.py)->>Flask Server (app.py): Parse XML elements & clean HTML to plain text
    Flask Server (app.py)-->>Client (app.js): Returns parsed releases as JSON
    Client (app.js)->>Client (app.js): Filters list and renders timelines dynamically
```

---

## 📝 License
This project is open-source and available under the MIT License.
