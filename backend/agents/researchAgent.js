const { v4: uuidv4 } = require('uuid');
const { db } = require('../database/init');

class ResearchAgent {
  constructor() {
    this.name = 'Research Agent';
    this.capabilities = ['information-gathering', 'data-analysis', 'synthesis'];
    this.knowledgeBase = this.initializeKnowledgeBase();
  }

  // Initialize a simple knowledge base
  initializeKnowledgeBase() {
    return {
      technology: {
        'artificial intelligence': {
          description: 'AI is the simulation of human intelligence by machines, especially computer systems.',
          topics: ['machine learning', 'deep learning', 'neural networks', 'natural language processing'],
          applications: ['automation', 'predictive analytics', 'computer vision', 'speech recognition']
        },
        'machine learning': {
          description: 'ML is a subset of AI that enables systems to learn and improve from experience without being explicitly programmed.',
          topics: ['supervised learning', 'unsupervised learning', 'reinforcement learning'],
          applications: ['recommendation systems', 'fraud detection', 'image recognition']
        },
        'blockchain': {
          description: 'A distributed ledger technology that maintains a secure and decentralized record of transactions.',
          topics: ['cryptocurrency', 'smart contracts', 'consensus mechanisms'],
          applications: ['digital currency', 'supply chain', 'identity verification']
        }
      },
      science: {
        'quantum computing': {
          description: 'Computing technology based on quantum mechanics principles, using qubits instead of classical bits.',
          topics: ['superposition', 'entanglement', 'quantum algorithms'],
          applications: ['cryptography', 'drug discovery', 'optimization problems']
        },
        'biotechnology': {
          description: 'Technology that uses biological systems, organisms, or derivatives to develop products and applications.',
          topics: ['genetic engineering', 'CRISPR', 'synthetic biology'],
          applications: ['medicine', 'agriculture', 'environmental protection']
        }
      },
      business: {
        'digital transformation': {
          description: 'Integration of digital technology into all areas of business, fundamentally changing operations and value delivery.',
          topics: ['cloud computing', 'automation', 'data analytics', 'IoT'],
          applications: ['process optimization', 'customer experience', 'business models']
        }
      }
    };
  }

  // Perform research query
  async research(query, options = {}) {
    try {
      const { depth = 'standard', sources = 'all' } = options;
      
      // Analyze query
      const analysis = this.analyzeQuery(query);
      
      // Search knowledge base
      const results = this.searchKnowledgeBase(query, analysis);
      
      // Generate insights
      const insights = this.generateInsights(results, depth);
      
      // Compile research report
      const report = this.compileReport(query, analysis, results, insights);

      // Save to history
      const id = uuidv4();
      await this.saveToHistory(id, query, JSON.stringify(report), results.length);

      return {
        success: true,
        id,
        query,
        report,
        timestamp: new Date().toISOString()
      };
    } catch (error) {
      return {
        success: false,
        error: error.message
      };
    }
  }

  // Analyze the research query
  analyzeQuery(query) {
    const lowerQuery = query.toLowerCase();
    const words = lowerQuery.split(/\s+/);
    
    // Identify query type
    let queryType = 'general';
    if (lowerQuery.includes('what is') || lowerQuery.includes('define')) {
      queryType = 'definition';
    } else if (lowerQuery.includes('how') || lowerQuery.includes('explain')) {
      queryType = 'explanation';
    } else if (lowerQuery.includes('compare') || lowerQuery.includes('difference')) {
      queryType = 'comparison';
    } else if (lowerQuery.includes('why')) {
      queryType = 'reasoning';
    } else if (lowerQuery.includes('list') || lowerQuery.includes('examples')) {
      queryType = 'enumeration';
    }

    // Identify domain
    let domain = 'general';
    for (const [key, value] of Object.entries(this.knowledgeBase)) {
      if (lowerQuery.includes(key) || Object.keys(value).some(topic => lowerQuery.includes(topic))) {
        domain = key;
        break;
      }
    }

    // Extract key terms
    const stopWords = new Set(['what', 'is', 'are', 'the', 'a', 'an', 'how', 'why', 'when', 'where', 'who']);
    const keyTerms = words.filter(word => word.length > 3 && !stopWords.has(word));

    return {
      queryType,
      domain,
      keyTerms,
      complexity: words.length > 10 ? 'complex' : 'simple'
    };
  }

  // Search knowledge base
  searchKnowledgeBase(query, analysis) {
    const results = [];
    const lowerQuery = query.toLowerCase();

    // Search through all domains
    for (const [domain, topics] of Object.entries(this.knowledgeBase)) {
      for (const [topic, data] of Object.entries(topics)) {
        // Check if query matches topic or related terms
        const relevanceScore = this.calculateRelevance(lowerQuery, topic, data, analysis.keyTerms);
        
        if (relevanceScore > 0.3) {
          results.push({
            domain,
            topic,
            data,
            relevanceScore
          });
        }
      }
    }

    // Sort by relevance
    results.sort((a, b) => b.relevanceScore - a.relevanceScore);

    return results;
  }

  // Calculate relevance score
  calculateRelevance(query, topic, data, keyTerms) {
    let score = 0;

    // Check topic match
    if (query.includes(topic)) {
      score += 1.0;
    }

    // Check description match
    const descLower = data.description.toLowerCase();
    keyTerms.forEach(term => {
      if (descLower.includes(term)) {
        score += 0.3;
      }
    });

    // Check related topics
    if (data.topics) {
      data.topics.forEach(relatedTopic => {
        if (query.includes(relatedTopic.toLowerCase())) {
          score += 0.5;
        }
      });
    }

    return Math.min(score, 1.0);
  }

  // Generate insights from results
  generateInsights(results, depth) {
    const insights = {
      summary: '',
      keyPoints: [],
      relatedTopics: [],
      applications: [],
      recommendations: []
    };

    if (results.length === 0) {
      insights.summary = 'No direct matches found in the knowledge base. Consider refining your query or exploring related topics.';
      return insights;
    }

    // Generate summary
    const topResult = results[0];
    insights.summary = topResult.data.description;

    // Extract key points
    insights.keyPoints = results.slice(0, 3).map(r => ({
      topic: r.topic,
      domain: r.domain,
      relevance: (r.relevanceScore * 100).toFixed(0) + '%'
    }));

    // Collect related topics
    const relatedSet = new Set();
    results.forEach(r => {
      if (r.data.topics) {
        r.data.topics.forEach(t => relatedSet.add(t));
      }
    });
    insights.relatedTopics = Array.from(relatedSet).slice(0, 5);

    // Collect applications
    const appSet = new Set();
    results.forEach(r => {
      if (r.data.applications) {
        r.data.applications.forEach(a => appSet.add(a));
      }
    });
    insights.applications = Array.from(appSet).slice(0, 5);

    // Generate recommendations
    if (depth === 'deep') {
      insights.recommendations = [
        'Explore related topics for comprehensive understanding',
        'Review practical applications in real-world scenarios',
        'Consider interdisciplinary connections',
        'Stay updated with latest developments in the field'
      ];
    }

    return insights;
  }

  // Compile research report
  compileReport(query, analysis, results, insights) {
    return {
      query,
      analysis: {
        type: analysis.queryType,
        domain: analysis.domain,
        complexity: analysis.complexity
      },
      findings: {
        totalSources: results.length,
        topResults: results.slice(0, 3).map(r => ({
          topic: r.topic,
          domain: r.domain,
          description: r.data.description,
          relevance: (r.relevanceScore * 100).toFixed(0) + '%'
        }))
      },
      insights: {
        summary: insights.summary,
        keyPoints: insights.keyPoints,
        relatedTopics: insights.relatedTopics,
        applications: insights.applications
      },
      recommendations: insights.recommendations || [],
      metadata: {
        generatedAt: new Date().toISOString(),
        agent: this.name
      }
    };
  }

  // Analyze data patterns
  async analyzeData(data, analysisType = 'general') {
    try {
      let analysis = {};

      switch (analysisType) {
        case 'statistical':
          analysis = this.performStatisticalAnalysis(data);
          break;
        case 'trend':
          analysis = this.identifyTrends(data);
          break;
        case 'correlation':
          analysis = this.findCorrelations(data);
          break;
        default:
          analysis = this.performGeneralAnalysis(data);
      }

      return {
        success: true,
        analysisType,
        results: analysis,
        timestamp: new Date().toISOString()
      };
    } catch (error) {
      return {
        success: false,
        error: error.message
      };
    }
  }

  // Perform general analysis
  performGeneralAnalysis(data) {
    if (!Array.isArray(data) || data.length === 0) {
      return { message: 'No data to analyze' };
    }

    return {
      dataPoints: data.length,
      dataType: typeof data[0],
      structure: Array.isArray(data[0]) ? 'array' : typeof data[0] === 'object' ? 'object' : 'primitive',
      sample: data.slice(0, 3)
    };
  }

  // Perform statistical analysis
  performStatisticalAnalysis(data) {
    if (!Array.isArray(data) || data.length === 0) {
      return { message: 'No data to analyze' };
    }

    const numericData = data.filter(d => typeof d === 'number');
    
    if (numericData.length === 0) {
      return { message: 'No numeric data found' };
    }

    const sum = numericData.reduce((a, b) => a + b, 0);
    const mean = sum / numericData.length;
    const sorted = [...numericData].sort((a, b) => a - b);
    const median = sorted[Math.floor(sorted.length / 2)];
    const min = Math.min(...numericData);
    const max = Math.max(...numericData);
    const variance = numericData.reduce((acc, val) => acc + Math.pow(val - mean, 2), 0) / numericData.length;
    const stdDev = Math.sqrt(variance);

    return {
      count: numericData.length,
      sum,
      mean: mean.toFixed(2),
      median,
      min,
      max,
      range: max - min,
      variance: variance.toFixed(2),
      standardDeviation: stdDev.toFixed(2)
    };
  }

  // Identify trends
  identifyTrends(data) {
    if (!Array.isArray(data) || data.length < 2) {
      return { message: 'Insufficient data for trend analysis' };
    }

    const numericData = data.filter(d => typeof d === 'number');
    
    if (numericData.length < 2) {
      return { message: 'Insufficient numeric data' };
    }

    // Simple trend detection
    let increasing = 0;
    let decreasing = 0;

    for (let i = 1; i < numericData.length; i++) {
      if (numericData[i] > numericData[i - 1]) increasing++;
      else if (numericData[i] < numericData[i - 1]) decreasing++;
    }

    const trend = increasing > decreasing ? 'increasing' : decreasing > increasing ? 'decreasing' : 'stable';
    const strength = Math.abs(increasing - decreasing) / (numericData.length - 1);

    return {
      trend,
      strength: (strength * 100).toFixed(0) + '%',
      dataPoints: numericData.length,
      increasingPoints: increasing,
      decreasingPoints: decreasing
    };
  }

  // Find correlations (placeholder for more complex analysis)
  findCorrelations(data) {
    return {
      message: 'Correlation analysis requires multiple data series',
      suggestion: 'Provide data in format: [{x: value, y: value}, ...]'
    };
  }

  // Save to database
  saveToHistory(id, query, results, sources) {
    return new Promise((resolve, reject) => {
      db.run(
        'INSERT INTO research_history (id, query, results, sources) VALUES (?, ?, ?, ?)',
        [id, query, results, sources],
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
        'SELECT * FROM research_history ORDER BY created_at DESC LIMIT ?',
        [limit],
        (err, rows) => {
          if (err) reject(err);
          else resolve(rows);
        }
      );
    });
  }
}

module.exports = new ResearchAgent();
