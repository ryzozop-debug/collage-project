import express from "express";
import { createServer as createViteServer } from "vite";
import Database from "better-sqlite3";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const db = new Database("attendance.db");

// Initialize Database
db.exec(`
  CREATE TABLE IF NOT EXISTS students (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    descriptors TEXT NOT NULL, -- JSON string of face descriptors
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS attendance (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    student_id TEXT NOT NULL,
    timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (student_id) REFERENCES students(id)
  );
`);

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json({ limit: '50mb' }));

  // API Routes
  app.get("/api/students", (req, res) => {
    const students = db.prepare("SELECT id, name, descriptors FROM students").all();
    res.json(students.map(s => ({ ...s, descriptors: JSON.parse(s.descriptors) })));
  });

  app.post("/api/students/register", (req, res) => {
    const { id, name, descriptors } = req.body;
    try {
      const stmt = db.prepare("INSERT INTO students (id, name, descriptors) VALUES (?, ?, ?)");
      stmt.run(id, name, JSON.stringify(descriptors));
      res.json({ success: true });
    } catch (error: any) {
      res.status(400).json({ error: error.message });
    }
  });

  app.post("/api/attendance/mark", (req, res) => {
    const { studentId } = req.body;
    
    // Check if already marked today
    const today = new Date().toISOString().split('T')[0];
    const existing = db.prepare(`
      SELECT * FROM attendance 
      WHERE student_id = ? AND date(timestamp) = date('now')
    `).get(studentId);

    if (existing) {
      return res.json({ success: true, alreadyMarked: true });
    }

    try {
      const stmt = db.prepare("INSERT INTO attendance (student_id) VALUES (?)");
      stmt.run(studentId);
      res.json({ success: true });
    } catch (error: any) {
      res.status(400).json({ error: error.message });
    }
  });

  app.get("/api/reports", (req, res) => {
    const reports = db.prepare(`
      SELECT a.timestamp, s.name, s.id as student_id
      FROM attendance a
      JOIN students s ON a.student_id = s.id
      ORDER BY a.timestamp DESC
    `).all();
    res.json(reports);
  });

  app.get("/api/stats", (req, res) => {
    const totalStudents = db.prepare("SELECT count(*) as count FROM students").get().count;
    const todayAttendance = db.prepare("SELECT count(*) as count FROM attendance WHERE date(timestamp) = date('now')").get().count;
    res.json({ totalStudents, todayAttendance });
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.join(__dirname, "dist")));
    app.get("*", (req, res) => {
      res.sendFile(path.join(__dirname, "dist", "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
