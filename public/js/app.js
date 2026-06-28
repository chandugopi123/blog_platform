import { api } from './api.js';
import { 
  toast, 
  renderPostSkeletons, 
  renderPostDetailSkeleton, 
  renderPostCard, 
  renderCommentsHTML, 
  createAvatarElement, 
  formatDate 
} from './components.js';

// --- Application State ---
const state = {
  user: JSON.parse(localStorage.getItem('user')) || null,
  posts: [],
  activeCategory: '',
  searchQuery: '',
  currentPostId: null,
  editPostId: null,
  selectedAvatar: 'linear-gradient(135deg, #FF6B6B 0%, #FF8E53 100%)'
};

// --- Custom Markdown Parser ---
function parseMarkdown(text) {
  if (!text) return '';
  // Sanitize basic HTML
  let html = text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
  
  // Headers
  html = html.replace(/^### (.*$)/gim, '<h3>$1</h3>');
  html = html.replace(/^## (.*$)/gim, '<h2>$1</h2>');
  html = html.replace(/^# (.*$)/gim, '<h1>$1</h1>');
  
  // Bold & Italic
  html = html.replace(/\*\*(.*)\*\*/gim, '<strong>$1</strong>');
  html = html.replace(/\*(.*)\*/gim, '<em>$1</em>');
  
  // Code block
  html = html.replace(/```([\s\S]*?)```/gim, '<pre><code>$1</code></pre>');
  html = html.replace(/`(.*?)`/gim, '<code>$1</code>');

  // Blockquotes
  html = html.replace(/^\> (.*$)/gim, '<blockquote>$1</blockquote>');
  
  // Bullet lists
  html = html.replace(/^\s*\-\s(.*$)/gim, '<ul><li>$1</li></ul>');
  // Combine contiguous <ul> tags
  html = html.replace(/<\/ul>\s*<ul>/gim, '');

  // Line breaks
  html = html.replace(/\n/gim, '<br>');
  
  return html;
}

// --- Dynamic Avatar Options ---
const defaultAvatars = [
  'linear-gradient(135deg, #FF6B6B 0%, #FF8E53 100%)',
  'linear-gradient(135deg, #4E54C8 0%, #8F94FB 100%)',
  'linear-gradient(135deg, #11998e 0%, #38ef7d 100%)',
  'linear-gradient(135deg, #FC466B 0%, #3F5EFB 100%)',
  'linear-gradient(135deg, #8A2387 0%, #E94057 100%)',
  'linear-gradient(135deg, #FF416C 0%, #FF4B2B 100%)',
  'linear-gradient(135deg, #1A2980 0%, #26D0CE 100%)',
  'linear-gradient(135deg, #F0C27B 0%, #4B1248 100%)'
];

// --- Theme Management ---
function initTheme() {
  const savedTheme = localStorage.getItem('theme') || 'dark';
  document.documentElement.setAttribute('data-theme', savedTheme);
  
  const toggleBtn = document.getElementById('theme-toggle');
  if (toggleBtn) {
    toggleBtn.innerHTML = savedTheme === 'dark' ? '☀️' : '🌙';
  }
}

function toggleTheme() {
  const currentTheme = document.documentElement.getAttribute('data-theme');
  const newTheme = currentTheme === 'dark' ? 'light' : 'dark';
  document.documentElement.setAttribute('data-theme', newTheme);
  localStorage.setItem('theme', newTheme);
  
  const toggleBtn = document.getElementById('theme-toggle');
  if (toggleBtn) {
    toggleBtn.innerHTML = newTheme === 'dark' ? '☀️' : '🌙';
  }
  toast.show(`Switched to ${newTheme} theme`, 'info');
}

// --- Navigation & Auth UI updates ---
function updateNavbar() {
  const guestNav = document.getElementById('guest-nav');
  const authNav = document.getElementById('auth-nav');
  const navAvatar = document.getElementById('nav-user-avatar');
  const dropdownUsername = document.getElementById('dropdown-username');

  if (state.user) {
    guestNav.style.display = 'none';
    authNav.style.display = 'flex';
    if (navAvatar) {
      navAvatar.outerHTML = createAvatarElement(state.user.username, state.user.avatar_url, '', 'nav-user-avatar');
      // Re-get the reference since outerHTML changes the DOM element
      const newAvatar = document.querySelector('.avatar');
      if (newAvatar) newAvatar.id = 'nav-user-avatar';
    }
    if (dropdownUsername) {
      dropdownUsername.textContent = `@${state.user.username}`;
    }
  } else {
    guestNav.style.display = 'flex';
    authNav.style.display = 'none';
  }
}

// --- SPA Hash Router ---
async function router() {
  const hash = window.location.hash || '#home';
  
  // Hide all views first
  document.querySelectorAll('.view').forEach(view => view.classList.remove('active'));

  // Parse path and params
  // e.g. #post/12 -> ['post', '12']
  const parts = hash.slice(1).split('/');
  const route = parts[0];
  const param = parts[1];

  // If navigating away from home, clear search query and input
  if (route !== 'home') {
    state.searchQuery = '';
    const searchBar = document.getElementById('search-bar');
    if (searchBar) searchBar.value = '';
  }

  // Reset current scopes
  state.currentPostId = null;

  switch (route) {
    case 'home':
      document.getElementById('view-home').classList.add('active');
      document.title = 'DevLog | Connect, Share, and Inspire';
      await loadPosts();
      break;

    case 'post':
      document.getElementById('view-post').classList.add('active');
      if (param) {
        state.currentPostId = parseInt(param);
        await loadPostDetail(state.currentPostId);
      } else {
        window.location.hash = '#home';
      }
      break;

    case 'write':
      if (!state.user) {
        toast.show('You must be signed in to write a post.', 'warning');
        window.location.hash = '#login';
        return;
      }
      state.editPostId = null;
      document.getElementById('editor-view-title').textContent = 'Create New Post';
      document.getElementById('editor-submit-btn').textContent = 'Publish Post';
      document.getElementById('editor-form').reset();
      document.getElementById('editor-preview').innerHTML = '<div class="preview-placeholder">Live preview will appear here as you type...</div>';
      document.getElementById('view-write').classList.add('active');
      document.title = 'DevLog | Write Post';
      break;

    case 'edit':
      if (!state.user) {
        toast.show('You must be signed in to edit posts.', 'warning');
        window.location.hash = '#login';
        return;
      }
      if (param) {
        state.editPostId = parseInt(param);
        document.getElementById('editor-view-title').textContent = 'Edit Post';
        document.getElementById('editor-submit-btn').textContent = 'Save Changes';
        document.getElementById('view-write').classList.add('active');
        document.title = 'DevLog | Edit Post';
        await loadPostIntoEditor(state.editPostId);
      } else {
        window.location.hash = '#home';
      }
      break;

    case 'login':
      if (state.user) {
        window.location.hash = '#home';
        return;
      }
      document.getElementById('login-form').reset();
      document.getElementById('view-login').classList.add('active');
      document.title = 'DevLog | Sign In';
      break;

    case 'register':
      if (state.user) {
        window.location.hash = '#home';
        return;
      }
      document.getElementById('register-form').reset();
      document.getElementById('view-register').classList.add('active');
      document.title = 'DevLog | Sign Up';
      initRegisterAvatarSelector();
      break;

    default:
      window.location.hash = '#home';
      break;
  }
  
  // Close dropdown on navigation
  document.getElementById('user-dropdown')?.classList.remove('show');
}

// --- Data Loading Functions ---

async function loadPosts() {
  const container = document.getElementById('posts-grid-container');
  renderPostSkeletons(container, 6);

  try {
    let endpoint = '/posts';
    const queryParams = [];
    if (state.activeCategory) queryParams.push(`category=${state.activeCategory}`);
    if (state.searchQuery) queryParams.push(`search=${encodeURIComponent(state.searchQuery)}`);
    
    if (queryParams.length > 0) {
      endpoint += '?' + queryParams.join('&');
    }

    const posts = await api.get(endpoint);
    state.posts = posts;

    if (posts.length === 0) {
      container.innerHTML = `
        <div class="empty-state" style="grid-column: 1 / -1;">
          <div class="empty-state-icon">📝</div>
          <div class="empty-state-title">No articles found</div>
          <p>Be the first one to create a post in this category!</p>
        </div>
      `;
    } else {
      container.innerHTML = posts.map(post => renderPostCard(post)).join('');
    }
  } catch (err) {
    toast.show(err.message, 'error');
    container.innerHTML = `<div class="empty-state" style="grid-column: 1 / -1; border-color: var(--danger);"><p style="color: var(--danger);">Failed to load posts. Please reload the page.</p></div>`;
  }
}

async function loadPostDetail(postId) {
  const container = document.getElementById('post-detail-container');
  renderPostDetailSkeleton(container);

  try {
    const post = await api.get(`/posts/${postId}`);
    document.title = `DevLog | ${post.title}`;

    const formattedDate = formatDate(post.created_at);
    const authorAvatarHtml = createAvatarElement(post.author_name, post.author_avatar);
    
    // Check if current user is author of post
    const isOwner = state.user && post.author_id === state.user.id;
    const ownerActionsHtml = isOwner ? `
      <div class="post-detail-actions">
        <button class="btn btn-secondary btn-sm" id="edit-post-btn" style="padding: 0.4rem 0.8rem; font-size: 0.8rem; height: auto;">Edit</button>
        <button class="btn btn-danger btn-sm" id="delete-post-btn" style="padding: 0.4rem 0.8rem; font-size: 0.8rem; height: auto;">Delete</button>
      </div>
    ` : '';

    const postContentHtml = parseMarkdown(post.content);

    container.innerHTML = `
      <div class="post-detail-back">← Back to posts</div>
      <img src="${post.cover_image}" alt="${post.title}" class="post-detail-image">
      
      <div class="post-detail-header">
        <div class="post-detail-meta">
          <div class="post-detail-author-info">
            ${authorAvatarHtml}
            <div>
              <div class="post-detail-author-name" style="font-size: 0.95rem;">By ${post.author_name}</div>
              <div class="post-card-date">${formattedDate}</div>
            </div>
          </div>
          ${ownerActionsHtml}
        </div>
        <h1 class="post-detail-title">${post.title}</h1>
        <span class="post-card-tag" style="display: inline-block;">${post.category}</span>
      </div>

      <article class="post-detail-body">
        ${postContentHtml}
      </article>

      <!-- Comments Section -->
      <section class="comments-section">
        <div class="comments-header">
          <h2 id="comments-count-title">Comments (0)</h2>
        </div>

        <!-- Create Comment Box -->
        ${state.user ? `
          <div class="comment-input-box">
            <textarea class="comment-textarea" id="main-comment-textarea" placeholder="Add a comment..."></textarea>
            <div class="comment-input-footer">
              <button class="btn btn-primary" id="submit-comment-btn">Comment</button>
            </div>
          </div>
        ` : `
          <div class="empty-state" style="padding: 1.5rem; margin-bottom: 2.5rem; border-style: solid;">
            <p>You must <a href="#login" style="color: var(--accent); font-weight: 600;">Sign In</a> to write a comment.</p>
          </div>
        `}

        <div id="comments-list-outlet">
          <!-- Comments loaded dynamically -->
        </div>
      </section>
    `;

    // Load comments
    await loadComments(postId, post.author_id);

  } catch (err) {
    toast.show(err.message, 'error');
    container.innerHTML = `<div class="empty-state" style="border-color: var(--danger);"><p style="color: var(--danger);">Failed to load post. Maybe it was deleted.</p><a href="#home" class="btn btn-secondary" style="margin-top: 1rem;">Back Home</a></div>`;
  }
}

async function loadComments(postId, postAuthorId) {
  const outlet = document.getElementById('comments-list-outlet');
  const countTitle = document.getElementById('comments-count-title');
  if (!outlet) return;

  try {
    const comments = await api.get(`/posts/${postId}/comments`);
    
    if (countTitle) {
      countTitle.textContent = `Comments (${comments.length})`;
    }

    const currentUserId = state.user ? state.user.id : null;
    outlet.innerHTML = renderCommentsHTML(comments, currentUserId, postAuthorId || 0);

  } catch (err) {
    console.error('Load comments error:', err);
    outlet.innerHTML = `<p style="color: var(--danger); font-size: 0.9rem;">Failed to load comments.</p>`;
  }
}

async function loadPostIntoEditor(postId) {
  try {
    const post = await api.get(`/posts/${postId}`);
    
    // Auth validation
    if (post.author_id !== state.user.id) {
      toast.show('You are not authorized to edit this post.', 'error');
      window.location.hash = '#home';
      return;
    }

    document.getElementById('post-title').value = post.title;
    document.getElementById('post-category').value = post.category;
    document.getElementById('post-cover').value = post.cover_image;
    document.getElementById('post-content').value = post.content;
    
    // Update live preview
    document.getElementById('editor-preview').innerHTML = `
      <h1>${post.title}</h1>
      <div class="post-card-tag" style="display:inline-block; margin-bottom: 1rem;">${post.category}</div>
      <div>${parseMarkdown(post.content)}</div>
    `;

  } catch (err) {
    toast.show(err.message, 'error');
    window.location.hash = '#home';
  }
}

// --- Initialize Form Event Handlers ---

function initFormHandlers() {
  // Login Form
  document.getElementById('login-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const emailOrUsername = document.getElementById('login-username').value;
    const password = document.getElementById('login-password').value;

    try {
      const res = await api.post('/auth/login', { emailOrUsername, password });
      localStorage.setItem('token', res.token);
      localStorage.setItem('user', JSON.stringify(res.user));
      state.user = res.user;

      toast.show(`Welcome back, ${res.user.username}!`, 'success');
      updateNavbar();
      window.location.hash = '#home';
    } catch (err) {
      toast.show(err.message, 'error');
    }
  });

  // Toggle buttons in auth cards
  document.getElementById('to-register-btn')?.addEventListener('click', () => {
    window.location.hash = '#register';
  });
  document.getElementById('to-login-btn')?.addEventListener('click', () => {
    window.location.hash = '#login';
  });

  // Register Form
  document.getElementById('register-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const username = document.getElementById('register-username').value;
    const email = document.getElementById('register-email').value;
    const password = document.getElementById('register-password').value;
    const avatar_url = state.selectedAvatar;

    try {
      await api.post('/auth/register', { username, email, password, avatar_url });
      toast.show('Account created successfully! Please sign in.', 'success');
      window.location.hash = '#login';
    } catch (err) {
      toast.show(err.message, 'error');
    }
  });

  // Post Editor Live Preview
  const editorTitle = document.getElementById('post-title');
  const editorCategory = document.getElementById('post-category');
  const editorContent = document.getElementById('post-content');
  const previewPanel = document.getElementById('editor-preview');

  function updateLivePreview() {
    if (!previewPanel) return;
    const titleVal = editorTitle.value.trim() || 'Untitled Post';
    const catVal = editorCategory.value;
    const contentVal = editorContent.value.trim() || 'Start typing in the content box to see live preview...';

    previewPanel.innerHTML = `
      <h1>${titleVal}</h1>
      <div class="post-card-tag" style="display:inline-block; margin-bottom: 1rem;">${catVal}</div>
      <div class="post-detail-body">${parseMarkdown(contentVal)}</div>
    `;
  }

  editorTitle?.addEventListener('input', updateLivePreview);
  editorCategory?.addEventListener('change', updateLivePreview);
  editorContent?.addEventListener('input', updateLivePreview);

  // Post Editor Publish Form
  document.getElementById('editor-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const title = editorTitle.value;
    const category = editorCategory.value;
    const cover_image = document.getElementById('post-cover').value;
    const content = editorContent.value;

    try {
      if (state.editPostId) {
        // Edit mode
        await api.put(`/posts/${state.editPostId}`, { title, category, cover_image, content });
        toast.show('Post updated successfully!', 'success');
        window.location.hash = `#post/${state.editPostId}`;
      } else {
        // Create mode
        const res = await api.post('/posts', { title, category, cover_image, content });
        toast.show('Post published successfully!', 'success');
        window.location.hash = `#post/${res.postId}`;
      }
    } catch (err) {
      toast.show(err.message, 'error');
    }
  });

  // Sign out btn
  document.getElementById('logout-btn')?.addEventListener('click', () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    state.user = null;
    toast.show('Signed out successfully.', 'info');
    updateNavbar();
    window.location.hash = '#home';
  });

  // Auth state custom synchronizer
  window.addEventListener('auth-change', () => {
    state.user = null;
    updateNavbar();
  });
}

function initRegisterAvatarSelector() {
  const container = document.getElementById('avatar-selector-container');
  if (!container) return;

  container.innerHTML = defaultAvatars.map((grad, idx) => `
    <div class="avatar-option ${idx === 0 ? 'selected' : ''}" 
         style="background: ${grad}" 
         data-value="${grad}">
    </div>
  `).join('');
  
  state.selectedAvatar = defaultAvatars[0];

  container.addEventListener('click', (e) => {
    const option = e.target.closest('.avatar-option');
    if (option) {
      container.querySelectorAll('.avatar-option').forEach(o => o.classList.remove('selected'));
      option.classList.add('selected');
      state.selectedAvatar = option.dataset.value;
    }
  });
}

// --- Dynamic Event Delegation (Navbar/Filters/Detail Elements) ---

function initEventDelegators() {
  // Theme toggle
  document.getElementById('theme-toggle')?.addEventListener('click', toggleTheme);

  // User menu dropdown toggle
  const userMenuTrigger = document.getElementById('user-menu-trigger');
  const userDropdown = document.getElementById('user-dropdown');
  userMenuTrigger?.addEventListener('click', (e) => {
    e.stopPropagation();
    userDropdown.classList.toggle('show');
  });
  document.addEventListener('click', () => {
    userDropdown?.classList.remove('show');
  });

  // Search Bar input
  let searchTimeout;
  document.getElementById('search-bar')?.addEventListener('input', (e) => {
    clearTimeout(searchTimeout);
    state.searchQuery = e.target.value.trim();
    
    // Reset category filter when starting a new search
    if (state.searchQuery) {
      state.activeCategory = '';
      document.querySelectorAll('.category-tab').forEach(t => {
        if (t.dataset.category === '') t.classList.add('active');
        else t.classList.remove('active');
      });
    }

    searchTimeout = setTimeout(() => {
      // If we are not on home, redirect to home to search
      if (window.location.hash !== '#home' && window.location.hash !== '') {
        window.location.hash = '#home';
      } else {
        loadPosts();
      }
    }, 450);
  });

  // Categories Tabs selection
  document.getElementById('category-tabs-container')?.addEventListener('click', (e) => {
    const tab = e.target.closest('.category-tab');
    if (tab) {
      document.querySelectorAll('.category-tab').forEach(t => t.classList.remove('active'));
      tab.classList.add('active');
      state.activeCategory = tab.dataset.category;
      
      // Clear search query on category switch
      state.searchQuery = '';
      const searchBar = document.getElementById('search-bar');
      if (searchBar) searchBar.value = '';
      
      loadPosts();
    }
  });

  // Post Card Click Routing
  document.getElementById('posts-grid-container')?.addEventListener('click', (e) => {
    const card = e.target.closest('.post-card');
    if (card) {
      const postId = card.dataset.id;
      window.location.hash = `#post/${postId}`;
    }
  });

  // Logo Link clicks should clear search/filters
  document.getElementById('logo-link')?.addEventListener('click', () => {
    state.searchQuery = '';
    state.activeCategory = '';
    const searchBar = document.getElementById('search-bar');
    if (searchBar) searchBar.value = '';
    document.querySelectorAll('.category-tab').forEach(t => {
      if (t.dataset.category === '') t.classList.add('active');
      else t.classList.remove('active');
    });
  });

  // Post Detail Dynamic Events Delegation (Back, Edit, Delete, Comment, Replies)
  document.getElementById('post-detail-container')?.addEventListener('click', async (e) => {
    // 1. Back button
    if (e.target.closest('.post-detail-back')) {
      window.location.hash = '#home';
      return;
    }

    // 2. Post Edit (Owner action)
    if (e.target.id === 'edit-post-btn') {
      window.location.hash = `#edit/${state.currentPostId}`;
      return;
    }

    // 3. Post Delete (Owner action)
    if (e.target.id === 'delete-post-btn') {
      if (confirm('Are you sure you want to delete this blog post? All associated comments will be permanently deleted.')) {
        try {
          await api.delete(`/posts/${state.currentPostId}`);
          toast.show('Post deleted successfully!', 'success');
          window.location.hash = '#home';
        } catch (err) {
          toast.show(err.message, 'error');
        }
      }
      return;
    }

    // 4. Create Root Comment
    if (e.target.id === 'submit-comment-btn') {
      const textarea = document.getElementById('main-comment-textarea');
      const content = textarea?.value.trim();
      
      if (!content) {
        toast.show('Comment content cannot be empty', 'error');
        return;
      }

      try {
        await api.post(`/posts/${state.currentPostId}/comments`, { content });
        toast.show('Comment posted successfully!', 'success');
        if (textarea) textarea.value = '';
        await loadComments(state.currentPostId);
      } catch (err) {
        toast.show(err.message, 'error');
      }
      return;
    }

    // 5. Toggle Nestled Reply form
    if (e.target.classList.contains('reply-trigger-btn')) {
      const node = e.target.closest('.comment-node-container');
      const commentId = node.dataset.commentId;
      const form = document.getElementById(`reply-form-${commentId}`);
      if (form) {
        form.classList.toggle('show');
        if (form.classList.contains('show')) {
          form.querySelector('textarea')?.focus();
        }
      }
      return;
    }

    // 6. Cancel Reply
    if (e.target.classList.contains('reply-cancel-btn')) {
      const node = e.target.closest('.comment-node-container');
      const commentId = node.dataset.commentId;
      const form = document.getElementById(`reply-form-${commentId}`);
      if (form) form.classList.remove('show');
      return;
    }

    // 7. Submit Nested Reply
    if (e.target.classList.contains('reply-submit-btn')) {
      const node = e.target.closest('.comment-node-container');
      const commentId = node.dataset.commentId;
      const textarea = node.querySelector('.reply-textarea');
      const content = textarea?.value.trim();

      if (!content) {
        toast.show('Reply content cannot be empty', 'error');
        return;
      }

      try {
        await api.post(`/posts/${state.currentPostId}/comments`, { 
          content, 
          parent_id: parseInt(commentId) 
        });
        toast.show('Reply posted successfully!', 'success');
        await loadComments(state.currentPostId);
      } catch (err) {
        toast.show(err.message, 'error');
      }
      return;
    }

    // 8. Delete Comment (Restricted by API)
    if (e.target.classList.contains('delete-comment-btn')) {
      const node = e.target.closest('.comment-node-container');
      const commentId = node.dataset.commentId;

      if (confirm('Are you sure you want to delete this comment and its replies?')) {
        try {
          await api.delete(`/comments/${commentId}`);
          toast.show('Comment deleted successfully', 'success');
          await loadComments(state.currentPostId);
        } catch (err) {
          toast.show(err.message, 'error');
        }
      }
      return;
    }
  });
}

// --- App Initialization ---
function init() {
  initTheme();
  updateNavbar();
  initFormHandlers();
  initEventDelegators();
  
  // Router hash listeners
  window.addEventListener('hashchange', router);
  
  // Trigger initial route
  router();
}

// Bootstrap app on DOM load
window.addEventListener('DOMContentLoaded', init);
