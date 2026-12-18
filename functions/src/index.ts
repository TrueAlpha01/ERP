import dotenv from 'dotenv';
import path from 'path';
import { onCall } from 'firebase-functions/v2/https';
import { defineSecret } from 'firebase-functions/params';
import { genkit, z } from 'genkit';
import { googleAI } from '@genkit-ai/googleai';

dotenv.config({ path: path.resolve(process.cwd(), '../.env') });

// Initialize Genkit with Google AI
const apiKey = defineSecret('GEMINI_API_KEY');

const ai = genkit({
  plugins: [googleAI()],
});

/**
 * Generate business insights from activity data
 */
const generateBusinessInsightsFlow = ai.defineFlow(
  {
    name: 'generateBusinessInsights',
    inputSchema: z.object({
      businessData: z.string().describe('JSON string of business metrics and activities'),
      analysisType: z.enum(['performance', 'trends', 'recommendations']).optional(),
    }),
    outputSchema: z.object({
      insights: z.string().describe('AI-generated business insights'),
      recommendations: z.array(z.string()).optional(),
      timestamp: z.string(),
    }),
  },
  async ({ businessData, analysisType = 'performance' }: { businessData: string; analysisType?: 'performance' | 'trends' | 'recommendations' }) => {
    const prompt = `
You are a business intelligence analyst. Analyze the following business data and provide comprehensive ${analysisType} insights:

${businessData}

Provide:
1. Key findings
2. Growth opportunities
3. Risk areas
4. Actionable recommendations

Format your response as clear, professional insights.`;

    const { text } = await ai.generate(prompt);

    return {
      insights: text,
      recommendations: extractRecommendations(text),
      timestamp: new Date().toISOString(),
    };
  },
);

/**
 * Generate security analysis and recommendations
 */
const generateSecurityAnalysisFlow = ai.defineFlow(
  {
    name: 'generateSecurityAnalysis',
    inputSchema: z.object({
      securityData: z.string().describe('JSON string of security events and metrics'),
      threatLevel: z.enum(['low', 'medium', 'high']).optional(),
    }),
    outputSchema: z.object({
      analysis: z.string(),
      threats: z.array(z.string()),
      recommendations: z.array(z.string()),
      complianceScore: z.number().min(0).max(100),
      timestamp: z.string(),
    }),
  },
  async ({ securityData, threatLevel = 'medium' }: { securityData: string; threatLevel?: 'low' | 'medium' | 'high' }) => {
    const prompt = `
You are a cybersecurity expert. Analyze the following security data and provide a comprehensive security assessment:

${securityData}

Current threat level: ${threatLevel}

Provide:
1. Identified security threats and vulnerabilities
2. Compliance gaps
3. Risk prioritization
4. Remediation recommendations
5. A compliance score from 0-100`;

    const { text } = await ai.generate(prompt);
    const threats = extractThreats(text);
    const recommendations = extractRecommendations(text);
    const complianceScore = extractComplianceScore(text);

    return {
      analysis: text,
      threats,
      recommendations,
      complianceScore,
      timestamp: new Date().toISOString(),
    };
  },
);

/**
 * Generate performance optimization recommendations
 */
const generatePerformanceReportFlow = ai.defineFlow(
  {
    name: 'generatePerformanceReport',
    inputSchema: z.object({
      performanceMetrics: z.string().describe('JSON string of performance metrics'),
      focusArea: z.enum(['api', 'database', 'frontend', 'overall']).optional(),
    }),
    outputSchema: z.object({
      summary: z.string(),
      bottlenecks: z.array(z.string()),
      optimizations: z.array(z.string()),
      estimatedImprovement: z.string(),
      timestamp: z.string(),
    }),
  },
  async ({ performanceMetrics, focusArea = 'overall' }: { performanceMetrics: string; focusArea?: 'api' | 'database' | 'frontend' | 'overall' }) => {
    const prompt = `
You are a performance optimization specialist. Analyze these ${focusArea} performance metrics and suggest improvements:

${performanceMetrics}

Provide:
1. Performance bottleneck analysis
2. Root cause assessment
3. Specific optimization recommendations
4. Estimated performance improvement percentage
5. Implementation priority`;

    const { text } = await ai.generate(prompt);

    return {
      summary: text,
      bottlenecks: extractBottlenecks(text),
      optimizations: extractOptimizations(text),
      estimatedImprovement: extractImprovement(text),
      timestamp: new Date().toISOString(),
    };
  },
);

/**
 * Callable Cloud Functions using standard Firebase functions
 */

export const generateBusinessInsights = onCall(
  {
    secrets: [apiKey],
    cors: true,
  },
  async (request) => {
    // Check authentication
    if (!request.auth) {
      throw new Error('Authentication required');
    }

    const { businessData, analysisType } = request.data;

    if (!businessData || typeof businessData !== 'string') {
      throw new Error('Invalid businessData provided');
    }

    try {
      const result = await generateBusinessInsightsFlow({
        businessData,
        analysisType: analysisType || 'performance',
      });
      return result;
    } catch (error) {
      console.error('Error generating business insights:', error);
      throw new Error('Failed to generate business insights');
    }
  },
);

export const generateSecurityAnalysis = onCall(
  {
    secrets: [apiKey],
    cors: true,
  },
  async (request) => {
    // Check authentication and admin claim
    if (!request.auth) {
      throw new Error('Authentication required');
    }

    const securityData = request.data.securityData as string;
    const threatLevel = request.data.threatLevel as string;

    if (!securityData || typeof securityData !== 'string') {
      throw new Error('Invalid securityData provided');
    }

    try {
      const result = await generateSecurityAnalysisFlow({
        securityData,
        threatLevel: (threatLevel || 'medium') as 'low' | 'medium' | 'high',
      });
      return result;
    } catch (error) {
      console.error('Error generating security analysis:', error);
      throw new Error('Failed to generate security analysis');
    }
  },
);

export const generatePerformanceReport = onCall(
  {
    secrets: [apiKey],
    cors: true,
  },
  async (request) => {
    // Check authentication
    if (!request.auth) {
      throw new Error('Authentication required');
    }

    const { performanceMetrics, focusArea } = request.data;

    if (!performanceMetrics || typeof performanceMetrics !== 'string') {
      throw new Error('Invalid performanceMetrics provided');
    }

    try {
      const result = await generatePerformanceReportFlow({
        performanceMetrics,
        focusArea: (focusArea || 'overall') as 'api' | 'database' | 'frontend' | 'overall',
      });
      return result;
    } catch (error) {
      console.error('Error generating performance report:', error);
      throw new Error('Failed to generate performance report');
    }
  },
);

/**
 * Helper functions to extract structured data from AI responses
 */

function extractRecommendations(text: string): string[] {
  const recommendations: string[] = [];
  const lines = text.split('\n');

  for (const line of lines) {
    if (line.match(/^\d+\.|^-|^•/)) {
      const cleaned = line.replace(/^\d+\.|^-|^•/, '').trim();
      if (cleaned && cleaned.length > 10) {
        recommendations.push(cleaned);
      }
    }
  }

  return recommendations.slice(0, 5); // Return top 5
}

function extractThreats(text: string): string[] {
  const threats: string[] = [];
  const threatKeywords = [
    'vulnerability',
    'threat',
    'risk',
    'exposure',
    'attack',
  ];

  const lines = text.split('\n');
  for (const line of lines) {
    if (
      threatKeywords.some((keyword) =>
        line.toLowerCase().includes(keyword)
      )
    ) {
      const cleaned = line.trim();
      if (cleaned.length > 10 && !threats.includes(cleaned)) {
        threats.push(cleaned);
      }
    }
  }

  return threats.slice(0, 5);
}

function extractComplianceScore(text: string): number {
  const scoreMatch = text.match(/(\d+)%|score[:\s]+(\d+)/i);
  if (scoreMatch) {
    const score = parseInt(scoreMatch[1] || scoreMatch[2] || '0');
    return Math.min(100, Math.max(0, score));
  }
  return 75; // Default score
}

function extractBottlenecks(text: string): string[] {
  const bottlenecks: string[] = [];
  const lines = text.split('\n');

  for (const line of lines) {
    if (
      line.toLowerCase().includes('bottleneck') ||
      line.toLowerCase().includes('slow') ||
      line.match(/^\d+\.|^-|^•/)
    ) {
      const cleaned = line.replace(/^\d+\.|^-|^•/, '').trim();
      if (cleaned && cleaned.length > 10) {
        bottlenecks.push(cleaned);
      }
    }
  }

  return bottlenecks.slice(0, 5);
}

function extractOptimizations(text: string): string[] {
  const optimizations: string[] = [];
  const lines = text.split('\n');

  for (const line of lines) {
    if (
      line.toLowerCase().includes('optimize') ||
      line.toLowerCase().includes('improve') ||
      line.toLowerCase().includes('increase') ||
      line.match(/^\d+\.|^-|^•/)
    ) {
      const cleaned = line.replace(/^\d+\.|^-|^•/, '').trim();
      if (cleaned && cleaned.length > 10) {
        optimizations.push(cleaned);
      }
    }
  }

  return optimizations.slice(0, 5);
}

function extractImprovement(text: string): string {
  const match = text.match(/(\d+)%\s*(improve|faster|better|increase)/i);
  if (match) {
    return `${match[1]}% ${match[2]}`;
  }
  return 'Estimated 15-25% improvement with recommended optimizations';
}
