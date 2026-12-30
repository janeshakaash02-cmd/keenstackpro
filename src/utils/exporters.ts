import { AcceleratorPackage, UserStory } from '../types';
import { escapeCsvCell, formatFullDateTime } from './safe';

export function formatSingleStoryMarkdown(story: UserStory): string {
  const acLines = story.acceptanceCriteria
    .map(
      (ac, i) =>
        `  ${i + 1}. **Given** ${ac.given}, **When** ${ac.when}, **Then** ${ac.then}.`
    )
    .join('\n');

  return [
    `### ${story.id}: ${story.title}`,
    `- **Epic:** ${story.epic} | **Priority:** ${story.priority} | **Story Points:** ${story.points} | **Module:** ${story.servicenowModule}`,
    `- **User Story:** As a **${story.role}**, I want to **${story.action}**, so that **${story.outcome}**.`,
    `- **Acceptance Criteria (Gherkin):**`,
    acLines
  ].join('\n');
}

export function buildFullPackageMarkdown(pkg: AcceleratorPackage): string {
  const totalPoints = pkg.stories.reduce((sum, s) => sum + s.points, 0);
  const highRiskCount = pkg.compliance.filter((c) => c.riskLevel === 'High').length;
  const passedUat = pkg.uat.filter((u) => u.result === 'Pass').length;
  const failedUat = pkg.uat.filter((u) => u.result === 'Fail').length;
  const readiness =
    pkg.uat.length > 0 ? Math.round((passedUat / pkg.uat.length) * 100) : 0;

  const lines: string[] = [
    `# KeenStack Discovery-to-UAT Plan-to-Build Package`,
    ``,
    `- **Domain:** ${pkg.metadata.domain}`,
    `- **ServiceNow Target:** ${pkg.metadata.target}`,
    `- **Generated:** ${formatFullDateTime(pkg.metadata.generatedAt)}`,
    `- **Engine:** ${pkg.metadata.providerLabel ?? pkg.metadata.engineUsed}`,
    `- **Executive Summary:** ${pkg.metadata.summary}`,
    ``,
    `## Executive KPI Snapshot`,
    `| Metric | Value |`,
    `| --- | --- |`,
    `| Total User Stories | ${pkg.stories.length} (${totalPoints} Story Points) |`,
    `| OOTB vs. Custom Coverage | ${pkg.scope.ootbPercentage}% OOTB / ${pkg.scope.customPercentage}% Custom |`,
    `| High-Risk Compliance Flags | ${highRiskCount} of ${pkg.compliance.length} rules |`,
    `| UAT Readiness | ${readiness}% (${passedUat} Pass / ${failedUat} Fail / ${pkg.uat.length - passedUat - failedUat} Pending) |`,
    ``,
    `---`,
    ``,
    `## 1. ServiceNow User Stories (SPM Demand Ready)`,
    ``
  ];

  pkg.stories.forEach((story) => {
    lines.push(formatSingleStoryMarkdown(story));
    lines.push('');
  });

  lines.push(`---`, ``, `## 2. OOTB vs. Custom Scope Gap Analysis`, ``);
  lines.push(`### Covered by OOTB / Store App (${pkg.scope.ootbPercentage}%)`);
  pkg.scope.ootbItems.forEach((item) => {
    lines.push(
      `- **${item.id}** — ${item.requirement} _(${item.storeApp}, ${item.effort})_: ${item.capability}. ${item.notes}`
    );
  });
  lines.push(``, `### Requires Custom Flow Designer / Integration (${pkg.scope.customPercentage}%)`);
  pkg.scope.customItems.forEach((gap) => {
    lines.push(
      `- **${gap.id}** [${gap.upgradeDebtRisk} Upgrade Debt | ${gap.estimatedSprints}] — ${gap.requirement}: ${gap.buildApproach} _Mitigation:_ ${gap.mitigation}`
    );
  });

  lines.push(``, `---`, ``, `## 3. Compliance & AI Governance Matrix`, ``);
  lines.push(`| Rule ID | Policy Source & Citation | Risk | Required ServiceNow Control | Status |`);
  lines.push(`| --- | --- | --- | --- | --- |`);
  pkg.compliance.forEach((rule) => {
    const clean = (s: string) => s.replace(/\|/g, '\\|').replace(/\n/g, ' ');
    lines.push(
      `| ${clean(rule.id)} | ${clean(rule.source)} — ${clean(rule.citation)} | ${clean(rule.riskLevel)} | ${clean(rule.control)} (${clean(rule.servicenowMechanism)}) | ${clean(rule.status)} |`
    );
  });

  lines.push(``, `---`, ``, `## 4. Interactive UAT Test Script Pack`, ``);
  pkg.uat.forEach((test) => {
    lines.push(`### ${test.id} — ${test.title} \`[${test.result}]\``);
    lines.push(`- **Category:** ${test.category}`);
    lines.push(`- **Preconditions:** ${test.preconditions}`);
    lines.push(`- **Steps:**`);
    test.steps.forEach((step, idx) => lines.push(`  ${idx + 1}. ${step}`));
    lines.push(`- **Expected Result:** ${test.expectedResult}`);
    lines.push('');
  });

  return lines.join('\n');
}

export function buildUserStoriesCSV(pkg: AcceleratorPackage): string {
  const headers = [
    'Story ID',
    'Epic',
    'Title',
    'User Story',
    'Role',
    'Action',
    'Business Outcome',
    'Priority',
    'Story Points',
    'ServiceNow Module',
    'Acceptance Criteria (Gherkin)',
    'Tags'
  ];

  const rows = pkg.stories.map((s) => {
    const fullStory = `As a ${s.role}, I want to ${s.action}, so that ${s.outcome}.`;
    const ac = s.acceptanceCriteria
      .map(
        (c, i) =>
          `${i + 1}. Given ${c.given}; When ${c.when}; Then ${c.then}.`
      )
      .join('\n');
    return [
      s.id,
      s.epic,
      s.title,
      fullStory,
      s.role,
      s.action,
      s.outcome,
      s.priority,
      s.points,
      s.servicenowModule,
      ac,
      s.tags.join('; ')
    ]
      .map(escapeCsvCell)
      .join(',');
  });

  return [headers.map(escapeCsvCell).join(','), ...rows].join('\r\n');
}

export function buildUATScriptsCSV(pkg: AcceleratorPackage): string {
  const headers = [
    'Test ID',
    'Category',
    'Title',
    'Linked Story ID',
    'Status',
    'Preconditions',
    'Steps',
    'Expected Result'
  ];

  const rows = pkg.uat.map((t) => {
    const stepsText = t.steps.map((step, i) => `${i + 1}. ${step}`).join('\n');
    return [
      t.id,
      t.category,
      t.title,
      t.linkedStoryId ?? '',
      t.result,
      t.preconditions,
      stepsText,
      t.expectedResult
    ]
      .map(escapeCsvCell)
      .join(',');
  });

  return [headers.map(escapeCsvCell).join(','), ...rows].join('\r\n');
}
