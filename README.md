# Media Manager - MP3 & MP4 Organizer

A web application that manages, organizes, and categorizes MP3 and MP4 files with intelligent auto-categorization and manual override capabilities.

## Features

- **Upload MP3/MP4 Files**: Drag and drop or click to upload multiple media files
- **Intelligent Auto-Categorization**: Automatically categorizes files based on:
  - Filename analysis
  - ID3 tags (for MP3s)
  - Metadata extraction
  - Keyword matching for categories like Music, Podcast, Educational, Entertainment, News, Sports, Gaming, and Vlogs

- **Manual Override**: Move files between categories using the "Move" button
- **Media Playback**: Built-in audio and video player
- **File Management**: Download and delete files
- **Persistent Storage**: Metadata saved to JSON file
- **Responsive Design**: Works on desktop and mobile devices

## Installation

1. Install dependencies:
```bash
npm install
```

2. Start the server:
```bash
npm start
```

3. Open your browser and navigate to:
```
http://localhost:3000
```

## Usage

### Uploading Files
- Click the upload area or drag and drop MP3/MP4 files
- Multiple files can be uploaded at once
- Files are automatically analyzed and categorized

### Viewing Files
- Files are organized into category cards
- Each card shows the category name, file count, and list of files
- File metadata includes duration and categorization method (Auto/Manual)

### Moving Files (Manual Override)
- Click the "Move" button on any file
- Select a new category from the dropdown
- Click "Move File" to confirm

### Playing Media
- Click the play button (▶) to play audio or video files
- The media player appears at the top of the page

### Downloading/Deleting
- Click the download button (↓) to download a file
- Click the delete button (✕) to remove a file

## API Endpoints

- `POST /upload` - Upload media files
- `GET /api/files` - Get all files
- `GET /api/categories` - Get files grouped by category
- `POST /api/move` - Move file to different category
- `DELETE /api/files/:id` - Delete a file
- `GET /api/stream/:id` - Stream media file
- `GET /api/download/:id` - Download media file

## Project Structure

```
/workspace
├── server.js          # Express backend server
├── public/
│   └── index.html     # Frontend UI
├── uploads/           # Uploaded media files
├── metadata.json      # File metadata storage
├── package.json       # Node.js dependencies
└── README.md          # This file
```

## Technologies Used

- **Backend**: Node.js, Express
- **File Upload**: Multer
- **Media Processing**: fluent-ffmpeg
- **Frontend**: HTML5, CSS3, Vanilla JavaScript
- **Storage**: JSON file-based metadata storage

## License

ISC
