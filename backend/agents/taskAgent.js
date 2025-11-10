const { v4: uuidv4 } = require('uuid');
const { db } = require('../database/init');
const cron = require('node-cron');

class TaskAgent {
  constructor() {
    this.name = 'Task Agent';
    this.capabilities = ['task-scheduling', 'reminders', 'automation', 'cron-jobs'];
    this.activeTasks = new Map(); // Store active cron jobs
  }

  // Create a new task
  async createTask(taskData) {
    try {
      const id = uuidv4();
      const { title, description, schedule, action } = taskData;

      // Validate cron schedule if provided
      if (schedule && !cron.validate(schedule)) {
        throw new Error('Invalid cron schedule format');
      }

      // Save to database
      await this.saveTask(id, title, description, schedule);

      // Schedule the task if schedule is provided
      if (schedule) {
        await this.scheduleTask(id, schedule, action);
      }

      return {
        success: true,
        id,
        title,
        description,
        schedule,
        status: 'active',
        created_at: new Date().toISOString()
      };
    } catch (error) {
      return {
        success: false,
        error: error.message
      };
    }
  }

  // Schedule a task with cron
  async scheduleTask(taskId, schedule, action) {
    try {
      const task = cron.schedule(schedule, async () => {
        console.log(`Executing task ${taskId} at ${new Date().toISOString()}`);
        
        // Execute the task action
        await this.executeTaskAction(taskId, action);
        
        // Update last run time
        await this.updateTaskRun(taskId);
      });

      this.activeTasks.set(taskId, task);
      
      return {
        success: true,
        message: `Task ${taskId} scheduled successfully`
      };
    } catch (error) {
      return {
        success: false,
        error: error.message
      };
    }
  }

  // Execute task action
  async executeTaskAction(taskId, action) {
    try {
      // Get task details
      const task = await this.getTaskById(taskId);
      
      if (!task) {
        console.error(`Task ${taskId} not found`);
        return;
      }

      console.log(`Executing action for task: ${task.title}`);
      
      // In a real implementation, this would execute various actions
      // For now, we'll just log the execution
      const executionLog = {
        taskId,
        title: task.title,
        executedAt: new Date().toISOString(),
        action: action || 'default',
        status: 'completed'
      };

      console.log('Task execution log:', executionLog);
      
      return executionLog;
    } catch (error) {
      console.error(`Error executing task ${taskId}:`, error);
    }
  }

  // Get all tasks
  async getAllTasks() {
    return new Promise((resolve, reject) => {
      db.all(
        'SELECT * FROM tasks ORDER BY created_at DESC',
        [],
        (err, rows) => {
          if (err) reject(err);
          else {
            // Add active status from memory
            const tasksWithStatus = rows.map(task => ({
              ...task,
              isActive: this.activeTasks.has(task.id)
            }));
            resolve(tasksWithStatus);
          }
        }
      );
    });
  }

  // Get task by ID
  async getTaskById(taskId) {
    return new Promise((resolve, reject) => {
      db.get(
        'SELECT * FROM tasks WHERE id = ?',
        [taskId],
        (err, row) => {
          if (err) reject(err);
          else resolve(row);
        }
      );
    });
  }

  // Update task
  async updateTask(taskId, updates) {
    try {
      const { title, description, schedule, status } = updates;
      
      const updateFields = [];
      const values = [];

      if (title) {
        updateFields.push('title = ?');
        values.push(title);
      }
      if (description) {
        updateFields.push('description = ?');
        values.push(description);
      }
      if (schedule) {
        if (!cron.validate(schedule)) {
          throw new Error('Invalid cron schedule format');
        }
        updateFields.push('schedule = ?');
        values.push(schedule);
        
        // Reschedule the task
        await this.stopTask(taskId);
        await this.scheduleTask(taskId, schedule);
      }
      if (status) {
        updateFields.push('status = ?');
        values.push(status);
      }

      updateFields.push('updated_at = CURRENT_TIMESTAMP');
      values.push(taskId);

      await new Promise((resolve, reject) => {
        db.run(
          `UPDATE tasks SET ${updateFields.join(', ')} WHERE id = ?`,
          values,
          (err) => {
            if (err) reject(err);
            else resolve();
          }
        );
      });

      return {
        success: true,
        id: taskId,
        message: 'Task updated successfully'
      };
    } catch (error) {
      return {
        success: false,
        error: error.message
      };
    }
  }

  // Delete task
  async deleteTask(taskId) {
    try {
      // Stop the task if it's running
      await this.stopTask(taskId);

      // Delete from database
      await new Promise((resolve, reject) => {
        db.run(
          'DELETE FROM tasks WHERE id = ?',
          [taskId],
          (err) => {
            if (err) reject(err);
            else resolve();
          }
        );
      });

      return {
        success: true,
        message: 'Task deleted successfully'
      };
    } catch (error) {
      return {
        success: false,
        error: error.message
      };
    }
  }

  // Stop a running task
  async stopTask(taskId) {
    if (this.activeTasks.has(taskId)) {
      const task = this.activeTasks.get(taskId);
      task.stop();
      this.activeTasks.delete(taskId);
      
      // Update status in database
      await new Promise((resolve, reject) => {
        db.run(
          'UPDATE tasks SET status = ? WHERE id = ?',
          ['stopped', taskId],
          (err) => {
            if (err) reject(err);
            else resolve();
          }
        );
      });

      return {
        success: true,
        message: 'Task stopped successfully'
      };
    }
    return {
      success: false,
      message: 'Task not found or not running'
    };
  }

  // Start a stopped task
  async startTask(taskId) {
    try {
      const task = await this.getTaskById(taskId);
      
      if (!task) {
        throw new Error('Task not found');
      }

      if (!task.schedule) {
        throw new Error('Task has no schedule');
      }

      await this.scheduleTask(taskId, task.schedule);
      
      // Update status
      await new Promise((resolve, reject) => {
        db.run(
          'UPDATE tasks SET status = ? WHERE id = ?',
          ['active', taskId],
          (err) => {
            if (err) reject(err);
            else resolve();
          }
        );
      });

      return {
        success: true,
        message: 'Task started successfully'
      };
    } catch (error) {
      return {
        success: false,
        error: error.message
      };
    }
  }

  // Create a reminder (one-time task)
  async createReminder(title, description, datetime) {
    try {
      const targetDate = new Date(datetime);
      const now = new Date();

      if (targetDate <= now) {
        throw new Error('Reminder time must be in the future');
      }

      const id = uuidv4();
      
      // Calculate delay in milliseconds
      const delay = targetDate.getTime() - now.getTime();

      // Set timeout for the reminder
      setTimeout(async () => {
        console.log(`Reminder: ${title} - ${description}`);
        await this.updateTaskStatus(id, 'completed');
      }, delay);

      // Save to database
      await this.saveTask(id, title, description, null, 'pending', targetDate.toISOString());

      return {
        success: true,
        id,
        title,
        description,
        reminderTime: datetime,
        status: 'pending'
      };
    } catch (error) {
      return {
        success: false,
        error: error.message
      };
    }
  }

  // Helper methods
  saveTask(id, title, description, schedule, status = 'pending', nextRun = null) {
    return new Promise((resolve, reject) => {
      db.run(
        'INSERT INTO tasks (id, title, description, schedule, status, next_run) VALUES (?, ?, ?, ?, ?, ?)',
        [id, title, description, schedule, status, nextRun],
        (err) => {
          if (err) reject(err);
          else resolve();
        }
      );
    });
  }

  updateTaskRun(taskId) {
    return new Promise((resolve, reject) => {
      db.run(
        'UPDATE tasks SET last_run = CURRENT_TIMESTAMP WHERE id = ?',
        [taskId],
        (err) => {
          if (err) reject(err);
          else resolve();
        }
      );
    });
  }

  updateTaskStatus(taskId, status) {
    return new Promise((resolve, reject) => {
      db.run(
        'UPDATE tasks SET status = ? WHERE id = ?',
        [status, taskId],
        (err) => {
          if (err) reject(err);
          else resolve();
        }
      );
    });
  }

  // Get task statistics
  async getStatistics() {
    return new Promise((resolve, reject) => {
      db.all(
        `SELECT 
          COUNT(*) as total,
          SUM(CASE WHEN status = 'active' THEN 1 ELSE 0 END) as active,
          SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END) as completed,
          SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) as pending
        FROM tasks`,
        [],
        (err, rows) => {
          if (err) reject(err);
          else resolve(rows[0]);
        }
      );
    });
  }
}

module.exports = new TaskAgent();
