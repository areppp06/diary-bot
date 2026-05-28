const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const dbPath = path.join(__dirname, 'diaries.db');

const db = new sqlite3.Database(dbPath, (err) => {
  if (err) {
    console.error('Error opening database:', err.message);
  } else {
    console.log('Connected to SQLite database');
    initializeDatabase();
  }
});

let schemaReady = false;
let schemaInitializing = false;
const schemaWaiters = [];

function toIsoUtc(timestamp) {
  if (!timestamp) {
    return timestamp;
  }

  if (typeof timestamp === 'string' && /(?:Z|[+-]\d{2}:\d{2})$/.test(timestamp)) {
    return timestamp;
  }

  return new Date(`${timestamp}Z`).toISOString();
}

function serializeDiary(row) {
  if (!row) {
    return row;
  }

  return {
    ...row,
    author: row.author || 'Unknown',
    author_id: row.author_id || null,
    created_at: toIsoUtc(row.created_at)
  };
}

function initializeDatabase() {
  db.run(`CREATE TABLE IF NOT EXISTS diaries (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    content TEXT NOT NULL,
    author TEXT,
    author_id TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`, (err) => {
    if (err) {
      console.error('Error creating table:', err.message);
    } else {
      console.log('Database table initialized');
      ensureSchemaReady();
    }
  });
}

function flushSchemaWaiters() {
  while (schemaWaiters.length > 0) {
    const waiter = schemaWaiters.shift();
    try {
      waiter();
    } catch (error) {
      console.error('Error running schema waiter:', error.message);
    }
  }
}

function ensureSchemaReady(callback) {
  if (schemaReady) {
    if (callback) {
      callback();
    }
    return;
  }

  if (callback) {
    schemaWaiters.push(callback);
  }

  if (schemaInitializing) {
    return;
  }

  schemaInitializing = true;
  db.all('PRAGMA table_info(diaries)', [], (err, columns) => {
    if (err) {
      console.error('Error reading diaries schema:', err.message);
      schemaInitializing = false;
      flushSchemaWaiters();
      return;
    }

    const hasAuthorColumn = columns.some((column) => column.name === 'author');
    const hasAuthorIdColumn = columns.some((column) => column.name === 'author_id');

    if (!hasAuthorColumn) {
      return db.run('ALTER TABLE diaries ADD COLUMN author TEXT', (alterErr) => {
        if (alterErr) {
          console.error('Error adding author column:', alterErr.message);
        } else {
          console.log('Added author column to diaries table');
        }

        schemaInitializing = false;
        ensureSchemaReady();
      });
    }

    if (!hasAuthorIdColumn) {
      return db.run('ALTER TABLE diaries ADD COLUMN author_id TEXT', (alterErr) => {
        if (alterErr) {
          console.error('Error adding author_id column:', alterErr.message);
        } else {
          console.log('Added author_id column to diaries table');
        }

        schemaInitializing = false;
        ensureSchemaReady();
      });
    }

    schemaReady = true;
    schemaInitializing = false;
    flushSchemaWaiters();
  });
}

function getDiaries(callback) {
  ensureSchemaReady(() => {
    db.all('SELECT * FROM diaries ORDER BY created_at DESC', [], (err, rows) => {
      if (err) {
        callback(err, null);
      } else {
        callback(null, rows.map(serializeDiary));
      }
    });
  });
}

function getDiariesPaginated(limit, offset, callback) {
  ensureSchemaReady(() => {
    db.all(
      'SELECT * FROM diaries ORDER BY created_at DESC LIMIT ? OFFSET ?',
      [limit, offset],
      (err, rows) => {
        if (err) {
          callback(err, null);
          return;
        }

        db.get('SELECT COUNT(*) AS total FROM diaries', [], (countErr, countRow) => {
          if (countErr) {
            callback(countErr, null);
          } else {
            callback(null, {
              items: rows.map(serializeDiary),
              total: countRow.total
            });
          }
        });
      }
    );
  });
}

function getDiariesByOwner(ownerId, authorNames, callback) {
  ensureSchemaReady(() => {
    const candidateNames = (authorNames || []).filter(Boolean);
    const params = [ownerId];
    let sql = 'SELECT * FROM diaries WHERE author_id = ?';

    if (candidateNames.length > 0) {
      sql += ` OR (author_id IS NULL AND author IN (${candidateNames.map(() => '?').join(', ')}))`;
      params.push(...candidateNames);
    }

    sql += ' ORDER BY created_at DESC';

    db.all(sql, params, (err, rows) => {
      if (err) {
        callback(err, null);
      } else {
        callback(null, rows.map(serializeDiary));
      }
    });
  });
}

function addDiary(title, content, author, authorId, callback) {
  ensureSchemaReady(() => {
    const sql = 'INSERT INTO diaries (title, content, author, author_id) VALUES (?, ?, ?, ?)';
    db.run(sql, [title, content, author || null, authorId || null], function(err) {
      if (err) {
        callback(err, null);
      } else {
        callback(null, {
          id: this.lastID,
          title,
          content,
          author: author || 'Unknown',
          author_id: authorId || null
        });
      }
    });
  });
}

function updateDiaryOwned(id, ownerId, authorNames, content, callback) {
  ensureSchemaReady(() => {
    const candidateNames = (authorNames || []).filter(Boolean);
    const params = [content, id, ownerId];
    let sql = 'UPDATE diaries SET content = ? WHERE id = ? AND (author_id = ?';

    if (candidateNames.length > 0) {
      sql += ` OR (author_id IS NULL AND author IN (${candidateNames.map(() => '?').join(', ')}))`;
      params.push(...candidateNames);
    }

    sql += ')';

    db.run(sql, params, function(err) {
      if (err) {
        callback(err, null);
      } else {
        callback(null, { changes: this.changes });
      }
    });
  });
}

function deleteDiaryOwned(id, ownerId, authorNames, callback) {
  ensureSchemaReady(() => {
    const candidateNames = (authorNames || []).filter(Boolean);
    const params = [id, ownerId];
    let sql = 'DELETE FROM diaries WHERE id = ? AND (author_id = ?';

    if (candidateNames.length > 0) {
      sql += ` OR (author_id IS NULL AND author IN (${candidateNames.map(() => '?').join(', ')}))`;
      params.push(...candidateNames);
    }

    sql += ')';

    db.run(sql, params, function(err) {
      if (err) {
        callback(err, null);
      } else {
        callback(null, { changes: this.changes });
      }
    });
  });
}

function getDiary(id, callback) {
  ensureSchemaReady(() => {
    const sql = 'SELECT * FROM diaries WHERE id = ?';
    db.get(sql, [id], (err, row) => {
      if (err) {
        callback(err, null);
      } else {
        callback(null, serializeDiary(row));
      }
    });
  });
}

module.exports = {
  getDiaries,
  getDiariesPaginated,
  getDiariesByOwner,
  addDiary,
  updateDiaryOwned,
  deleteDiaryOwned,
  getDiary
};
