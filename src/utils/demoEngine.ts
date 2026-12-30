import {
  AcceleratorPackage,
  ComplianceRule,
  CustomGapItem,
  IndustryDomain,
  OOTBItem,
  ServiceNowTarget,
  StakeholderInsight,
  UATTestScript,
  UserStory
} from '../types';
import { countWords } from './safe';

interface ExtractedSignals {
  hasFaxOrPdf: boolean;
  hasEhrSync: boolean;
  hasPriorAuth: boolean;
  hasSlaEscalation: boolean;
  hasHipaaOrPii: boolean;
  hasAuditTrail: boolean;
  hasAiFallback: boolean;
  hasDuplicateRisk: boolean;
  hasLegacyIntegration: boolean;
  hasAccessibility: boolean;
  hasSoxOrCab: boolean;
  slaLabel: string;
  signalTags: string[];
  stakeholders: StakeholderInsight[];
}

function extractSignals(transcript: string, policyText: string, domain: IndustryDomain): ExtractedSignals {
  const combined = `${transcript}\n${policyText}`.toLowerCase();

  const hasFaxOrPdf = /\b(fax|pdf|scan|ocr|handwritten|paper|email box|outlook|attachment)\b/.test(combined);
  const hasEhrSync = /\b(epic|cerner|ehr|fhir|hl7|patient shell|interoperability)\b/.test(combined);
  const hasPriorAuth = /\b(prior[\s-]?auth|payer|insurance|policy id|member id|icd-10|authorization)\b/.test(combined);
  const hasSlaEscalation = /\b(sla|48[\s-]?hour|24[\s-]?hour|36[\s-]?hour|30[\s-]?min|business day|escalation|breach|deadline|statutory)\b/.test(combined);
  const hasHipaaOrPii = /\b(hipaa|phi|ephi|pii|minimum necessary|redaction|rbac|privacy|confidential)\b/.test(combined);
  const hasAuditTrail = /\b(audit|log|timestamp|retention|immutable|tamper|traceable|sox)\b/.test(combined);
  const hasAiFallback = /\b(confidence|low[\s-]?confidence|human[\s-]?in[\s-]?the[\s-]?loop|blurry|illegible|ambiguous|dob|review queue|exception)\b/.test(combined);
  const hasDuplicateRisk = /\b(dual[\s-]?entry|duplicate|orphaned|re-type|manually copy|copy case)\b/.test(combined);
  const hasLegacyIntegration = /\b(mainframe|sftp|xml|gis|webhook|datadog|azure monitor|api|legacy|spreadsheet)\b/.test(combined);
  const hasAccessibility = /\b(wcag|508|accessibility|screen[\s-]?reader|keyboard)\b/.test(combined);
  const hasSoxOrCab = /\b(sox|soc\s?2|cab|segregation of duties|emergency change)\b/.test(combined);

  // Extract SLA string if present
  let slaLabel = '48-hour SLA';
  if (/30[\s-]?min/i.test(combined)) slaLabel = '30-minute SLA';
  else if (/5[\s-]?business[\s-]?day/i.test(combined)) slaLabel = '5-business-day SLA';
  else if (/24[\s-]?hour/i.test(combined)) slaLabel = '24h target / 48h SLA';
  else if (/48[\s-]?hour/i.test(combined)) slaLabel = '48-hour SLA';

  const signalTags: string[] = [];
  if (hasFaxOrPdf) signalTags.push('Unstructured Fax / PDF Intake');
  if (hasPriorAuth) signalTags.push('Prior-Auth & Payer Validation');
  if (hasEhrSync) signalTags.push('EHR / FHIR R4 Sync');
  if (hasLegacyIntegration) signalTags.push('Legacy System Integration');
  if (hasSlaEscalation) signalTags.push(slaLabel);
  if (hasHipaaOrPii) signalTags.push('PHI / PII Access Governance');
  if (hasAuditTrail) signalTags.push('Immutable Audit Logging');
  if (hasAiFallback) signalTags.push('AI Confidence Gate (0.85)');
  if (hasDuplicateRisk) signalTags.push('Duplicate / Dual-Entry Risk');
  if (hasAccessibility) signalTags.push('WCAG 2.1 AA Compliance');
  if (hasSoxOrCab) signalTags.push('SOX / CAB Controls');

  if (signalTags.length === 0) {
    signalTags.push('Structured Case Intake', 'Role-Based Routing', 'Audit & SLA Tracking');
  }

  // Extract stakeholders from common "Name (Role)" pattern in transcripts
  const stakeholders: StakeholderInsight[] = [];
  const attendeeRegex = /([A-Z][a-zA-Z.'-]+\s+[A-Z][a-zA-Z.'-]+)\s*\(([^)]{3,48})\)/g;
  let match: RegExpExecArray | null = attendeeRegex.exec(transcript);
  while (match !== null && stakeholders.length < 4) {
    const person = match[1]?.trim() ?? '';
    const role = match[2]?.trim() ?? '';
    if (person && role) {
      stakeholders.push({
        role: `${person} — ${role}`,
        painPoint: inferPainPoint(role, domain)
      });
    }
    match = attendeeRegex.exec(transcript);
  }

  if (stakeholders.length === 0) {
    if (domain === 'Healthcare & Life Sciences (HCLS)') {
      stakeholders.push(
        { role: 'Referral Coordinator', painPoint: 'Manual re-keying of faxed packets and missing prior-auth IDs' },
        { role: 'Clinical Director', painPoint: 'Urgent SLA breaches and ambiguous AI routing without human review' },
        { role: 'Health IT Integration Lead', painPoint: 'Duplicate EHR shells and unverified FHIR/HL7 synchronization' }
      );
    } else if (domain === 'Public Sector / Government (PSDS)') {
      stakeholders.push(
        { role: 'Deputy Clerk', painPoint: 'Disconnected walk-in, email, and PDF intake channels' },
        { role: 'Records Officer', painPoint: 'Statutory FOIA deadlines and PII redaction compliance' },
        { role: 'GIS & Legacy Systems Lead', painPoint: 'Batch SFTP sync with legacy permitting mainframe' }
      );
    } else {
      stakeholders.push(
        { role: 'VP Service Operations', painPoint: 'High ticket misrouting and P2 SLA acknowledgement breaches' },
        { role: 'SRE Manager', painPoint: 'Unenriched monitoring alerts lacking CMDB CI correlation' },
        { role: 'Compliance Officer', painPoint: 'Emergency changes lacking CAB approval and SOX audit trails' }
      );
    }
  }

  return {
    hasFaxOrPdf,
    hasEhrSync,
    hasPriorAuth,
    hasSlaEscalation,
    hasHipaaOrPii,
    hasAuditTrail,
    hasAiFallback,
    hasDuplicateRisk,
    hasLegacyIntegration,
    hasAccessibility,
    hasSoxOrCab,
    slaLabel,
    signalTags,
    stakeholders
  };
}

function inferPainPoint(role: string, domain: IndustryDomain): string {
  const lower = role.toLowerCase();
  if (lower.includes('referral') || lower.includes('coordinator')) {
    return 'High-volume fax/PDF intake requiring manual field extraction and triage';
  }
  if (lower.includes('revenue') || lower.includes('billing') || lower.includes('auth')) {
    return 'Missing prior-auth IDs and expired payer details stalling scheduling';
  }
  if (lower.includes('integration') || lower.includes('it ') || lower.includes('gis') || lower.includes('sre')) {
    return 'Cross-system synchronization, payload correlation, and avoiding duplicate records';
  }
  if (lower.includes('director') || lower.includes('vp') || lower.includes('manager')) {
    return 'SLA visibility, automated escalations, and safe human-in-the-loop controls';
  }
  if (lower.includes('sox') || lower.includes('compliance') || lower.includes('clerk')) {
    return 'Regulatory audit trails, access segregation, and statutory timelines';
  }
  if (domain === 'Healthcare & Life Sciences (HCLS)') {
    return 'Streamlining patient referral turnaround with HIPAA-safe automation';
  }
  return 'Eliminating manual handoffs while maintaining full audit readiness';
}

function buildHCLSPackage(signals: ExtractedSignals, target: ServiceNowTarget): {
  stories: UserStory[];
  ootbItems: OOTBItem[];
  customItems: CustomGapItem[];
  compliance: ComplianceRule[];
  uat: UATTestScript[];
  summary: string;
} {
  const stories: UserStory[] = [
    {
      id: 'US-101',
      epic: 'Intake & Triage',
      title: 'Omnichannel Fax & PDF Referral Ingestion',
      role: 'Referral Coordinator',
      action: 'automatically ingest incoming faxed PDF packets and shared inbox referrals into ServiceNow HCLS Referral Cases with Document Intelligence extraction',
      outcome: 'coordinators eliminate manual re-keying and start triage within minutes of receipt',
      priority: 'High',
      points: 8,
      servicenowModule: target === 'CSM / HCLS-SM' ? 'Healthcare & Life Sciences Service Management + DocIntel' : `${target} + DocIntel`,
      tags: ['DocIntel', 'OCR', 'Intake'],
      acceptanceCriteria: [
        {
          given: 'a multi-page PDF referral arrives via the connected eFax/email inbound flow',
          when: 'ServiceNow processes the attachment through Document Intelligence',
          then: 'a structured Referral Case is created with extracted Patient Name, DOB, Referring Provider, ICD-10 code, and Payer ID attached to the source PDF'
        },
        {
          given: 'an attachment exceeds 20 pages or is password-protected',
          when: 'automated ingestion evaluates the file',
          then: 'the case is still logged with an "Intake Processing Exception" work note and routed to the Intake Triage queue without dropping the referral'
        }
      ]
    },
    {
      id: 'US-102',
      epic: 'Intake & Triage',
      title: 'Automated Prior-Authorization & Completeness Gate',
      role: 'Revenue Cycle Specialist',
      action: 'automatically validate presence and format of insurance Member ID, Policy expiration, and Prior Authorization ID at intake',
      outcome: 'incomplete commercial payer referrals are caught in minutes rather than 36 hours later at scheduling',
      priority: 'High',
      points: 5,
      servicenowModule: 'Flow Designer + Decision Tables',
      tags: ['Prior-Auth', 'CMS-0057-F', 'Validation'],
      acceptanceCriteria: [
        {
          given: 'a commercial payer referral is submitted without a Prior Authorization ID',
          when: 'the Intake Completeness Decision Table evaluates the record',
          then: 'the case state transitions to "Awaiting Info — Prior Auth Missing" and generates a masked missing-information task for the referring clinic'
        },
        {
          given: 'the policy expiration date is earlier than the current date',
          when: 'intake validation executes',
          then: 'an inline banner flags "Expired Coverage Detected" and blocks scheduling handoff until verified'
        }
      ]
    },
    {
      id: 'US-103',
      epic: 'Intake & Triage',
      title: 'Confidence-Gated Human-in-the-Loop Exception Queue',
      role: 'Lead Referral Coordinator',
      action: 'route any AI/OCR extraction scoring below 0.85 confidence on DOB, Member ID, Prior-Auth, or ICD-10 to a prioritized Human Review Queue with side-by-side PDF highlighting',
      outcome: 'blurry scans or ambiguous payer codes never get silently committed to the EHR or wrong specialty clinic',
      priority: 'High',
      points: 5,
      servicenowModule: 'CSM Configurable Workspace + AI Confidence Gate',
      tags: ['AI Governance', 'HITL', 'Quality'],
      acceptanceCriteria: [
        {
          given: 'a faxed referral returns a confidence score of 0.72 on Patient DOB',
          when: 'the post-extraction Flow evaluates the confidence threshold (0.85)',
          then: 'automated EHR write-back is blocked and the task enters the "Human Exception Review" queue with confidence badge and highlighted source snippet'
        },
        {
          given: 'a reviewer corrects and confirms the flagged field',
          when: 'the reviewer clicks "Approve & Release to Triage"',
          then: 'the reviewer ID, timestamp, original AI value, and corrected value are written to the immutable audit log'
        }
      ]
    },
    {
      id: 'US-104',
      epic: 'Compliance & Routing',
      title: 'Specialty Urgency Routing & 48-Hour SLA Escalation Engine',
      role: 'Outpatient Care Director',
      action: 'route STAT oncology and cardiology referrals using deterministic SLA timers (24h target, 36h breach warning, 48h statutory limit) with automated escalation to the on-call nurse navigator',
      outcome: 'urgent referrals never miss SLA targets and ad-hoc escalation emails are retired',
      priority: 'High',
      points: 5,
      servicenowModule: 'SLA Engine + Assignment Workbench',
      tags: ['SLA', 'CMS-0057-F', 'Escalation'],
      acceptanceCriteria: [
        {
          given: 'an oncology referral is flagged Urgent / STAT',
          when: 'it passes the intake gate',
          then: 'a 24-hour internal target SLA and 48-hour hard SLA attach automatically and assign the case to the Oncology Navigation group'
        },
        {
          given: 'an active urgent referral reaches 75% (36 hours) of its 48-hour SLA without scheduling confirmation',
          when: 'the SLA warning trigger fires',
          then: 'a PHI-masked escalation alert notifies the on-call nurse navigator and records a timeline event'
        }
      ]
    },
    {
      id: 'US-105',
      epic: 'Compliance & Routing',
      title: 'HIPAA Minimum-Necessary RBAC & Masked Notifications',
      role: 'Privacy & Compliance Officer',
      action: 'enforce field-level ACLs separating scheduling demographics from clinical diagnostic attachments and strip raw PHI from outbound emails',
      outcome: 'staff only view the minimum PHI required for their job function and outbound alerts remain HIPAA-compliant',
      priority: 'High',
      points: 5,
      servicenowModule: 'ServiceNow ACLs + Notification Mail Scripts',
      tags: ['HIPAA', 'RBAC', 'Security'],
      acceptanceCriteria: [
        {
          given: 'a user holds only the "Referral Scheduler" role',
          when: 'they open a Referral Case in Configurable Workspace',
          then: 'demographic and prior-auth fields are visible while clinical pathology notes and raw SSN remain masked or hidden'
        },
        {
          given: 'the platform dispatches an SLA escalation email or digest',
          when: 'the notification mail script renders the subject and body',
          then: 'only the Case Number, urgency tier, and deep link appear—zero patient names, DOBs, or clinical notes are emitted'
        }
      ]
    },
    {
      id: 'US-106',
      epic: 'Compliance & Routing',
      title: 'Immutable 6-Year Referral & AI Extraction Audit Trail',
      role: 'Internal Auditor',
      action: 'capture an immutable audit history of every referral status transition, PHI access event, payer decision code, and AI confidence score',
      outcome: 'CMS-0057-F and HIPAA Security Rule audits can be satisfied on demand with zero manual spreadsheet assembly',
      priority: 'Medium',
      points: 3,
      servicenowModule: 'Platform Auditing + Compliance Workspace',
      tags: ['Audit', 'HIPAA §164.312(b)', 'Retention'],
      acceptanceCriteria: [
        {
          given: 'a referral moves from New to Prior-Auth Verified to Scheduled',
          when: 'an auditor views the Referral Compliance Audit report',
          then: 'every transition displays actor identity, UTC timestamp, prior/new value, and linked payer decision code'
        }
      ]
    },
    {
      id: 'US-107',
      epic: 'Integration & Sync',
      title: 'Bi-Directional EHR FHIR R4 / HL7 Patient & Referral Sync',
      role: 'Health IT Integration Lead',
      action: 'synchronize verified ServiceNow Referral Cases with Epic via FHIR R4 ServiceRequest endpoints using deterministic patient-matching keys before record creation',
      outcome: 'duplicate patient shells and orphaned attachments are eliminated across Epic and ServiceNow',
      priority: 'High',
      points: 13,
      servicenowModule: 'IntegrationHub Spoke + Custom FHIR Subflow',
      tags: ['FHIR R4', 'Epic', 'IntegrationHub'],
      acceptanceCriteria: [
        {
          given: 'a Referral Case is marked "Verified — Ready for EHR Sync"',
          when: 'the IntegrationHub FHIR subflow queries Epic for matching MRN/Name/DOB',
          then: 'an existing patient record is linked when confidence matches, preventing duplicate patient shell creation'
        },
        {
          given: 'the Epic FHIR endpoint returns HTTP 429 or 503',
          when: 'the outbound integration executes',
          then: 'exponential backoff retry runs up to 3 times before creating a Dead-Letter Integration Task for IT support'
        }
      ]
    },
    {
      id: 'US-108',
      epic: 'Integration & Sync',
      title: 'Legacy Clinic Cerner HL7 Feed Reconciliation',
      role: 'Regional Clinic Integration Analyst',
      action: 'normalize incoming HL7 ORM/REF feeds from acquired regional Cerner clinics into the canonical HCLS Referral data model with idempotency keys',
      outcome: 'regional clinic referrals flow into the same ServiceNow workspace and SLA framework as main hospital referrals',
      priority: 'Medium',
      points: 8,
      servicenowModule: 'IntegrationHub ETL + Transform Maps',
      tags: ['Cerner', 'HL7', 'Deduplication'],
      acceptanceCriteria: [
        {
          given: 'a duplicate HL7 message arrives with an identical Message Control ID within 24 hours',
          when: 'the Transform Map checks the idempotency table',
          then: 'the message is logged as "Deduplicated — Ignored" and does not spawn a second Referral Case'
        }
      ]
    },
    {
      id: 'US-109',
      epic: 'Integration & Sync',
      title: 'Executive Referral Cycle-Time & SPM Demand Feedback Dashboard',
      role: 'VP Outpatient Operations',
      action: 'track intake-to-schedule cycle times, SLA attainment %, missing prior-auth rate by clinic, and AI fallback volume in Performance Analytics',
      outcome: 'leadership prioritizes process fixes and feeds chronic bottlenecks directly into ServiceNow SPM Demand',
      priority: 'Low',
      points: 3,
      servicenowModule: 'Performance Analytics + SPM Demand Integration',
      tags: ['PA Dashboard', 'KPIs', 'SPM Demand'],
      acceptanceCriteria: [
        {
          given: 'at least 10 referrals have completed processing in the last 7 days',
          when: 'leadership opens the Referral Operations Overview dashboard',
          then: 'widgets accurately display Avg Triage Time, 48h SLA Compliance %, Prior-Auth Missing Rate, and Human Fallback %'
        }
      ]
    }
  ];

  const ootbItems: OOTBItem[] = [
    {
      id: 'OOTB-01',
      requirement: 'Referral Case lifecycle, patient record model & task hierarchy',
      capability: 'Healthcare & Life Sciences Service Management (HCLS-SM) core data model',
      storeApp: 'sn_hcls_core / ServiceNow Store',
      effort: 'Config Only',
      notes: 'Uses standard Patient, Practitioner, Healthcare Organization, and Referral Case tables with zero schema customization.'
    },
    {
      id: 'OOTB-02',
      requirement: 'Unified triage workspace for coordinators & nurse navigators',
      capability: 'CSM / HCLS Configurable Workspace with side-panel attachment preview',
      storeApp: 'Workspace Builder (OOTB)',
      effort: 'Low Config',
      notes: 'Replaces Outlook + legacy spreadsheet tracking with queues, SLA countdown timers, and templated work notes.'
    },
    {
      id: 'OOTB-03',
      requirement: 'Fax/PDF structured field extraction & confidence scoring',
      capability: 'ServiceNow Document Intelligence (DocIntel) extraction framework',
      storeApp: 'sn_docintel / Store App',
      effort: 'Guided Setup',
      notes: 'Supports human-in-the-loop validation UI and exposes per-field confidence scores directly to Flow Designer.'
    },
    {
      id: 'OOTB-04',
      requirement: '48-hour SLA timers, warning triggers & escalation rules',
      capability: 'Platform SLA Definitions + Flow Designer notification triggers',
      storeApp: 'ServiceNow Platform (OOTB)',
      effort: 'Config Only',
      notes: 'Supports business-calendar schedules, 75% breach warning escalations, and automatic pause while awaiting clinic info.'
    },
    {
      id: 'OOTB-05',
      requirement: 'HIPAA RBAC field masking & immutable platform audit history',
      capability: 'Scoped ACLs, Data Classification & System Audit Tables',
      storeApp: 'Platform Security (OOTB)',
      effort: 'Config Only',
      notes: 'Separates scheduling vs. clinical roles without duplicating tables or writing fragile client scripts.'
    },
    {
      id: 'OOTB-06',
      requirement: 'Executive cycle-time & SLA breach reporting',
      capability: 'Performance Analytics (PA) dashboards & SPM Demand conversion',
      storeApp: 'PA Core / SPM (OOTB)',
      effort: 'Low Config',
      notes: 'Tracks referring-clinic rework rates and feeds systemic bottlenecks directly into SPM Demand.'
    }
  ];

  const customItems: CustomGapItem[] = [
    {
      id: 'GAP-01',
      requirement: 'Bi-directional Epic FHIR R4 patient matching & ServiceRequest write-back',
      gapSummary: 'Standard HCLS spokes provide read templates, not custom MRN/Name/DOB fuzzy-dedup write-back rules across Epic sandboxes and production.',
      buildApproach: 'Custom Flow Designer IntegrationHub subflow + REST step with OAuth 2.0 JWT bearer auth, idempotency cache, and exponential backoff.',
      upgradeDebtRisk: 'Medium',
      mitigation: 'Isolate all Epic payloads in a dedicated Scoped App with versioned IntegrationHub actions and contract tests.',
      estimatedSprints: '1.5 Sprints'
    },
    {
      id: 'GAP-02',
      requirement: 'Legacy Cerner clinic HL7 ORM/REF feed normalization',
      gapSummary: 'Acquired clinics emit inconsistent HL7 Z-segments and non-standard specialty codes not recognized by base HCLS transforms.',
      buildApproach: 'Custom IntegrationHub ETL mapping layer + lookup crosswalk table for referring clinic codes and deduplication keys.',
      upgradeDebtRisk: 'High',
      mitigation: 'Externalize payer/specialty crosswalks as data-driven Decision Table rows so business admins update mappings with zero code.',
      estimatedSprints: '1 Sprint'
    },
    {
      id: 'GAP-03',
      requirement: 'Confidence-gated AI exception routing & EHR write-back circuit breaker',
      gapSummary: 'Base DocIntel flags low-confidence fields visually, but requires custom gating logic to hard-block downstream EHR sync until human sign-off.',
      buildApproach: 'Custom Flow Designer subflow + Decision Table checking confidence < 0.85 on DOB, Member ID, Prior-Auth ID, and ICD-10.',
      upgradeDebtRisk: 'Low',
      mitigation: 'Keep threshold (0.85) stored in a System Property so compliance officers can tune sensitivity without deployments.',
      estimatedSprints: '0.5 Sprint'
    }
  ];

  const compliance: ComplianceRule[] = [
    {
      id: 'CMP-01',
      source: 'CMS-0057-F Interoperability Rule',
      citation: '42 CFR § 422.122(c) — Expedited 48h Triage / 7-Day Standard Acknowledgement',
      riskLevel: 'High',
      control: 'Enforce 24h internal target, 36h warning escalation, and 48h hard SLA timers for STAT/urgent referrals with clinic acknowledgement logs.',
      servicenowMechanism: 'Task SLA Definitions + Flow Designer Escalation',
      status: 'Enforced'
    },
    {
      id: 'CMP-02',
      source: 'HIPAA Privacy Rule',
      citation: '45 CFR § 164.502(b) & § 164.514(d) — Minimum Necessary Standard',
      riskLevel: 'High',
      control: 'Restrict clinical attachments and diagnostic notes to clinical roles; mask SSN and DOB in scheduling views and all outbound emails.',
      servicenowMechanism: 'Scoped Role ACLs + Masked Notification Mail Scripts',
      status: 'Enforced'
    },
    {
      id: 'CMP-03',
      source: 'Internal Clinical AI Policy',
      citation: 'AI-GOV-09 — 0.85 Extraction Confidence Human-in-the-Loop Gate',
      riskLevel: 'High',
      control: 'Block straight-through EHR write-back when OCR/AI confidence on DOB, Member ID, Prior-Auth, or ICD-10 falls below 0.85; queue for manual review.',
      servicenowMechanism: 'Decision Table + Human Exception Review Queue',
      status: 'Needs Review'
    },
    {
      id: 'CMP-04',
      source: 'HIPAA Security Rule',
      citation: '45 CFR § 164.312(b) — Audit Controls & 6-Year Retention',
      riskLevel: 'Medium',
      control: 'Log immutable user/service identity, timestamps, field diffs, payer decision codes, and AI confidence scores for 6 years.',
      servicenowMechanism: 'Platform Table Auditing + Archive Policy Rule',
      status: 'Enforced'
    },
    {
      id: 'CMP-05',
      source: 'CMS-0057-F Prior-Auth Tracking',
      citation: '42 CFR § 422.122(d) — Structured Missing-Info & Payer Decision Trail',
      riskLevel: 'Medium',
      control: 'Capture structured reason codes for every missing prior-authorization hold and FHIR-aligned status transition.',
      servicenowMechanism: 'Choice Reason Taxonomy + Structured API Export View',
      status: 'Needs Review'
    }
  ];

  const uat: UATTestScript[] = [
    {
      id: 'UAT-POS-01',
      category: 'Positive Happy Path Tests',
      title: 'Clean Digital Cardiology Referral End-to-End Flow',
      linkedStoryId: 'US-101',
      preconditions: 'Valid 3-page PDF referral with legible Patient DOB, active commercial Member ID, Prior-Auth ID, and ICD-10 code. Epic mock FHIR endpoint reachable.',
      steps: [
        'Inject the sample referral PDF into the inbound eFax/email intake address.',
        'Wait for Document Intelligence extraction and verify all key fields score >= 0.90 confidence.',
        'Confirm the Prior-Auth completeness gate passes automatically.',
        'Verify SLA timer attaches (24h target / 48h statutory) and case routes to Cardiology Scheduling.',
        'Confirm FHIR R4 ServiceRequest sync returns HTTP 201 and populates the External EHR ID.'
      ],
      expectedResult: 'Case reaches "Ready to Schedule" with zero manual re-keying, full audit trail, and single linked Epic record.',
      result: 'Pending'
    },
    {
      id: 'UAT-POS-02',
      category: 'Positive Happy Path Tests',
      title: 'PHI-Masked SLA Escalation Alert Delivery',
      linkedStoryId: 'US-105',
      preconditions: 'Active Urgent Oncology referral assigned to Oncology Navigation queue with test email sink enabled.',
      steps: [
        'Advance the test SLA clock to 75% elapsed (36 hours).',
        'Trigger the scheduled SLA warning Flow action.',
        'Inspect the delivered escalation email subject, headers, and body payload.'
      ],
      expectedResult: 'On-call nurse navigator receives escalation with Case Number and deep link; zero patient names, SSNs, DOBs, or clinical notes appear.',
      result: 'Pending'
    },
    {
      id: 'UAT-POS-03',
      category: 'Positive Happy Path Tests',
      title: 'RBAC Minimum-Necessary View Check for Scheduler Role',
      linkedStoryId: 'US-105',
      preconditions: 'Test account holding only the "Referral Scheduler" role (no clinical reviewer role).',
      steps: [
        'Log in as the test Scheduler user and open a verified Referral Case in Configurable Workspace.',
        'Check visibility of demographics, prior-auth status, and scheduling fields.',
        'Attempt to open attached clinical pathology PDF and read raw SSN field.'
      ],
      expectedResult: 'Demographics and authorization fields are readable; clinical pathology note and raw SSN are blocked/masked.',
      result: 'Pending'
    },
    {
      id: 'UAT-NEG-01',
      category: 'Negative & Edge Case Tests',
      title: 'Missing Prior Authorization ID Caught at Intake',
      linkedStoryId: 'US-102',
      preconditions: 'Commercial payer referral packet containing valid demographics and ICD-10 code but blank Prior-Auth ID.',
      steps: [
        'Submit the incomplete referral PDF via inbound intake.',
        'Observe the Automated Completeness Gate evaluation in Flow logs.',
        'Attempt to manually transition the case directly to "Ready to Schedule".'
      ],
      expectedResult: 'State automatically sets to "Awaiting Info — Prior Auth Missing", scheduling handoff is blocked, and a clinic follow-up task is spawned.',
      result: 'Pending'
    },
    {
      id: 'UAT-NEG-02',
      category: 'Negative & Edge Case Tests',
      title: 'Duplicate HL7 Message & Epic Timeout Resilience',
      linkedStoryId: 'US-107',
      preconditions: 'Existing Cerner HL7 message control ID "MSG-90482" already ingested within 24 hours; simulated HTTP 503 toggle available.',
      steps: [
        'Replay HL7 message "MSG-90482" through the IntegrationHub ETL endpoint.',
        'Verify no duplicate Referral Case is created and log shows "Deduplicated — Ignored".',
        'Enable simulated HTTP 503 on the Epic FHIR endpoint and submit a verified referral.'
      ],
      expectedResult: 'Zero duplicate cases created; FHIR sync retries 3 times with backoff and logs a Dead-Letter Integration Task without dropping the case.',
      result: 'Pending'
    },
    {
      id: 'UAT-AI-01',
      category: 'AI Low-Confidence Human Fallback Tests',
      title: 'Blurry Fax Scan with Illegible Patient DOB (Score < 0.85)',
      linkedStoryId: 'US-103',
      preconditions: 'Degraded 150-DPI fax scan where handwritten Patient DOB is partially smudged.',
      steps: [
        'Ingest the degraded fax PDF through Document Intelligence.',
        'Verify extracted DOB confidence returns below 0.85 (e.g., 0.61).',
        'Check whether outbound Epic FHIR sync is triggered automatically.',
        'Open the Human Exception Review Queue, inspect the highlighted source region, correct the DOB, and approve.'
      ],
      expectedResult: 'Automated EHR write-back is hard-blocked until human approval; after approval, both AI value and corrected value appear in audit history.',
      result: 'Pending'
    },
    {
      id: 'UAT-AI-02',
      category: 'AI Low-Confidence Human Fallback Tests',
      title: 'Ambiguous Payer Code & Missing Insurance Suffix Fallback',
      linkedStoryId: 'US-103',
      preconditions: 'Referral fax listing truncated payer label "BCBS Reg." matching multiple commercial/Medicare plans.',
      steps: [
        'Process the ambiguous payer packet through the intake Flow.',
        'Verify the confidence score on Payer ID falls below the 0.85 threshold.',
        'Confirm case routes to Revenue Cycle Human Review Queue rather than assigning an assumed payer plan.'
      ],
      expectedResult: 'No payer plan is auto-committed; reviewer receives top candidate matches plus side-by-side source PDF snippet to confirm accurately.',
      result: 'Pending'
    }
  ];

  const summary = `Synthesized from ${signals.signalTags.length} extracted operational signals for ${target}. Targets elimination of fax/PDF dual-entry, enforces ${signals.slaLabel} escalations with HIPAA minimum-necessary masking, and gates Epic/Cerner FHIR synchronization behind a 0.85 AI confidence threshold.`;

  return { stories, ootbItems, customItems, compliance, uat, summary };
}

function buildPSDSPackage(signals: ExtractedSignals, target: ServiceNowTarget): {
  stories: UserStory[];
  ootbItems: OOTBItem[];
  customItems: CustomGapItem[];
  compliance: ComplianceRule[];
  uat: UATTestScript[];
  summary: string;
} {
  const stories: UserStory[] = [
    {
      id: 'US-101',
      epic: 'Intake & Triage',
      title: 'Unified WCAG 2.1 AA Citizen Permit & FOIA Portal',
      role: 'Resident / Applicant',
      action: 'submit building permits, zoning appeals, and FOIA requests through a single accessible self-service portal with instant tracking numbers',
      outcome: 'disconnected email and walk-in queues consolidate into one auditable intake channel',
      priority: 'High',
      points: 5,
      servicenowModule: target,
      tags: ['WCAG 2.1 AA', 'Self-Service', 'Portal'],
      acceptanceCriteria: [
        {
          given: 'a citizen navigates the intake form using only keyboard controls and a screen reader',
          when: 'they submit a FOIA request with required attachments',
          then: 'a structured Public Records Case is created with a tracking number and accessible confirmation banner'
        }
      ]
    },
    {
      id: 'US-102',
      epic: 'Intake & Triage',
      title: 'Paper Scan & PDF Intake Digitization with Parcel Validation',
      role: 'Deputy Clerk',
      action: 'extract parcel numbers, applicant info, and notarized signature flags from scanned walk-in packets',
      outcome: 'incomplete submissions are flagged immediately instead of missing statutory response windows',
      priority: 'High',
      points: 8,
      servicenowModule: 'Document Intelligence + Decision Tables',
      tags: ['DocIntel', 'Validation'],
      acceptanceCriteria: [
        {
          given: 'a permit scan lacks a parcel number or notarized signature',
          when: 'intake validation executes',
          then: 'the case moves to "Pending Applicant Cure" and sends an automated deficiency notice'
        }
      ]
    },
    {
      id: 'US-103',
      epic: 'Compliance & Routing',
      title: 'Statutory 5-Day / 20-Day FOIA SLA Clock & Escalation',
      role: 'Records Officer',
      action: 'track the 5-business-day acknowledgement and 20-business-day fulfillment clocks automatically with escalation alerts',
      outcome: 'the agency avoids statutory non-compliance penalties and manual calendar tracking',
      priority: 'High',
      points: 5,
      servicenowModule: 'Task SLA + Business Calendar Schedules',
      tags: ['FOIA', 'SLA', 'Escalation'],
      acceptanceCriteria: [
        {
          given: 'a FOIA request reaches business day 4 without formal acknowledgement',
          when: 'the SLA warning trigger runs',
          then: 'the Records Officer receives a prioritized escalation task with one-click acknowledgement template'
        }
      ]
    },
    {
      id: 'US-104',
      epic: 'Compliance & Routing',
      title: 'PII Exemption Quarantine & Records Officer Redaction Queue',
      role: 'Records Officer',
      action: 'quarantine requests containing suspected SSN, driver license, or juvenile PII behind attribute-level ACLs until certified redaction review completes',
      outcome: 'exempt citizen data is never released accidentally through public records fulfillment',
      priority: 'High',
      points: 5,
      servicenowModule: 'Attribute ACLs + AI Confidence Gate',
      tags: ['PII', 'Redaction', 'AI Governance'],
      acceptanceCriteria: [
        {
          given: 'automated classification returns confidence below 0.85 on whether an attachment contains exempt PII',
          when: 'routing evaluates the record',
          then: 'external release actions are locked and the packet routes exclusively to the Certified Records Officer queue'
        }
      ]
    },
    {
      id: 'US-105',
      epic: 'Integration & Sync',
      title: 'GIS Parcel Registry Live Lookup Integration',
      role: 'Permit Reviewer',
      action: 'validate submitted addresses and parcel IDs against the municipal GIS REST endpoint in real time',
      outcome: 'clerks eliminate typo-driven rework and zoning misclassifications',
      priority: 'Medium',
      points: 5,
      servicenowModule: 'IntegrationHub REST Spoke',
      tags: ['GIS', 'REST API'],
      acceptanceCriteria: [
        {
          given: 'an applicant enters parcel ID "P-44109"',
          when: 'the GIS lookup action fires',
          then: 'zoning district, owner-of-record, and flood-zone flags auto-populate on the case'
        }
      ]
    },
    {
      id: 'US-106',
      epic: 'Integration & Sync',
      title: 'Legacy Permitting Mainframe Nightly SFTP XML Bridge',
      role: 'Enterprise Integration Lead',
      action: 'batch-export verified permit records as validated XML over SFTP and ingest overnight status acknowledgements',
      outcome: 'clerks stop manually re-keying records into the 1998 permitting mainframe',
      priority: 'High',
      points: 8,
      servicenowModule: 'MID Server + IntegrationHub ETL',
      tags: ['Mainframe', 'SFTP', 'XML'],
      acceptanceCriteria: [
        {
          given: '15 permits reach "Approved for Sync" before midnight',
          when: 'the scheduled SFTP export executes',
          then: 'a schema-validated XML batch file transfers securely and reconciles morning ACK counts'
        }
      ]
    }
  ];

  const ootbItems: OOTBItem[] = [
    {
      id: 'OOTB-01',
      requirement: 'Citizen portal & unified permit/FOIA case tracking',
      capability: 'Public Sector Digital Services (PSDS) portal & case model',
      storeApp: 'sn_psds / ServiceNow Store',
      effort: 'Config Only',
      notes: 'Out-of-the-box WCAG 2.1 AA responsive patterns and case timelines.'
    },
    {
      id: 'OOTB-02',
      requirement: '5-day / 20-day statutory FOIA SLA clocks',
      capability: 'Holiday-aware Business Calendar + Task SLA engine',
      storeApp: 'ServiceNow Platform (OOTB)',
      effort: 'Config Only',
      notes: 'Automatically excludes municipal holidays and weekends.'
    },
    {
      id: 'OOTB-03',
      requirement: 'Exempt PII quarantine & RBAC separation',
      capability: 'Scoped ACLs & Sensitive Attachment Security Policies',
      storeApp: 'Platform Security (OOTB)',
      effort: 'Low Config',
      notes: 'Prevents general clerk roles from viewing quarantined records.'
    },
    {
      id: 'OOTB-04',
      requirement: 'Paper scan extraction via OCR',
      capability: 'Document Intelligence (DocIntel) intake workflow',
      storeApp: 'sn_docintel / Store App',
      effort: 'Guided Setup',
      notes: 'Extracts parcel numbers and signature indicators with confidence scores.'
    }
  ];

  const customItems: CustomGapItem[] = [
    {
      id: 'GAP-01',
      requirement: 'Nightly SFTP XML batch bridge to 1998 permitting mainframe',
      gapSummary: 'Legacy mainframe lacks REST APIs and enforces fixed-order XML schemas with custom ACK reconciliation.',
      buildApproach: 'MID Server scheduled SFTP export + XSD validator + custom reconciliation table.',
      upgradeDebtRisk: 'High',
      mitigation: 'Encapsulate in a scoped adapter app so future mainframe replacement swaps cleanly.',
      estimatedSprints: '1.5 Sprints'
    },
    {
      id: 'GAP-02',
      requirement: 'Real-time GIS REST parcel & zoning enrichment',
      gapSummary: 'Municipal GIS API uses custom Esri geometry attributes requiring field transformation.',
      buildApproach: 'IntegrationHub REST Action with cached lookup fallback.',
      upgradeDebtRisk: 'Low',
      mitigation: 'Store endpoint URLs and field mappings in Connection & Credential Aliases.',
      estimatedSprints: '0.5 Sprint'
    }
  ];

  const compliance: ComplianceRule[] = [
    {
      id: 'CMP-01',
      source: 'FOIA Statute § 5-14-3',
      citation: '5-Business-Day Acknowledgement & 20-Business-Day Fulfillment',
      riskLevel: 'High',
      control: 'Enforce holiday-aware SLA timers with Day-4 escalation and tamper-evident extension notices.',
      servicenowMechanism: 'Business Calendar SLA + Flow Notifications',
      status: 'Enforced'
    },
    {
      id: 'CMP-02',
      source: 'Privacy Act Guideline § 12.4',
      citation: 'PII Redaction & Law-Enforcement Exemption Quarantine',
      riskLevel: 'High',
      control: 'Auto-quarantine attachments flagged with SSN/license/juvenile PII or low AI confidence until certified officer sign-off.',
      servicenowMechanism: 'Scoped ACLs + Human Redaction Queue',
      status: 'Needs Review'
    },
    {
      id: 'CMP-03',
      source: 'Section 508 / WCAG 2.1 AA',
      citation: 'Accessible Digital Citizen Intake & Tracking',
      riskLevel: 'Medium',
      control: 'Ensure keyboard navigation, focus states, aria labels, and 4.5:1 color contrast across all portal forms.',
      servicenowMechanism: 'Service Portal Theme Accessibility Audit',
      status: 'Enforced'
    }
  ];

  const uat: UATTestScript[] = [
    {
      id: 'UAT-POS-01',
      category: 'Positive Happy Path Tests',
      title: 'Accessible FOIA Submission & Day-1 Acknowledgement',
      linkedStoryId: 'US-101',
      preconditions: 'Citizen test user on keyboard-only navigation.',
      steps: [
        'Submit a complete FOIA request via the portal.',
        'Verify tracking ID generation and instant confirmation email.',
        'Confirm 5-business-day and 20-business-day SLA timers attach.'
      ],
      expectedResult: 'Case is logged with statutory clocks excluding holidays and accessible markup verified.',
      result: 'Pending'
    },
    {
      id: 'UAT-NEG-01',
      category: 'Negative & Edge Case Tests',
      title: 'Permit Packet Missing Notarized Signature',
      linkedStoryId: 'US-102',
      preconditions: 'Scanned permit PDF lacking notarized signature page.',
      steps: [
        'Upload the unsigned packet through clerk intake.',
        'Confirm deficiency flag triggers and blocks mainframe export batch.'
      ],
      expectedResult: 'Case moves to "Pending Applicant Cure" with automated cure notice; excluded from SFTP XML export.',
      result: 'Pending'
    },
    {
      id: 'UAT-AI-01',
      category: 'AI Low-Confidence Human Fallback Tests',
      title: 'Ambiguous Exempt PII Detection Quarantine',
      linkedStoryId: 'US-104',
      preconditions: 'PDF containing partially obscured numeric ID resembling SSN.',
      steps: [
        'Process document through AI classification.',
        'Verify confidence returns below 0.85 and triggers quarantine.',
        'Log in as standard clerk and confirm attachment is hidden.'
      ],
      expectedResult: 'Only the Certified Records Officer can open, redact, and release the record.',
      result: 'Pending'
    }
  ];

  const summary = `Synthesized ${signals.signalTags.length} civic modernization signals for ${target}. Consolidates citizen intake on WCAG 2.1 AA portal workflows, enforces statutory FOIA SLA clocks, and protects exempt PII behind human redaction gates.`;
  return { stories, ootbItems, customItems, compliance, uat, summary };
}

function buildITSMPackage(signals: ExtractedSignals, target: ServiceNowTarget): {
  stories: UserStory[];
  ootbItems: OOTBItem[];
  customItems: CustomGapItem[];
  compliance: ComplianceRule[];
  uat: UATTestScript[];
  summary: string;
} {
  const stories: UserStory[] = [
    {
      id: 'US-101',
      epic: 'Intake & Triage',
      title: 'CMDB-Enriched Datadog & Azure Monitor Alert Ingestion',
      role: 'SRE Engineer',
      action: 'ingest raw monitoring webhooks via Event Management, correlate CIs against the CMDB, and auto-route incidents to the owning service group',
      outcome: 'P2 acknowledgement drops under the 30-minute SLA instead of 90+ minutes of manual guessing',
      priority: 'High',
      points: 8,
      servicenowModule: 'ITOM Event Management + CMDB',
      tags: ['Event Mgmt', 'CMDB', 'Alerts'],
      acceptanceCriteria: [
        {
          given: 'a P2 Datadog alert webhook fires for service "erp-billing-prod"',
          when: 'Event Management applies CI binding rules',
          then: 'an Incident opens bound to the owning CI and routes straight to ERP Basis with zero manual L1 triage'
        }
      ]
    },
    {
      id: 'US-102',
      epic: 'Intake & Triage',
      title: 'AI Triage Confidence Gate for Change Risk & CI Impact',
      role: 'Change Manager',
      action: 'route any AI-classified alert or Change Request scoring below 0.85 confidence directly to the L2/Change Manager human queue',
      outcome: 'automated workflows never auto-approve risky production changes or runbooks on uncertain signals',
      priority: 'High',
      points: 5,
      servicenowModule: 'Predictive Intelligence + Flow Gate',
      tags: ['AI Governance', 'HITL', 'Risk'],
      acceptanceCriteria: [
        {
          given: 'an incoming change request has CI impact confidence of 0.74',
          when: 'the triage gate evaluates the confidence threshold (0.85)',
          then: 'auto-approval is blocked and the Change Manager receives reasoning context for manual assessment'
        }
      ]
    },
    {
      id: 'US-103',
      epic: 'Compliance & Routing',
      title: 'SOX 404 Segregation-of-Duties Change Approval Enforcement',
      role: 'IT SOX Compliance Officer',
      action: 'block any requester from approving or deploying their own Normal or Emergency production Change Request',
      outcome: 'SOX 404 ITGC-CH-01 audit findings are permanently remediated inside the platform',
      priority: 'High',
      points: 5,
      servicenowModule: 'Change Management Policies + CAB Workbench',
      tags: ['SOX 404', 'CAB', 'SoD'],
      acceptanceCriteria: [
        {
          given: 'Engineer A authors a production Change Request',
          when: 'Engineer A attempts to click "Approve" on that record',
          then: 'the UI and business rule reject the approval with a Segregation-of-Duties violation message'
        }
      ]
    },
    {
      id: 'US-104',
      epic: 'Compliance & Routing',
      title: 'P1/P2 30-Minute SLA Escalation & Immutable Post-Mortem Log',
      role: 'VP Service Operations',
      action: 'enforce 30-minute P1/P2 response SLAs with automated executive escalation and mandatory post-implementation review logs retained for 36 months',
      outcome: 'SOC 2 CC7.2 incident response controls are continuously evidenced',
      priority: 'High',
      points: 5,
      servicenowModule: 'Task SLA + Major Incident Workbench',
      tags: ['SOC 2', 'SLA', 'MIM'],
      acceptanceCriteria: [
        {
          given: 'a P2 incident remains unacknowledged at 20 minutes',
          when: 'the SLA warning trigger fires',
          then: 'the on-call SRE lead receives an automated escalation notice'
        }
      ]
    },
    {
      id: 'US-105',
      epic: 'Integration & Sync',
      title: 'Recurring Incident Cluster to SPM Demand Pipeline',
      role: 'Service Delivery Lead',
      action: 'automatically group recurring incident signatures into Problem records linked to ServiceNow SPM Demand for funded permanent fixes',
      outcome: 'chronic root causes receive structured engineering investment rather than endless L1 firefighting',
      priority: 'Medium',
      points: 5,
      servicenowModule: target,
      tags: ['SPM Demand', 'Problem Mgmt'],
      acceptanceCriteria: [
        {
          given: '5 or more incidents link to the same CI/error signature within 14 days',
          when: 'the weekly pattern review Flow executes',
          then: 'a draft Problem and linked SPM Demand item are proposed for prioritization'
        }
      ]
    }
  ];

  const ootbItems: OOTBItem[] = [
    {
      id: 'OOTB-01',
      requirement: 'P1/P2 SLA timers, MIM Workbench & escalation routing',
      capability: 'ITSM Incident & Major Incident Management',
      storeApp: 'ServiceNow ITSM (OOTB)',
      effort: 'Config Only',
      notes: 'Standard 30-minute acknowledgement targets and comms templates.'
    },
    {
      id: 'OOTB-02',
      requirement: 'SOX Segregation-of-Duties & CAB Workbench',
      capability: 'Change Management Policies & Approval Rules',
      storeApp: 'ServiceNow ITSM Change (OOTB)',
      effort: 'Low Config',
      notes: 'Blocks self-approval deterministically via server-side policy.'
    },
    {
      id: 'OOTB-03',
      requirement: 'Problem-to-SPM Demand funding pipeline',
      capability: 'Strategic Portfolio Management (SPM) Demand Management',
      storeApp: 'ServiceNow SPM (OOTB)',
      effort: 'Config Only',
      notes: 'Links operational incident pain directly to investment backlog.'
    },
    {
      id: 'OOTB-04',
      requirement: 'Immutable 36-month SOC 2 audit logs',
      capability: 'Platform System Audit & Archive Rules',
      storeApp: 'Platform Core (OOTB)',
      effort: 'Config Only',
      notes: 'Retains full approval and post-implementation evidence.'
    }
  ];

  const customItems: CustomGapItem[] = [
    {
      id: 'GAP-01',
      requirement: 'Custom Datadog & Azure Monitor JSON payload normalization',
      gapSummary: 'Monitoring alerts omit standardized CI host tags required by OOTB Event Management rules.',
      buildApproach: 'Custom Event Transform Script + CMDB CI enrichment lookup table.',
      upgradeDebtRisk: 'Medium',
      mitigation: 'Use Event Management connector definitions instead of modifying core alert tables.',
      estimatedSprints: '1 Sprint'
    },
    {
      id: 'GAP-02',
      requirement: 'AI 0.85 confidence circuit breaker for automated change risk scoring',
      gapSummary: 'Requires custom guardrail preventing auto-approval when historical CMDB correlation is sparse.',
      buildApproach: 'Flow Designer subflow + System Property threshold + L2 queue routing.',
      upgradeDebtRisk: 'Low',
      mitigation: 'Keep threshold configurable for safe progressive rollout.',
      estimatedSprints: '0.5 Sprint'
    }
  ];

  const compliance: ComplianceRule[] = [
    {
      id: 'CMP-01',
      source: 'SOX 404 (ITGC-CH-01)',
      citation: 'Segregation of Duties — Author Cannot Self-Approve Prod Change',
      riskLevel: 'High',
      control: 'Server-side approval policy blocks self-approval on Normal and Emergency production changes.',
      servicenowMechanism: 'Change Approval Policy + Business Rule',
      status: 'Enforced'
    },
    {
      id: 'CMP-02',
      source: 'SOC 2 CC7.2',
      citation: '30-Min P1/P2 Response & 36-Month Incident Audit Log',
      riskLevel: 'High',
      control: 'Track automated acknowledgement timers and immutable post-mortem evidence for 36 months.',
      servicenowMechanism: 'Task SLA + Archive Policy Rule',
      status: 'Enforced'
    },
    {
      id: 'CMP-03',
      source: 'Internal AI Standard IT-AI-STD-03',
      citation: '0.85 Confidence Floor on Automated Triage & Change Risk',
      riskLevel: 'High',
      control: 'Route low-confidence CI matching or change-risk classifications to L2 human triage queue.',
      servicenowMechanism: 'Decision Table + Human Fallback Queue',
      status: 'Needs Review'
    }
  ];

  const uat: UATTestScript[] = [
    {
      id: 'UAT-POS-01',
      category: 'Positive Happy Path Tests',
      title: 'Correlated P2 Alert Auto-Routes Under 30-Min SLA',
      linkedStoryId: 'US-101',
      preconditions: 'Valid Datadog JSON payload carrying known CMDB CI tag.',
      steps: [
        'POST sample P2 webhook to Event Management endpoint.',
        'Verify CI binding resolves automatically.',
        'Confirm Incident routes to owning group with 30-minute SLA attached.'
      ],
      expectedResult: 'Incident opens pre-correlated and acknowledged inside SLA without L1 manual bounce.',
      result: 'Pending'
    },
    {
      id: 'UAT-NEG-01',
      category: 'Negative & Edge Case Tests',
      title: 'SOX Self-Approval Block on Emergency Change',
      linkedStoryId: 'US-103',
      preconditions: 'Engineer test account creates a production Emergency Change.',
      steps: [
        'Attempt to approve the Change Request as the same author account.',
        'Verify server-side rejection and audit event logging.'
      ],
      expectedResult: 'Approval is denied with clear SoD policy message; CAB queue retains ownership.',
      result: 'Pending'
    },
    {
      id: 'UAT-AI-01',
      category: 'AI Low-Confidence Human Fallback Tests',
      title: 'Uncorrelated Alert with Sparse CI Signal (< 0.85)',
      linkedStoryId: 'US-102',
      preconditions: 'Webhook alert referencing decommissioned or ambiguous hostname.',
      steps: [
        'Ingest alert with CI confidence score 0.58.',
        'Verify automated runbook does NOT fire.',
        'Confirm routing to L2 human triage queue with payload snapshot.'
      ],
      expectedResult: 'Automated action suppressed; L2 analyst resolves CI binding safely with audit history.',
      result: 'Pending'
    }
  ];

  const summary = `Synthesized ${signals.signalTags.length} IT Operations signals for ${target}. Cuts alert misrouting with CMDB correlation, enforces SOX 404 Segregation-of-Duties, and ties recurring incidents into SPM Demand.`;
  return { stories, ootbItems, customItems, compliance, uat, summary };
}

export function generateDeterministicPackage(params: {
  domain: IndustryDomain;
  target: ServiceNowTarget;
  transcript: string;
  policyText: string;
}): AcceleratorPackage {
  const { domain, target, transcript, policyText } = params;
  const safeTranscript = transcript ?? '';
  const safePolicy = policyText ?? '';

  const signals = extractSignals(safeTranscript, safePolicy, domain);
  const built =
    domain === 'Public Sector / Government (PSDS)'
      ? buildPSDSPackage(signals, target)
      : domain === 'Enterprise IT (ITSM/ITOM)'
        ? buildITSMPackage(signals, target)
        : buildHCLSPackage(signals, target);

  const totalScope = built.ootbItems.length + built.customItems.length;
  const ootbPercentage =
    totalScope > 0 ? Math.round((built.ootbItems.length / totalScope) * 100) : 0;
  const customPercentage = 100 - ootbPercentage;

  return {
    metadata: {
      generatedAt: new Date().toISOString(),
      domain,
      target,
      engineUsed: 'demo',
      providerLabel: 'KeenStack Deterministic Engine',
      transcriptWordCount: countWords(safeTranscript),
      policyWordCount: countWords(safePolicy),
      extractedSignals: signals.signalTags,
      stakeholders: signals.stakeholders,
      summary: built.summary
    },
    stories: built.stories,
    scope: {
      ootbItems: built.ootbItems,
      customItems: built.customItems,
      ootbPercentage,
      customPercentage
    },
    compliance: built.compliance,
    uat: built.uat
  };
}
