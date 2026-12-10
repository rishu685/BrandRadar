import type { ReportDetailResponse } from '@/types/reports';

type ReportRecord = ReportDetailResponse['report'];

export function formatReportAsMarkdown(report: ReportRecord): string {
  const lines: string[] = [
    `# BrandRadar Report: ${report.title}`,
    '',
    `- **Type:** ${report.type === 'visibility' ? 'AI Search Visibility' : 'AI Keyword Research'}`,
    `- **Provenance:** ${report.provenance}`,
    `- **Created:** ${report.createdAt}`,
    report.completedAt ? `- **Completed:** ${report.completedAt}` : '',
    '',
  ].filter(Boolean);

  if (report.type === 'visibility' && report.visibilityResult) {
    const v = report.visibilityResult;
    lines.push(
      `## Visibility Overview`,
      `- **Overall Score:** ${v.overallScore}/100 (${v.scoreLabel})`,
      `- **Prompts Checked:** ${v.overview.promptsChecked}`,
      `- **Brand Mentions:** ${v.overview.brandMentions}`,
      `- **Website Citations:** ${v.overview.websiteCitations}`,
      `- **Competitors Found:** ${v.overview.competitorsFound}`,
      '',
      `### Summary`,
      v.summary,
      '',
      `### Platform Breakdown`,
      ...v.platformResults.map(
        (p) =>
          `- **${p.platform}:** ${p.score}% (${p.mentions}/${p.promptsChecked} mentions, ${p.citations} citations)`,
      ),
      '',
      `### Prompt Results`,
      ...v.promptResults.map(
        (pr) =>
          `- **[${pr.status}]** ${pr.prompt}\n  - Platforms: ${pr.platforms.join(', ') || 'None'}\n  - Evidence: ${pr.evidence}`,
      ),
      '',
      `### Recommendations`,
      ...v.recommendations.map((rec, i) => `${i + 1}. ${rec}`),
    );
  } else if (report.type === 'keyword' && report.result) {
    const k = report.result;
    lines.push(
      `## Keyword Intelligence Overview`,
      `- **Overall Score:** ${k.overallScore}/100 (${k.scoreLabel})`,
      `- **Citations Analyzed:** ${k.overview.citationsAnalyzed}`,
      `- **Unique Domains:** ${k.overview.uniqueDomains}`,
      `- **Competitors Found:** ${k.overview.competitorsFound}`,
      '',
      `### Summary`,
      k.summary,
      '',
      `### Top Cited Domains`,
      ...k.topDomains.map(
        (d) => `- **${d.domain}** (${d.type}) — ${d.citations} citations (${d.share}%)`,
      ),
      '',
      `### Prompt Ideas`,
      ...k.promptIdeas.map(
        (p) => `- **[${p.opportunity}]** ${p.prompt} — ${p.evidence}`,
      ),
    );
  }

  return lines.join('\n');
}
