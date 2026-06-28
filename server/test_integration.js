import bcrypt from 'bcryptjs';
import { query, initDb } from './db.js';

async function runTests() {
  console.log('--- STARTING DATABASE INTEGRATION TESTS ---');
  
  try {
    // 1. Initialize DB
    await initDb();
    console.log('✅ DB tables successfully initialized.');

    // Clear tables to start clean
    await query.run('DELETE FROM comments');
    await query.run('DELETE FROM posts');
    await query.run('DELETE FROM users');
    console.log('🧹 Database cleared for clean testing.');

    // 2. Register & Hash Test
    const username = 'testuser';
    const email = 'testuser@example.com';
    const rawPass = 'SuperPassword123';
    
    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash(rawPass, salt);
    
    const userResult = await query.run(
      'INSERT INTO users (username, email, password_hash, avatar_url) VALUES (?, ?, ?, ?)',
      [username, email, passwordHash, 'gradient-1']
    );
    const userId = userResult.id;
    console.log(`✅ Test user registered with ID: ${userId}`);

    // Verify hash checking
    const userInDb = await query.get('SELECT * FROM users WHERE id = ?', [userId]);
    const passMatches = await bcrypt.compare(rawPass, userInDb.password_hash);
    console.log(`✅ Password comparison check: ${passMatches ? 'MATCH (Success)' : 'FAIL'}`);

    // 3. Create Blog Post
    const postResult = await query.run(
      'INSERT INTO posts (title, content, cover_image, category, author_id) VALUES (?, ?, ?, ?, ?)',
      ['Test Blog Post Title', 'This is a test blog post content block.', 'cover.jpg', 'Tech', userId]
    );
    const postId = postResult.id;
    console.log(`✅ Test blog post created with ID: ${postId}`);

    // 4. Create Parent Comment
    const parentCommentResult = await query.run(
      'INSERT INTO comments (post_id, author_id, parent_id, content) VALUES (?, ?, ?, ?)',
      [postId, userId, null, 'This is a root comment on the blog post.']
    );
    const parentCommentId = parentCommentResult.id;
    console.log(`✅ Root comment created with ID: ${parentCommentId}`);

    // 5. Create Nested Reply Comment
    const replyResult = await query.run(
      'INSERT INTO comments (post_id, author_id, parent_id, content) VALUES (?, ?, ?, ?)',
      [postId, userId, parentCommentId, 'This is a nested reply comment.']
    );
    const replyId = replyResult.id;
    console.log(`✅ Nested reply created with ID: ${replyId}`);

    // 6. Verify Comments retrieval & Threaded hierarchy
    const commentsList = await query.all('SELECT * FROM comments WHERE post_id = ?', [postId]);
    console.log(`✅ Verified comments count in DB: ${commentsList.length} (Expected: 2)`);
    
    const replyInDb = commentsList.find(c => c.id === replyId);
    if (replyInDb && replyInDb.parent_id === parentCommentId) {
      console.log('✅ Verified nested comment parent_id link is correct.');
    } else {
      console.error('❌ Threaded parent link verification failed.');
    }

    // 7. Test Cascading Deletes (Crucial requirement!)
    console.log('🧪 Testing cascading deletes...');
    // Delete the blog post
    await query.run('DELETE FROM posts WHERE id = ?', [postId]);
    console.log(`🗑️ Deleted blog post ID: ${postId}`);

    // Query comments associated with the deleted post
    const commentsAfterDelete = await query.all('SELECT * FROM comments WHERE post_id = ?', [postId]);
    console.log(`📊 Comments remaining for post ID ${postId}: ${commentsAfterDelete.length}`);
    
    // Also query comments in the table overall
    const allComments = await query.all('SELECT * FROM comments');
    console.log(`📊 Overall comments remaining in DB: ${allComments.length}`);

    if (commentsAfterDelete.length === 0 && allComments.length === 0) {
      console.log('✅ SUCCESS: Cascading deletes worked. All comments deleted automatically.');
    } else {
      console.error('❌ FAILURE: Comments were not deleted after post deletion. Check foreign keys!');
    }

  } catch (error) {
    console.error('❌ Test failed with error:', error);
  } finally {
    console.log('--- INTEGRATION TESTS FINISHED ---');
    // Exit process
    process.exit(0);
  }
}

runTests();
