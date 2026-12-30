"""KeenStack Discovery-to-UAT Accelerator — Python / Streamlit Edition.

Zero-error, self-contained ServiceNow Plan-to-Build Copilot ready for
Streamlit Community Cloud (Main file path: streamlit_app.py).
"""

from __future__ import annotations

import html
import time
from typing import Any, Dict, List

import streamlit as st

from app_core.engine import (
    count_words,
    generate_deterministic_package,
    generate_with_live_ai,
    validate_and_read_upload,
)
from app_core.exporters import (
    build_full_package_markdown,
    build_printable_html_report,
    build_uat_scripts_csv,
    build_user_stories_csv,
    format_single_story_markdown,
    slugify_filename,
)
from app_data.samples import (
    DOMAIN_SAMPLES,
    EPICS,
    INDUSTRY_DOMAINS,
    SERVICENOW_TARGETS,
    UAT_CATEGORIES,
)

# ---------------------------------------------------------------------------
# Page Config (must be first Streamlit command)
# ---------------------------------------------------------------------------
st.set_page_config(
    page_title="Discovery-to-UAT Accelerator — KeenStack",
    page_icon="⚡",
    layout="wide",
    initial_sidebar_state="expanded",
)

# ---------------------------------------------------------------------------
# Enterprise Design System CSS (Slate 900 / Slate 50 / Teal / Amber / Rose)
# ---------------------------------------------------------------------------
CUSTOM_CSS = """
<style>
  :root {
    --ks-navy: #0F172A;
    --ks-surface: #F8FAFC;
    --ks-card: #FFFFFF;
    --ks-border: #E2E8F0;
    --ks-teal: #0D9488;
    --ks-amber: #D97706;
    --ks-rose: #E11D48;
  }

  .stApp {
    background-color: var(--ks-surface);
    color: var(--ks-navy);
  }

  /* Keep Streamlit toolbar seamlessly blended so it never looks like a clipping bar */
  [data-testid="stHeader"] {
    background: rgba(248, 250, 252, 0.92) !important;
    backdrop-filter: blur(8px);
    height: 3.5rem !important;
  }

  /* Main content clears Streamlit's fixed Deploy toolbar comfortably */
  .block-container,
  [data-testid="stMainBlockContainer"] {
    padding-top: 4.6rem !important;
    padding-bottom: 3rem !important;
    max-width: 1480px !important;
  }

  [data-testid="stSidebar"] {
    background-color: #FFFFFF;
    border-right: 1px solid var(--ks-border);
  }

  [data-testid="stSidebar"] .block-container,
  [data-testid="stSidebarUserContent"] {
    padding-top: 1.1rem !important;
  }

  /* Header Bar */
  .ks-header {
    background: #FFFFFF;
    border: 1px solid var(--ks-border);
    border-radius: 14px;
    padding: 14px 18px;
    margin-bottom: 14px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 14px;
    flex-wrap: wrap;
    box-shadow: 0 1px 2px rgba(15, 23, 42, 0.04);
  }
  .ks-brand {
    display: flex;
    align-items: center;
    gap: 12px;
  }
  .ks-logo {
    width: 40px;
    height: 40px;
    border-radius: 11px;
    background: #0F172A;
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
  }
  .ks-title {
    font-size: 1.12rem;
    font-weight: 700;
    color: #0F172A;
    letter-spacing: -0.015em;
    margin: 0;
    line-height: 1.2;
  }
  .ks-subtitle {
    font-size: 0.78rem;
    font-weight: 500;
    color: #64748B;
    margin: 2px 0 0;
  }
  .ks-badge-brand {
    font-size: 0.62rem;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.05em;
    background: #F1F5F9;
    color: #475569;
    border: 1px solid #E2E8F0;
    border-radius: 6px;
    padding: 2px 7px;
    margin-left: 8px;
    vertical-align: middle;
  }
  .ks-mode-pill {
    font-size: 0.74rem;
    font-weight: 600;
    padding: 5px 11px;
    border-radius: 999px;
    border: 1px solid #99F6E4;
    background: #F0FDFA;
    color: #0F766E;
    white-space: nowrap;
  }
  .ks-mode-pill.live {
    border-color: #FDE68A;
    background: #FFFBEB;
    color: #92400E;
  }

  /* KPI Cards */
  .ks-kpi-grid {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 12px;
    margin: 10px 0 16px;
  }
  @media (max-width: 900px) {
    .ks-kpi-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  }
  .ks-kpi {
    background: #FFFFFF;
    border: 1px solid var(--ks-border);
    border-radius: 12px;
    padding: 14px 16px;
    box-shadow: 0 1px 2px rgba(15, 23, 42, 0.04);
  }
  .ks-kpi-label {
    font-size: 0.68rem;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.05em;
    color: #64748B;
  }
  .ks-kpi-value {
    font-size: 1.55rem;
    font-weight: 700;
    color: #0F172A;
    margin-top: 4px;
    font-variant-numeric: tabular-nums;
    line-height: 1.15;
  }
  .ks-kpi-sub {
    font-size: 0.72rem;
    color: #64748B;
    margin-top: 4px;
  }
  .ks-bar {
    height: 6px;
    border-radius: 999px;
    background: #E2E8F0;
    overflow: hidden;
    display: flex;
    margin-top: 8px;
  }
  .ks-bar-teal { background: #0D9488; height: 100%; }
  .ks-bar-amber { background: #F59E0B; height: 100%; }
  .ks-bar-rose { background: #E11D48; height: 100%; }

  /* Generic Enterprise Card */
  .ks-card {
    background: #FFFFFF;
    border: 1px solid var(--ks-border);
    border-radius: 12px;
    padding: 15px 17px;
    margin-bottom: 10px;
    box-shadow: 0 1px 2px rgba(15, 23, 42, 0.03);
  }
  .ks-card-teal { border-left: 4px solid #0D9488; }
  .ks-card-amber { border-left: 4px solid #D97706; }
  .ks-card-rose { border-left: 4px solid #E11D48; }
  .ks-card-slate { border-left: 4px solid #94A3B8; }

  .ks-summary-box {
    background: #FFFFFF;
    border: 1px solid var(--ks-border);
    border-radius: 12px;
    padding: 14px 16px;
    margin-bottom: 12px;
  }
  .ks-callout-teal {
    background: #F0FDFA;
    border: 1px solid #99F6E4;
    color: #115E59;
    border-radius: 10px;
    padding: 10px 14px;
    font-size: 0.8rem;
    font-weight: 500;
    margin-bottom: 12px;
  }

  /* Badges */
  .ks-badge {
    display: inline-block;
    font-size: 0.68rem;
    font-weight: 700;
    padding: 2px 8px;
    border-radius: 6px;
    margin-right: 5px;
    margin-bottom: 3px;
    line-height: 1.4;
  }
  .ks-b-id { background: #F1F5F9; color: #0F172A; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; }
  .ks-b-teal { background: #F0FDFA; color: #0F766E; border: 1px solid #99F6E4; }
  .ks-b-indigo { background: #EEF2FF; color: #3730A3; border: 1px solid #C7D2FE; }
  .ks-b-amber { background: #FFFBEB; color: #92400E; border: 1px solid #FDE68A; }
  .ks-b-rose { background: #FFF1F2; color: #BE123C; border: 1px solid #FECDD3; }
  .ks-b-slate { background: #F1F5F9; color: #475569; border: 1px solid #E2E8F0; }
  .ks-b-navy { background: #0F172A; color: #FFFFFF; }
  .ks-signal-pill {
    display: inline-block;
    background: #F1F5F9;
    color: #334155;
    font-size: 0.68rem;
    font-weight: 600;
    border-radius: 999px;
    padding: 2px 9px;
    margin: 2px 4px 2px 0;
  }

  /* Empty state */
  .ks-empty {
    background: #FFFFFF;
    border: 1px solid var(--ks-border);
    border-radius: 16px;
    padding: 36px 28px;
    text-align: center;
    margin-top: 8px;
  }
  .ks-empty-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 12px;
    text-align: left;
    margin-top: 22px;
    max-width: 720px;
    margin-left: auto;
    margin-right: auto;
  }
  @media (max-width: 700px) {
    .ks-empty-grid { grid-template-columns: 1fr; }
  }
  .ks-empty-item {
    background: #F8FAFC;
    border: 1px solid #E2E8F0;
    border-radius: 10px;
    padding: 12px 14px;
  }

  /* Scope headers */
  .ks-col-header-teal {
    background: #F0FDFA;
    border: 1px solid #99F6E4;
    border-radius: 10px;
    padding: 10px 14px;
    margin-bottom: 10px;
    color: #134E4A;
  }
  .ks-col-header-amber {
    background: #FFFBEB;
    border: 1px solid #FDE68A;
    border-radius: 10px;
    padding: 10px 14px;
    margin-bottom: 10px;
    color: #78350F;
  }

  /* UAT category headers */
  .ks-cat-header {
    border-radius: 10px;
    padding: 10px 14px;
    margin: 14px 0 8px;
    border: 1px solid;
  }
  .ks-cat-pos { background: #F0FDFA; border-color: #99F6E4; color: #134E4A; }
  .ks-cat-neg { background: #FFFBEB; border-color: #FDE68A; color: #78350F; }
  .ks-cat-ai { background: #FFF1F2; border-color: #FECDD3; color: #881337; }

  .ks-gherkin {
    background: #F8FAFC;
    border: 1px solid #E2E8F0;
    border-radius: 8px;
    padding: 9px 12px;
    margin-bottom: 6px;
    font-size: 0.79rem;
    line-height: 1.5;
  }
  .ks-word-badge {
    font-size: 0.68rem;
    font-weight: 700;
    color: #0F766E;
    background: #F0FDFA;
    border: 1px solid #99F6E4;
    border-radius: 999px;
    padding: 1px 8px;
    display: inline-block;
    margin-bottom: 4px;
  }

  /* Tabs polish */
  .stTabs [data-baseweb="tab-list"] {
    gap: 6px;
    background: #FFFFFF;
    padding: 6px;
    border-radius: 12px;
    border: 1px solid var(--ks-border);
  }
  .stTabs [data-baseweb="tab"] {
    border-radius: 8px;
    padding: 8px 14px;
    font-weight: 600;
    font-size: 0.82rem;
    min-height: 44px;
  }
  .stTabs [aria-selected="true"] {
    background-color: #0F172A !important;
    color: #FFFFFF !important;
  }

  /* Comfortable touch targets */
  .stButton > button, .stDownloadButton > button {
    min-height: 44px;
    border-radius: 10px;
    font-weight: 600;
    font-size: 0.82rem;
  }
</style>
"""
st.markdown(CUSTOM_CSS, unsafe_allow_html=True)

# ---------------------------------------------------------------------------
# Session State Defaults
# ---------------------------------------------------------------------------
def _init_state() -> None:
    defaults: Dict[str, Any] = {
        "domain_val": INDUSTRY_DOMAINS[0],
        "target_val": SERVICENOW_TARGETS[0],
        "transcript_text": "",
        "transcript_file": "",
        "policy_text": "",
        "policy_file": "",
        "engine_mode": "Demo Engine (Instant)",
        "ai_provider": "OpenAI-Compatible",
        "ai_api_key": "",
        "ai_model": "gpt-4o-mini",
        "ai_base_url": "https://api.openai.com/v1",
        "result_pkg": None,
        "story_epic_filter": "All",
        "story_search": "",
        "last_upload_hash_t": "",
        "last_upload_hash_p": "",
        "notice": None,  # tuple (level, message)
    }
    for k, v in defaults.items():
        if k not in st.session_state:
            st.session_state[k] = v


_init_state()


def _load_sample(domain_name: str) -> None:
    sample = DOMAIN_SAMPLES.get(domain_name)
    if not sample:
        return
    st.session_state["domain_val"] = sample["domain"]
    st.session_state["target_val"] = sample["target"]
    st.session_state["transcript_text"] = sample["transcript"]
    st.session_state["transcript_file"] = sample["transcript_file_name"]
    st.session_state["policy_text"] = sample["policy_text"]
    st.session_state["policy_file"] = sample["policy_file_name"]
    st.session_state["notice"] = (
        "success",
        f'Loaded "{sample["label"]}". Click **Generate Plan-to-Build Package** to run analysis.',
    )


def _reset_workspace() -> None:
    st.session_state["transcript_text"] = ""
    st.session_state["transcript_file"] = ""
    st.session_state["policy_text"] = ""
    st.session_state["policy_file"] = ""
    st.session_state["result_pkg"] = None
    st.session_state["story_epic_filter"] = "All"
    st.session_state["story_search"] = ""
    st.session_state["last_upload_hash_t"] = ""
    st.session_state["last_upload_hash_p"] = ""
    st.session_state["notice"] = ("info", "Workspace cleared. Ready for a fresh discovery session.")


def _toggle_compliance(rule_id: str) -> None:
    pkg = st.session_state.get("result_pkg")
    if not pkg:
        return
    for r in pkg.get("compliance", []):
        if r.get("id") == rule_id:
            r["status"] = "Needs Review" if r.get("status") == "Enforced" else "Enforced"
            break


def _set_uat_result(test_id: str, widget_key: str) -> None:
    pkg = st.session_state.get("result_pkg")
    new_val = st.session_state.get(widget_key, "Pending")
    if not pkg:
        return
    for t in pkg.get("uat", []):
        if t.get("id") == test_id:
            t["result"] = new_val
            break


def _reset_all_uat() -> None:
    pkg = st.session_state.get("result_pkg")
    if not pkg:
        return
    for t in pkg.get("uat", []):
        t["result"] = "Pending"
        wk = f"uat_radio_{t['id']}"
        if wk in st.session_state:
            st.session_state[wk] = "Pending"
    st.session_state["notice"] = ("info", "All UAT test scripts reset to Pending.")


def _run_generation() -> None:
    transcript = st.session_state.get("transcript_text", "")
    policy = st.session_state.get("policy_text", "")
    domain = st.session_state.get("domain_val", INDUSTRY_DOMAINS[0])
    target = st.session_state.get("target_val", SERVICENOW_TARGETS[0])
    mode = st.session_state.get("engine_mode", "Demo Engine (Instant)")

    if not transcript.strip() and not policy.strip():
        st.session_state["notice"] = ("warning", "Please upload or paste at least one document first.")
        return

    stages = [
        "Parsing discovery transcript & stakeholders...",
        "Cross-referencing policy & compliance clauses...",
        "Mapping OOTB Store apps vs. custom Flow Designer gaps...",
        "Generating ServiceNow User Stories & UAT test suite...",
    ]

    progress_bar = st.progress(0, text=stages[0])
    status_box = st.status("Building Plan-to-Build Package...", expanded=True)
    generated_pkg = None
    fallback_reason = ""

    try:
        for idx, stage in enumerate(stages):
            status_box.write(f"✓ {stage}" if idx < len(stages) - 1 else f"⏳ {stage}")
            progress_bar.progress(int(((idx + 1) / len(stages)) * 100), text=stage)
            time.sleep(0.55)

        if mode == "Live AI (API Key)":
            api_key = st.session_state.get("ai_api_key", "").strip()
            provider = "gemini" if st.session_state.get("ai_provider") == "Google Gemini" else "openai"
            if not api_key:
                fallback_reason = "No API key configured for Live AI mode."
            else:
                try:
                    generated_pkg = generate_with_live_ai(
                        provider=provider,
                        api_key=api_key,
                        model=st.session_state.get("ai_model", ""),
                        base_url=st.session_state.get("ai_base_url", "https://api.openai.com/v1"),
                        domain=domain,
                        target=target,
                        transcript=transcript,
                        policy_text=policy,
                    )
                except Exception as exc:  # noqa: BLE001
                    fallback_reason = str(exc) or "Live AI request failed."

        if generated_pkg is None:
            generated_pkg = generate_deterministic_package(
                domain=domain,
                target=target,
                transcript=transcript,
                policy_text=policy,
            )

        # Clear stale UAT radio widget state so new package renders cleanly as Pending
        for k in list(st.session_state.keys()):
            if k.startswith("uat_radio_"):
                del st.session_state[k]

        st.session_state["result_pkg"] = generated_pkg
        st.session_state["story_epic_filter"] = "All"
        st.session_state["story_search"] = ""
        status_box.update(label="Plan-to-Build Package Ready", state="complete", expanded=False)
        progress_bar.empty()

        if fallback_reason:
            st.session_state["notice"] = (
                "warning",
                f"Live AI fallback triggered ({fallback_reason}). Generated realistic deterministic output cleanly.",
            )
        else:
            st.session_state["notice"] = (
                "success",
                f"Generated {len(generated_pkg['stories'])} User Stories, "
                f"{len(generated_pkg['compliance'])} Compliance Rules & "
                f"{len(generated_pkg['uat'])} UAT Test Scripts.",
            )
    except Exception as exc:  # noqa: BLE001
        status_box.update(label="Generation interrupted", state="error", expanded=True)
        progress_bar.empty()
        st.session_state["notice"] = ("error", f"Could not generate package: {exc}")


# ---------------------------------------------------------------------------
# Sidebar — Input Hub
# ---------------------------------------------------------------------------
with st.sidebar:
    st.markdown("### Input Hub")
    st.caption("Quick-start presets or upload/paste client discovery docs.")

    st.button(
        "✨ Load Sample Hospital Referral Demo",
        on_click=_load_sample,
        args=("Healthcare & Life Sciences (HCLS)",),
        type="primary",
        use_container_width=True,
        key="btn_sidebar_hcls",
    )

    c_p1, c_p2 = st.columns(2)
    with c_p1:
        st.button(
            "🏛️ Civic / FOIA",
            on_click=_load_sample,
            args=("Public Sector / Government (PSDS)",),
            use_container_width=True,
            key="btn_sidebar_psds",
        )
    with c_p2:
        st.button(
            "🖥️ IT Ops / SOX",
            on_click=_load_sample,
            args=("Enterprise IT (ITSM/ITOM)",),
            use_container_width=True,
            key="btn_sidebar_itsm",
        )

    st.divider()

    st.selectbox(
        "Industry Domain",
        INDUSTRY_DOMAINS,
        key="domain_val",
    )
    st.selectbox(
        "ServiceNow Target",
        SERVICENOW_TARGETS,
        key="target_val",
    )

    st.divider()

    # Card 1: Client Discovery Call Transcript
    st.markdown("**Client Discovery Call Transcript**")
    t_upload = st.file_uploader(
        "Upload transcript (.txt, .md, .csv)",
        type=None,  # Accept any so we can reject unsupported binary files gracefully
        key="uploader_transcript",
        label_visibility="collapsed",
    )
    if t_upload is not None:
        t_sig = f"{t_upload.name}:{t_upload.size}"
        if t_sig != st.session_state.get("last_upload_hash_t"):
            st.session_state["last_upload_hash_t"] = t_sig
            ok, text, info = validate_and_read_upload(t_upload)
            if ok:
                st.session_state["transcript_text"] = text
                st.session_state["transcript_file"] = info
                st.success(f"Loaded: {info}")
            else:
                st.warning(info)
    if st.session_state.get("transcript_file"):
        st.caption(f"📄 {st.session_state['transcript_file']}")

    t_words = count_words(st.session_state.get("transcript_text", ""))
    st.markdown(
        f'<span class="ks-word-badge">{t_words} {"word" if t_words == 1 else "words"}</span>',
        unsafe_allow_html=True,
    )
    st.text_area(
        "Discovery Transcript",
        height=140,
        placeholder="Paste client discovery transcript here or upload a .txt / .md / .csv file...",
        key="transcript_text",
        label_visibility="collapsed",
    )

    # Card 2: Compliance / SOP / Policy Document
    st.markdown("**Compliance / SOP / Policy Document**")
    p_upload = st.file_uploader(
        "Upload policy (.txt, .md, .csv)",
        type=None,
        key="uploader_policy",
        label_visibility="collapsed",
    )
    if p_upload is not None:
        p_sig = f"{p_upload.name}:{p_upload.size}"
        if p_sig != st.session_state.get("last_upload_hash_p"):
            st.session_state["last_upload_hash_p"] = p_sig
            ok, text, info = validate_and_read_upload(p_upload)
            if ok:
                st.session_state["policy_text"] = text
                st.session_state["policy_file"] = info
                st.success(f"Loaded: {info}")
            else:
                st.warning(info)
    if st.session_state.get("policy_file"):
        st.caption(f"🛡️ {st.session_state['policy_file']}")

    p_words = count_words(st.session_state.get("policy_text", ""))
    st.markdown(
        f'<span class="ks-word-badge">{p_words} {"word" if p_words == 1 else "words"}</span>',
        unsafe_allow_html=True,
    )
    st.text_area(
        "Compliance Policy",
        height=130,
        placeholder="Paste compliance SOP, HIPAA/CMS/FOIA/SOX excerpts here or upload a .txt / .md file...",
        key="policy_text",
        label_visibility="collapsed",
    )

    can_generate = bool(
        st.session_state.get("transcript_text", "").strip()
        or st.session_state.get("policy_text", "").strip()
    )

    gen_clicked = st.button(
        "🚀 Generate Plan-to-Build Package",
        disabled=not can_generate,
        type="primary",
        use_container_width=True,
        key="btn_generate",
    )
    st.button(
        "↺ Clear Workspace",
        on_click=_reset_workspace,
        use_container_width=True,
        key="btn_clear",
    )

    st.divider()
    with st.expander("⚙️ Engine Mode & Live AI Key", expanded=False):
        st.radio(
            "Analysis Engine",
            ["Demo Engine (Instant)", "Live AI (API Key)"],
            key="engine_mode",
        )
        if st.session_state["engine_mode"] == "Live AI (API Key)":
            st.caption(
                "Stored strictly in your session memory. If a request fails, times out, "
                "or has no key, the app gracefully falls back to the deterministic engine."
            )
            st.selectbox(
                "Provider",
                ["OpenAI-Compatible", "Google Gemini"],
                key="ai_provider",
            )
            st.text_input(
                "API Key",
                type="password",
                placeholder="sk-... or AIza...",
                key="ai_api_key",
            )
            default_model = (
                "gemini-2.0-flash"
                if st.session_state["ai_provider"] == "Google Gemini"
                else "gpt-4o-mini"
            )
            st.text_input(
                "Model",
                placeholder=default_model,
                key="ai_model",
            )
            if st.session_state["ai_provider"] == "OpenAI-Compatible":
                st.text_input(
                    "Base URL",
                    key="ai_base_url",
                )

# ---------------------------------------------------------------------------
# Top Header Bar
# ---------------------------------------------------------------------------
is_live = st.session_state["engine_mode"] == "Live AI (API Key)"
mode_class = "ks-mode-pill live" if is_live else "ks-mode-pill"
mode_text = "🔑 Live AI (API Key)" if is_live else "⚡ Demo Engine (Instant)"

st.markdown(
    f"""
    <div class="ks-header">
      <div class="ks-brand">
        <div class="ks-logo">
          <svg viewBox="0 0 36 36" width="24" height="24" fill="none" aria-hidden="true">
            <path d="M7 13L18 7L29 13L18 19L7 13Z" fill="#0D9488" />
            <path d="M7 19L18 25L29 19" stroke="#14B8A6" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" />
            <path d="M7 24.5L18 30.5L29 24.5" stroke="#F8FAFC" stroke-opacity="0.92" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" />
          </svg>
        </div>
        <div>
          <p class="ks-title">Discovery-to-UAT Accelerator<span class="ks-badge-brand">KeenStack</span></p>
          <p class="ks-subtitle">ServiceNow Plan-to-Build Copilot</p>
        </div>
      </div>
      <div>
        <span class="{mode_class}">{html.escape(mode_text)}</span>
      </div>
    </div>
    """,
    unsafe_allow_html=True,
)

# Run generation right under the header if triggered
if gen_clicked:
    _run_generation()

# Notice / Toast Banner
notice = st.session_state.get("notice")
if notice:
    level, msg = notice
    if level == "success":
        st.success(msg)
    elif level == "warning":
        st.warning(msg)
    elif level == "error":
        st.error(msg)
    else:
        st.info(msg)
    st.session_state["notice"] = None

# ---------------------------------------------------------------------------
# Main Workspace — Empty State vs. Populated Deliverable Suite
# ---------------------------------------------------------------------------
pkg: Dict[str, Any] | None = st.session_state.get("result_pkg")

if not pkg:
    st.markdown(
        """
        <div class="ks-empty">
          <div style="font-size:2rem; margin-bottom:6px;">⚡</div>
          <h2 style="margin:0; font-size:1.35rem; font-weight:700; color:#0F172A;">
            Turn messy discovery notes into build-ready ServiceNow deliverables
          </h2>
          <p style="max-width:620px; margin:10px auto 0; font-size:0.86rem; color:#475569; line-height:1.55;">
            Upload a client discovery transcript and compliance/SOP policy in the left <b>Input Hub</b> — or click
            <b>Load Sample Hospital Referral Demo</b> — to generate SPM-ready User Stories, OOTB vs. Custom Scope Gap
            analysis, Compliance &amp; AI Governance controls, and interactive UAT Test Scripts.
          </p>
          <div class="ks-empty-grid">
            <div class="ks-empty-item">
              <div style="font-weight:700; font-size:0.82rem; color:#0F172A;">📋 User Stories &amp; Gherkin AC</div>
              <div style="font-size:0.75rem; color:#64748B; margin-top:3px;">Epic-grouped backlog structured for ServiceNow SPM Demand.</div>
            </div>
            <div class="ks-empty-item">
              <div style="font-weight:700; font-size:0.82rem; color:#0F172A;">🧩 OOTB vs. Custom Scope Gap</div>
              <div style="font-size:0.75rem; color:#64748B; margin-top:3px;">Upgrade debt risk scoring with recommended mitigations.</div>
            </div>
            <div class="ks-empty-item">
              <div style="font-weight:700; font-size:0.82rem; color:#0F172A;">🛡️ Compliance &amp; AI Governance</div>
              <div style="font-size:0.75rem; color:#64748B; margin-top:3px;">Exact policy citations mapped to ACLs and audit logs.</div>
            </div>
            <div class="ks-empty-item">
              <div style="font-weight:700; font-size:0.82rem; color:#0F172A;">✅ Interactive UAT Script Pack</div>
              <div style="font-size:0.75rem; color:#64748B; margin-top:3px;">Live Pass/Fail toggles with AI low-confidence fallback tests.</div>
            </div>
          </div>
        </div>
        """,
        unsafe_allow_html=True,
    )
    st.markdown("")
    col_l, col_m, col_r = st.columns([1, 2, 1])
    with col_m:
        st.button(
            "✨ Load Sample Hospital Referral Demo",
            on_click=_load_sample,
            args=("Healthcare & Life Sciences (HCLS)",),
            type="primary",
            use_container_width=True,
            key="btn_empty_load_hcls",
        )
else:
    try:
        meta = pkg["metadata"]
        stories: List[Dict[str, Any]] = pkg["stories"]
        scope: Dict[str, Any] = pkg["scope"]
        compliance: List[Dict[str, Any]] = pkg["compliance"]
        uat: List[Dict[str, Any]] = pkg["uat"]

        # Context Summary Card
        signals_html = "".join(
            f'<span class="ks-signal-pill">{html.escape(str(sig))}</span>'
            for sig in meta.get("extractedSignals", [])[:7]
        )
        stakeholder_count = len(meta.get("stakeholders", []))
        engine_badge = (
            f"Live AI: {meta.get('providerLabel', 'API')}"
            if meta.get("engineUsed") == "live"
            else "Deterministic Demo Engine"
        )
        st.markdown(
            f"""
            <div class="ks-summary-box">
              <div>
                <span class="ks-badge ks-b-navy">{html.escape(meta['target'])}</span>
                <span class="ks-badge ks-b-teal">{html.escape(engine_badge)}</span>
                <span style="font-size:0.74rem; color:#64748B;">{html.escape(meta['domain'])} &bull; {html.escape(meta['generatedAt'])}</span>
              </div>
              <p style="margin:8px 0 8px; font-size:0.84rem; color:#334155; line-height:1.5;">
                {html.escape(meta['summary'])}
              </p>
              <div>
                {signals_html}
                <span style="float:right; font-size:0.7rem; font-weight:600; color:#64748B; margin-top:4px;">
                  👥 {stakeholder_count} stakeholders identified
                </span>
              </div>
            </div>
            """,
            unsafe_allow_html=True,
        )

        # Executive KPI Summary Strip (always dynamically recomputed!)
        total_stories = len(stories)
        total_points = sum(int(s.get("points", 0)) for s in stories)
        ootb_pct = int(scope.get("ootbPercentage", 0))
        custom_pct = int(scope.get("customPercentage", 0))
        high_risk = sum(1 for c in compliance if c.get("riskLevel") == "High")
        needs_review = sum(1 for c in compliance if c.get("status") == "Needs Review")
        total_uat = len(uat)
        passed_uat = sum(1 for u in uat if u.get("result") == "Pass")
        failed_uat = sum(1 for u in uat if u.get("result") == "Fail")
        pending_uat = total_uat - passed_uat - failed_uat
        readiness = round((passed_uat / total_uat) * 100) if total_uat else 0
        pass_bar = (passed_uat / total_uat) * 100 if total_uat else 0
        fail_bar = (failed_uat / total_uat) * 100 if total_uat else 0
        review_text = (
            "All rules verified & enforced"
            if needs_review == 0
            else f"{needs_review} rule{'s' if needs_review != 1 else ''} pending review"
        )
        readiness_color = "#E11D48" if failed_uat > 0 else ("#0D9488" if readiness == 100 else "#0F172A")

        st.markdown(
            f"""
            <div class="ks-kpi-grid">
              <div class="ks-kpi">
                <div class="ks-kpi-label">Total User Stories</div>
                <div class="ks-kpi-value">{total_stories} <span style="font-size:0.86rem; color:#0D9488; font-weight:600;">{total_points} pts</span></div>
                <div class="ks-kpi-sub">SPM Demand backlog ready</div>
              </div>
              <div class="ks-kpi">
                <div class="ks-kpi-label">OOTB Coverage</div>
                <div class="ks-kpi-value" style="color:#0D9488;">{ootb_pct}% <span style="font-size:0.78rem; color:#B45309; font-weight:600;">/ {custom_pct}% Custom</span></div>
                <div class="ks-bar">
                  <div class="ks-bar-teal" style="width:{ootb_pct}%;"></div>
                  <div class="ks-bar-amber" style="width:{custom_pct}%;"></div>
                </div>
              </div>
              <div class="ks-kpi">
                <div class="ks-kpi-label">Compliance Flags</div>
                <div class="ks-kpi-value" style="color:#E11D48;">{high_risk} <span style="font-size:0.78rem; color:#475569; font-weight:600;">High Risk</span></div>
                <div class="ks-kpi-sub">{html.escape(review_text)}</div>
              </div>
              <div class="ks-kpi">
                <div class="ks-kpi-label">UAT Readiness</div>
                <div class="ks-kpi-value" style="color:{readiness_color};">{readiness}% <span style="font-size:0.74rem; color:#64748B; font-weight:600;">{passed_uat}P · {failed_uat}F · {pending_uat}–</span></div>
                <div class="ks-bar">
                  <div class="ks-bar-teal" style="width:{pass_bar:.1f}%;"></div>
                  <div class="ks-bar-rose" style="width:{fail_bar:.1f}%;"></div>
                </div>
              </div>
            </div>
            """,
            unsafe_allow_html=True,
        )

        # Working Export & Presentation Suite Bar
        base_slug = slugify_filename(f"{meta['target']}-{meta['domain'].split(' ')[0]}")
        with st.expander("📦 Export Pack (Markdown, Stories CSV, UAT CSV, Executive PDF/HTML)", expanded=False):
            ex1, ex2, ex3, ex4 = st.columns(4)
            with ex1:
                md_doc = build_full_package_markdown(pkg)
                st.download_button(
                    "📄 Download Markdown",
                    data=md_doc.encode("utf-8"),
                    file_name=f"keenstack-plan-to-build-{base_slug}.md",
                    mime="text/markdown;charset=utf-8",
                    use_container_width=True,
                    key="dl_md",
                )
            with ex2:
                stories_csv = build_user_stories_csv(pkg)
                st.download_button(
                    "📊 CSV — User Stories",
                    data=stories_csv.encode("utf-8"),
                    file_name=f"keenstack-user-stories-{base_slug}.csv",
                    mime="text/csv;charset=utf-8",
                    use_container_width=True,
                    key="dl_stories_csv",
                )
            with ex3:
                uat_csv = build_uat_scripts_csv(pkg)
                st.download_button(
                    "✅ CSV — UAT Scripts",
                    data=uat_csv.encode("utf-8"),
                    file_name=f"keenstack-uat-scripts-{base_slug}.csv",
                    mime="text/csv;charset=utf-8",
                    use_container_width=True,
                    key="dl_uat_csv",
                )
            with ex4:
                printable_html = build_printable_html_report(pkg)
                st.download_button(
                    "🖨️ Executive PDF (HTML)",
                    data=printable_html.encode("utf-8"),
                    file_name=f"keenstack-executive-report-{base_slug}.html",
                    mime="text/html;charset=utf-8",
                    use_container_width=True,
                    key="dl_html_pdf",
                )
            st.caption("Open the downloaded Executive HTML report in any browser and click **Print / Save as PDF** for crisp A4/Letter output across all 4 tabs.")
            with st.expander("Copy Full Package as Markdown (Jira / Confluence / Notion)", expanded=False):
                st.code(md_doc, language="markdown")

        # -------------------------------------------------------------------
        # Four Interactive Deliverable Tabs
        # -------------------------------------------------------------------
        tab_stories, tab_scope, tab_compliance, tab_uat = st.tabs(
            [
                f"📋 User Stories ({len(stories)})",
                f"🧩 OOTB vs. Custom Scope ({len(scope['ootbItems']) + len(scope['customItems'])})",
                f"🛡️ Compliance & AI Gov ({len(compliance)})",
                f"✅ UAT Test Scripts ({len(uat)})",
            ]
        )

        # ---- TAB 1: User Stories ----
        with tab_stories:
            st.markdown(
                '<div class="ks-callout-teal">ℹ️ Structured to feed directly into ServiceNow SPM Demand &amp; Project/Resource Estimation.</div>',
                unsafe_allow_html=True,
            )
            f1, f2 = st.columns([2, 1])
            with f1:
                epic_filter = st.radio(
                    "Filter by Epic",
                    ["All", *EPICS],
                    horizontal=True,
                    key="story_epic_filter",
                    label_visibility="collapsed",
                )
            with f2:
                search_q = st.text_input(
                    "Search stories",
                    placeholder="Search stories, roles, modules...",
                    key="story_search",
                    label_visibility="collapsed",
                )

            q = (search_q or "").strip().lower()
            filtered = [
                s
                for s in stories
                if (epic_filter == "All" or s["epic"] == epic_filter)
                and (
                    not q
                    or q in s["id"].lower()
                    or q in s["title"].lower()
                    or q in s["role"].lower()
                    or q in s["action"].lower()
                    or q in s["outcome"].lower()
                    or q in s["servicenowModule"].lower()
                    or any(q in t.lower() for t in s.get("tags", []))
                )
            ]

            if not filtered:
                st.info("No user stories match your filter. Try clearing your search or selecting **All**.")
            else:
                for story in filtered:
                    epic_cls = (
                        "ks-b-teal"
                        if story["epic"] == "Intake & Triage"
                        else ("ks-b-indigo" if story["epic"] == "Compliance & Routing" else "ks-b-slate")
                    )
                    prio_cls = (
                        "ks-b-rose"
                        if story["priority"] == "High"
                        else ("ks-b-amber" if story["priority"] == "Medium" else "ks-b-slate")
                    )
                    st.markdown(
                        f"""
                        <div class="ks-card">
                          <div>
                            <span class="ks-badge ks-b-id">{html.escape(story['id'])}</span>
                            <span class="ks-badge {epic_cls}">{html.escape(story['epic'])}</span>
                            <span class="ks-badge {prio_cls}">{html.escape(story['priority'])}</span>
                            <span class="ks-badge ks-b-teal">{int(story['points'])} pts</span>
                          </div>
                          <div style="font-size:0.95rem; font-weight:700; color:#0F172A; margin-top:6px;">
                            {html.escape(story['title'])}
                          </div>
                          <p style="font-size:0.84rem; color:#334155; margin:5px 0 4px; line-height:1.5;">
                            <b style="color:#0F172A;">As a</b> {html.escape(story['role'])},
                            <b style="color:#0F172A;">I want</b> to {html.escape(story['action'])},
                            <b style="color:#0F172A;">so that</b> {html.escape(story['outcome'])}.
                          </p>
                          <div style="font-size:0.73rem; color:#64748B;">
                            Module: <b style="color:#334155;">{html.escape(story['servicenowModule'])}</b>
                          </div>
                        </div>
                        """,
                        unsafe_allow_html=True,
                    )
                    with st.expander(
                        f"Acceptance Criteria ({len(story.get('acceptanceCriteria', []))}) & Copy Markdown — {story['id']}",
                        expanded=False,
                    ):
                        for ac in story.get("acceptanceCriteria", []):
                            st.markdown(
                                f"""
                                <div class="ks-gherkin">
                                  <div><b style="color:#0D9488; font-family:monospace;">GIVEN</b> {html.escape(ac['given'])}</div>
                                  <div><b style="color:#D97706; font-family:monospace;">WHEN</b> {html.escape(ac['when'])}</div>
                                  <div><b style="color:#0F172A; font-family:monospace;">THEN</b> {html.escape(ac['then'])}</div>
                                </div>
                                """,
                                unsafe_allow_html=True,
                            )
                        st.caption("Use the copy button in the top-right corner of the code block:")
                        st.code(format_single_story_markdown(story), language="markdown")

        # ---- TAB 2: OOTB vs. Custom Scope Gap ----
        with tab_scope:
            st.markdown(
                f"""
                <div class="ks-card">
                  <div style="display:flex; justify-content:space-between; flex-wrap:wrap; gap:8px; align-items:center;">
                    <div>
                      <div style="font-size:0.9rem; font-weight:700; color:#0F172A;">OOTB Configuration vs. Custom Extension Ratio</div>
                      <div style="font-size:0.76rem; color:#64748B;">Prioritizes ServiceNow Store &amp; standard platform capabilities to minimize upgrade debt.</div>
                    </div>
                    <div style="font-size:0.8rem; font-weight:700;">
                      <span style="color:#0D9488;">● {ootb_pct}% OOTB ({len(scope['ootbItems'])})</span>
                      &nbsp;&nbsp;
                      <span style="color:#D97706;">● {custom_pct}% Custom ({len(scope['customItems'])})</span>
                    </div>
                  </div>
                  <div class="ks-bar" style="height:10px; margin-top:10px;">
                    <div class="ks-bar-teal" style="width:{ootb_pct}%;"></div>
                    <div class="ks-bar-amber" style="width:{custom_pct}%;"></div>
                  </div>
                </div>
                """,
                unsafe_allow_html=True,
            )

            col_ootb, col_custom = st.columns(2)
            with col_ootb:
                st.markdown(
                    f"""
                    <div class="ks-col-header-teal">
                      <div style="font-weight:700; font-size:0.92rem;">✓ Covered by OOTB / Store App ({len(scope['ootbItems'])})</div>
                      <div style="font-size:0.74rem; opacity:0.85;">Standard configuration &bull; Zero upgrade debt</div>
                    </div>
                    """,
                    unsafe_allow_html=True,
                )
                for item in scope["ootbItems"]:
                    st.markdown(
                        f"""
                        <div class="ks-card ks-card-teal">
                          <div>
                            <span class="ks-badge ks-b-id">{html.escape(item['id'])}</span>
                            <span class="ks-badge ks-b-teal">{html.escape(item['effort'])}</span>
                          </div>
                          <div style="font-weight:700; font-size:0.86rem; color:#0F172A; margin-top:5px;">
                            {html.escape(item['requirement'])}
                          </div>
                          <div style="font-size:0.79rem; color:#334155; margin-top:4px;">
                            <b>{html.escape(item['storeApp'])}:</b> {html.escape(item['capability'])}
                          </div>
                          <div style="font-size:0.74rem; color:#475569; background:#F8FAFC; border-radius:7px; padding:7px 9px; margin-top:7px;">
                            {html.escape(item['notes'])}
                          </div>
                        </div>
                        """,
                        unsafe_allow_html=True,
                    )

            with col_custom:
                st.markdown(
                    f"""
                    <div class="ks-col-header-amber">
                      <div style="font-weight:700; font-size:0.92rem;">🛠️ Requires Custom Flow Designer / Integration ({len(scope['customItems'])})</div>
                      <div style="font-size:0.74rem; opacity:0.85;">Targeted extensions with upgrade-safe mitigations</div>
                    </div>
                    """,
                    unsafe_allow_html=True,
                )
                for gap in scope["customItems"]:
                    risk = gap["upgradeDebtRisk"]
                    r_cls = "ks-b-rose" if risk == "High" else ("ks-b-amber" if risk == "Medium" else "ks-b-teal")
                    st.markdown(
                        f"""
                        <div class="ks-card ks-card-amber">
                          <div>
                            <span class="ks-badge ks-b-id">{html.escape(gap['id'])}</span>
                            <span class="ks-badge ks-b-slate">Est. {html.escape(gap['estimatedSprints'])}</span>
                            <span class="ks-badge {r_cls}">Upgrade Debt Risk: {html.escape(risk)}</span>
                          </div>
                          <div style="font-weight:700; font-size:0.86rem; color:#0F172A; margin-top:5px;">
                            {html.escape(gap['requirement'])}
                          </div>
                          <div style="font-size:0.79rem; color:#475569; margin-top:4px;">
                            {html.escape(gap['gapSummary'])}
                          </div>
                          <div style="font-size:0.74rem; color:#334155; background:#FFFBEB; border:1px solid #FEF3C7; border-radius:7px; padding:8px 10px; margin-top:7px;">
                            <div><b>Approach:</b> {html.escape(gap['buildApproach'])}</div>
                            <div style="margin-top:4px;"><b style="color:#0F766E;">Mitigation:</b> {html.escape(gap['mitigation'])}</div>
                          </div>
                        </div>
                        """,
                        unsafe_allow_html=True,
                    )

        # ---- TAB 3: Compliance & AI Governance Matrix ----
        with tab_compliance:
            enforced_cnt = sum(1 for r in compliance if r["status"] == "Enforced")
            review_cnt = len(compliance) - enforced_cnt
            st.markdown(
                f"""
                <div class="ks-card" style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
                  <div>
                    <div style="font-weight:700; font-size:0.9rem; color:#0F172A;">Compliance &amp; AI Governance Matrix</div>
                    <div style="font-size:0.76rem; color:#64748B;">Toggle any rule status live during client workshops to track governance readiness.</div>
                  </div>
                  <div>
                    <span class="ks-badge ks-b-teal">{enforced_cnt} Enforced</span>
                    <span class="ks-badge ks-b-amber">{review_cnt} Needs Review</span>
                  </div>
                </div>
                """,
                unsafe_allow_html=True,
            )

            for rule in compliance:
                is_enf = rule["status"] == "Enforced"
                risk_cls = (
                    "ks-b-rose"
                    if rule["riskLevel"] == "High"
                    else ("ks-b-amber" if rule["riskLevel"] == "Medium" else "ks-b-slate")
                )
                card_edge = "ks-card-teal" if is_enf else "ks-card-amber"
                c_body, c_btn = st.columns([5, 1.4])
                with c_body:
                    st.markdown(
                        f"""
                        <div class="ks-card {card_edge}" style="margin-bottom:6px;">
                          <div>
                            <span class="ks-badge ks-b-id">{html.escape(rule['id'])}</span>
                            <span class="ks-badge {risk_cls}">{html.escape(rule['riskLevel'])} Risk</span>
                            <span class="ks-badge {'ks-b-teal' if is_enf else 'ks-b-amber'}">{html.escape(rule['status'])}</span>
                          </div>
                          <div style="font-weight:700; font-size:0.86rem; color:#0F172A; margin-top:5px;">
                            {html.escape(rule['source'])}
                          </div>
                          <div style="font-size:0.76rem; color:#475569; margin-top:2px;">
                            {html.escape(rule['citation'])}
                          </div>
                          <div style="font-size:0.79rem; color:#334155; margin-top:6px;">
                            <b>Required Control:</b> {html.escape(rule['control'])}
                          </div>
                          <div style="font-size:0.72rem; color:#64748B; margin-top:3px;">
                            ServiceNow Mechanism: <b style="color:#334155;">{html.escape(rule['servicenowMechanism'])}</b>
                          </div>
                        </div>
                        """,
                        unsafe_allow_html=True,
                    )
                with c_btn:
                    st.markdown("<div style='height:26px;'></div>", unsafe_allow_html=True)
                    st.button(
                        "Mark Needs Review" if is_enf else "Mark Enforced",
                        on_click=_toggle_compliance,
                        args=(rule["id"],),
                        key=f"btn_cmp_{rule['id']}",
                        use_container_width=True,
                    )

        # ---- TAB 4: Interactive UAT Test Script Pack ----
        with tab_uat:
            u_top1, u_top2 = st.columns([4, 1.3])
            with u_top1:
                st.markdown(
                    f"""
                    <div class="ks-card" style="margin-bottom:4px;">
                      <span style="font-size:0.82rem; font-weight:700; color:#0F172A; margin-right:8px;">Live UAT Tracker:</span>
                      <span class="ks-badge ks-b-teal">✓ {passed_uat} Pass</span>
                      <span class="ks-badge ks-b-rose">✕ {failed_uat} Fail</span>
                      <span class="ks-badge ks-b-slate">◷ {pending_uat} Pending</span>
                    </div>
                    """,
                    unsafe_allow_html=True,
                )
            with u_top2:
                st.button(
                    "↺ Reset All",
                    on_click=_reset_all_uat,
                    disabled=(pending_uat == total_uat),
                    use_container_width=True,
                    key="btn_uat_reset_all",
                )

            cat_meta = {
                "Positive Happy Path Tests": ("ks-cat-pos", "Verifies core end-to-end flows succeed cleanly when inputs are valid."),
                "Negative & Edge Case Tests": ("ks-cat-neg", "Verifies missing data, duplicates, and API timeouts fail safely with audit logs."),
                "AI Low-Confidence Human Fallback Tests": ("ks-cat-ai", "Verifies degraded scans, missing DOBs, and ambiguous codes route to human review."),
            }

            for cat in UAT_CATEGORIES:
                items = [t for t in uat if t.get("category") == cat]
                if not items:
                    continue
                css_cls, desc = cat_meta[cat]
                cat_passed = sum(1 for i in items if i["result"] == "Pass")
                st.markdown(
                    f"""
                    <div class="ks-cat-header {css_cls}">
                      <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:6px;">
                        <span style="font-weight:700; font-size:0.9rem;">{html.escape(cat)}</span>
                        <span class="ks-badge ks-b-slate" style="background:#FFFFFF;">{cat_passed}/{len(items)} Passed</span>
                      </div>
                      <div style="font-size:0.74rem; opacity:0.85; margin-top:2px;">{html.escape(desc)}</div>
                    </div>
                    """,
                    unsafe_allow_html=True,
                )

                for test in items:
                    res = test.get("result", "Pending")
                    edge = (
                        "ks-card-teal"
                        if res == "Pass"
                        else ("ks-card-rose" if res == "Fail" else "ks-card-slate")
                    )
                    linked = (
                        f'<span class="ks-badge ks-b-teal">Links: {html.escape(test["linkedStoryId"])}</span>'
                        if test.get("linkedStoryId")
                        else ""
                    )
                    steps_html = "".join(f"<li>{html.escape(st_txt)}</li>" for st_txt in test.get("steps", []))

                    u_left, u_right = st.columns([4.2, 1.8])
                    with u_left:
                        st.markdown(
                            f"""
                            <div class="ks-card {edge}" style="margin-bottom:8px;">
                              <div>
                                <span class="ks-badge ks-b-id">{html.escape(test['id'])}</span>
                                {linked}
                              </div>
                              <div style="font-weight:700; font-size:0.88rem; color:#0F172A; margin-top:5px;">
                                {html.escape(test['title'])}
                              </div>
                              <div style="font-size:0.76rem; color:#475569; margin-top:5px;">
                                <b>Preconditions:</b> {html.escape(test['preconditions'])}
                              </div>
                              <ol style="font-size:0.77rem; color:#334155; margin:6px 0; padding-left:18px; line-height:1.48;">
                                {steps_html}
                              </ol>
                              <div style="font-size:0.76rem; color:#0F172A; background:#F0FDFA; border:1px solid #CCFBF1; border-radius:7px; padding:7px 9px;">
                                <b style="color:#0F766E;">Expected Result:</b> {html.escape(test['expectedResult'])}
                              </div>
                            </div>
                            """,
                            unsafe_allow_html=True,
                        )
                    with u_right:
                        wk = f"uat_radio_{test['id']}"
                        if wk not in st.session_state:
                            st.session_state[wk] = res
                        st.markdown("<div style='height:8px;'></div>", unsafe_allow_html=True)
                        st.caption("Test Status")
                        st.radio(
                            f"Status {test['id']}",
                            ["Pass", "Fail", "Pending"],
                            horizontal=True,
                            key=wk,
                            on_change=_set_uat_result,
                            args=(test["id"], wk),
                            label_visibility="collapsed",
                        )

    except Exception as exc:  # noqa: BLE001
        st.error(f"Display issue recovered cleanly: {exc}")
        st.button("Reset Generated View", on_click=_reset_workspace)
