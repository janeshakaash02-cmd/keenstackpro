"""Deterministic Plan-to-Build analysis engine + optional Live AI client.

Zero external packages required: uses Python standard library only.
"""

from __future__ import annotations

import json
import re
import urllib.error
import urllib.parse
import urllib.request
from datetime import datetime, timezone
from typing import Any, Dict, List, Tuple

from app_data.samples import EPICS, UAT_CATEGORIES

VALID_PRIORITIES = {"High", "Medium", "Low"}
VALID_RISKS = {"High", "Medium", "Low"}
VALID_EFFORTS = {"Config Only", "Low Config", "Guided Setup"}
ALLOWED_UPLOAD_EXTS = (".txt", ".md", ".markdown", ".csv", ".log")
MAX_UPLOAD_BYTES = 2 * 1024 * 1024  # 2 MB


def count_words(text: str) -> int:
    if not isinstance(text, str):
        return 0
    stripped = text.strip()
    if not stripped:
        return 0
    return len(stripped.split())


def validate_and_read_upload(uploaded_file: Any) -> Tuple[bool, str, str]:
    """Defensively read a text-based Streamlit UploadedFile.

    Returns (ok, text_or_empty, filename_or_error).
    """
    try:
        name = str(getattr(uploaded_file, "name", "upload.txt") or "upload.txt")
        lower_name = name.lower()
        mime = str(getattr(uploaded_file, "type", "") or "").lower()
        has_valid_ext = lower_name.endswith(ALLOWED_UPLOAD_EXTS)
        is_text_mime = mime.startswith("text/") or mime in (
            "application/csv",
            "application/vnd.ms-excel",
        )

        if not has_valid_ext and not is_text_mime:
            return (
                False,
                "",
                f'"{name}" is an unsupported binary or document format. '
                "Please paste the extracted text below or upload a .txt, .md, or .csv file.",
            )

        raw_bytes: bytes = uploaded_file.getvalue()
        if len(raw_bytes) > MAX_UPLOAD_BYTES:
            return (
                False,
                "",
                f'"{name}" exceeds the 2 MB limit. Please upload a smaller file or paste an excerpt.',
            )
        if len(raw_bytes) == 0:
            return (
                False,
                "",
                f'"{name}" appears to be empty. Please upload another file or paste text directly.',
            )
        if b"\x00" in raw_bytes:
            return (
                False,
                "",
                f'"{name}" contains unreadable binary data. Please paste plain text or upload a UTF-8 .txt/.md/.csv file.',
            )

        text = raw_bytes.decode("utf-8", errors="replace").strip()
        if not text:
            return False, "", f'"{name}" contains no readable text.'
        return True, text, name
    except Exception as exc:  # noqa: BLE001
        return False, "", f"Could not read uploaded file: {exc}"


def _infer_pain_point(role: str, domain: str) -> str:
    lower = role.lower()
    if any(k in lower for k in ("referral", "coordinator")):
        return "High-volume fax/PDF intake requiring manual field extraction and triage"
    if any(k in lower for k in ("revenue", "billing", "auth")):
        return "Missing prior-auth IDs and expired payer details stalling scheduling"
    if any(k in lower for k in ("integration", "it ", "gis", "sre")):
        return "Cross-system synchronization, payload correlation, and avoiding duplicate records"
    if any(k in lower for k in ("director", "vp", "manager")):
        return "SLA visibility, automated escalations, and safe human-in-the-loop controls"
    if any(k in lower for k in ("sox", "compliance", "clerk")):
        return "Regulatory audit trails, access segregation, and statutory timelines"
    if domain == "Healthcare & Life Sciences (HCLS)":
        return "Streamlining patient referral turnaround with HIPAA-safe automation"
    return "Eliminating manual handoffs while maintaining full audit readiness"


def _extract_signals(transcript: str, policy_text: str, domain: str) -> Dict[str, Any]:
    combined = f"{transcript}\n{policy_text}".lower()

    has_fax = bool(re.search(r"\b(fax|pdf|scan|ocr|handwritten|paper|email box|outlook|attachment)\b", combined))
    has_ehr = bool(re.search(r"\b(epic|cerner|ehr|fhir|hl7|patient shell|interoperability)\b", combined))
    has_prior_auth = bool(re.search(r"\b(prior[\s-]?auth|payer|insurance|policy id|member id|icd-10|authorization)\b", combined))
    has_sla = bool(re.search(r"\b(sla|48[\s-]?hour|24[\s-]?hour|36[\s-]?hour|30[\s-]?min|business day|escalation|breach|deadline|statutory)\b", combined))
    has_hipaa = bool(re.search(r"\b(hipaa|phi|ephi|pii|minimum necessary|redaction|rbac|privacy|confidential)\b", combined))
    has_audit = bool(re.search(r"\b(audit|log|timestamp|retention|immutable|tamper|traceable|sox)\b", combined))
    has_ai_fallback = bool(re.search(r"\b(confidence|low[\s-]?confidence|human[\s-]?in[\s-]?the[\s-]?loop|blurry|illegible|ambiguous|dob|review queue|exception)\b", combined))
    has_dup = bool(re.search(r"\b(dual[\s-]?entry|duplicate|orphaned|re-type|manually copy|copy case)\b", combined))
    has_legacy = bool(re.search(r"\b(mainframe|sftp|xml|gis|webhook|datadog|azure monitor|api|legacy|spreadsheet)\b", combined))
    has_wcag = bool(re.search(r"\b(wcag|508|accessibility|screen[\s-]?reader|keyboard)\b", combined))
    has_sox = bool(re.search(r"\b(sox|soc\s?2|cab|segregation of duties|emergency change)\b", combined))

    sla_label = "48-hour SLA"
    if re.search(r"30[\s-]?min", combined):
        sla_label = "30-minute SLA"
    elif re.search(r"5[\s-]?business[\s-]?day", combined):
        sla_label = "5-business-day SLA"
    elif re.search(r"24[\s-]?hour", combined):
        sla_label = "24h target / 48h SLA"

    tags: List[str] = []
    if has_fax:
        tags.append("Unstructured Fax / PDF Intake")
    if has_prior_auth:
        tags.append("Prior-Auth & Payer Validation")
    if has_ehr:
        tags.append("EHR / FHIR R4 Sync")
    if has_legacy:
        tags.append("Legacy System Integration")
    if has_sla:
        tags.append(sla_label)
    if has_hipaa:
        tags.append("PHI / PII Access Governance")
    if has_audit:
        tags.append("Immutable Audit Logging")
    if has_ai_fallback:
        tags.append("AI Confidence Gate (0.85)")
    if has_dup:
        tags.append("Duplicate / Dual-Entry Risk")
    if has_wcag:
        tags.append("WCAG 2.1 AA Compliance")
    if has_sox:
        tags.append("SOX / CAB Controls")
    if not tags:
        tags = ["Structured Case Intake", "Role-Based Routing", "Audit & SLA Tracking"]

    stakeholders: List[Dict[str, str]] = []
    for match in re.finditer(r"([A-Z][a-zA-Z.'-]+\s+[A-Z][a-zA-Z.'-]+)\s*\(([^)]{3,48})\)", transcript):
        if len(stakeholders) >= 4:
            break
        person = match.group(1).strip()
        role = match.group(2).strip()
        if person and role:
            stakeholders.append(
                {"role": f"{person} — {role}", "painPoint": _infer_pain_point(role, domain)}
            )

    if not stakeholders:
        if domain == "Healthcare & Life Sciences (HCLS)":
            stakeholders = [
                {"role": "Referral Coordinator", "painPoint": "Manual re-keying of faxed packets and missing prior-auth IDs"},
                {"role": "Clinical Director", "painPoint": "Urgent SLA breaches and ambiguous AI routing without human review"},
                {"role": "Health IT Integration Lead", "painPoint": "Duplicate EHR shells and unverified FHIR/HL7 synchronization"},
            ]
        elif domain == "Public Sector / Government (PSDS)":
            stakeholders = [
                {"role": "Deputy Clerk", "painPoint": "Disconnected walk-in, email, and PDF intake channels"},
                {"role": "Records Officer", "painPoint": "Statutory FOIA deadlines and PII redaction compliance"},
                {"role": "GIS & Legacy Systems Lead", "painPoint": "Batch SFTP sync with legacy permitting mainframe"},
            ]
        else:
            stakeholders = [
                {"role": "VP Service Operations", "painPoint": "High ticket misrouting and P2 SLA acknowledgement breaches"},
                {"role": "SRE Manager", "painPoint": "Unenriched monitoring alerts lacking CMDB CI correlation"},
                {"role": "Compliance Officer", "painPoint": "Emergency changes lacking CAB approval and SOX audit trails"},
            ]

    return {"slaLabel": sla_label, "signalTags": tags, "stakeholders": stakeholders}


def _build_hcls(signals: Dict[str, Any], target: str) -> Dict[str, Any]:
    stories = [
        {
            "id": "US-101",
            "epic": "Intake & Triage",
            "title": "Omnichannel Fax & PDF Referral Ingestion",
            "role": "Referral Coordinator",
            "action": "automatically ingest incoming faxed PDF packets and shared inbox referrals into ServiceNow HCLS Referral Cases with Document Intelligence extraction",
            "outcome": "coordinators eliminate manual re-keying and start triage within minutes of receipt",
            "priority": "High",
            "points": 8,
            "servicenowModule": "Healthcare & Life Sciences Service Management + DocIntel" if target == "CSM / HCLS-SM" else f"{target} + DocIntel",
            "tags": ["DocIntel", "OCR", "Intake"],
            "acceptanceCriteria": [
                {
                    "given": "a multi-page PDF referral arrives via the connected eFax/email inbound flow",
                    "when": "ServiceNow processes the attachment through Document Intelligence",
                    "then": "a structured Referral Case is created with extracted Patient Name, DOB, Referring Provider, ICD-10 code, and Payer ID attached to the source PDF",
                },
                {
                    "given": "an attachment exceeds 20 pages or is password-protected",
                    "when": "automated ingestion evaluates the file",
                    "then": 'the case is still logged with an "Intake Processing Exception" work note and routed to the Intake Triage queue without dropping the referral',
                },
            ],
        },
        {
            "id": "US-102",
            "epic": "Intake & Triage",
            "title": "Automated Prior-Authorization & Completeness Gate",
            "role": "Revenue Cycle Specialist",
            "action": "automatically validate presence and format of insurance Member ID, Policy expiration, and Prior Authorization ID at intake",
            "outcome": "incomplete commercial payer referrals are caught in minutes rather than 36 hours later at scheduling",
            "priority": "High",
            "points": 5,
            "servicenowModule": "Flow Designer + Decision Tables",
            "tags": ["Prior-Auth", "CMS-0057-F", "Validation"],
            "acceptanceCriteria": [
                {
                    "given": "a commercial payer referral is submitted without a Prior Authorization ID",
                    "when": "the Intake Completeness Decision Table evaluates the record",
                    "then": 'the case state transitions to "Awaiting Info — Prior Auth Missing" and generates a masked missing-information task for the referring clinic',
                },
                {
                    "given": "the policy expiration date is earlier than the current date",
                    "when": "intake validation executes",
                    "then": 'an inline banner flags "Expired Coverage Detected" and blocks scheduling handoff until verified',
                },
            ],
        },
        {
            "id": "US-103",
            "epic": "Intake & Triage",
            "title": "Confidence-Gated Human-in-the-Loop Exception Queue",
            "role": "Lead Referral Coordinator",
            "action": "route any AI/OCR extraction scoring below 0.85 confidence on DOB, Member ID, Prior-Auth, or ICD-10 to a prioritized Human Review Queue with side-by-side PDF highlighting",
            "outcome": "blurry scans or ambiguous payer codes never get silently committed to the EHR or wrong specialty clinic",
            "priority": "High",
            "points": 5,
            "servicenowModule": "CSM Configurable Workspace + AI Confidence Gate",
            "tags": ["AI Governance", "HITL", "Quality"],
            "acceptanceCriteria": [
                {
                    "given": "a faxed referral returns a confidence score of 0.72 on Patient DOB",
                    "when": "the post-extraction Flow evaluates the confidence threshold (0.85)",
                    "then": 'automated EHR write-back is blocked and the task enters the "Human Exception Review" queue with confidence badge and highlighted source snippet',
                },
                {
                    "given": "a reviewer corrects and confirms the flagged field",
                    "when": 'the reviewer clicks "Approve & Release to Triage"',
                    "then": "the reviewer ID, timestamp, original AI value, and corrected value are written to the immutable audit log",
                },
            ],
        },
        {
            "id": "US-104",
            "epic": "Compliance & Routing",
            "title": "Specialty Urgency Routing & 48-Hour SLA Escalation Engine",
            "role": "Outpatient Care Director",
            "action": "route STAT oncology and cardiology referrals using deterministic SLA timers (24h target, 36h breach warning, 48h statutory limit) with automated escalation to the on-call nurse navigator",
            "outcome": "urgent referrals never miss SLA targets and ad-hoc escalation emails are retired",
            "priority": "High",
            "points": 5,
            "servicenowModule": "SLA Engine + Assignment Workbench",
            "tags": ["SLA", "CMS-0057-F", "Escalation"],
            "acceptanceCriteria": [
                {
                    "given": "an oncology referral is flagged Urgent / STAT",
                    "when": "it passes the intake gate",
                    "then": "a 24-hour internal target SLA and 48-hour hard SLA attach automatically and assign the case to the Oncology Navigation group",
                },
                {
                    "given": "an active urgent referral reaches 75% (36 hours) of its 48-hour SLA without scheduling confirmation",
                    "when": "the SLA warning trigger fires",
                    "then": "a PHI-masked escalation alert notifies the on-call nurse navigator and records a timeline event",
                },
            ],
        },
        {
            "id": "US-105",
            "epic": "Compliance & Routing",
            "title": "HIPAA Minimum-Necessary RBAC & Masked Notifications",
            "role": "Privacy & Compliance Officer",
            "action": "enforce field-level ACLs separating scheduling demographics from clinical diagnostic attachments and strip raw PHI from outbound emails",
            "outcome": "staff only view the minimum PHI required for their job function and outbound alerts remain HIPAA-compliant",
            "priority": "High",
            "points": 5,
            "servicenowModule": "ServiceNow ACLs + Notification Mail Scripts",
            "tags": ["HIPAA", "RBAC", "Security"],
            "acceptanceCriteria": [
                {
                    "given": 'a user holds only the "Referral Scheduler" role',
                    "when": "they open a Referral Case in Configurable Workspace",
                    "then": "demographic and prior-auth fields are visible while clinical pathology notes and raw SSN remain masked or hidden",
                },
                {
                    "given": "the platform dispatches an SLA escalation email or digest",
                    "when": "the notification mail script renders the subject and body",
                    "then": "only the Case Number, urgency tier, and deep link appear—zero patient names, DOBs, or clinical notes are emitted",
                },
            ],
        },
        {
            "id": "US-106",
            "epic": "Compliance & Routing",
            "title": "Immutable 6-Year Referral & AI Extraction Audit Trail",
            "role": "Internal Auditor",
            "action": "capture an immutable audit history of every referral status transition, PHI access event, payer decision code, and AI confidence score",
            "outcome": "CMS-0057-F and HIPAA Security Rule audits can be satisfied on demand with zero manual spreadsheet assembly",
            "priority": "Medium",
            "points": 3,
            "servicenowModule": "Platform Auditing + Compliance Workspace",
            "tags": ["Audit", "HIPAA §164.312(b)", "Retention"],
            "acceptanceCriteria": [
                {
                    "given": "a referral moves from New to Prior-Auth Verified to Scheduled",
                    "when": "an auditor views the Referral Compliance Audit report",
                    "then": "every transition displays actor identity, UTC timestamp, prior/new value, and linked payer decision code",
                },
            ],
        },
        {
            "id": "US-107",
            "epic": "Integration & Sync",
            "title": "Bi-Directional EHR FHIR R4 / HL7 Patient & Referral Sync",
            "role": "Health IT Integration Lead",
            "action": "synchronize verified ServiceNow Referral Cases with Epic via FHIR R4 ServiceRequest endpoints using deterministic patient-matching keys before record creation",
            "outcome": "duplicate patient shells and orphaned attachments are eliminated across Epic and ServiceNow",
            "priority": "High",
            "points": 13,
            "servicenowModule": "IntegrationHub Spoke + Custom FHIR Subflow",
            "tags": ["FHIR R4", "Epic", "IntegrationHub"],
            "acceptanceCriteria": [
                {
                    "given": 'a Referral Case is marked "Verified — Ready for EHR Sync"',
                    "when": "the IntegrationHub FHIR subflow queries Epic for matching MRN/Name/DOB",
                    "then": "an existing patient record is linked when confidence matches, preventing duplicate patient shell creation",
                },
                {
                    "given": "the Epic FHIR endpoint returns HTTP 429 or 503",
                    "when": "the outbound integration executes",
                    "then": "exponential backoff retry runs up to 3 times before creating a Dead-Letter Integration Task for IT support",
                },
            ],
        },
        {
            "id": "US-108",
            "epic": "Integration & Sync",
            "title": "Legacy Clinic Cerner HL7 Feed Reconciliation",
            "role": "Regional Clinic Integration Analyst",
            "action": "normalize incoming HL7 ORM/REF feeds from acquired regional Cerner clinics into the canonical HCLS Referral data model with idempotency keys",
            "outcome": "regional clinic referrals flow into the same ServiceNow workspace and SLA framework as main hospital referrals",
            "priority": "Medium",
            "points": 8,
            "servicenowModule": "IntegrationHub ETL + Transform Maps",
            "tags": ["Cerner", "HL7", "Deduplication"],
            "acceptanceCriteria": [
                {
                    "given": "a duplicate HL7 message arrives with an identical Message Control ID within 24 hours",
                    "when": "the Transform Map checks the idempotency table",
                    "then": 'the message is logged as "Deduplicated — Ignored" and does not spawn a second Referral Case',
                },
            ],
        },
        {
            "id": "US-109",
            "epic": "Integration & Sync",
            "title": "Executive Referral Cycle-Time & SPM Demand Feedback Dashboard",
            "role": "VP Outpatient Operations",
            "action": "track intake-to-schedule cycle times, SLA attainment %, missing prior-auth rate by clinic, and AI fallback volume in Performance Analytics",
            "outcome": "leadership prioritizes process fixes and feeds chronic bottlenecks directly into ServiceNow SPM Demand",
            "priority": "Low",
            "points": 3,
            "servicenowModule": "Performance Analytics + SPM Demand Integration",
            "tags": ["PA Dashboard", "KPIs", "SPM Demand"],
            "acceptanceCriteria": [
                {
                    "given": "at least 10 referrals have completed processing in the last 7 days",
                    "when": "leadership opens the Referral Operations Overview dashboard",
                    "then": "widgets accurately display Avg Triage Time, 48h SLA Compliance %, Prior-Auth Missing Rate, and Human Fallback %",
                },
            ],
        },
    ]

    ootb = [
        {
            "id": "OOTB-01",
            "requirement": "Referral Case lifecycle, patient record model & task hierarchy",
            "capability": "Healthcare & Life Sciences Service Management (HCLS-SM) core data model",
            "storeApp": "sn_hcls_core / ServiceNow Store",
            "effort": "Config Only",
            "notes": "Uses standard Patient, Practitioner, Healthcare Organization, and Referral Case tables with zero schema customization.",
        },
        {
            "id": "OOTB-02",
            "requirement": "Unified triage workspace for coordinators & nurse navigators",
            "capability": "CSM / HCLS Configurable Workspace with side-panel attachment preview",
            "storeApp": "Workspace Builder (OOTB)",
            "effort": "Low Config",
            "notes": "Replaces Outlook + legacy spreadsheet tracking with queues, SLA countdown timers, and templated work notes.",
        },
        {
            "id": "OOTB-03",
            "requirement": "Fax/PDF structured field extraction & confidence scoring",
            "capability": "ServiceNow Document Intelligence (DocIntel) extraction framework",
            "storeApp": "sn_docintel / Store App",
            "effort": "Guided Setup",
            "notes": "Supports human-in-the-loop validation UI and exposes per-field confidence scores directly to Flow Designer.",
        },
        {
            "id": "OOTB-04",
            "requirement": "48-hour SLA timers, warning triggers & escalation rules",
            "capability": "Platform SLA Definitions + Flow Designer notification triggers",
            "storeApp": "ServiceNow Platform (OOTB)",
            "effort": "Config Only",
            "notes": "Supports business-calendar schedules, 75% breach warning escalations, and automatic pause while awaiting clinic info.",
        },
        {
            "id": "OOTB-05",
            "requirement": "HIPAA RBAC field masking & immutable platform audit history",
            "capability": "Scoped ACLs, Data Classification & System Audit Tables",
            "storeApp": "Platform Security (OOTB)",
            "effort": "Config Only",
            "notes": "Separates scheduling vs. clinical roles without duplicating tables or writing fragile client scripts.",
        },
        {
            "id": "OOTB-06",
            "requirement": "Executive cycle-time & SLA breach reporting",
            "capability": "Performance Analytics (PA) dashboards & SPM Demand conversion",
            "storeApp": "PA Core / SPM (OOTB)",
            "effort": "Low Config",
            "notes": "Tracks referring-clinic rework rates and feeds systemic bottlenecks directly into SPM Demand.",
        },
    ]

    custom = [
        {
            "id": "GAP-01",
            "requirement": "Bi-directional Epic FHIR R4 patient matching & ServiceRequest write-back",
            "gapSummary": "Standard HCLS spokes provide read templates, not custom MRN/Name/DOB fuzzy-dedup write-back rules across Epic sandboxes and production.",
            "buildApproach": "Custom Flow Designer IntegrationHub subflow + REST step with OAuth 2.0 JWT bearer auth, idempotency cache, and exponential backoff.",
            "upgradeDebtRisk": "Medium",
            "mitigation": "Isolate all Epic payloads in a dedicated Scoped App with versioned IntegrationHub actions and contract tests.",
            "estimatedSprints": "1.5 Sprints",
        },
        {
            "id": "GAP-02",
            "requirement": "Legacy Cerner clinic HL7 ORM/REF feed normalization",
            "gapSummary": "Acquired clinics emit inconsistent HL7 Z-segments and non-standard specialty codes not recognized by base HCLS transforms.",
            "buildApproach": "Custom IntegrationHub ETL mapping layer + lookup crosswalk table for referring clinic codes and deduplication keys.",
            "upgradeDebtRisk": "High",
            "mitigation": "Externalize payer/specialty crosswalks as data-driven Decision Table rows so business admins update mappings with zero code.",
            "estimatedSprints": "1 Sprint",
        },
        {
            "id": "GAP-03",
            "requirement": "Confidence-gated AI exception routing & EHR write-back circuit breaker",
            "gapSummary": "Base DocIntel flags low-confidence fields visually, but requires custom gating logic to hard-block downstream EHR sync until human sign-off.",
            "buildApproach": "Custom Flow Designer subflow + Decision Table checking confidence < 0.85 on DOB, Member ID, Prior-Auth ID, and ICD-10.",
            "upgradeDebtRisk": "Low",
            "mitigation": "Keep threshold (0.85) stored in a System Property so compliance officers can tune sensitivity without deployments.",
            "estimatedSprints": "0.5 Sprint",
        },
    ]

    compliance = [
        {
            "id": "CMP-01",
            "source": "CMS-0057-F Interoperability Rule",
            "citation": "42 CFR § 422.122(c) — Expedited 48h Triage / 7-Day Standard Acknowledgement",
            "riskLevel": "High",
            "control": "Enforce 24h internal target, 36h warning escalation, and 48h hard SLA timers for STAT/urgent referrals with clinic acknowledgement logs.",
            "servicenowMechanism": "Task SLA Definitions + Flow Designer Escalation",
            "status": "Enforced",
        },
        {
            "id": "CMP-02",
            "source": "HIPAA Privacy Rule",
            "citation": "45 CFR § 164.502(b) & § 164.514(d) — Minimum Necessary Standard",
            "riskLevel": "High",
            "control": "Restrict clinical attachments and diagnostic notes to clinical roles; mask SSN and DOB in scheduling views and all outbound emails.",
            "servicenowMechanism": "Scoped Role ACLs + Masked Notification Mail Scripts",
            "status": "Enforced",
        },
        {
            "id": "CMP-03",
            "source": "Internal Clinical AI Policy",
            "citation": "AI-GOV-09 — 0.85 Extraction Confidence Human-in-the-Loop Gate",
            "riskLevel": "High",
            "control": "Block straight-through EHR write-back when OCR/AI confidence on DOB, Member ID, Prior-Auth, or ICD-10 falls below 0.85; queue for manual review.",
            "servicenowMechanism": "Decision Table + Human Exception Review Queue",
            "status": "Needs Review",
        },
        {
            "id": "CMP-04",
            "source": "HIPAA Security Rule",
            "citation": "45 CFR § 164.312(b) — Audit Controls & 6-Year Retention",
            "riskLevel": "Medium",
            "control": "Log immutable user/service identity, timestamps, field diffs, payer decision codes, and AI confidence scores for 6 years.",
            "servicenowMechanism": "Platform Table Auditing + Archive Policy Rule",
            "status": "Enforced",
        },
        {
            "id": "CMP-05",
            "source": "CMS-0057-F Prior-Auth Tracking",
            "citation": "42 CFR § 422.122(d) — Structured Missing-Info & Payer Decision Trail",
            "riskLevel": "Medium",
            "control": "Capture structured reason codes for every missing prior-authorization hold and FHIR-aligned status transition.",
            "servicenowMechanism": "Choice Reason Taxonomy + Structured API Export View",
            "status": "Needs Review",
        },
    ]

    uat = [
        {
            "id": "UAT-POS-01",
            "category": "Positive Happy Path Tests",
            "title": "Clean Digital Cardiology Referral End-to-End Flow",
            "linkedStoryId": "US-101",
            "preconditions": "Valid 3-page PDF referral with legible Patient DOB, active commercial Member ID, Prior-Auth ID, and ICD-10 code. Epic mock FHIR endpoint reachable.",
            "steps": [
                "Inject the sample referral PDF into the inbound eFax/email intake address.",
                "Wait for Document Intelligence extraction and verify all key fields score >= 0.90 confidence.",
                "Confirm the Prior-Auth completeness gate passes automatically.",
                "Verify SLA timer attaches (24h target / 48h statutory) and case routes to Cardiology Scheduling.",
                "Confirm FHIR R4 ServiceRequest sync returns HTTP 201 and populates the External EHR ID.",
            ],
            "expectedResult": 'Case reaches "Ready to Schedule" with zero manual re-keying, full audit trail, and single linked Epic record.',
            "result": "Pending",
        },
        {
            "id": "UAT-POS-02",
            "category": "Positive Happy Path Tests",
            "title": "PHI-Masked SLA Escalation Alert Delivery",
            "linkedStoryId": "US-105",
            "preconditions": "Active Urgent Oncology referral assigned to Oncology Navigation queue with test email sink enabled.",
            "steps": [
                "Advance the test SLA clock to 75% elapsed (36 hours).",
                "Trigger the scheduled SLA warning Flow action.",
                "Inspect the delivered escalation email subject, headers, and body payload.",
            ],
            "expectedResult": "On-call nurse navigator receives escalation with Case Number and deep link; zero patient names, SSNs, DOBs, or clinical notes appear.",
            "result": "Pending",
        },
        {
            "id": "UAT-POS-03",
            "category": "Positive Happy Path Tests",
            "title": "RBAC Minimum-Necessary View Check for Scheduler Role",
            "linkedStoryId": "US-105",
            "preconditions": 'Test account holding only the "Referral Scheduler" role (no clinical reviewer role).',
            "steps": [
                "Log in as the test Scheduler user and open a verified Referral Case in Configurable Workspace.",
                "Check visibility of demographics, prior-auth status, and scheduling fields.",
                "Attempt to open attached clinical pathology PDF and read raw SSN field.",
            ],
            "expectedResult": "Demographics and authorization fields are readable; clinical pathology note and raw SSN are blocked/masked.",
            "result": "Pending",
        },
        {
            "id": "UAT-NEG-01",
            "category": "Negative & Edge Case Tests",
            "title": "Missing Prior Authorization ID Caught at Intake",
            "linkedStoryId": "US-102",
            "preconditions": "Commercial payer referral packet containing valid demographics and ICD-10 code but blank Prior-Auth ID.",
            "steps": [
                "Submit the incomplete referral PDF via inbound intake.",
                "Observe the Automated Completeness Gate evaluation in Flow logs.",
                'Attempt to manually transition the case directly to "Ready to Schedule".',
            ],
            "expectedResult": 'State automatically sets to "Awaiting Info — Prior Auth Missing", scheduling handoff is blocked, and a clinic follow-up task is spawned.',
            "result": "Pending",
        },
        {
            "id": "UAT-NEG-02",
            "category": "Negative & Edge Case Tests",
            "title": "Duplicate HL7 Message & Epic Timeout Resilience",
            "linkedStoryId": "US-107",
            "preconditions": 'Existing Cerner HL7 message control ID "MSG-90482" already ingested within 24 hours; simulated HTTP 503 toggle available.',
            "steps": [
                'Replay HL7 message "MSG-90482" through the IntegrationHub ETL endpoint.',
                'Verify no duplicate Referral Case is created and log shows "Deduplicated — Ignored".',
                "Enable simulated HTTP 503 on the Epic FHIR endpoint and submit a verified referral.",
            ],
            "expectedResult": "Zero duplicate cases created; FHIR sync retries 3 times with backoff and logs a Dead-Letter Integration Task without dropping the case.",
            "result": "Pending",
        },
        {
            "id": "UAT-AI-01",
            "category": "AI Low-Confidence Human Fallback Tests",
            "title": "Blurry Fax Scan with Illegible Patient DOB (Score < 0.85)",
            "linkedStoryId": "US-103",
            "preconditions": "Degraded 150-DPI fax scan where handwritten Patient DOB is partially smudged.",
            "steps": [
                "Ingest the degraded fax PDF through Document Intelligence.",
                "Verify extracted DOB confidence returns below 0.85 (e.g., 0.61).",
                "Check whether outbound Epic FHIR sync is triggered automatically.",
                "Open the Human Exception Review Queue, inspect the highlighted source region, correct the DOB, and approve.",
            ],
            "expectedResult": "Automated EHR write-back is hard-blocked until human approval; after approval, both AI value and corrected value appear in audit history.",
            "result": "Pending",
        },
        {
            "id": "UAT-AI-02",
            "category": "AI Low-Confidence Human Fallback Tests",
            "title": "Ambiguous Payer Code & Missing Insurance Suffix Fallback",
            "linkedStoryId": "US-103",
            "preconditions": 'Referral fax listing truncated payer label "BCBS Reg." matching multiple commercial/Medicare plans.',
            "steps": [
                "Process the ambiguous payer packet through the intake Flow.",
                "Verify the confidence score on Payer ID falls below the 0.85 threshold.",
                "Confirm case routes to Revenue Cycle Human Review Queue rather than assigning an assumed payer plan.",
            ],
            "expectedResult": "No payer plan is auto-committed; reviewer receives top candidate matches plus side-by-side source PDF snippet to confirm accurately.",
            "result": "Pending",
        },
    ]

    summary = (
        f"Synthesized from {len(signals['signalTags'])} extracted operational signals for {target}. "
        f"Targets elimination of fax/PDF dual-entry, enforces {signals['slaLabel']} escalations with "
        "HIPAA minimum-necessary masking, and gates Epic/Cerner FHIR synchronization behind a 0.85 AI confidence threshold."
    )
    return {"stories": stories, "ootb": ootb, "custom": custom, "compliance": compliance, "uat": uat, "summary": summary}


def _build_psds(signals: Dict[str, Any], target: str) -> Dict[str, Any]:
    stories = [
        {
            "id": "US-101",
            "epic": "Intake & Triage",
            "title": "Unified WCAG 2.1 AA Citizen Permit & FOIA Portal",
            "role": "Resident / Applicant",
            "action": "submit building permits, zoning appeals, and FOIA requests through a single accessible self-service portal with instant tracking numbers",
            "outcome": "disconnected email and walk-in queues consolidate into one auditable intake channel",
            "priority": "High",
            "points": 5,
            "servicenowModule": target,
            "tags": ["WCAG 2.1 AA", "Self-Service", "Portal"],
            "acceptanceCriteria": [
                {
                    "given": "a citizen navigates the intake form using only keyboard controls and a screen reader",
                    "when": "they submit a FOIA request with required attachments",
                    "then": "a structured Public Records Case is created with a tracking number and accessible confirmation banner",
                }
            ],
        },
        {
            "id": "US-102",
            "epic": "Intake & Triage",
            "title": "Paper Scan & PDF Intake Digitization with Parcel Validation",
            "role": "Deputy Clerk",
            "action": "extract parcel numbers, applicant info, and notarized signature flags from scanned walk-in packets",
            "outcome": "incomplete submissions are flagged immediately instead of missing statutory response windows",
            "priority": "High",
            "points": 8,
            "servicenowModule": "Document Intelligence + Decision Tables",
            "tags": ["DocIntel", "Validation"],
            "acceptanceCriteria": [
                {
                    "given": "a permit scan lacks a parcel number or notarized signature",
                    "when": "intake validation executes",
                    "then": 'the case moves to "Pending Applicant Cure" and sends an automated deficiency notice',
                }
            ],
        },
        {
            "id": "US-103",
            "epic": "Compliance & Routing",
            "title": "Statutory 5-Day / 20-Day FOIA SLA Clock & Escalation",
            "role": "Records Officer",
            "action": "track the 5-business-day acknowledgement and 20-business-day fulfillment clocks automatically with escalation alerts",
            "outcome": "the agency avoids statutory non-compliance penalties and manual calendar tracking",
            "priority": "High",
            "points": 5,
            "servicenowModule": "Task SLA + Business Calendar Schedules",
            "tags": ["FOIA", "SLA", "Escalation"],
            "acceptanceCriteria": [
                {
                    "given": "a FOIA request reaches business day 4 without formal acknowledgement",
                    "when": "the SLA warning trigger runs",
                    "then": "the Records Officer receives a prioritized escalation task with one-click acknowledgement template",
                }
            ],
        },
        {
            "id": "US-104",
            "epic": "Compliance & Routing",
            "title": "PII Exemption Quarantine & Records Officer Redaction Queue",
            "role": "Records Officer",
            "action": "quarantine requests containing suspected SSN, driver license, or juvenile PII behind attribute-level ACLs until certified redaction review completes",
            "outcome": "exempt citizen data is never released accidentally through public records fulfillment",
            "priority": "High",
            "points": 5,
            "servicenowModule": "Attribute ACLs + AI Confidence Gate",
            "tags": ["PII", "Redaction", "AI Governance"],
            "acceptanceCriteria": [
                {
                    "given": "automated classification returns confidence below 0.85 on whether an attachment contains exempt PII",
                    "when": "routing evaluates the record",
                    "then": "external release actions are locked and the packet routes exclusively to the Certified Records Officer queue",
                }
            ],
        },
        {
            "id": "US-105",
            "epic": "Integration & Sync",
            "title": "GIS Parcel Registry Live Lookup Integration",
            "role": "Permit Reviewer",
            "action": "validate submitted addresses and parcel IDs against the municipal GIS REST endpoint in real time",
            "outcome": "clerks eliminate typo-driven rework and zoning misclassifications",
            "priority": "Medium",
            "points": 5,
            "servicenowModule": "IntegrationHub REST Spoke",
            "tags": ["GIS", "REST API"],
            "acceptanceCriteria": [
                {
                    "given": 'an applicant enters parcel ID "P-44109"',
                    "when": "the GIS lookup action fires",
                    "then": "zoning district, owner-of-record, and flood-zone flags auto-populate on the case",
                }
            ],
        },
        {
            "id": "US-106",
            "epic": "Integration & Sync",
            "title": "Legacy Permitting Mainframe Nightly SFTP XML Bridge",
            "role": "Enterprise Integration Lead",
            "action": "batch-export verified permit records as validated XML over SFTP and ingest overnight status acknowledgements",
            "outcome": "clerks stop manually re-keying records into the 1998 permitting mainframe",
            "priority": "High",
            "points": 8,
            "servicenowModule": "MID Server + IntegrationHub ETL",
            "tags": ["Mainframe", "SFTP", "XML"],
            "acceptanceCriteria": [
                {
                    "given": '15 permits reach "Approved for Sync" before midnight',
                    "when": "the scheduled SFTP export executes",
                    "then": "a schema-validated XML batch file transfers securely and reconciles morning ACK counts",
                }
            ],
        },
    ]

    ootb = [
        {
            "id": "OOTB-01",
            "requirement": "Citizen portal & unified permit/FOIA case tracking",
            "capability": "Public Sector Digital Services (PSDS) portal & case model",
            "storeApp": "sn_psds / ServiceNow Store",
            "effort": "Config Only",
            "notes": "Out-of-the-box WCAG 2.1 AA responsive patterns and case timelines.",
        },
        {
            "id": "OOTB-02",
            "requirement": "5-day / 20-day statutory FOIA SLA clocks",
            "capability": "Holiday-aware Business Calendar + Task SLA engine",
            "storeApp": "ServiceNow Platform (OOTB)",
            "effort": "Config Only",
            "notes": "Automatically excludes municipal holidays and weekends.",
        },
        {
            "id": "OOTB-03",
            "requirement": "Exempt PII quarantine & RBAC separation",
            "capability": "Scoped ACLs & Sensitive Attachment Security Policies",
            "storeApp": "Platform Security (OOTB)",
            "effort": "Low Config",
            "notes": "Prevents general clerk roles from viewing quarantined records.",
        },
        {
            "id": "OOTB-04",
            "requirement": "Paper scan extraction via OCR",
            "capability": "Document Intelligence (DocIntel) intake workflow",
            "storeApp": "sn_docintel / Store App",
            "effort": "Guided Setup",
            "notes": "Extracts parcel numbers and signature indicators with confidence scores.",
        },
    ]

    custom = [
        {
            "id": "GAP-01",
            "requirement": "Nightly SFTP XML batch bridge to 1998 permitting mainframe",
            "gapSummary": "Legacy mainframe lacks REST APIs and enforces fixed-order XML schemas with custom ACK reconciliation.",
            "buildApproach": "MID Server scheduled SFTP export + XSD validator + custom reconciliation table.",
            "upgradeDebtRisk": "High",
            "mitigation": "Encapsulate in a scoped adapter app so future mainframe replacement swaps cleanly.",
            "estimatedSprints": "1.5 Sprints",
        },
        {
            "id": "GAP-02",
            "requirement": "Real-time GIS REST parcel & zoning enrichment",
            "gapSummary": "Municipal GIS API uses custom Esri geometry attributes requiring field transformation.",
            "buildApproach": "IntegrationHub REST Action with cached lookup fallback.",
            "upgradeDebtRisk": "Low",
            "mitigation": "Store endpoint URLs and field mappings in Connection & Credential Aliases.",
            "estimatedSprints": "0.5 Sprint",
        },
    ]

    compliance = [
        {
            "id": "CMP-01",
            "source": "FOIA Statute § 5-14-3",
            "citation": "5-Business-Day Acknowledgement & 20-Business-Day Fulfillment",
            "riskLevel": "High",
            "control": "Enforce holiday-aware SLA timers with Day-4 escalation and tamper-evident extension notices.",
            "servicenowMechanism": "Business Calendar SLA + Flow Notifications",
            "status": "Enforced",
        },
        {
            "id": "CMP-02",
            "source": "Privacy Act Guideline § 12.4",
            "citation": "PII Redaction & Law-Enforcement Exemption Quarantine",
            "riskLevel": "High",
            "control": "Auto-quarantine attachments flagged with SSN/license/juvenile PII or low AI confidence until certified officer sign-off.",
            "servicenowMechanism": "Scoped ACLs + Human Redaction Queue",
            "status": "Needs Review",
        },
        {
            "id": "CMP-03",
            "source": "Section 508 / WCAG 2.1 AA",
            "citation": "Accessible Digital Citizen Intake & Tracking",
            "riskLevel": "Medium",
            "control": "Ensure keyboard navigation, focus states, aria labels, and 4.5:1 color contrast across all portal forms.",
            "servicenowMechanism": "Service Portal Theme Accessibility Audit",
            "status": "Enforced",
        },
    ]

    uat = [
        {
            "id": "UAT-POS-01",
            "category": "Positive Happy Path Tests",
            "title": "Accessible FOIA Submission & Day-1 Acknowledgement",
            "linkedStoryId": "US-101",
            "preconditions": "Citizen test user on keyboard-only navigation.",
            "steps": [
                "Submit a complete FOIA request via the portal.",
                "Verify tracking ID generation and instant confirmation email.",
                "Confirm 5-business-day and 20-business-day SLA timers attach.",
            ],
            "expectedResult": "Case is logged with statutory clocks excluding holidays and accessible markup verified.",
            "result": "Pending",
        },
        {
            "id": "UAT-NEG-01",
            "category": "Negative & Edge Case Tests",
            "title": "Permit Packet Missing Notarized Signature",
            "linkedStoryId": "US-102",
            "preconditions": "Scanned permit PDF lacking notarized signature page.",
            "steps": [
                "Upload the unsigned packet through clerk intake.",
                "Confirm deficiency flag triggers and blocks mainframe export batch.",
            ],
            "expectedResult": 'Case moves to "Pending Applicant Cure" with automated cure notice; excluded from SFTP XML export.',
            "result": "Pending",
        },
        {
            "id": "UAT-AI-01",
            "category": "AI Low-Confidence Human Fallback Tests",
            "title": "Ambiguous Exempt PII Detection Quarantine",
            "linkedStoryId": "US-104",
            "preconditions": "PDF containing partially obscured numeric ID resembling SSN.",
            "steps": [
                "Process document through AI classification.",
                "Verify confidence returns below 0.85 and triggers quarantine.",
                "Log in as standard clerk and confirm attachment is hidden.",
            ],
            "expectedResult": "Only the Certified Records Officer can open, redact, and release the record.",
            "result": "Pending",
        },
    ]

    summary = (
        f"Synthesized {len(signals['signalTags'])} civic modernization signals for {target}. "
        "Consolidates citizen intake on WCAG 2.1 AA portal workflows, enforces statutory FOIA SLA clocks, "
        "and protects exempt PII behind human redaction gates."
    )
    return {"stories": stories, "ootb": ootb, "custom": custom, "compliance": compliance, "uat": uat, "summary": summary}


def _build_itsm(signals: Dict[str, Any], target: str) -> Dict[str, Any]:
    stories = [
        {
            "id": "US-101",
            "epic": "Intake & Triage",
            "title": "CMDB-Enriched Datadog & Azure Monitor Alert Ingestion",
            "role": "SRE Engineer",
            "action": "ingest raw monitoring webhooks via Event Management, correlate CIs against the CMDB, and auto-route incidents to the owning service group",
            "outcome": "P2 acknowledgement drops under the 30-minute SLA instead of 90+ minutes of manual guessing",
            "priority": "High",
            "points": 8,
            "servicenowModule": "ITOM Event Management + CMDB",
            "tags": ["Event Mgmt", "CMDB", "Alerts"],
            "acceptanceCriteria": [
                {
                    "given": 'a P2 Datadog alert webhook fires for service "erp-billing-prod"',
                    "when": "Event Management applies CI binding rules",
                    "then": "an Incident opens bound to the owning CI and routes straight to ERP Basis with zero manual L1 triage",
                }
            ],
        },
        {
            "id": "US-102",
            "epic": "Intake & Triage",
            "title": "AI Triage Confidence Gate for Change Risk & CI Impact",
            "role": "Change Manager",
            "action": "route any AI-classified alert or Change Request scoring below 0.85 confidence directly to the L2/Change Manager human queue",
            "outcome": "automated workflows never auto-approve risky production changes or runbooks on uncertain signals",
            "priority": "High",
            "points": 5,
            "servicenowModule": "Predictive Intelligence + Flow Gate",
            "tags": ["AI Governance", "HITL", "Risk"],
            "acceptanceCriteria": [
                {
                    "given": "an incoming change request has CI impact confidence of 0.74",
                    "when": "the triage gate evaluates the confidence threshold (0.85)",
                    "then": "auto-approval is blocked and the Change Manager receives reasoning context for manual assessment",
                }
            ],
        },
        {
            "id": "US-103",
            "epic": "Compliance & Routing",
            "title": "SOX 404 Segregation-of-Duties Change Approval Enforcement",
            "role": "IT SOX Compliance Officer",
            "action": "block any requester from approving or deploying their own Normal or Emergency production Change Request",
            "outcome": "SOX 404 ITGC-CH-01 audit findings are permanently remediated inside the platform",
            "priority": "High",
            "points": 5,
            "servicenowModule": "Change Management Policies + CAB Workbench",
            "tags": ["SOX 404", "CAB", "SoD"],
            "acceptanceCriteria": [
                {
                    "given": "Engineer A authors a production Change Request",
                    "when": 'Engineer A attempts to click "Approve" on that record',
                    "then": "the UI and business rule reject the approval with a Segregation-of-Duties violation message",
                }
            ],
        },
        {
            "id": "US-104",
            "epic": "Compliance & Routing",
            "title": "P1/P2 30-Minute SLA Escalation & Immutable Post-Mortem Log",
            "role": "VP Service Operations",
            "action": "enforce 30-minute P1/P2 response SLAs with automated executive escalation and mandatory post-implementation review logs retained for 36 months",
            "outcome": "SOC 2 CC7.2 incident response controls are continuously evidenced",
            "priority": "High",
            "points": 5,
            "servicenowModule": "Task SLA + Major Incident Workbench",
            "tags": ["SOC 2", "SLA", "MIM"],
            "acceptanceCriteria": [
                {
                    "given": "a P2 incident remains unacknowledged at 20 minutes",
                    "when": "the SLA warning trigger fires",
                    "then": "the on-call SRE lead receives an automated escalation notice",
                }
            ],
        },
        {
            "id": "US-105",
            "epic": "Integration & Sync",
            "title": "Recurring Incident Cluster to SPM Demand Pipeline",
            "role": "Service Delivery Lead",
            "action": "automatically group recurring incident signatures into Problem records linked to ServiceNow SPM Demand for funded permanent fixes",
            "outcome": "chronic root causes receive structured engineering investment rather than endless L1 firefighting",
            "priority": "Medium",
            "points": 5,
            "servicenowModule": target,
            "tags": ["SPM Demand", "Problem Mgmt"],
            "acceptanceCriteria": [
                {
                    "given": "5 or more incidents link to the same CI/error signature within 14 days",
                    "when": "the weekly pattern review Flow executes",
                    "then": "a draft Problem and linked SPM Demand item are proposed for prioritization",
                }
            ],
        },
    ]

    ootb = [
        {
            "id": "OOTB-01",
            "requirement": "P1/P2 SLA timers, MIM Workbench & escalation routing",
            "capability": "ITSM Incident & Major Incident Management",
            "storeApp": "ServiceNow ITSM (OOTB)",
            "effort": "Config Only",
            "notes": "Standard 30-minute acknowledgement targets and comms templates.",
        },
        {
            "id": "OOTB-02",
            "requirement": "SOX Segregation-of-Duties & CAB Workbench",
            "capability": "Change Management Policies & Approval Rules",
            "storeApp": "ServiceNow ITSM Change (OOTB)",
            "effort": "Low Config",
            "notes": "Blocks self-approval deterministically via server-side policy.",
        },
        {
            "id": "OOTB-03",
            "requirement": "Problem-to-SPM Demand funding pipeline",
            "capability": "Strategic Portfolio Management (SPM) Demand Management",
            "storeApp": "ServiceNow SPM (OOTB)",
            "effort": "Config Only",
            "notes": "Links operational incident pain directly to investment backlog.",
        },
        {
            "id": "OOTB-04",
            "requirement": "Immutable 36-month SOC 2 audit logs",
            "capability": "Platform System Audit & Archive Rules",
            "storeApp": "Platform Core (OOTB)",
            "effort": "Config Only",
            "notes": "Retains full approval and post-implementation evidence.",
        },
    ]

    custom = [
        {
            "id": "GAP-01",
            "requirement": "Custom Datadog & Azure Monitor JSON payload normalization",
            "gapSummary": "Monitoring alerts omit standardized CI host tags required by OOTB Event Management rules.",
            "buildApproach": "Custom Event Transform Script + CMDB CI enrichment lookup table.",
            "upgradeDebtRisk": "Medium",
            "mitigation": "Use Event Management connector definitions instead of modifying core alert tables.",
            "estimatedSprints": "1 Sprint",
        },
        {
            "id": "GAP-02",
            "requirement": "AI 0.85 confidence circuit breaker for automated change risk scoring",
            "gapSummary": "Requires custom guardrail preventing auto-approval when historical CMDB correlation is sparse.",
            "buildApproach": "Flow Designer subflow + System Property threshold + L2 queue routing.",
            "upgradeDebtRisk": "Low",
            "mitigation": "Keep threshold configurable for safe progressive rollout.",
            "estimatedSprints": "0.5 Sprint",
        },
    ]

    compliance = [
        {
            "id": "CMP-01",
            "source": "SOX 404 (ITGC-CH-01)",
            "citation": "Segregation of Duties — Author Cannot Self-Approve Prod Change",
            "riskLevel": "High",
            "control": "Server-side approval policy blocks self-approval on Normal and Emergency production changes.",
            "servicenowMechanism": "Change Approval Policy + Business Rule",
            "status": "Enforced",
        },
        {
            "id": "CMP-02",
            "source": "SOC 2 CC7.2",
            "citation": "30-Min P1/P2 Response & 36-Month Incident Audit Log",
            "riskLevel": "High",
            "control": "Track automated acknowledgement timers and immutable post-mortem evidence for 36 months.",
            "servicenowMechanism": "Task SLA + Archive Policy Rule",
            "status": "Enforced",
        },
        {
            "id": "CMP-03",
            "source": "Internal AI Standard IT-AI-STD-03",
            "citation": "0.85 Confidence Floor on Automated Triage & Change Risk",
            "riskLevel": "High",
            "control": "Route low-confidence CI matching or change-risk classifications to L2 human triage queue.",
            "servicenowMechanism": "Decision Table + Human Fallback Queue",
            "status": "Needs Review",
        },
    ]

    uat = [
        {
            "id": "UAT-POS-01",
            "category": "Positive Happy Path Tests",
            "title": "Correlated P2 Alert Auto-Routes Under 30-Min SLA",
            "linkedStoryId": "US-101",
            "preconditions": "Valid Datadog JSON payload carrying known CMDB CI tag.",
            "steps": [
                "POST sample P2 webhook to Event Management endpoint.",
                "Verify CI binding resolves automatically.",
                "Confirm Incident routes to owning group with 30-minute SLA attached.",
            ],
            "expectedResult": "Incident opens pre-correlated and acknowledged inside SLA without L1 manual bounce.",
            "result": "Pending",
        },
        {
            "id": "UAT-NEG-01",
            "category": "Negative & Edge Case Tests",
            "title": "SOX Self-Approval Block on Emergency Change",
            "linkedStoryId": "US-103",
            "preconditions": "Engineer test account creates a production Emergency Change.",
            "steps": [
                "Attempt to approve the Change Request as the same author account.",
                "Verify server-side rejection and audit event logging.",
            ],
            "expectedResult": "Approval is denied with clear SoD policy message; CAB queue retains ownership.",
            "result": "Pending",
        },
        {
            "id": "UAT-AI-01",
            "category": "AI Low-Confidence Human Fallback Tests",
            "title": "Uncorrelated Alert with Sparse CI Signal (< 0.85)",
            "linkedStoryId": "US-102",
            "preconditions": "Webhook alert referencing decommissioned or ambiguous hostname.",
            "steps": [
                "Ingest alert with CI confidence score 0.58.",
                "Verify automated runbook does NOT fire.",
                "Confirm routing to L2 human triage queue with payload snapshot.",
            ],
            "expectedResult": "Automated action suppressed; L2 analyst resolves CI binding safely with audit history.",
            "result": "Pending",
        },
    ]

    summary = (
        f"Synthesized {len(signals['signalTags'])} IT Operations signals for {target}. "
        "Cuts alert misrouting with CMDB correlation, enforces SOX 404 Segregation-of-Duties, "
        "and ties recurring incidents into SPM Demand."
    )
    return {"stories": stories, "ootb": ootb, "custom": custom, "compliance": compliance, "uat": uat, "summary": summary}


def generate_deterministic_package(
    domain: str, target: str, transcript: str, policy_text: str
) -> Dict[str, Any]:
    safe_transcript = transcript or ""
    safe_policy = policy_text or ""
    signals = _extract_signals(safe_transcript, safe_policy, domain)

    if domain == "Public Sector / Government (PSDS)":
        built = _build_psds(signals, target)
    elif domain == "Enterprise IT (ITSM/ITOM)":
        built = _build_itsm(signals, target)
    else:
        built = _build_hcls(signals, target)

    total_scope = len(built["ootb"]) + len(built["custom"])
    ootb_pct = round((len(built["ootb"]) / total_scope) * 100) if total_scope > 0 else 0

    return {
        "metadata": {
            "generatedAt": datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M UTC"),
            "domain": domain,
            "target": target,
            "engineUsed": "demo",
            "providerLabel": "KeenStack Deterministic Engine",
            "transcriptWordCount": count_words(safe_transcript),
            "policyWordCount": count_words(safe_policy),
            "extractedSignals": signals["signalTags"],
            "stakeholders": signals["stakeholders"],
            "summary": built["summary"],
        },
        "stories": built["stories"],
        "scope": {
            "ootbItems": built["ootb"],
            "customItems": built["custom"],
            "ootbPercentage": ootb_pct,
            "customPercentage": 100 - ootb_pct,
        },
        "compliance": built["compliance"],
        "uat": built["uat"],
    }


def _strip_json_fences(text: str) -> str:
    trimmed = text.strip()
    fence = re.search(r"```(?:json)?\s*([\s\S]*?)```", trimmed, re.IGNORECASE)
    if fence:
        return fence.group(1).strip()
    first = trimmed.find("{")
    last = trimmed.rfind("}")
    if first != -1 and last > first:
        return trimmed[first : last + 1]
    return trimmed


def _as_str(val: Any, fallback: str = "") -> str:
    return val.strip() if isinstance(val, str) and val.strip() else fallback


def _as_int(val: Any, fallback: int = 5) -> int:
    if isinstance(val, (int, float)) and not isinstance(val, bool) and val > 0:
        return int(round(val))
    return fallback


def _validate_ai_package(
    raw: Any,
    domain: str,
    target: str,
    transcript: str,
    policy_text: str,
    provider_label: str,
) -> Dict[str, Any]:
    if not isinstance(raw, dict):
        raise ValueError("AI response was not a JSON object.")

    raw_stories = raw.get("stories")
    if not isinstance(raw_stories, list) or len(raw_stories) == 0:
        raise ValueError("AI response did not contain any user stories.")

    stories: List[Dict[str, Any]] = []
    for idx, item in enumerate(raw_stories[:18]):
        s = item if isinstance(item, dict) else {}
        epic = _as_str(s.get("epic"), EPICS[0])
        if epic not in EPICS:
            epic = EPICS[0]
        prio = _as_str(s.get("priority"), "Medium")
        if prio not in VALID_PRIORITIES:
            prio = "Medium"
        raw_ac = s.get("acceptanceCriteria") if isinstance(s.get("acceptanceCriteria"), list) else []
        acs = [
            {
                "given": _as_str(ac.get("given"), "the record is submitted with required inputs"),
                "when": _as_str(ac.get("when"), "the ServiceNow workflow processes the event"),
                "then": _as_str(ac.get("then"), "the expected state transition and audit entry are recorded"),
            }
            for ac in raw_ac[:5]
            if isinstance(ac, dict)
        ] or [
            {
                "given": "the intake record is created",
                "when": "the automated Flow executes",
                "then": "fields populate and status updates accurately",
            }
        ]
        tags = (
            [t.strip() for t in s.get("tags", []) if isinstance(t, str) and t.strip()][:4]
            if isinstance(s.get("tags"), list)
            else [epic.split()[0]]
        )
        stories.append(
            {
                "id": _as_str(s.get("id"), f"US-{101 + idx}"),
                "epic": epic,
                "title": _as_str(s.get("title"), f"ServiceNow Capability {idx + 1}"),
                "role": _as_str(s.get("role"), "Process Coordinator"),
                "action": _as_str(s.get("action"), "automate intake and routing in ServiceNow"),
                "outcome": _as_str(s.get("outcome"), "cycle time and compliance risk are reduced"),
                "priority": prio,
                "points": _as_int(s.get("points"), 5),
                "servicenowModule": _as_str(s.get("servicenowModule"), target),
                "tags": tags,
                "acceptanceCriteria": acs,
            }
        )

    raw_scope = raw.get("scope") if isinstance(raw.get("scope"), dict) else {}
    raw_ootb = raw_scope.get("ootbItems") if isinstance(raw_scope.get("ootbItems"), list) else []
    raw_custom = raw_scope.get("customItems") if isinstance(raw_scope.get("customItems"), list) else []

    ootb: List[Dict[str, Any]] = []
    for idx, item in enumerate(raw_ootb[:12]):
        o = item if isinstance(item, dict) else {}
        effort = _as_str(o.get("effort"), "Config Only")
        if effort not in VALID_EFFORTS:
            effort = "Config Only"
        ootb.append(
            {
                "id": _as_str(o.get("id"), f"OOTB-{idx + 1:02d}"),
                "requirement": _as_str(o.get("requirement"), "Standard platform workflow"),
                "capability": _as_str(o.get("capability"), "OOTB ServiceNow capability"),
                "storeApp": _as_str(o.get("storeApp"), "ServiceNow Store / Platform"),
                "effort": effort,
                "notes": _as_str(o.get("notes"), "Zero upgrade debt standard configuration."),
            }
        )

    custom: List[Dict[str, Any]] = []
    for idx, item in enumerate(raw_custom[:10]):
        g = item if isinstance(item, dict) else {}
        risk = _as_str(g.get("upgradeDebtRisk"), "Medium")
        if risk not in VALID_RISKS:
            risk = "Medium"
        custom.append(
            {
                "id": _as_str(g.get("id"), f"GAP-{idx + 1:02d}"),
                "requirement": _as_str(g.get("requirement"), "Custom integration requirement"),
                "gapSummary": _as_str(g.get("gapSummary"), "Requires custom Flow Designer or IntegrationHub work."),
                "buildApproach": _as_str(g.get("buildApproach"), "Scoped App + Flow Designer subflow"),
                "upgradeDebtRisk": risk,
                "mitigation": _as_str(g.get("mitigation"), "Isolate inside scoped application with automated tests."),
                "estimatedSprints": _as_str(g.get("estimatedSprints"), "1 Sprint"),
            }
        )

    if not ootb and not custom:
        raise ValueError("AI response did not include scope gap analysis items.")

    total_scope = len(ootb) + len(custom)
    ootb_pct = round((len(ootb) / total_scope) * 100)

    raw_comp = raw.get("compliance") if isinstance(raw.get("compliance"), list) else []
    compliance: List[Dict[str, Any]] = []
    for idx, item in enumerate(raw_comp[:12]):
        c = item if isinstance(item, dict) else {}
        risk = _as_str(c.get("riskLevel"), "Medium")
        if risk not in VALID_RISKS:
            risk = "Medium"
        status = _as_str(c.get("status"), "Needs Review")
        if status not in ("Enforced", "Needs Review"):
            status = "Needs Review"
        compliance.append(
            {
                "id": _as_str(c.get("id"), f"CMP-{idx + 1:02d}"),
                "source": _as_str(c.get("source"), "Enterprise Policy"),
                "citation": _as_str(c.get("citation"), "Relevant governance clause"),
                "riskLevel": risk,
                "control": _as_str(c.get("control"), "Enforce platform-level control and audit trail"),
                "servicenowMechanism": _as_str(c.get("servicenowMechanism"), "ACL / Flow Designer"),
                "status": status,
            }
        )

    raw_uat = raw.get("uat") if isinstance(raw.get("uat"), list) else []
    uat: List[Dict[str, Any]] = []
    for idx, item in enumerate(raw_uat[:15]):
        u = item if isinstance(item, dict) else {}
        cat = _as_str(u.get("category"), UAT_CATEGORIES[0])
        if cat not in UAT_CATEGORIES:
            cat = UAT_CATEGORIES[0]
        raw_steps = u.get("steps") if isinstance(u.get("steps"), list) else []
        steps = [st.strip() for st in raw_steps if isinstance(st, str) and st.strip()][:8]
        if not steps:
            steps = ["Execute the workflow scenario", "Verify outcome and audit log"]
        uat.append(
            {
                "id": _as_str(u.get("id"), f"UAT-{idx + 1:02d}"),
                "category": cat,
                "title": _as_str(u.get("title"), f"UAT Test Scenario {idx + 1}"),
                "preconditions": _as_str(u.get("preconditions"), "Test environment seeded with representative data."),
                "steps": steps,
                "expectedResult": _as_str(u.get("expectedResult"), "Workflow completes cleanly with expected state and logs."),
                "result": "Pending",
                "linkedStoryId": _as_str(u.get("linkedStoryId"), ""),
            }
        )

    meta = raw.get("metadata") if isinstance(raw.get("metadata"), dict) else {}
    return {
        "metadata": {
            "generatedAt": datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M UTC"),
            "domain": domain,
            "target": target,
            "engineUsed": "live",
            "providerLabel": provider_label,
            "transcriptWordCount": count_words(transcript),
            "policyWordCount": count_words(policy_text),
            "extractedSignals": (
                [x for x in meta.get("extractedSignals", []) if isinstance(x, str)][:10]
                if isinstance(meta.get("extractedSignals"), list)
                else ["Live AI Analysis"]
            ),
            "stakeholders": (
                [
                    {"role": x["role"], "painPoint": x["painPoint"]}
                    for x in meta.get("stakeholders", [])
                    if isinstance(x, dict)
                    and isinstance(x.get("role"), str)
                    and isinstance(x.get("painPoint"), str)
                ][:5]
                if isinstance(meta.get("stakeholders"), list)
                else []
            ),
            "summary": _as_str(meta.get("summary"), f"Live AI Plan-to-Build package generated for {target}."),
        },
        "stories": stories,
        "scope": {
            "ootbItems": ootb,
            "customItems": custom,
            "ootbPercentage": ootb_pct,
            "customPercentage": 100 - ootb_pct,
        },
        "compliance": compliance,
        "uat": uat,
    }


def _build_prompt(domain: str, target: str, transcript: str, policy_text: str) -> str:
    return (
        "You are a Principal ServiceNow Solutions Architect at KeenStack.\n"
        f'Analyze the Discovery Transcript and Compliance/SOP Policy for domain "{domain}" targeting "{target}".\n\n'
        "Return ONLY a strict valid JSON object with keys: metadata, stories, scope, compliance, uat.\n"
        '- metadata: {summary, extractedSignals[], stakeholders[{role, painPoint}]}\n'
        '- stories[]: {id, epic ("Intake & Triage"|"Compliance & Routing"|"Integration & Sync"), title, role, action, outcome, priority ("High"|"Medium"|"Low"), points, servicenowModule, tags[], acceptanceCriteria[{given, when, then}]}\n'
        '- scope: {ootbItems[{id, requirement, capability, storeApp, effort ("Config Only"|"Low Config"|"Guided Setup"), notes}], customItems[{id, requirement, gapSummary, buildApproach, upgradeDebtRisk ("Low"|"Medium"|"High"), mitigation, estimatedSprints}]}\n'
        '- compliance[]: {id, source, citation, riskLevel ("High"|"Medium"|"Low"), control, servicenowMechanism, status ("Enforced"|"Needs Review")}\n'
        '- uat[]: {id, category ("Positive Happy Path Tests"|"Negative & Edge Case Tests"|"AI Low-Confidence Human Fallback Tests"), title, preconditions, steps[], expectedResult, linkedStoryId}\n\n'
        f"--- DISCOVERY TRANSCRIPT ---\n{transcript[:12000]}\n\n"
        f"--- COMPLIANCE / POLICY TEXT ---\n{policy_text[:8000]}"
    )


def generate_with_live_ai(
    provider: str,
    api_key: str,
    model: str,
    base_url: str,
    domain: str,
    target: str,
    transcript: str,
    policy_text: str,
    timeout: int = 22,
) -> Dict[str, Any]:
    key = (api_key or "").strip()
    if not key:
        raise ValueError("No API key configured for Live AI mode.")

    prompt = _build_prompt(domain, target, transcript, policy_text)

    if provider == "gemini":
        chosen_model = (model or "gemini-2.0-flash").strip()
        provider_label = f"Gemini ({chosen_model})"
        endpoint = (
            "https://generativelanguage.googleapis.com/v1beta/models/"
            f"{urllib.parse.quote(chosen_model, safe='')}:generateContent"
            f"?key={urllib.parse.quote(key, safe='')}"
        )
        body = {
            "contents": [{"role": "user", "parts": [{"text": prompt}]}],
            "generationConfig": {"temperature": 0.25, "responseMimeType": "application/json"},
        }
        headers = {"Content-Type": "application/json"}
    else:
        chosen_model = (model or "gpt-4o-mini").strip()
        clean_base = (base_url or "https://api.openai.com/v1").strip().rstrip("/")
        provider_label = f"OpenAI-Compatible ({chosen_model})"
        endpoint = f"{clean_base}/chat/completions"
        body = {
            "model": chosen_model,
            "temperature": 0.25,
            "response_format": {"type": "json_object"},
            "messages": [
                {
                    "role": "system",
                    "content": "You are a ServiceNow Solutions Architect. Output ONLY valid JSON matching the requested schema.",
                },
                {"role": "user", "content": prompt},
            ],
        }
        headers = {
            "Content-Type": "application/json",
            "Authorization": f"Bearer {key}",
        }

    req = urllib.request.Request(
        endpoint,
        data=json.dumps(body).encode("utf-8"),
        headers=headers,
        method="POST",
    )

    try:
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            payload = json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as exc:
        raise RuntimeError(f"Live AI HTTP {exc.code} error.") from exc
    except urllib.error.URLError as exc:
        raise RuntimeError(f"Live AI network error: {exc.reason}") from exc
    except TimeoutError as exc:
        raise RuntimeError("Live AI request timed out.") from exc

    if provider == "gemini":
        candidates = payload.get("candidates") or []
        raw_text = (
            candidates[0].get("content", {}).get("parts", [{}])[0].get("text", "")
            if candidates
            else ""
        )
    else:
        choices = payload.get("choices") or []
        raw_text = choices[0].get("message", {}).get("content", "") if choices else ""

    if not raw_text:
        raise ValueError("Live AI returned an empty payload.")

    parsed = json.loads(_strip_json_fences(raw_text))
    return _validate_ai_package(parsed, domain, target, transcript, policy_text, provider_label)
