import express from 'express';
import { query } from '../db.js';
import { authenticateToken } from '../middleware/auth.js';

const router = express.Router();

// Get all posts (with search and category filtering)
router.get('/', async (req, res) => {
  try {
    const { search, category } = req.query;
    let sql = `
      SELECT p.*, u.username as author_name, u.avatar_url as author_avatar
      FROM posts p
      JOIN users u ON p.author_id = u.id
    `;
    const params = [];
    const conditions = [];

    if (search) {
      conditions.push('(p.title LIKE ? OR p.content LIKE ?)');
      params.push(`%${search}%`, `%${search}%`);
    }

    if (category) {
      conditions.push('p.category = ?');
      params.push(category);
    }

    if (conditions.length > 0) {
      sql += ' WHERE ' + conditions.join(' AND ');
    }

    sql += ' ORDER BY p.created_at DESC';

    const posts = await query.all(sql, params);
    res.json(posts);
  } catch (error) {
    console.error('Fetch posts error:', error);
    res.status(500).json({ error: 'Failed to retrieve posts' });
  }
});

// Get a single post
router.get('/:id', async (req, res) => {
  try {
    const post = await query.get(`
      SELECT p.*, u.username as author_name, u.avatar_url as author_avatar
      FROM posts p
      JOIN users u ON p.author_id = u.id
      WHERE p.id = ?
    `, [req.params.id]);

    if (!post) {
      return res.status(404).json({ error: 'Post not found' });
    }

    res.json(post);
  } catch (error) {
    console.error('Fetch single post error:', error);
    res.status(500).json({ error: 'Failed to retrieve post' });
  }
});

// Create post
router.post('/', authenticateToken, async (req, res) => {
  try {
    const { title, content, cover_image, category } = req.body;

    if (!title || !content) {
      return res.status(400).json({ error: 'Title and content are required' });
    }

    const defaultCovers = [
      'https://images.unsplash.com/photo-1518770660439-4636190af475?w=800&auto=format&fit=crop&q=60',
      'https://images.unsplash.com/photo-1498050108023-c5249f4df085?w=800&auto=format&fit=crop&q=60',
      'https://images.unsplash.com/photo-1461749280684-dccba630e2f6?w=800&auto=format&fit=crop&q=60',
      'https://images.unsplash.com/photo-1488590528505-98d2b5aba04b?w=800&auto=format&fit=crop&q=60',
      'https://images.unsplash.com/photo-1504607798333-52a30db54a5d?w=800&auto=format&fit=crop&q=60',
      'https://images.unsplash.com/photo-1451187580459-43490279c0fa?w=800&auto=format&fit=crop&q=60'
    ];
    const finalCover = cover_image || defaultCovers[Math.floor(Math.random() * defaultCovers.length)];
    const finalCategory = category || 'General';

    const result = await query.run(`
      INSERT INTO posts (title, content, cover_image, category, author_id)
      VALUES (?, ?, ?, ?, ?)
    `, [title.trim(), content.trim(), finalCover, finalCategory.trim(), req.user.id]);

    res.status(201).json({ message: 'Post created successfully', postId: result.id });
  } catch (error) {
    console.error('Create post error:', error);
    res.status(500).json({ error: 'Failed to create post' });
  }
});

// Update post
router.put('/:id', authenticateToken, async (req, res) => {
  try {
    const { title, content, cover_image, category } = req.body;
    const postId = req.params.id;

    if (!title || !content) {
      return res.status(400).json({ error: 'Title and content are required' });
    }

    // Check ownership
    const post = await query.get('SELECT author_id FROM posts WHERE id = ?', [postId]);

    if (!post) {
      return res.status(404).json({ error: 'Post not found' });
    }

    if (post.author_id !== req.user.id) {
      return res.status(403).json({ error: 'You are not authorized to edit this post' });
    }

    await query.run(`
      UPDATE posts
      SET title = ?, content = ?, cover_image = ?, category = ?, updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `, [title.trim(), content.trim(), cover_image, category || 'General', postId]);

    res.json({ message: 'Post updated successfully' });
  } catch (error) {
    console.error('Update post error:', error);
    res.status(500).json({ error: 'Failed to update post' });
  }
});

// Delete post
router.delete('/:id', authenticateToken, async (req, res) => {
  try {
    const postId = req.params.id;

    // Check ownership
    const post = await query.get('SELECT author_id FROM posts WHERE id = ?', [postId]);

    if (!post) {
      return res.status(404).json({ error: 'Post not found' });
    }

    if (post.author_id !== req.user.id) {
      return res.status(403).json({ error: 'You are not authorized to delete this post' });
    }

    await query.run('DELETE FROM posts WHERE id = ?', [postId]);

    res.json({ message: 'Post deleted successfully' });
  } catch (error) {
    console.error('Delete post error:', error);
    res.status(500).json({ error: 'Failed to delete post' });
  }
});

export default router;
