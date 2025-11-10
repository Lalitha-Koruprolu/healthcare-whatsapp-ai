const { v4: uuidv4 } = require('uuid');
const { db } = require('../database/init');
const fs = require('fs').promises;
const path = require('path');
const csv = require('csv-parser');
const { createReadStream, createWriteStream } = require('fs');
const createCsvWriter = require('csv-writer').createObjectCsvWriter;

class DataAgent {
  constructor() {
    this.name = 'Data Agent';
    this.capabilities = ['csv-processing', 'json-processing', 'data-transformation', 'data-export'];
  }

  // Process uploaded file
  async processFile(filePath, fileName, options = {}) {
    try {
      const fileExt = path.extname(fileName).toLowerCase();
      let result;

      if (fileExt === '.csv') {
        result = await this.processCSV(filePath, options);
      } else if (fileExt === '.json') {
        result = await this.processJSON(filePath, options);
      } else {
        throw new Error(`Unsupported file type: ${fileExt}`);
      }

      // Save to history
      const id = uuidv4();
      await this.saveToHistory(id, fileName, fileExt, result.rowCount, 'success', JSON.stringify(result.summary));

      return {
        success: true,
        id,
        fileName,
        fileType: fileExt,
        ...result
      };
    } catch (error) {
      return {
        success: false,
        error: error.message
      };
    }
  }

  // Process CSV files
  async processCSV(filePath, options = {}) {
    return new Promise((resolve, reject) => {
      const results = [];
      const stats = {
        rowCount: 0,
        columns: [],
        numericColumns: {},
        summary: {}
      };

      createReadStream(filePath)
        .pipe(csv())
        .on('headers', (headers) => {
          stats.columns = headers;
          headers.forEach(header => {
            stats.numericColumns[header] = [];
          });
        })
        .on('data', (data) => {
          results.push(data);
          stats.rowCount++;

          // Collect numeric data for statistics
          Object.keys(data).forEach(key => {
            const value = parseFloat(data[key]);
            if (!isNaN(value)) {
              stats.numericColumns[key].push(value);
            }
          });
        })
        .on('end', () => {
          // Calculate statistics for numeric columns
          Object.keys(stats.numericColumns).forEach(col => {
            const values = stats.numericColumns[col];
            if (values.length > 0) {
              stats.summary[col] = {
                count: values.length,
                min: Math.min(...values),
                max: Math.max(...values),
                avg: values.reduce((a, b) => a + b, 0) / values.length,
                sum: values.reduce((a, b) => a + b, 0)
              };
            }
          });

          resolve({
            rowCount: stats.rowCount,
            columns: stats.columns,
            summary: stats.summary,
            data: results.slice(0, 100), // Return first 100 rows
            preview: results.slice(0, 5)
          });
        })
        .on('error', reject);
    });
  }

  // Process JSON files
  async processJSON(filePath, options = {}) {
    try {
      const content = await fs.readFile(filePath, 'utf-8');
      const data = JSON.parse(content);

      let results = [];
      let rowCount = 0;

      if (Array.isArray(data)) {
        results = data;
        rowCount = data.length;
      } else if (typeof data === 'object') {
        results = [data];
        rowCount = 1;
      }

      // Extract columns from first object
      const columns = results.length > 0 ? Object.keys(results[0]) : [];

      // Generate summary statistics
      const summary = {};
      columns.forEach(col => {
        const values = results.map(row => row[col]).filter(v => typeof v === 'number');
        if (values.length > 0) {
          summary[col] = {
            count: values.length,
            min: Math.min(...values),
            max: Math.max(...values),
            avg: values.reduce((a, b) => a + b, 0) / values.length
          };
        }
      });

      return {
        rowCount,
        columns,
        summary,
        data: results.slice(0, 100),
        preview: results.slice(0, 5)
      };
    } catch (error) {
      throw new Error(`JSON processing error: ${error.message}`);
    }
  }

  // Transform data based on operations
  async transformData(data, operations) {
    try {
      let transformed = [...data];

      for (const op of operations) {
        switch (op.type) {
          case 'filter':
            transformed = this.filterData(transformed, op.column, op.operator, op.value);
            break;
          case 'sort':
            transformed = this.sortData(transformed, op.column, op.order);
            break;
          case 'aggregate':
            transformed = this.aggregateData(transformed, op.groupBy, op.aggregations);
            break;
          case 'select':
            transformed = this.selectColumns(transformed, op.columns);
            break;
          default:
            throw new Error(`Unknown operation: ${op.type}`);
        }
      }

      return {
        success: true,
        data: transformed,
        rowCount: transformed.length
      };
    } catch (error) {
      return {
        success: false,
        error: error.message
      };
    }
  }

  // Filter data
  filterData(data, column, operator, value) {
    return data.filter(row => {
      const cellValue = row[column];
      switch (operator) {
        case 'equals':
          return cellValue == value;
        case 'contains':
          return String(cellValue).includes(value);
        case 'greater':
          return parseFloat(cellValue) > parseFloat(value);
        case 'less':
          return parseFloat(cellValue) < parseFloat(value);
        default:
          return true;
      }
    });
  }

  // Sort data
  sortData(data, column, order = 'asc') {
    return data.sort((a, b) => {
      const aVal = a[column];
      const bVal = b[column];
      
      if (typeof aVal === 'number' && typeof bVal === 'number') {
        return order === 'asc' ? aVal - bVal : bVal - aVal;
      }
      
      const comparison = String(aVal).localeCompare(String(bVal));
      return order === 'asc' ? comparison : -comparison;
    });
  }

  // Aggregate data
  aggregateData(data, groupBy, aggregations) {
    const groups = {};
    
    data.forEach(row => {
      const key = row[groupBy];
      if (!groups[key]) {
        groups[key] = [];
      }
      groups[key].push(row);
    });

    return Object.keys(groups).map(key => {
      const group = groups[key];
      const result = { [groupBy]: key };

      aggregations.forEach(agg => {
        const values = group.map(row => parseFloat(row[agg.column])).filter(v => !isNaN(v));
        
        switch (agg.function) {
          case 'sum':
            result[`${agg.column}_sum`] = values.reduce((a, b) => a + b, 0);
            break;
          case 'avg':
            result[`${agg.column}_avg`] = values.reduce((a, b) => a + b, 0) / values.length;
            break;
          case 'count':
            result[`${agg.column}_count`] = values.length;
            break;
          case 'min':
            result[`${agg.column}_min`] = Math.min(...values);
            break;
          case 'max':
            result[`${agg.column}_max`] = Math.max(...values);
            break;
        }
      });

      return result;
    });
  }

  // Select specific columns
  selectColumns(data, columns) {
    return data.map(row => {
      const newRow = {};
      columns.forEach(col => {
        if (row.hasOwnProperty(col)) {
          newRow[col] = row[col];
        }
      });
      return newRow;
    });
  }

  // Export data to CSV
  async exportToCSV(data, outputPath) {
    try {
      if (data.length === 0) {
        throw new Error('No data to export');
      }

      const headers = Object.keys(data[0]).map(key => ({ id: key, title: key }));
      const csvWriter = createCsvWriter({
        path: outputPath,
        header: headers
      });

      await csvWriter.writeRecords(data);

      return {
        success: true,
        path: outputPath,
        rowCount: data.length
      };
    } catch (error) {
      return {
        success: false,
        error: error.message
      };
    }
  }

  // Export data to JSON
  async exportToJSON(data, outputPath) {
    try {
      await fs.writeFile(outputPath, JSON.stringify(data, null, 2));

      return {
        success: true,
        path: outputPath,
        rowCount: data.length
      };
    } catch (error) {
      return {
        success: false,
        error: error.message
      };
    }
  }

  // Save to database
  saveToHistory(id, filename, fileType, rowsProcessed, status, result) {
    return new Promise((resolve, reject) => {
      db.run(
        'INSERT INTO data_history (id, filename, file_type, rows_processed, status, result) VALUES (?, ?, ?, ?, ?, ?)',
        [id, filename, fileType, rowsProcessed, status, result],
        (err) => {
          if (err) reject(err);
          else resolve();
        }
      );
    });
  }

  // Get history
  async getHistory(limit = 10) {
    return new Promise((resolve, reject) => {
      db.all(
        'SELECT * FROM data_history ORDER BY created_at DESC LIMIT ?',
        [limit],
        (err, rows) => {
          if (err) reject(err);
          else resolve(rows);
        }
      );
    });
  }
}

module.exports = new DataAgent();
