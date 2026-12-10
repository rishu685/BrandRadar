export type AIPlatform = 'ChatGPT' | 'Gemini' | 'Perplexity' | 'Claude';

export type SearchVisibilityResponse = {
  jobId: string;
  runId: string;
  publicAccessToken: string;
  report: {
    status: 'PENDING' | 'COLLECTING' | 'ANALYZING' | 'COMPLETED' | 'FAILED';
    progress: number;
    currentStep: string;
  };
};

export type VisibilityReportResult = {
  overallScore: number;
  scoreLabel: 'Hidden' | 'Low' | 'Moderate' | 'Strong' | 'Dominant';
  summary: string;
  overview: {
    promptsChecked: number;
    brandMentions: number;
    websiteCitations: number;
    competitorsFound: number;
  };
  platformResults: Array<{
    platform: AIPlatform;
    score: number;
    promptsChecked: number;
    mentions: number;
    citations: number;
  }>;
  promptResults: Array<{
    prompt: string;
    platforms: AIPlatform[];
    status: 'Mentioned' | 'Opportunity';
    evidence: string;
  }>;
  competitors: Array<{
    name: string;
    domain?: string;
    mentions: number;
    score: number;
  }>;
  recommendations: string[];
};
