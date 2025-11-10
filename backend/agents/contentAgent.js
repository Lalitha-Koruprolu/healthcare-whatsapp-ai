const { v4: uuidv4 } = require('uuid');
const { db } = require('../database/init');

class ContentAgent {
  constructor() {
    this.name = 'Content Agent';
    this.capabilities = ['text-generation', 'qa', 'summarization', 'explanation'];
  }

  // Generate content based on prompt and type
  async generateContent(prompt, type = 'general') {
    try {
      let response = '';

      switch (type) {
        case 'qa':
          response = await this.answerQuestion(prompt);
          break;
        case 'summary':
          response = await this.summarize(prompt);
          break;
        case 'explanation':
          response = await this.explain(prompt);
          break;
        case 'creative':
          response = await this.createCreativeContent(prompt);
          break;
        default:
          response = await this.generateGeneral(prompt);
      }

      // Save to history
      const id = uuidv4();
      await this.saveToHistory(id, prompt, response, type);

      return {
        success: true,
        id,
        prompt,
        response,
        type,
        timestamp: new Date().toISOString()
      };
    } catch (error) {
      return {
        success: false,
        error: error.message
      };
    }
  }

  // Answer questions with context-aware responses
  async answerQuestion(question) {
    const lowerQuestion = question.toLowerCase();
    
    // Simple pattern matching for common questions
    if (lowerQuestion.includes('what is') || lowerQuestion.includes('what are')) {
      return `Based on your question "${question}", here's an explanation:\n\nThis is a template-based response system. In a production environment, this would integrate with an AI model like GPT or a local LLM. The system analyzes your question and provides contextual answers based on available knowledge.\n\nKey points:\n- Pattern recognition for question types\n- Context-aware responses\n- Extensible for custom knowledge bases`;
    }
    
    if (lowerQuestion.includes('how to') || lowerQuestion.includes('how do')) {
      return `To address "${question}":\n\n1. First, understand the core requirement\n2. Break down the problem into steps\n3. Apply relevant techniques or tools\n4. Test and validate the solution\n5. Iterate based on results\n\nThis agent can be enhanced with specific domain knowledge for more accurate responses.`;
    }
    
    if (lowerQuestion.includes('why')) {
      return `Regarding "${question}":\n\nThe reasoning involves multiple factors:\n- Historical context and precedents\n- Logical cause-and-effect relationships\n- Practical considerations\n- Best practices in the field\n\nFor more specific answers, this system can be connected to knowledge bases or AI models.`;
    }
    
    return `Thank you for your question: "${question}"\n\nThis is a demonstration response. In a full implementation, this agent would:\n- Analyze question intent and context\n- Search relevant knowledge sources\n- Generate comprehensive, accurate answers\n- Provide citations and references\n\nThe system is designed to be extended with real AI capabilities.`;
  }

  // Summarize text content
  async summarize(text) {
    const words = text.split(/\s+/);
    const sentences = text.split(/[.!?]+/).filter(s => s.trim().length > 0);
    
    return `Summary of provided text:\n\nLength: ${words.length} words, ${sentences.length} sentences\n\nKey points extracted:\n- Main topic: ${this.extractMainTopic(text)}\n- Content type: ${this.identifyContentType(text)}\n- Complexity: ${words.length > 200 ? 'Detailed' : 'Concise'}\n\nCore message: ${sentences[0]?.trim() || 'N/A'}\n\nNote: This is a basic summarization. Production systems would use NLP models for extractive or abstractive summarization.`;
  }

  // Explain concepts in detail
  async explain(concept) {
    return `Explanation of: "${concept}"\n\n📚 Overview:\nThis concept relates to ${this.categorize(concept)}. Understanding it requires breaking down its components and relationships.\n\n🔍 Key Components:\n1. Definition and core principles\n2. Practical applications\n3. Related concepts and connections\n4. Common use cases\n\n💡 Practical Example:\nIn real-world scenarios, ${concept} is applied when you need to solve specific problems or achieve particular goals.\n\n🎯 Best Practices:\n- Start with fundamentals\n- Build incrementally\n- Test understanding with examples\n- Apply to real situations\n\nThis explanation framework can be customized with domain-specific knowledge.`;
  }

  // Create creative content
  async createCreativeContent(prompt) {
    const themes = ['innovation', 'exploration', 'transformation', 'discovery'];
    const theme = themes[Math.floor(Math.random() * themes.length)];
    
    return `Creative Content: "${prompt}"\n\n🎨 Theme: ${theme.toUpperCase()}\n\nIn a world where ${prompt.toLowerCase()}, possibilities emerge from unexpected places. The journey begins with a single step, guided by curiosity and driven by purpose.\n\nKey elements:\n- Engaging narrative structure\n- Vivid descriptions\n- Emotional resonance\n- Clear message\n\nThis creative agent can generate:\n- Stories and narratives\n- Marketing copy\n- Blog posts\n- Social media content\n- Product descriptions\n\nCustomize the tone, style, and format based on your needs.`;
  }

  // Generate general content
  async generateGeneral(prompt) {
    return `Generated content for: "${prompt}"\n\nThis is a flexible content generation system that adapts to various needs:\n\n✓ Understands context and intent\n✓ Generates relevant, coherent responses\n✓ Maintains consistency in tone and style\n✓ Scalable for different content types\n\nThe system can be enhanced with:\n- Custom templates\n- Domain-specific knowledge\n- Style guidelines\n- Quality filters\n\nIntegration points:\n- AI/ML models (GPT, BERT, etc.)\n- Knowledge graphs\n- Content databases\n- User feedback loops`;
  }

  // Helper methods
  extractMainTopic(text) {
    const words = text.toLowerCase().split(/\s+/);
    const commonWords = new Set(['the', 'a', 'an', 'and', 'or', 'but', 'in', 'on', 'at', 'to', 'for']);
    const significantWords = words.filter(w => w.length > 4 && !commonWords.has(w));
    return significantWords[0] || 'general topic';
  }

  identifyContentType(text) {
    if (text.includes('?')) return 'Question/Inquiry';
    if (text.length > 500) return 'Long-form content';
    if (text.split('\n').length > 5) return 'Structured document';
    return 'General text';
  }

  categorize(concept) {
    const lower = concept.toLowerCase();
    if (lower.includes('code') || lower.includes('program')) return 'software development';
    if (lower.includes('data') || lower.includes('analysis')) return 'data science';
    if (lower.includes('design') || lower.includes('ui')) return 'design and user experience';
    return 'general knowledge';
  }

  // Save to database
  saveToHistory(id, prompt, response, type) {
    return new Promise((resolve, reject) => {
      db.run(
        'INSERT INTO content_history (id, prompt, response, type) VALUES (?, ?, ?, ?)',
        [id, prompt, response, type],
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
        'SELECT * FROM content_history ORDER BY created_at DESC LIMIT ?',
        [limit],
        (err, rows) => {
          if (err) reject(err);
          else resolve(rows);
        }
      );
    });
  }
}

module.exports = new ContentAgent();
