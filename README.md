# DevLog ⚡ - Full-Stack Blogging Platform

DevLog is a premium, responsive, single-page full-stack blogging platform. It is built using a modern glassmorphism aesthetic, featuring dark/light modes, user registration/login, blog post editing with live preview, and a threaded recursive comment section.

---

## ✨ Features

- **🔐 User Authentication**: Secure password registration and login using JWT session tokens stored in `localStorage` and passwords hashed with `bcryptjs`.
- **🎨 Premium HSL Aesthetics**: Implemented in Vanilla CSS with glassmorphic elements (`backdrop-filter`), smooth animations, skeleton loaders, and a theme selector (Dark/Light) that persists across page refreshes.
- **📝 Blog CRUD & Live Preview**: Write and edit posts using custom styling, category tags, and a live markdown-supported preview.
- **💬 Threaded Comment Section**: Interactive comment trees supporting recursive nested replies (threads), custom author indicators, and delete permissions.
- **🔄 SQLite Database Integration**: Built-in SQLite db with Cascading Deletes enabled so that deleting a post automatically deletes all corresponding nested comments.
- **🔍 Usability-Optimized Search**: Global header search automatically resets active categories, and category switches clear active searches.

---

## 🛠️ Technology Stack

- **Frontend**: Vanilla HTML5, Vanilla CSS3 (custom HSL variables), Vanilla JS (ES6 modules).
- **Backend**: Node.js, Express.js.
- **Database**: SQLite (`sqlite3` module).

---

## 🚀 Running the Application Locally

1. **Install Dependencies**:
   ```bash
   npm install
   ```

2. **Start the Server**:
   ```bash
   npm start
   ```

3. **Open the Platform**:
   Open your browser and navigate to:
   **[http://localhost:5000](http://localhost:5000)**

4. **Verify Constraints**:
   Run our built-in programmatic database test suite to verify table structures, bcrypt hashing, and cascading deletes:
   ```bash
   node server/test_integration.js
   ```

---

## 📤 Pushing the Project to GitHub

To make this project public and host it on your GitHub account, follow these simple steps:

### Step 1: Initialize Git
Open your terminal (PowerShell, Command Prompt, or Git Bash) in this project root directory and run:
```bash
git init
```

### Step 2: Add Files and Commit
Add all files (the `.gitignore` file will automatically prevent committing `node_modules` and local SQLite `blog.db` files):
```bash
git add .
git commit -m "feat: initial commit of DevLog blogging platform"
```

### Step 3: Link to your GitHub Repository
1. Go to your browser, log in to [GitHub](https://github.com), and click **New Repository**.
2. Name the repository (e.g. `blog-platform-devlog`).
3. Set the repository visibility to **Public**.
4. Leave "Add a README", "Add .gitignore", and "Choose a license" **UNCHECKED** (since we already created them).
5. Click **Create repository**.
6. Copy the repository URL (e.g. `https://github.com/your-username/blog-platform-devlog.git`).

### Step 4: Rename Branch and Push
In your local terminal, run the following commands (replace the URL with your copied repository link):
```bash
git branch -M main
git remote add origin https://github.com/your-username/blog-platform-devlog.git
git push -u origin main
```

Your code will now be public and securely hosted on GitHub!
