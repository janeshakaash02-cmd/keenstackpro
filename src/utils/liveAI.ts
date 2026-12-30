import {
  AcceleratorPackage,
  ComplianceRule,
  CustomGapItem,
  EpicName,
  IndustryDomain,
  LiveAIConfig,
  OOTBItem,
  PriorityLevel,
  RiskLevel,
  ServiceNowTarget,
  UATCategory,
  UATTestScript,
  UserStory
} from '../types';
import { countWords, safeLocalStorageGet, safeLocalStorageSet } from './safe';

const AI_CONFIG_KEY = 'd2u_accelerator_live_ai_config_v1';

export const DEFAULT_LIVE_AI_CONFIG: LiveAIConfig = {
  provider: 'openai',
  apiKey: '',
  model: 'gpt-4o-mini',
  baseUrl: 'https://api.openai.com/v1'
};

export function loadLiveAIConfig(): LiveAIConfig {
  const saved = safeLocalStorageGet<Partial<LiveAIConfig>>(AI_CONFIG_KEY, {});
  return {
    provider: saved.provider === 'gemini' ? 'gemini' : 'openai',
    apiKey: typeof saved.apiKey === 'string' ? saved.apiKey : '',
    model:
      typeof saved.model === 'string' && saved.model.trim()
        ? saved.model.trim()
        : saved.provider === 'gemini'
          ? 'gemini-2.0-flash'
          : 'gpt-4o-mini',
    baseUrl:
      typeof saved.baseUrl === 'string' && saved.baseUrl.trim()
        ? saved.baseUrl.trim()
        : 'https://api.openai.com/v1'
  };
}

export function saveLiveAIConfig(config: LiveAIConfig): boolean {
  return safeLocalStorageSet(AI_CONFIG_KEY, config);
}

const VALID_EPICS: EpicName[] = [
  'Intake & Triage',
  'Compliance & Routing',
  'Integration & Sync'
];
const VALID_PRIORITIES: PriorityLevel[] = ['High', 'Medium', 'Low'];
const VALID_RISKS: RiskLevel[] = ['High', 'Medium', 'Low'];
const VALID_UAT_CATEGORIES: UATCategory[] = [
  'Positive Happy Path Tests',
  'Negative & Edge Case Tests',
  'AI Low-Confidence Human Fallback Tests'
];

function asString(v: unknown, fallback = ''): string {
  return typeof v === 'string' && v.trim() ? v.trim() : fallback;
}

function asNumber(v: unknown, fallback = 3): number {
  return typeof v === 'number' && Number.isFinite(v) && v > 0 ? Math.round(v) : fallback;
}

function stripJsonFences(text: string): string {
  const trimmed = text.trim();
  const fenceMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenceMatch?.[1]) return fenceMatch[1].trim();
  const firstBrace = trimmed.indexOf('{');
  const lastBrace = trimmed.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    return trimmed.slice(firstBrace, lastBrace + 1);
  }
  return trimmed;
}

function validateAndNormalizePackage(
  raw: unknown,
  domain: IndustryDomain,
  target: ServiceNowTarget,
  transcript: string,
  policyText: string,
  providerLabel: string
): AcceleratorPackage {
  if (!raw || typeof raw !== 'object') {
    throw new Error('AI response was not a valid JSON object.');
  }
  const obj = raw as Record<string, unknown>;

  const rawStories = Array.isArray(obj.stories) ? obj.stories : [];
  if (rawStories.length === 0) {
    throw new Error('AI response did not include any user stories.');
  }

  const stories: UserStory[] = rawStories.slice(0, 18).map((item, idx) => {
    const s = (item && typeof item === 'object' ? item : {}) as Record<string, unknown>;
    const epicCandidate = asString(s.epic, 'Intake & Triage');
    const epic: EpicName = VALID_EPICS.includes(epicCandidate as EpicName)
      ? (epicCandidate as EpicName)
      : 'Intake & Triage';
    const prioCandidate = asString(s.priority, 'Medium');
    const priority: PriorityLevel = VALID_PRIORITIES.includes(prioCandidate as PriorityLevel)
      ? (prioCandidate as PriorityLevel)
      : 'Medium';
    const rawAC = Array.isArray(s.acceptanceCriteria) ? s.acceptanceCriteria : [];
    const acceptanceCriteria =
      rawAC.length > 0
        ? rawAC.slice(0, 5).map((ac) => {
            const c = (ac && typeof ac === 'object' ? ac : {}) as Record<string, unknown>;
            return {
              given: asString(c.given, 'the record is submitted with required inputs'),
              when: asString(c.when, 'the ServiceNow workflow processes the event'),
              then: asString(c.then, 'the expected state transition and audit entry are recorded')
            };
          })
        : [
            {
              given: 'the intake record is created',
              when: 'the automated Flow executes',
              then: 'fields populate and status updates accurately'
            }
          ];

    return {
      id: asString(s.id, `US-${101 + idx}`),
      epic,
      title: asString(s.title, `ServiceNow Capability ${idx + 1}`),
      role: asString(s.role, 'Process Coordinator'),
      action: asString(s.action, 'automate intake and routing in ServiceNow'),
      outcome: asString(s.outcome, 'cycle time and compliance risk are reduced'),
      priority,
      points: asNumber(s.points, 5),
      servicenowModule: asString(s.servicenowModule, target),
      acceptanceCriteria,
      tags: Array.isArray(s.tags)
        ? s.tags.filter((t): t is string => typeof t === 'string' && t.trim().length > 0).slice(0, 4)
        : [epic.split(' ')[0] ?? 'Core']
    };
  });

  const rawScope = (obj.scope && typeof obj.scope === 'object' ? obj.scope : {}) as Record<
    string,
    unknown
  >;
  const rawOotb = Array.isArray(rawScope.ootbItems) ? rawScope.ootbItems : [];
  const rawCustom = Array.isArray(rawScope.customItems) ? rawScope.customItems : [];

  const ootbItems: OOTBItem[] = rawOotb.slice(0, 12).map((item, idx) => {
    const o = (item && typeof item === 'object' ? item : {}) as Record<string, unknown>;
    const eff = asString(o.effort, 'Config Only');
    const effort: OOTBItem['effort'] =
      eff === 'Low Config' || eff === 'Guided Setup' ? eff : 'Config Only';
    return {
      id: asString(o.id, `OOTB-${String(idx + 1).padStart(2, '0')}`),
      requirement: asString(o.requirement, 'Standard platform workflow'),
      capability: asString(o.capability, 'OOTB ServiceNow capability'),
      storeApp: asString(o.storeApp, 'ServiceNow Store / Platform'),
      effort,
      notes: asString(o.notes, 'Zero upgrade debt standard configuration.')
    };
  });

  const customItems: CustomGapItem[] = rawCustom.slice(0, 10).map((item, idx) => {
    const g = (item && typeof item === 'object' ? item : {}) as Record<string, unknown>;
    const riskRaw = asString(g.upgradeDebtRisk, 'Medium');
    const upgradeDebtRisk: RiskLevel = VALID_RISKS.includes(riskRaw as RiskLevel)
      ? (riskRaw as RiskLevel)
      : 'Medium';
    return {
      id: asString(g.id, `GAP-${String(idx + 1).padStart(2, '0')}`),
      requirement: asString(g.requirement, 'Custom integration requirement'),
      gapSummary: asString(g.gapSummary, 'Requires custom Flow Designer or IntegrationHub work.'),
      buildApproach: asString(g.buildApproach, 'Scoped App + Flow Designer subflow'),
      upgradeDebtRisk,
      mitigation: asString(g.mitigation, 'Isolate inside scoped application with automated tests.'),
      estimatedSprints: asString(g.estimatedSprints, '1 Sprint')
    };
  });

  if (ootbItems.length === 0 && customItems.length === 0) {
    throw new Error('AI response did not include scope gap analysis items.');
  }

  const totalScope = ootbItems.length + customItems.length;
  const ootbPercentage = Math.round((ootbItems.length / totalScope) * 100);

  const rawCompliance = Array.isArray(obj.compliance) ? obj.compliance : [];
  const compliance: ComplianceRule[] = rawCompliance.slice(0, 12).map((item, idx) => {
    const c = (item && typeof item === 'object' ? item : {}) as Record<string, unknown>;
    const riskRaw = asString(c.riskLevel, 'Medium');
    const riskLevel: RiskLevel = VALID_RISKS.includes(riskRaw as RiskLevel)
      ? (riskRaw as RiskLevel)
      : 'Medium';
    const statusRaw = asString(c.status, 'Needs Review');
    const status: ComplianceRule['status'] =
      statusRaw === 'Enforced' ? 'Enforced' : 'Needs Review';
    return {
      id: asString(c.id, `CMP-${String(idx + 1).padStart(2, '0')}`),
      source: asString(c.source, 'Enterprise Policy'),
      citation: asString(c.citation, 'Relevant governance clause'),
      riskLevel,
      control: asString(c.control, 'Enforce platform-level control and audit trail'),
      servicenowMechanism: asString(c.servicenowMechanism, 'ACL / Flow Designer'),
      status
    };
  });

  const rawUat = Array.isArray(obj.uat) ? obj.uat : [];
  const uat: UATTestScript[] = rawUat.slice(0, 15).map((item, idx) => {
    const u = (item && typeof item === 'object' ? item : {}) as Record<string, unknown>;
    const catRaw = asString(u.category, 'Positive Happy Path Tests');
    const category: UATCategory = VALID_UAT_CATEGORIES.includes(catRaw as UATCategory)
      ? (catRaw as UATCategory)
      : 'Positive Happy Path Tests';
    const rawSteps = Array.isArray(u.steps) ? u.steps : [];
    const steps = rawSteps
      .filter((st): st is string => typeof st === 'string' && st.trim().length > 0)
      .slice(0, 8);
    return {
      id: asString(u.id, `UAT-${String(idx + 1).padStart(2, '0')}`),
      category,
      title: asString(u.title, `UAT Test Scenario ${idx + 1}`),
      preconditions: asString(u.preconditions, 'Test environment seeded with representative sample data.'),
      steps: steps.length > 0 ? steps : ['Execute the workflow scenario', 'Verify outcome and audit log'],
      expectedResult: asString(u.expectedResult, 'Workflow completes cleanly with expected state and logs.'),
      result: 'Pending',
      linkedStoryId: typeof u.linkedStoryId === 'string' ? u.linkedStoryId : undefined
    };
  });

  const meta = (obj.metadata && typeof obj.metadata === 'object' ? obj.metadata : {}) as Record<
    string,
    unknown
  >;

  return {
    metadata: {
      generatedAt: new Date().toISOString(),
      domain,
      target,
      engineUsed: 'live',
      providerLabel,
      transcriptWordCount: countWords(transcript),
      policyWordCount: countWords(policyText),
      extractedSignals: Array.isArray(meta.extractedSignals)
        ? meta.extractedSignals.filter((x): x is string => typeof x === 'string').slice(0, 10)
        : ['Live AI Analysis'],
      stakeholders: Array.isArray(meta.stakeholders)
        ? meta.stakeholders
            .filter((x): x is { role: string; painPoint: string } => {
              if (!x || typeof x !== 'object') return false;
              const rec = x as Record<string, unknown>;
              return typeof rec.role === 'string' && typeof rec.painPoint === 'string';
            })
            .slice(0, 5)
        : [],
      summary: asString(meta.summary, `Live AI Plan-to-Build package generated for ${target}.`)
    },
    stories,
    scope: {
      ootbItems,
      customItems,
      ootbPercentage,
      customPercentage: 100 - ootbPercentage
    },
    compliance,
    uat
  };
}

function buildPrompt(
  domain: IndustryDomain,
  target: ServiceNowTarget,
  transcript: string,
  policyText: string
): string {
  return `You are a Principal ServiceNow Solutions Architect at KeenStack.
Analyze the following Discovery Transcript and Compliance/SOP Policy for domain "${domain}" targeting "${target}".

Return ONLY a strict valid JSON object (no markdown commentary) with this exact schema:
{
  "metadata": {
    "summary": "2-sentence executive summary",
    "extractedSignals": ["signal 1", "signal 2"],
    "stakeholders": [{"role": "Name - Role", "painPoint": "Concise pain point"}]
  },
  "stories": [
    {
      "id": "US-101",
      "epic": "Intake & Triage" | "Compliance & Routing" | "Integration & Sync",
      "title": "Short title",
      "role": "User role",
      "action": "what they want to do",
      "outcome": "business outcome",
      "priority": "High" | "Medium" | "Low",
      "points": 5,
      "servicenowModule": "Module name",
      "tags": ["Tag1", "Tag2"],
      "acceptanceCriteria": [{"given": "...", "when": "...", "then": "..."}]
    }
  ],
  "scope": {
    "ootbItems": [
      {"id": "OOTB-01", "requirement": "...", "capability": "...", "storeApp": "...", "effort": "Config Only" | "Low Config" | "Guided Setup", "notes": "..."}
    ],
    "customItems": [
      {"id": "GAP-01", "requirement": "...", "gapSummary": "...", "buildApproach": "...", "upgradeDebtRisk": "Low" | "Medium" | "High", "mitigation": "...", "estimatedSprints": "1 Sprint"}
    ]
  },
  "compliance": [
    {"id": "CMP-01", "source": "...", "citation": "...", "riskLevel": "High" | "Medium" | "Low", "control": "...", "servicenowMechanism": "...", "status": "Enforced" | "Needs Review"}
  ],
  "uat": [
    {"id": "UAT-POS-01", "category": "Positive Happy Path Tests" | "Negative & Edge Case Tests" | "AI Low-Confidence Human Fallback Tests", "title": "...", "preconditions": "...", "steps": ["..."], "expectedResult": "...", "linkedStoryId": "US-101"}
  ]
}

Generate 7-9 realistic User Stories spanning all 3 epics, 4-6 OOTB items, 2-3 Custom Gap items, 4-5 Compliance Rules, and 6-7 UAT Tests covering all 3 UAT categories (especially AI low-confidence fallback).

--- DISCOVERY TRANSCRIPT ---
${transcript.slice(0, 12000)}

--- COMPLIANCE / POLICY TEXT ---
${policyText.slice(0, 8000)}`;
}

export async function generateWithLiveAI(params: {
  config: LiveAIConfig;
  domain: IndustryDomain;
  target: ServiceNowTarget;
  transcript: string;
  policyText: string;
  timeoutMs?: number;
}): Promise<AcceleratorPackage> {
  const { config, domain, target, transcript, policyText, timeoutMs = 22000 } = params;

  const apiKey = config.apiKey.trim();
  if (!apiKey) {
    throw new Error('No API key configured for Live AI mode.');
  }

  const prompt = buildPrompt(domain, target, transcript, policyText);
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);

  try {
    let rawText = '';
    let providerLabel = '';

    if (config.provider === 'gemini') {
      const model = config.model.trim() || 'gemini-2.0-flash';
      providerLabel = `Gemini (${model})`;
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          contents: [{ role: 'user', parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: 0.25,
            responseMimeType: 'application/json'
          }
        })
      });

      if (!res.ok) {
        const errBody = await res.text().catch(() => '');
        throw new Error(`Gemini API returned HTTP ${res.status}${errBody ? `: ${errBody.slice(0, 120)}` : ''}`);
      }
      const data = (await res.json()) as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      };
      rawText = data.candidates?.[0]?.content?.parts?.[0]?.text ?? '';
    } else {
      const model = config.model.trim() || 'gpt-4o-mini';
      const baseUrl = (config.baseUrl.trim() || 'https://api.openai.com/v1').replace(/\/+$/, '');
      providerLabel = `OpenAI-Compatible (${model})`;
      const res = await fetch(`${baseUrl}/chat/completions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`
        },
        signal: controller.signal,
        body: JSON.stringify({
          model,
          temperature: 0.25,
          response_format: { type: 'json_object' },
          messages: [
            {
              role: 'system',
              content:
                'You are a ServiceNow Solutions Architect. Output ONLY valid JSON matching the requested schema.'
            },
            { role: 'user', content: prompt }
          ]
        })
      });

      if (!res.ok) {
        const errBody = await res.text().catch(() => '');
        throw new Error(`API returned HTTP ${res.status}${errBody ? `: ${errBody.slice(0, 120)}` : ''}`);
      }
      const data = (await res.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
      };
      rawText = data.choices?.[0]?.message?.content ?? '';
    }

    if (!rawText) {
      throw new Error('Live AI returned an empty response payload.');
    }

    const cleaned = stripJsonFences(rawText);
    let parsed: unknown;
    try {
      parsed = JSON.parse(cleaned);
    } catch {
      throw new Error('Live AI response could not be parsed as valid JSON.');
    }

    return validateAndNormalizePackage(parsed, domain, target, transcript, policyText, providerLabel);
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      throw new Error('Live AI request timed out.');
    }
    throw err instanceof Error ? err : new Error('Unexpected Live AI request error.');
  } finally {
    window.clearTimeout(timer);
  }
}
