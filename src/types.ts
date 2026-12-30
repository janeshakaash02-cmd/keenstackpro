export type IndustryDomain =
  | 'Healthcare & Life Sciences (HCLS)'
  | 'Public Sector / Government (PSDS)'
  | 'Enterprise IT (ITSM/ITOM)';

export type ServiceNowTarget =
  | 'CSM / HCLS-SM'
  | 'Public Sector Digital Services'
  | 'ITSM + SPM Demand';

export type EngineMode = 'demo' | 'live';

export type EpicName =
  | 'Intake & Triage'
  | 'Compliance & Routing'
  | 'Integration & Sync';

export type PriorityLevel = 'High' | 'Medium' | 'Low';

export type RiskLevel = 'High' | 'Medium' | 'Low';

export type ComplianceStatus = 'Enforced' | 'Needs Review';

export type UATCategory =
  | 'Positive Happy Path Tests'
  | 'Negative & Edge Case Tests'
  | 'AI Low-Confidence Human Fallback Tests';

export type UATResult = 'Pass' | 'Fail' | 'Pending';

export type WorkspaceTab = 'stories' | 'scope' | 'compliance' | 'uat';

export type MobileNavTab = 'inputs' | 'stories' | 'scope' | 'uat';

export type LiveAIProvider = 'openai' | 'gemini';

export interface GherkinCriterion {
  given: string;
  when: string;
  then: string;
}

export interface UserStory {
  id: string;
  epic: EpicName;
  title: string;
  role: string;
  action: string;
  outcome: string;
  priority: PriorityLevel;
  points: number;
  servicenowModule: string;
  acceptanceCriteria: GherkinCriterion[];
  tags: string[];
}

export interface OOTBItem {
  id: string;
  requirement: string;
  capability: string;
  storeApp: string;
  effort: 'Config Only' | 'Low Config' | 'Guided Setup';
  notes: string;
}

export interface CustomGapItem {
  id: string;
  requirement: string;
  gapSummary: string;
  buildApproach: string;
  upgradeDebtRisk: RiskLevel;
  mitigation: string;
  estimatedSprints: string;
}

export interface ScopeGapAnalysis {
  ootbItems: OOTBItem[];
  customItems: CustomGapItem[];
  ootbPercentage: number;
  customPercentage: number;
}

export interface ComplianceRule {
  id: string;
  source: string;
  citation: string;
  riskLevel: RiskLevel;
  control: string;
  servicenowMechanism: string;
  status: ComplianceStatus;
}

export interface UATTestScript {
  id: string;
  category: UATCategory;
  title: string;
  preconditions: string;
  steps: string[];
  expectedResult: string;
  result: UATResult;
  linkedStoryId?: string;
}

export interface StakeholderInsight {
  role: string;
  painPoint: string;
}

export interface GenerationMetadata {
  generatedAt: string;
  domain: IndustryDomain;
  target: ServiceNowTarget;
  engineUsed: 'demo' | 'live';
  providerLabel?: string;
  transcriptWordCount: number;
  policyWordCount: number;
  extractedSignals: string[];
  stakeholders: StakeholderInsight[];
  summary: string;
}

export interface AcceleratorPackage {
  metadata: GenerationMetadata;
  stories: UserStory[];
  scope: ScopeGapAnalysis;
  compliance: ComplianceRule[];
  uat: UATTestScript[];
}

export interface LiveAIConfig {
  provider: LiveAIProvider;
  apiKey: string;
  model: string;
  baseUrl: string;
}

export interface ToastMessage {
  id: string;
  type: 'success' | 'warning' | 'error' | 'info';
  title: string;
  description?: string;
}

export interface PersistedAppState {
  domain: IndustryDomain;
  target: ServiceNowTarget;
  transcript: string;
  transcriptFileName: string | null;
  policyText: string;
  policyFileName: string | null;
  mode: EngineMode;
  activeTab: WorkspaceTab;
  result: AcceleratorPackage | null;
  lastSavedAt: string | null;
}

export const INDUSTRY_DOMAINS: IndustryDomain[] = [
  'Healthcare & Life Sciences (HCLS)',
  'Public Sector / Government (PSDS)',
  'Enterprise IT (ITSM/ITOM)'
];

export const SERVICENOW_TARGETS: ServiceNowTarget[] = [
  'CSM / HCLS-SM',
  'Public Sector Digital Services',
  'ITSM + SPM Demand'
];

export const EPICS: EpicName[] = [
  'Intake & Triage',
  'Compliance & Routing',
  'Integration & Sync'
];

export const UAT_CATEGORIES: UATCategory[] = [
  'Positive Happy Path Tests',
  'Negative & Edge Case Tests',
  'AI Low-Confidence Human Fallback Tests'
];
