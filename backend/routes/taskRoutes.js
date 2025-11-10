const express = require('express');
const router = express.Router();
const taskAgent = require('../agents/taskAgent');

// Create a new task
router.post('/create', async (req, res) => {
  try {
    const { title, description, schedule, action } = req.body;

    if (!title) {
      return res.status(400).json({
        success: false,
        error: 'Title is required'
      });
    }

    const result = await taskAgent.createTask({ title, description, schedule, action });
    res.json(result);
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// Get all tasks
router.get('/list', async (req, res) => {
  try {
    const tasks = await taskAgent.getAllTasks();
    
    res.json({
      success: true,
      tasks
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// Get task by ID
router.get('/:id', async (req, res) => {
  try {
    const task = await taskAgent.getTaskById(req.params.id);
    
    if (!task) {
      return res.status(404).json({
        success: false,
        error: 'Task not found'
      });
    }

    res.json({
      success: true,
      task
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// Update task
router.put('/:id', async (req, res) => {
  try {
    const result = await taskAgent.updateTask(req.params.id, req.body);
    res.json(result);
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// Delete task
router.delete('/:id', async (req, res) => {
  try {
    const result = await taskAgent.deleteTask(req.params.id);
    res.json(result);
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// Stop task
router.post('/:id/stop', async (req, res) => {
  try {
    const result = await taskAgent.stopTask(req.params.id);
    res.json(result);
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// Start task
router.post('/:id/start', async (req, res) => {
  try {
    const result = await taskAgent.startTask(req.params.id);
    res.json(result);
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// Create reminder
router.post('/reminder', async (req, res) => {
  try {
    const { title, description, datetime } = req.body;

    if (!title || !datetime) {
      return res.status(400).json({
        success: false,
        error: 'Title and datetime are required'
      });
    }

    const result = await taskAgent.createReminder(title, description, datetime);
    res.json(result);
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// Get statistics
router.get('/stats/summary', async (req, res) => {
  try {
    const stats = await taskAgent.getStatistics();
    
    res.json({
      success: true,
      statistics: stats
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

module.exports = router;
