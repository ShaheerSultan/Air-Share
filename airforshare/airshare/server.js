const express = require('express');
const http = require('http');
const socketIo = require('socket.io');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const cors = require('cors');

const app = express();
const server = http.createServer(app);
const io = socketIo(server);

// Middleware 
app.use(cors());
app.use(express.json());
app.use(express.static('public'));
app.use('/uploads', express.static('uploads'));

// Create uploads folder if not exists
if (!fs.existsSync('uploads')) {
  fs.mkdirSync('uploads');
}

// Multer config for file uploads
const storage = multer.diskStorage({
  destination: 'uploads/',
  filename: (req, file, cb) => {
    const unique = Date.now() + '-' + Math.round(Math.random() * 1e9);
    cb(null, unique + path.extname(file.originalname));
  }
});
const upload = multer({ storage });

// Upload route
app.post('/upload', upload.single('file'), (req, res) => {
  const fileData = {
    name: req.file.filename,
    originalName: req.file.originalname,
    size: req.file.size,
    date: Date.now()
  };

  io.emit('newFile', fileData); // notify all clients
  res.json({ success: true, file: fileData });
});

// List all files
app.get('/files', (req, res) => {
  fs.readdir('uploads', (err, files) => {
    if (err) return res.json([]);
    const fileData = files.map(f => {
      const stats = fs.statSync(path.join('uploads', f));
      return {
        name: f,
        size: stats.size,
        date: stats.mtime,
        path: `/uploads/${f}`
      };
    });
    res.json(fileData);
  });
});

// DELETE route to remove a file
app.delete('/file/:filename', (req, res) => {
  const filename = req.params.filename;
  const filepath = path.join(__dirname, 'uploads', filename);

  fs.access(filepath, fs.constants.F_OK, (err) => {
    if (err) return res.status(404).json({ error: 'File not found' });

    fs.unlink(filepath, (err) => {
      if (err) return res.status(500).json({ error: 'Failed to delete file' });

      io.emit('fileDeleted', filename); // notify all clients
      res.json({ success: true });
    });
  });
});

// Socket connection
io.on('connection', () => {
  console.log('Client connected');
});

// Start server
const PORT = 3000;
server.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
