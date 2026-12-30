"""Pre-loaded consulting discovery transcripts and compliance policy excerpts."""

from __future__ import annotations

from typing import Dict, List

INDUSTRY_DOMAINS: List[str] = [
    "Healthcare & Life Sciences (HCLS)",
    "Public Sector / Government (PSDS)",
    "Enterprise IT (ITSM/ITOM)",
]

SERVICENOW_TARGETS: List[str] = [
    "CSM / HCLS-SM",
    "Public Sector Digital Services",
    "ITSM + SPM Demand",
]

EPICS: List[str] = [
    "Intake & Triage",
    "Compliance & Routing",
    "Integration & Sync",
]

UAT_CATEGORIES: List[str] = [
    "Positive Happy Path Tests",
    "Negative & Edge Case Tests",
    "AI Low-Confidence Human Fallback Tests",
]

HOSPITAL_REFERRAL_SAMPLE: Dict[str, str] = {
    "id": "hospital-referral-hcls",
    "label": "Hospital Referral Intake (HCLS)",
    "domain": "Healthcare & Life Sciences (HCLS)",
    "target": "CSM / HCLS-SM",
    "transcript_file_name": "meridian-health-discovery-call.txt",
    "policy_file_name": "cms-hipaa-referral-compliance-policy.md",
    "transcript": """[Discovery Call — Meridian Regional Health System | Referral Operations Workshop]
Attendees: Elena Gomez (Lead Referral Coordinator), Dr. Marcus Vance (Director of Outpatient Care), Priya Patel (Health IT Integration Lead), Sam Rivera (Revenue Cycle Manager).

Elena: Right now, roughly 65% of our specialty referrals still arrive as multi-page PDF faxes or blurry scans pushed into a shared Outlook inbox. On busy Mondays we get 180+ referrals across cardiology, oncology, and orthopedics. My coordinators have to open every attachment, squint at handwritten physician notes, and manually re-type patient demographics, ICD-10 diagnosis codes, and insurance payer details into both Epic and our legacy tracking spreadsheet.

Sam: The biggest bleeding point is missing prior authorization IDs. About one in four commercial payer referrals lands without a prior-auth number or has an expired policy ID. We don't discover it until 36 hours later when scheduling tries to book the appointment, and by then we've already missed our 48-hour SLA commitment to referring clinics and oncology urgency targets.

Priya: Dual-entry between Epic, Cerner feeds from our acquired regional clinics, and ServiceNow is creating duplicate patient shells and orphaned attachments. We need real-time FHIR R4 / HL7 synchronization for verified referrals, plus an automated check before anything gets committed to the EHR.

Dr. Vance: When an intake scan is illegible, missing a patient DOB, or carries an ambiguous payer code, I do not want automation guessing or silently routing it to the wrong specialist. Put those into a prioritized human-in-the-loop review queue with clear confidence scores. Also, urgent escalations currently happen via ad-hoc emails with zero audit trail—we need strict SLA timers, automated escalation to the on-call nurse navigator, and full visibility in one workspace.""",
    "policy_text": """# Meridian Health — Referral Compliance, Interoperability & AI Governance Policy (SOP-HCLS-2026-04)

## 1. CMS Interoperability & Prior Authorization Final Rule (CMS-0057-F)
- Section 422.122(c): Standard non-urgent prior authorization decisions and referral acknowledgements must be logged and routed within 7 calendar days; expedited/urgent specialty referrals (e.g., oncology, cardiology STAT) must be triaged within 48 hours of receipt (target internal SLA: 24 hours with 36-hour breach escalation warning).
- Section 422.122(d): Every status transition, missing-information request, and payer decision code must retain a timestamped, structured audit trail accessible via FHIR-aligned reporting endpoints.

## 2. HIPAA Privacy & Minimum Necessary Standard (45 CFR § 164.502(b) & § 164.514(d))
- Role-based access controls (RBAC) must restrict Protected Health Information (PHI) visibility so scheduling staff view only demographic and authorization fields required to coordinate appointments, while clinical reviewers access diagnostic attachments.
- External notifications, escalation alerts, and email digests must never include raw patient names, SSNs, full DOBs, or clinical notes in plaintext subject lines or bodies.

## 3. HIPAA Security Rule — Audit Controls & Integrity (45 CFR § 164.312(b))
- Systems processing ePHI must record immutable audit logs capturing user/service identity, record accessed, timestamp, field-level changes, and automated document-extraction confidence scores for every referral intake event.
- Minimum retention window: 6 years for compliance review and payer dispute evidence.

## 4. Clinical AI Human-in-the-Loop Governance (Internal Standard AI-GOV-09)
- Any AI/OCR extraction of faxed referral packets scoring below 0.85 confidence on Patient DOB, Member ID, Prior-Auth ID, or ICD-10 code must be automatically blocked from straight-through EHR write-back and routed to the Human Exception Review Queue with source snippet highlighting.""",
}

PUBLIC_SECTOR_SAMPLE: Dict[str, str] = {
    "id": "public-sector-psds",
    "label": "Municipal Permit & FOIA Intake (PSDS)",
    "domain": "Public Sector / Government (PSDS)",
    "target": "Public Sector Digital Services",
    "transcript_file_name": "city-services-discovery-notes.txt",
    "policy_file_name": "foia-ada-public-records-mandate.md",
    "transcript": """[Discovery Workshop — Metro Civic Services Department | Permit & Records Modernization]
Attendees: Jordan Blake (Deputy Clerk), Anita Desai (Citizen Services Manager), Carlos Mendez (Enterprise GIS & Legacy DB Lead).

Jordan: Residents submit building permits, zoning appeals, and public records (FOIA) requests through three disconnected channels: web PDF forms, walk-in paper scans, and a generic clerk email box. We process about 400 requests weekly and miss statutory response deadlines whenever a packet lacks parcel numbers or notarized owner signatures.

Anita: Clerks manually copy case data from emailed PDFs into our 1998 permitting mainframe and a separate tracking sheet. Citizens call every day asking for status because there is no self-service portal, and we have no automated escalation when a FOIA request approaches the 5-business-day statutory acknowledgement clock.

Carlos: Our GIS parcel registry exposes a REST endpoint, but the legacy mainframe only supports nightly SFTP batch XML drops. Plus, certain public records requests contain redacted law-enforcement or citizen PII that cannot be exposed to general clerk groups. Whenever automated document classification is unsure whether a record contains exempt PII, it must stop and route to the Records Officer for manual redaction review.""",
    "policy_text": """# Metro Civic Services — Statutory Public Records, Accessibility & Data Governance Policy

## 1. Freedom of Information & Open Records Mandate (FOIA Statute § 5-14-3)
- Agencies must send a formal acknowledgement within 5 business days and fulfill or issue a written extension notice within 20 business days.
- All citizen correspondence, fee waivers, and exemption citations must be captured in a tamper-evident case timeline.

## 2. PII Redaction & Exemption Handling (Privacy Act Guideline § 12.4)
- Sensitive citizen identifiers (SSN, driver license numbers, juvenile records, confidential informant names) must be quarantined with attribute-level access control and reviewed by a certified Records Officer before external release.

## 3. Section 508 / WCAG 2.1 AA Digital Accessibility
- All citizen-facing intake forms, portal trackers, and status notifications must meet WCAG 2.1 Level AA keyboard navigation, contrast, and screen-reader requirements.""",
}

ENTERPRISE_IT_SAMPLE: Dict[str, str] = {
    "id": "enterprise-it-itsm",
    "label": "Global Incident & Change Triage (ITSM)",
    "domain": "Enterprise IT (ITSM/ITOM)",
    "target": "ITSM + SPM Demand",
    "transcript_file_name": "global-it-ops-discovery-transcript.txt",
    "policy_file_name": "sox-soc2-change-governance.md",
    "transcript": """[Discovery Call — Apex Manufacturing Global IT Operations]
Attendees: Hannah Brooks (VP Service Operations), Devon Park (SRE Manager), Ravi Nair (IT SOX Compliance Officer).

Hannah: Our L1 service desk gets bombarded with 2,500+ monthly tickets from Slack, email, and monitoring alerts. Roughly 40% are misrouted between Cloud Infra, ERP Basis, and End-User Computing, stretching our P2 mean-time-to-acknowledge past 90 minutes when the SLA is 30 minutes.

Devon: Datadog and Azure Monitor webhooks push raw JSON dumps without CI correlation, so teams spend the first 45 minutes guessing which business service is impacted. We also have no unified intake linking recurring incident clusters into SPM Demand records for permanent problem remediation.

Ravi: SOX auditors flagged emergency changes executed without CAB approval evidence, linked change tickets, or post-implementation verification logs. If our AI triage assistant classifies an incoming production alert or change request with low confidence on CI impact or change risk, it must never auto-approve—route it straight to the on-call Change Manager.""",
    "policy_text": """# Apex Manufacturing — IT General Controls (SOX 404) & SOC 2 Change Governance

## 1. SOX 404 Segregation of Duties (ITGC-CH-01)
- No engineer may both author/deploy and approve their own production Change Request. All Standard/Normal/Emergency production changes require traceable peer or CAB approval timestamps linked to the originating incident/demand.

## 2. SOC 2 CC7.2 Monitoring & Incident Response
- P1/P2 service degradations must trigger automated acknowledgement within 30 minutes and maintain an immutable escalation and post-mortem audit log for 36 months.

## 3. Enterprise AI Triage Guardrails (IT-AI-STD-03)
- Automated categorization, CMDB CI matching, or change-risk scoring with confidence below 0.85 must route to a human L2 triage queue with full reasoning context before triggering runbooks or emergency workflows.""",
}

DOMAIN_SAMPLES: Dict[str, Dict[str, str]] = {
    "Healthcare & Life Sciences (HCLS)": HOSPITAL_REFERRAL_SAMPLE,
    "Public Sector / Government (PSDS)": PUBLIC_SECTOR_SAMPLE,
    "Enterprise IT (ITSM/ITOM)": ENTERPRISE_IT_SAMPLE,
}
