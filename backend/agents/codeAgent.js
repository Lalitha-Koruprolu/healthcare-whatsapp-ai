const { v4: uuidv4 } = require('uuid');
const { db } = require('../database/init');
const { exec } = require('child_process');
const { promisify } = require('util');
const fs = require('fs').promises;
const path = require('path');
const vm = require('vm');

const execAsync = promisify(exec);

class CodeAgent {
  constructor() {
    this.name = 'Code Agent';
    this.capabilities = ['javascript-execution', 'python-execution', 'code-validation'];
    this.timeout = 5000; // 5 seconds timeout
    this.tempDir = path.join(__dirname, '../temp');
  }

  // Execute code based on language
  async executeCode(code, language, input = '') {
    const startTime = Date.now();
    
    try {
      let result;

      switch (language.toLowerCase()) {
        case 'javascript':
        case 'js':
          result = await this.executeJavaScript(code, input);
          break;
        case 'python':
        case 'py':
          result = await this.executePython(code, input);
          break;
        default:
          throw new Error(`Unsupported language: ${language}`);
      }

      const executionTime = Date.now() - startTime;

      // Save to history
      const id = uuidv4();
      await this.saveToHistory(id, language, code, result.output, result.error, executionTime);

      return {
        success: !result.error,
        id,
        language,
        output: result.output,
        error: result.error,
        executionTime,
        timestamp: new Date().toISOString()
      };
    } catch (error) {
      const executionTime = Date.now() - startTime;
      
      return {
        success: false,
        error: error.message,
        executionTime,
        timestamp: new Date().toISOString()
      };
    }
  }

  // Execute JavaScript code in a sandboxed environment
  async executeJavaScript(code, input = '') {
    try {
      // Create a sandbox with limited access
      const sandbox = {
        console: {
          log: (...args) => {
            sandbox.__output.push(args.map(arg => 
              typeof arg === 'object' ? JSON.stringify(arg, null, 2) : String(arg)
            ).join(' '));
          }
        },
        input: input,
        __output: [],
        setTimeout: undefined,
        setInterval: undefined,
        require: undefined,
        process: undefined,
        global: undefined
      };

      // Create context
      const context = vm.createContext(sandbox);

      // Execute code with timeout
      const script = new vm.Script(code);
      script.runInContext(context, {
        timeout: this.timeout,
        displayErrors: true
      });

      return {
        output: sandbox.__output.join('\n') || 'Code executed successfully (no output)',
        error: null
      };
    } catch (error) {
      return {
        output: '',
        error: error.message
      };
    }
  }

  // Execute Python code
  async executePython(code, input = '') {
    try {
      // Ensure temp directory exists
      await fs.mkdir(this.tempDir, { recursive: true });

      // Create temporary file
      const fileName = `script_${uuidv4()}.py`;
      const filePath = path.join(this.tempDir, fileName);

      // Write code to file
      await fs.writeFile(filePath, code);

      try {
        // Execute Python script
        const { stdout, stderr } = await execAsync(
          `python3 ${filePath}`,
          {
            timeout: this.timeout,
            maxBuffer: 1024 * 1024, // 1MB buffer
            input: input
          }
        );

        // Clean up
        await fs.unlink(filePath);

        return {
          output: stdout || 'Code executed successfully (no output)',
          error: stderr || null
        };
      } catch (execError) {
        // Clean up even on error
        try {
          await fs.unlink(filePath);
        } catch (unlinkError) {
          // Ignore unlink errors
        }

        return {
          output: execError.stdout || '',
          error: execError.stderr || execError.message
        };
      }
    } catch (error) {
      return {
        output: '',
        error: error.message
      };
    }
  }

  // Validate code syntax
  async validateCode(code, language) {
    try {
      switch (language.toLowerCase()) {
        case 'javascript':
        case 'js':
          return this.validateJavaScript(code);
        case 'python':
        case 'py':
          return this.validatePython(code);
        default:
          return {
            valid: false,
            error: `Unsupported language: ${language}`
          };
      }
    } catch (error) {
      return {
        valid: false,
        error: error.message
      };
    }
  }

  // Validate JavaScript syntax
  validateJavaScript(code) {
    try {
      new vm.Script(code);
      return {
        valid: true,
        message: 'JavaScript syntax is valid'
      };
    } catch (error) {
      return {
        valid: false,
        error: error.message
      };
    }
  }

  // Validate Python syntax
  async validatePython(code) {
    try {
      // Use Python's compile function to check syntax
      const { stdout, stderr } = await execAsync(
        `python3 -m py_compile -`,
        {
          input: code,
          timeout: 2000
        }
      );

      return {
        valid: !stderr,
        message: stderr || 'Python syntax is valid'
      };
    } catch (error) {
      return {
        valid: false,
        error: error.message
      };
    }
  }

  // Get code examples
  getExamples(language) {
    const examples = {
      javascript: [
        {
          title: 'Hello World',
          code: `console.log('Hello, World!');`
        },
        {
          title: 'Calculate Fibonacci',
          code: `function fibonacci(n) {
  if (n <= 1) return n;
  return fibonacci(n - 1) + fibonacci(n - 2);
}

for (let i = 0; i < 10; i++) {
  console.log(\`Fibonacci(\${i}) = \${fibonacci(i)}\`);
}`
        },
        {
          title: 'Array Operations',
          code: `const numbers = [1, 2, 3, 4, 5];

console.log('Original:', numbers);
console.log('Doubled:', numbers.map(n => n * 2));
console.log('Sum:', numbers.reduce((a, b) => a + b, 0));
console.log('Evens:', numbers.filter(n => n % 2 === 0));`
        }
      ],
      python: [
        {
          title: 'Hello World',
          code: `print('Hello, World!')`
        },
        {
          title: 'Calculate Fibonacci',
          code: `def fibonacci(n):
    if n <= 1:
        return n
    return fibonacci(n - 1) + fibonacci(n - 2)

for i in range(10):
    print(f'Fibonacci({i}) = {fibonacci(i)}')`
        },
        {
          title: 'List Operations',
          code: `numbers = [1, 2, 3, 4, 5]

print('Original:', numbers)
print('Doubled:', [n * 2 for n in numbers])
print('Sum:', sum(numbers))
print('Evens:', [n for n in numbers if n % 2 == 0])`
        }
      ]
    };

    return examples[language.toLowerCase()] || [];
  }

  // Save to database
  saveToHistory(id, language, code, output, error, executionTime) {
    return new Promise((resolve, reject) => {
      db.run(
        'INSERT INTO code_history (id, language, code, output, error, execution_time) VALUES (?, ?, ?, ?, ?, ?)',
        [id, language, code, output, error, executionTime],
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
        'SELECT * FROM code_history ORDER BY created_at DESC LIMIT ?',
        [limit],
        (err, rows) => {
          if (err) reject(err);
          else resolve(rows);
        }
      );
    });
  }

  // Get statistics
  async getStatistics() {
    return new Promise((resolve, reject) => {
      db.all(
        `SELECT 
          language,
          COUNT(*) as executions,
          AVG(execution_time) as avg_time,
          SUM(CASE WHEN error IS NULL THEN 1 ELSE 0 END) as successful
        FROM code_history
        GROUP BY language`,
        [],
        (err, rows) => {
          if (err) reject(err);
          else resolve(rows);
        }
      );
    });
  }
}

module.exports = new CodeAgent();
