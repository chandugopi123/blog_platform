import express from 'express';
import { query } from '../db.js';
import { authenticateToken } from '../middleware/auth.js';

const router = express.Router();

// Get comments for a post
router.get('/posts/:postId/comments', async (req, res) => {
  try {
    const { postId } = req.params;
    
    // Check if post exists
    const postExists = await query.get('SELECT id FROM posts WHERE id = ?', [postId]);
    if (!postExists) {
      return res.status(404).json({ error: 'Post not found' });
    }

    const comments = await query.all(`
      SELECT c.*, u.username as author_name, u.avatar_url as author_avatar
      FROM comments c
      JOIN users u ON c.author_id = u.id
      WHERE c.post_id = ?
      ORDER BY c.created_at ASC
    `, [postId]);

    res.json(comments);
  } catch (error) {
    console.error('Fetch comments error:', error);
    res.status(500).json({ error: 'Failed to retrieve comments' });
  }
});

// Create a comment (or reply)
router.post('/posts/:postId/comments', authenticateToken, async (req, res) => {
  try {
    const { postId } = req.params;
    const { content, parent_id } = req.body;

    if (!content || content.trim() === '') {
      return res.status(400).json({ error: 'Comment content cannot be empty' });
    }

    // Check if post exists
    const postExists = await query.get('SELECT id FROM posts WHERE id = ?', [postId]);
    if (!postExists) {
      return res.status(404).json({ error: 'Post not found' });
    }

    // Check if parent comment exists (if parent_id is provided)
    if (parent_id) {
      const parentExists = await query.get('SELECT id FROM comments WHERE id = ? AND post_id = ?', [parent_id, postId]);
      if (!parentExists) {
        return res.status(400).json({ error: 'Parent comment not found' });
      }
    }

    const result = await query.run(`
      INSERT INTO comments (post_id, author_id, parent_id, content)
      VALUES (?, ?, ?, ?)
    `, [postId, req.user.id, parent_id || null, content.trim()]);

    const newComment = await query.get(`
      SELECT c.*, u.username as author_name, u.avatar_url as author_avatar
      FROM comments c
      JOIN users u ON c.author_id = u.id
      WHERE c.id = ?
    `, [result.id]);

    res.status(201).json(newComment);
  } catch (error) {
    console.error('Create comment error:', error);
    res.status(500).json({ error: 'Failed to create comment' });
  }
});

// Delete a comment
router.delete('/comments/:id', authenticateToken, async (req, res) => {
  try {
    const commentId = req.params.id;

    // Get comment and the associated post author
    const comment = await query.get(`
      SELECT c.*, p.author_id as post_author_id
      FROM comments c
      JOIN posts p ON c.post_id = p.id
      WHERE c.id = ?
    `, [commentId]);

    if (!comment) {
      return res.status(404).json({ error: 'Comment not found' });
    }

    // A user can delete a comment if they are the author of the comment or the author of the post
    if (comment.author_id !== req.user.id && comment.post_author_id !== req.user.id) {
      return res.status(403).json({ error: 'You are not authorized to delete this comment' });
    }

    await query.run('DELETE FROM comments WHERE id = ?', [commentId]);

    res.json({ message: 'Comment deleted successfully' });
  } catch (error) {
    console.error('Delete comment error:', error);
    res.status(500).json({ error: 'Failed to delete comment' });
  }
});

export default router;
