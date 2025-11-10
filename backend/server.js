require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');
const { initDatabase } = require('./database/init');

// Import routes
const contentRoutes = require('./routes/contentRoutes');
const dataRoutes = require('./routes/dataRoutes');
const taskRoutes = require('./routes/taskRoutes');
const codeRoutes = require('./routes/codeRoutes');
const researchRoutes = require('./routes/researchRoutes');

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors());
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// Logging middleware
app.use((req, res, next) => {
  console.log(`${new Date().toISOString()} - ${req.method} ${req.path}`);
  next();
});

// API Routes
app.use('/api/content', contentRoutes);
app.use('/api/data', dataRoutes);
app.use('/api/tasks', taskRoutes);
app.use('/api/code', codeRoutes);
app.use('/api/research', researchRoutes);

// Health check endpoint
app.get('/api/health', (req, res) => {
  res.json({
    success: true,
    message: 'Emergent Agents API is running',
    timestamp: new Date().toISOString(),
    agents: [
      { name: 'Content Agent', status: 'active', capabilities: ['text-generation', 'qa', 'summarization'] },
      { name: 'Data Agent', status: 'active', capabilities: ['csv-processing', 'json-processing', 'data-transformation'] },
      { name: 'Task Agent', status: 'active', capabilities: ['task-scheduling', 'reminders', 'automation'] },
      { name: 'Code Agent', status: 'active', capabilities: ['javascript-execution', 'python-execution'] },
      { name: 'Research Agent', status: 'active', capabilities: ['information-gathering', 'data-analysis'] }
    ]
  });
});

// Root endpoint
app.get('/', (req, res) => {
  res.json({
    message: 'Welcome to Emergent Agents API',
    version: '1.0.0',
    documentation: '/api/health',
    endpoints: {
      content: '/api/content',
      data: '/api/data',
      tasks: '/api/tasks',
      code: '/api/code',
      research: '/api/research'
    }
  });
});

// Error handling middleware
app.use((err, req, res, next) => {
  console.error('Error:', err);
  res.status(err.status || 500).json({
    success: false,
    error: err.message || 'Internal server error'
  });
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({
    success: false,
    error: 'Endpoint not found'
  });
});

// Initialize database and start server
const startServer = async () => {
  try {
    console.log('Initializing database...');
    await initDatabase();
    console.log('Database initialized successfully');

    app.listen(PORT, () => {
      console.log(`
╔═══════════════════════════════════════════════════════════╗
║                                                           ║
║           🤖 EMERGENT AGENTS SYSTEM 🤖                    ║
║                                                           ║
║  Server running on: http://localhost:${PORT}              ║
║                                                           ║
║  Available Agents:                                        ║
║  ✓ Content Agent  - Text generation & Q&A                 ║
║  ✓ Data Agent     - File processing & transformation      ║
║  ✓ Task Agent     - Scheduling & automation               ║
║  ✓ Code Agent     - Code execution (JS/Python)            ║
║  ✓ Research Agent - Information gathering & analysis      ║
║                                                           ║
║  API Documentation: http://localhost:${PORT}/api/health   ║
║                                                           ║
╚═══════════════════════════════════════════════════════════╝
      `);
    });
  } catch (error) {
    console.error('Failed to start server:', error);
    process.exit(1);
  }
};

// Handle graceful shutdown
process.on('SIGINT', () => {
  console.log('\nShutting down gracefully...');
  process.exit(0);
});

process.on('SIGTERM', () => {
  console.log('\nShutting down gracefully...');
  process.exit(0);
});

startServer();

module.exports = app;
