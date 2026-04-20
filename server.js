const express = require('express');
const multer = require('multer');
const ffmpeg = require('fluent-ffmpeg');
const fs = require('fs');
const path = require('path');
const cors = require('cors');
const { v4: uuidv4 } = require('uuid');

const app = express();
const PORT = 3000;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static('public'));

// Create directories
const UPLOAD_DIR = path.join(__dirname, 'uploads');
const METADATA_FILE = path.join(__dirname, 'metadata.json');

if (!fs.existsSync(UPLOAD_DIR)) {
    fs.mkdirSync(UPLOAD_DIR, { recursive: true });
}

// Initialize metadata store
let mediaMetadata = {};
if (fs.existsSync(METADATA_FILE)) {
    mediaMetadata = JSON.parse(fs.readFileSync(METADATA_FILE, 'utf8'));
}

function saveMetadata() {
    fs.writeFileSync(METADATA_FILE, JSON.stringify(mediaMetadata, null, 2));
}

// Storage configuration
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, UPLOAD_DIR);
    },
    filename: (req, file, cb) => {
        const uniqueName = `${uuidv4()}${path.extname(file.originalname)}`;
        cb(null, uniqueName);
    }
});

const upload = multer({ 
    storage,
    fileFilter: (req, file, cb) => {
        const allowedTypes = ['.mp3', '.mp4'];
        const ext = path.extname(file.originalname).toLowerCase();
        if (allowedTypes.includes(ext)) {
            cb(null, true);
        } else {
            cb(new Error('Only MP3 and MP4 files are allowed'));
        }
    }
});

// Category keywords for auto-classification
const categoryKeywords = {
    music: ['music', 'song', 'track', 'audio', 'beat', 'melody', 'album', 'artist', 'band', 'concert', 'live'],
    podcast: ['podcast', 'interview', 'talk', 'show', 'episode', 'radio', 'discussion'],
    educational: ['tutorial', 'lesson', 'course', 'education', 'learn', 'teach', 'study', 'lecture', 'how to'],
    entertainment: ['movie', 'film', 'video', 'clip', 'funny', 'comedy', 'entertainment', 'show'],
    news: ['news', 'report', 'broadcast', 'update', 'press', 'media'],
    sports: ['sports', 'game', 'match', 'play', 'team', 'athlete', 'competition'],
    gaming: ['gaming', 'game', 'gameplay', 'walkthrough', 'stream', 'esports'],
    vlog: ['vlog', 'daily', 'life', 'travel', 'adventure', 'experience']
};

// Auto-categorize based on filename and metadata
function autoCategorize(filename, title = '', description = '') {
    const textToAnalyze = `${filename} ${title} ${description}`.toLowerCase();
    
    let bestMatch = 'uncategorized';
    let maxScore = 0;
    
    for (const [category, keywords] of Object.entries(categoryKeywords)) {
        let score = 0;
        for (const keyword of keywords) {
            if (textToAnalyze.includes(keyword)) {
                score++;
            }
        }
        if (score > maxScore) {
            maxScore = score;
            bestMatch = category;
        }
    }
    
    return bestMatch;
}

// Extract metadata from media file
function extractMetadata(filePath, filename) {
    return new Promise((resolve, reject) => {
        ffmpeg.ffprobe(filePath, (err, metadata) => {
            if (err) {
                // If ffprobe fails, still return basic info
                resolve({
                    filename: filename,
                    category: autoCategorize(filename),
                    duration: 0,
                    format: path.extname(filename).toLowerCase()
                });
                return;
            }
            
            const tags = metadata.format.tags || {};
            const title = tags.title || tags.TITLE || '';
            const artist = tags.artist || tags.ARTIST || '';
            const album = tags.album || tags.ALBUM || '';
            const genre = tags.genre || tags.GENRE || '';
            
            const fileInfo = {
                filename: filename,
                originalName: filename,
                category: autoCategorize(filename, title, genre),
                duration: metadata.format.duration || 0,
                format: path.extname(filename).toLowerCase(),
                size: metadata.format.size || 0,
                title: title || filename,
                artist: artist || '',
                album: album || '',
                genre: genre || ''
            };
            
            resolve(fileInfo);
        });
    });
}

// Upload endpoint
app.post('/upload', upload.array('files', 50), async (req, res) => {
    try {
        const uploadedFiles = [];
        
        for (const file of req.files) {
            const filePath = path.join(UPLOAD_DIR, file.filename);
            const metadata = await extractMetadata(filePath, file.originalname);
            metadata.id = uuidv4();
            metadata.path = file.filename;
            metadata.uploadedAt = new Date().toISOString();
            
            mediaMetadata[metadata.id] = metadata;
            uploadedFiles.push(metadata);
        }
        
        saveMetadata();
        res.json({ success: true, files: uploadedFiles });
    } catch (error) {
        console.error('Upload error:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

// Get all files with categories
app.get('/api/files', (req, res) => {
    const files = Object.values(mediaMetadata);
    res.json(files);
});

// Get categories
app.get('/api/categories', (req, res) => {
    const categories = {};
    
    Object.values(mediaMetadata).forEach(file => {
        if (!categories[file.category]) {
            categories[file.category] = [];
        }
        categories[file.category].push(file);
    });
    
    res.json(categories);
});

// Move file to different category (manual override)
app.post('/api/move', (req, res) => {
    const { fileId, newCategory } = req.body;
    
    if (!fileId || !newCategory) {
        return res.status(400).json({ success: false, error: 'File ID and new category required' });
    }
    
    if (mediaMetadata[fileId]) {
        mediaMetadata[fileId].category = newCategory;
        mediaMetadata[fileId].manuallyCategorized = true;
        saveMetadata();
        res.json({ success: true, file: mediaMetadata[fileId] });
    } else {
        res.status(404).json({ success: false, error: 'File not found' });
    }
});

// Delete file
app.delete('/api/files/:id', (req, res) => {
    const { id } = req.params;
    
    if (mediaMetadata[id]) {
        const filePath = path.join(UPLOAD_DIR, mediaMetadata[id].path);
        
        // Delete physical file
        if (fs.existsSync(filePath)) {
            fs.unlinkSync(filePath);
        }
        
        // Remove from metadata
        delete mediaMetadata[id];
        saveMetadata();
        
        res.json({ success: true });
    } else {
        res.status(404).json({ success: false, error: 'File not found' });
    }
});

// Stream file
app.get('/api/stream/:id', (req, res) => {
    const { id } = req.params;
    
    if (mediaMetadata[id]) {
        const filePath = path.join(UPLOAD_DIR, mediaMetadata[id].path);
        
        if (fs.existsSync(filePath)) {
            const ext = path.extname(filePath).toLowerCase();
            const contentType = ext === '.mp3' ? 'audio/mpeg' : 'video/mp4';
            
            res.setHeader('Content-Type', contentType);
            res.setHeader('Accept-Ranges', 'bytes');
            
            const file = fs.createReadStream(filePath);
            file.pipe(res);
        } else {
            res.status(404).json({ error: 'File not found' });
        }
    } else {
        res.status(404).json({ error: 'File not found' });
    }
});

// Download file
app.get('/api/download/:id', (req, res) => {
    const { id } = req.params;
    
    if (mediaMetadata[id]) {
        const filePath = path.join(UPLOAD_DIR, mediaMetadata[id].path);
        
        if (fs.existsSync(filePath)) {
            res.download(filePath, mediaMetadata[id].originalName);
        } else {
            res.status(404).json({ error: 'File not found' });
        }
    } else {
        res.status(404).json({ error: 'File not found' });
    }
});

// Start server
app.listen(PORT, () => {
    console.log(`Media Manager server running at http://localhost:${PORT}`);
});
