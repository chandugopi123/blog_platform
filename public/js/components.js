// 1. Toast Notification Manager
export const toast = {
  show(message, type = 'success') {
    const container = document.getElementById('toast-container');
    if (!container) return;

    const toastEl = document.createElement('div');
    toastEl.className = `toast toast-${type}`;
    
    const icon = type === 'success' ? '✅' : type === 'error' ? '❌' : 'ℹ️';

    toastEl.innerHTML = `
      <div class="toast-content">
        <span class="toast-icon">${icon}</span>
        <span class="toast-message">${message}</span>
      </div>
      <button class="toast-close">&times;</button>
    `;

    container.appendChild(toastEl);

    // Auto remove
    const timer = setTimeout(() => {
      this.close(toastEl);
    }, 4000);

    toastEl.querySelector('.toast-close').addEventListener('click', () => {
      clearTimeout(timer);
      this.close(toastEl);
    });
  },

  close(toastEl) {
    toastEl.classList.add('hide');
    toastEl.addEventListener('transitionend', () => {
      toastEl.remove();
    });
  }
};

// 2. Loading Skeletons
export function renderPostSkeletons(container, count = 3) {
  container.innerHTML = Array(count).fill(0).map(() => `
    <div class="post-card" style="cursor: default;">
      <div class="skeleton skeleton-rect" style="margin-bottom: 0;"></div>
      <div class="post-card-body">
        <div class="skeleton skeleton-text" style="width: 30%; height: 20px; border-radius: 999px;"></div>
        <div class="skeleton skeleton-title" style="margin-top: 0.5rem; width: 85%;"></div>
        <div class="skeleton skeleton-text" style="width: 100%;"></div>
        <div class="skeleton skeleton-text" style="width: 90%;"></div>
        <div class="skeleton skeleton-text" style="width: 40%;"></div>
        <div class="post-card-footer" style="border-top-color: var(--glass-border);">
          <div class="skeleton" style="width: 30px; height: 30px; border-radius: 50%;"></div>
          <div class="skeleton skeleton-text" style="width: 40%; margin-bottom: 0;"></div>
        </div>
      </div>
    </div>
  `).join('');
}

export function renderPostDetailSkeleton(container) {
  container.innerHTML = `
    <div class="post-detail-back" style="pointer-events: none; opacity: 0.5;">← Back to posts</div>
    <div class="skeleton skeleton-rect" style="height: 400px; margin-bottom: 2rem;"></div>
    <div class="post-detail-header">
      <div class="post-detail-meta">
        <div class="post-detail-author-info">
          <div class="skeleton" style="width: 38px; height: 38px; border-radius: 50%;"></div>
          <div>
            <div class="skeleton skeleton-text" style="width: 120px; margin-bottom: 4px;"></div>
            <div class="skeleton skeleton-text" style="width: 80px; margin-bottom: 0;"></div>
          </div>
        </div>
      </div>
      <div class="skeleton skeleton-title" style="height: 3rem; width: 90%;"></div>
    </div>
    <div class="skeleton skeleton-text" style="width: 100%; height: 1.25rem;"></div>
    <div class="skeleton skeleton-text" style="width: 98%; height: 1.25rem;"></div>
    <div class="skeleton skeleton-text" style="width: 95%; height: 1.25rem;"></div>
    <div class="skeleton skeleton-text" style="width: 100%; height: 1.25rem;"></div>
    <div class="skeleton skeleton-text" style="width: 60%; height: 1.25rem;"></div>
  `;
}

// Helper to format date
export function formatDate(dateString) {
  const date = new Date(dateString);
  return date.toLocaleDateString(undefined, { 
    year: 'numeric', 
    month: 'short', 
    day: 'numeric' 
  });
}

// Helper for User initials or styling avatar
export function createAvatarElement(username, avatarUrl, sizeClass = '') {
  const isGradient = avatarUrl && avatarUrl.startsWith('linear-gradient');
  const styleStr = isGradient ? `background: ${avatarUrl}` : '';
  const firstLetter = username ? username.charAt(0).toUpperCase() : '?';
  
  if (isGradient) {
    return `<div class="avatar ${sizeClass}" style="${styleStr}">${firstLetter}</div>`;
  } else if (avatarUrl) {
    return `<img class="avatar ${sizeClass}" src="${avatarUrl}" alt="${username}" onerror="this.outerHTML='<div class=&quot;avatar ${sizeClass}&quot; style=&quot;background: var(--accent)&quot;>${firstLetter}</div>'">`;
  } else {
    return `<div class="avatar ${sizeClass}" style="background: var(--accent)">${firstLetter}</div>`;
  }
}

// 3. Render Post Card
export function renderPostCard(post) {
  const avatarHtml = createAvatarElement(post.author_name, post.author_avatar);
  const formattedDate = formatDate(post.created_at);
  const excerpt = post.content.substring(0, 150) + (post.content.length > 150 ? '...' : '');
  
  return `
    <div class="post-card" data-id="${post.id}">
      <img src="${post.cover_image}" alt="${post.title}" class="post-card-image" loading="lazy">
      <div class="post-card-body">
        <div class="post-card-meta">
          <span class="post-card-tag">${post.category}</span>
          <span class="post-card-date">${formattedDate}</span>
        </div>
        <h3 class="post-card-title">${post.title}</h3>
        <p class="post-card-excerpt">${excerpt}</p>
        <div class="post-card-footer">
          ${avatarHtml}
          <span class="post-card-author-name">${post.author_name}</span>
        </div>
      </div>
    </div>
  `;
}

// 4. Render Threaded Comments List
// Compile flat comments into a tree structure
function buildCommentTree(comments) {
  const commentMap = {};
  const rootComments = [];

  // Create lookup map
  comments.forEach(comment => {
    comment.replies = [];
    commentMap[comment.id] = comment;
  });

  // Assign replies to parent comments
  comments.forEach(comment => {
    if (comment.parent_id) {
      const parent = commentMap[comment.parent_id];
      if (parent) {
        parent.replies.push(comment);
      } else {
        // Parent not in list, fallback to root
        rootComments.push(comment);
      }
    } else {
      rootComments.push(comment);
    }
  });

  return rootComments;
}

export function renderCommentsHTML(commentsList, currentUserId, postAuthorId) {
  if (!commentsList || commentsList.length === 0) {
    return `<div class="empty-state" style="padding: 2rem;">
      <div class="empty-state-title" style="font-size: 1.1rem;">No comments yet</div>
      <p style="font-size: 0.9rem;">Be the first to share your thoughts on this post!</p>
    </div>`;
  }

  const commentTree = buildCommentTree(commentsList);

  function renderNode(comment) {
    const avatarHtml = createAvatarElement(comment.author_name, comment.author_avatar);
    const dateFormatted = formatDate(comment.created_at);
    const isPostAuthor = comment.author_id === postAuthorId;
    const isCommentAuthor = currentUserId && comment.author_id === currentUserId;
    const isPostOwner = currentUserId && postAuthorId === currentUserId;
    
    // User can delete if they own the comment OR they own the blog post
    const canDelete = isCommentAuthor || isPostOwner;

    let repliesHtml = '';
    if (comment.replies && comment.replies.length > 0) {
      repliesHtml = `
        <div class="comment-replies">
          ${comment.replies.map(reply => renderNode(reply)).join('')}
        </div>
      `;
    }

    return `
      <div class="comment-node-container" data-comment-id="${comment.id}">
        <div class="comment-item">
          <div class="comment-meta">
            <div class="commenter-info">
              ${avatarHtml}
              <span class="commenter-name">${comment.author_name}</span>
              ${isPostAuthor ? `<span class="comment-author-badge">Author</span>` : ''}
            </div>
            <span class="comment-date">${dateFormatted}</span>
          </div>
          <p class="comment-content">${comment.content}</p>
          <div class="comment-actions">
            ${currentUserId ? `<span class="comment-action-btn reply-trigger-btn">Reply</span>` : ''}
            ${canDelete ? `<span class="comment-action-btn delete delete-comment-btn">Delete</span>` : ''}
          </div>

          <!-- Nested Reply Form -->
          <div class="comment-reply-form" id="reply-form-${comment.id}">
            <textarea class="comment-textarea reply-textarea" placeholder="Reply to ${comment.author_name}..."></textarea>
            <div class="comment-input-footer" style="margin-top: 0.5rem;">
              <button class="btn btn-secondary btn-sm reply-cancel-btn" style="padding: 0.4rem 0.8rem; font-size: 0.8rem; height: auto;">Cancel</button>
              <button class="btn btn-primary btn-sm reply-submit-btn" style="padding: 0.4rem 0.8rem; font-size: 0.8rem; height: auto;">Submit</button>
            </div>
          </div>
        </div>
        ${repliesHtml}
      </div>
    `;
  }

  return `
    <div class="comments-list">
      ${commentTree.map(rootNode => renderNode(rootNode)).join('')}
    </div>
  `;
}
