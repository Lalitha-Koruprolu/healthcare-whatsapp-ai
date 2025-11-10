const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const dataAgent = require('../agents/dataAgent');

// Configure multer for file uploads
const uploadDir = process.env.UPLOAD_DIR || './uploads';
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, uniqueSuffix + '-' + file.originalname);
  }
});

const upload = multer({
  storage,
  limits: {
    fileSize: parseInt(process.env.MAX_FILE_SIZE) || 10 * 1024 * 1024 // 10MB default
  },
  fileFilter: (req, file, cb) => {
    const allowedTypes = ['.csv', '.json'];
    const ext = path.extname(file.originalname).toLowerCase();
    
    if (allowedTypes.includes(ext)) {
      cb(null, true);
    } else {
      cb(new Error('Only CSV and JSON files are allowed'));
    }
  }
});

// Process uploaded file
router.post('/process', upload.single('file'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        error: 'No file uploaded'
      });
    }

    const result = await dataAgent.processFile(req.file.path, req.file.originalname);
    
    res.json(result);
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// Transform data
router.post('/transform', async (req, res) => {
  try {
    const { data, operations } = req.body;

    if (!data || !operations) {
      return res.status(400).json({
        success: false,
        error: 'Data and operations are required'
      });
    }

    const result = await dataAgent.transformData(data, operations);
    res.json(result);
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// Export data
router.post('/export', async (req, res) => {
  try {
    const { data, format, filename } = req.body;

    if (!data || !format) {
      return res.status(400).json({
        success: false,
        error: 'Data and format are required'
      });
    }

    const outputPath = path.join(uploadDir, filename || `export_${Date.now()}.${format}`);
    let result;

    if (format === 'csv') {
      result = await dataAgent.exportToCSV(data, outputPath);
    } else if (format === 'json') {
      result = await dataAgent.exportToJSON(data, outputPath);
    } else {
      return res.status(400).json({
        success: false,
        error: 'Unsupported format. Use csv or json'
      });
    }

    if (result.success) {
      res.download(outputPath, path.basename(outputPath), (err) => {
        if (err) {
          console.error('Download error:', err);
        }
        // Clean up file after download
        fs.unlink(outputPath, (unlinkErr) => {
          if (unlinkErr) console.error('Cleanup error:', unlinkErr);
        });
      });
    } else {
      res.status(500).json(result);
    }
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// Get data processing history
router.get('/history', async (req, res) => {
  try {
    const limit = parseInt(req.query.limit) || 10;
    const history = await dataAgent.getHistory(limit);
    
    res.json({
      success: true,
      history
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

module.exports = router;
