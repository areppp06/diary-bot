const express = require('express');
const db = require('../db');
const router = express.Router();

// Get all diary entries
router.get('/', (req, res) => {
  const rawLimit = Number.parseInt(req.query.limit, 10);
  const rawOffset = Number.parseInt(req.query.offset, 10);
  const limit = Number.isNaN(rawLimit) ? 10 : Math.min(Math.max(rawLimit, 1), 50);
  const offset = Number.isNaN(rawOffset) ? 0 : Math.max(rawOffset, 0);

  db.getDiariesPaginated(limit, offset, (err, result) => {
    if (err) {
      res.status(500).json({ error: 'Database error' });
    } else {
      res.json({
        items: result.items,
        pagination: {
          limit,
          offset,
          total: result.total,
          hasMore: offset + result.items.length < result.total
        }
      });
    }
  });
});

// Add a new diary entry
router.post('/', (req, res) => {
  const { title, content, author, author_id: authorId } = req.body;
  
  if (!title || !content) {
    return res.status(400).json({ error: 'Title and content are required' });
  }

  db.addDiary(title, content, author, authorId, (err, result) => {
    if (err) {
      res.status(500).json({ error: 'Database error' });
    } else {
      res.status(201).json(result);
    }
  });
});

// Update a diary entry
router.put('/:id', (req, res) => {
  const { id } = req.params;
  const { content } = req.body;
  
  if (!content) {
    return res.status(400).json({ error: 'Content is required' });
  }

  db.updateDiaryOwned(id, req.body.author_id, [req.body.author], content, (err, result) => {
    if (err) {
      res.status(500).json({ error: 'Database error' });
    } else if (result.changes === 0) {
      res.status(404).json({ error: 'Diary entry not found' });
    } else {
      res.json(result);
    }
  });
});

// Delete a diary entry
router.delete('/:id', (req, res) => {
  const { id } = req.params;

  db.deleteDiaryOwned(id, req.body.author_id, [req.body.author], (err, result) => {
    if (err) {
      res.status(500).json({ error: 'Database error' });
    } else if (result.changes === 0) {
      res.status(404).json({ error: 'Diary entry not found' });
    } else {
      res.json(result);
    }
  });
});

module.exports = router;
