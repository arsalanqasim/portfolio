/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Project, HistoryItem, SkillGroup, FocusItem } from './types';

export const PROJECTS: Project[] = [
  {
    id: 'glyco-twin',
    title: 'GlycoTwin Eval',
    icon: 'Activity',
    tag: 'Evaluation Lab & FYP Capstone',
    description:
      'Public evaluation showcase and synthetic harness separating a 47-experiment offline ML lab (solely owned) from the two-person Azure FYP capstone across glucose forecasting, conformal fairness, multilingual RAG, and dish vision.',
    stack: 'Python, LightGBM, PyTorch, Conformal Calibration, FastAPI, PostgreSQL, Redis, Azure',
    impact:
      'Personalized LightGBM achieved 30.17 / 30.92 mg/dL LOPO rise MAE across CGMacros and Shanghai T2D (outperforming 10 TSFM families). AI-READI (3,925 subjects) audit exposed 72.3% T2D vs 88.7% healthy coverage at 80% target.',
    category: 'ML Evaluation & Bioinformatics',
    githubUrl: 'https://github.com/arsalanqasim/glycotwin-eval',
    liveUrl: 'https://arsalanqasim.github.io/glycotwin-eval/',
    detailedSpecs: {
      input: 'Post-48h CGM meal windows, AI-READI ambient anchors, 180 EN/UR/RU queries, SMF dish images',
      output: 'LOPO forecasts, conformal intervals, retrieval benchmarks, reproducible synthetic demo',
      approach: 'Strict boundary between deployed capstone app and 47-experiment offline lab',
    },
  },
  {
    id: 'verity',
    title: 'Verity Fact-Checker',
    icon: 'Bot',
    tag: 'LLM Evaluation & Observability',
    description:
      'Slack fact-checking agent upgraded into an LLM evaluation and observability suite featuring SciFact benchmarking, agent tracing, token cost monitoring, budget alerts, and an interactive dashboard.',
    stack: 'Python, Slack Bolt SDK, MCP, Qwen2.5-1.5B, Gemini, Docker, GitHub Actions',
    impact:
      '260 local Qwen2.5-1.5B calls on SciFact holdout: rubric prompt lifted macro F1 from 0.257 to 0.478 and abstentions from 0/33 to 12/33, while exposing a 37% joint verdict+citation ceiling. 101 automated tests passing.',
    category: 'LLM Evaluation & Agents',
    githubUrl: 'https://github.com/arsalanqasim/verity-fact-checker',
    detailedSpecs: {
      input: 'SciFact claims with evidence documents; Slack threads, articles, and transcripts',
      output: 'Structured verdicts, citation-support checks, latency/cost traces, failure dashboard',
      approach: 'Prompt ablation + agent tracing + token budget alerts',
    },
  },
  {
    id: 'cod-guard',
    title: 'COD-Guard',
    icon: 'ShieldCheck',
    tag: 'Commercial AI Backend',
    description:
      'Multi-tenant Shopify and WhatsApp Cash-on-Delivery risk scoring engine hardened for commercial readiness with idempotent webhooks, timeout recovery, Prometheus metrics, drift checks, and backup/restore verification.',
    stack: 'Python, FastAPI, PostgreSQL, Redis, Prometheus, Docker, React',
    impact:
      '312 concurrent synthetic webhook requests (c=1/4/8): 58.9 RPS peak, 0 duplicate sends, 0 cross-tenant leaks, 0 5xx. Synthetic precision 71.85% / recall 40.77% (1,184 orders). 4/4 CI jobs green; live merchant pilots deferred.',
    category: 'Backend Reliability & Risk ML',
    githubUrl: 'https://github.com/arsalanqasim/cod-guard',
    detailedSpecs: {
      input: 'Signed Shopify order webhooks and WhatsApp confirmation callbacks',
      output: 'Idempotent risk decisions, ops alerts, drift metrics, interactive sandbox',
      approach: 'Concurrency-safe multi-tenant state + Prometheus observability + recovery drills',
    },
  },
  {
    id: 'triage-iq',
    title: 'TriageIQ v2',
    icon: 'Brain',
    tag: 'NLP & MLOps Platform',
    description:
      'Complete v2 rebuild comparing TF-IDF, frozen MiniLM-L12-v2, and fine-tuned DistilBERT (bf16) on leakage-free SHA-256 grouped splits, with data validation, drift monitoring, model registry, review queue, and duplicate search.',
    stack: 'Python, FastAPI, Streamlit, scikit-learn, DistilBERT, MLflow, Prometheus, Docker',
    impact:
      'Fixed v1 test-split checkpoint-selection leakage; benchmarked 9 full models cleanly. Classical baseline Macro F1: Intent 0.972, Category 0.594, Priority 0.615. 80/80 tests passing, CI green on Python 3.10 and 3.11.',
    category: 'NLP & MLOps',
    githubUrl: 'https://github.com/arsalanqasim/triageiq',
    detailedSpecs: {
      input: 'Unstructured customer support tickets and GitHub issues',
      output: 'Category, Priority, Intent predictions, confidence review queue, duplicate matches',
      approach: 'SHA-256 grouped splits + 9-model benchmark + Prometheus & MLflow MLOps layer',
    },
  },
  {
    id: 'driver-drowsiness',
    title: 'SafeDrive Pro',
    icon: 'Eye',
    tag: 'Computer Vision',
    description:
      'Real-time Driver Monitoring System fusing YOLOv8 appearance detection with MediaPipe Face Mesh landmark geometry inside a multi-stage alert pipeline.',
    stack: 'Python, YOLOv8, MediaPipe Face Mesh, OpenCV, CustomTkinter, Pygame',
    impact: 'Evaluated on a 500-image test set with GPU-accelerated real-time inference.',
    category: 'Computer Vision',
    githubUrl: 'https://github.com/arsalanqasim/real-time-driver-drowsiness-detection',
    detailedSpecs: {
      input: 'Live camera video stream',
      output: 'Fatigue score, EAR, MAR, head-pose alerts',
      approach: 'Hybrid YOLOv8 + MediaPipe OR-gate pipeline',
    },
  },
  {
    id: 'opportunity-pulse',
    title: 'OpportunityPulse AI',
    icon: 'Globe',
    tag: 'Full-Stack Agentic AI',
    description:
      'Opportunity discovery and application workspace matching hackathons, scholarships, and internships with AI-assisted drafting and deterministic local fallbacks.',
    stack: 'TypeScript, React 18, Vite, Tailwind CSS, Google Gemini API, Supabase, Vercel',
    impact: 'End-to-end matching workflow with Vitest and Playwright tests.',
    category: 'Agentic Web App',
    githubUrl: 'https://github.com/arsalanqasim/act-ai-final-project',
    liveUrl: 'https://opportunity-pulse-ai.vercel.app/',
    detailedSpecs: {
      input: 'Unstructured opportunity text, URLs, and profile preferences',
      output: 'Ranked matches, drafted applications, tracked tasks',
      approach: 'Multi-step workflow with local heuristic fallback',
    },
  },
  {
    id: 'safex-portfolio',
    title: 'SafeX Internship Suite',
    icon: 'FileSpreadsheet',
    tag: 'Business Automation',
    description:
      'Shared Streamlit workspace integrating semantic FAQ retrieval, invoice parsing, and automation prototypes built by a 9-intern cohort.',
    stack: 'Python, Streamlit, scikit-learn, Pandas, NumPy, pytest',
    impact: 'Coordinated as Group Leader across weekly sprints, reviews, and merges.',
    category: 'AI & Automation Suite',
    githubUrl: 'https://github.com/arsalanqasim/safex-internship-portfolio',
    detailedSpecs: {
      input: 'Onboarding FAQs, invoice records, support queries',
      output: 'Retrieved answers, parsed JSON invoices, routed intents',
      approach: 'TF-IDF lookup + modular Streamlit portal',
    },
  },
  {
    id: 'neon-dqn',
    title: 'Neon DQN Drone Lab',
    icon: 'Gamepad2',
    tag: 'Reinforcement Learning',
    description:
      'Custom Pygame simulation environment exploring DQN navigation and sparse-reward challenges in a 2D city layout.',
    stack: 'Python, Pygame, OpenAI Gym, DQN, CNNs, NumPy, PyTorch',
    impact: 'Investigated grid-tensor CNN observations and sparse-reward convergence.',
    category: 'Reinforcement Learning',
    githubUrl: 'https://github.com/arsalanqasim/neon-dqn-drone-lab',
    detailedSpecs: {
      input: 'Grid observation tensors of the environment',
      output: 'Discrete navigation actions',
      approach: 'CNN encoder + Double/Dueling DQN experimentation',
    },
  },
];

export const GLYCOTWIN_HIGHLIGHTS = [
  { label: 'Domain', value: 'ML evaluation, forecasting & multilingual RAG' },
  { label: 'Core stack', value: 'Python, LightGBM, PyTorch, FastAPI, PostgreSQL' },
  { label: 'Headline result', value: '30.17 / 30.92 mg/dL LOPO rise MAE' },
  { label: 'Live showcase', value: 'arsalanqasim.github.io/glycotwin-eval' },
];

export const OPERATIONAL_HISTORY: HistoryItem[] = [
  {
    period: 'Winter Intern',
    role: 'Research Intern',
    company: 'CCRI, Asia University',
    description:
      'Designed paired evaluations of Urdu and Roman Urdu hate-speech classifiers using matched text across both scripts. Poster abstract accepted at SAIQ 2026.',
  },
  {
    period: '2024 – Present',
    role: 'Freelance Automation Engineer',
    company: 'Upwork (European E-commerce Client)',
    description:
      'Built Python, Streamlit, Playwright, Google Sheets, Gemini, and Judge.me API workflows across European Shopify stores, reducing per-product listing time from about 45 minutes to 5 minutes.',
  },
  {
    period: 'June 2026 – September 2026',
    role: 'AI / ML & Automation Intern (Group Leader)',
    company: 'SafeX Solutions · Remote, Pakistan',
    description:
      'Coordinated nine interns across weekly sprints and code reviews. Integrated semantic FAQ retrieval and business automation prototypes into a shared Streamlit portal.',
  },
];

export const SKILL_GROUPS: SkillGroup[] = [
  {
    title: 'ML & Evaluation',
    items: [
      { name: 'PyTorch, LightGBM & scikit-learn', usedIn: 'GlycoTwin, TriageIQ v2, SafeDrive Pro, DQN lab' },
      { name: 'Transformers & Embeddings', usedIn: 'DistilBERT fine-tuning, MiniLM-L12-v2, CLIP linear probe' },
      { name: 'Evaluation Rigor', usedIn: 'LOPO splits, SHA-256 grouped splits, bootstrap CIs, conformal fairness' },
      { name: 'Computer Vision', usedIn: 'YOLOv8, MediaPipe Face Mesh, CLIP, OpenCV' },
    ],
  },
  {
    title: 'LLM Systems & RAG',
    items: [
      { name: 'Gemini & Local LLMs', usedIn: 'Verity (Qwen2.5-1.5B SciFact eval), OpportunityPulse AI' },
      { name: 'Hybrid Retrieval & Reranking', usedIn: 'BM25 + TF-IDF + MiniLM, Nemotron reranking evaluation' },
      { name: 'Tracing & Cost Monitoring', usedIn: 'Verity agent traces, token budgets, interactive eval dashboard' },
      { name: 'Model Context Protocol (MCP)', usedIn: 'Verity search tool server, EcoFlow exploration' },
    ],
  },
  {
    title: 'Backend, MLOps & Testing',
    items: [
      { name: 'FastAPI, PostgreSQL & Redis', usedIn: 'GlycoTwin capstone backend, COD-Guard, TriageIQ v2' },
      { name: 'MLflow & Prometheus', usedIn: 'TriageIQ v2 registry/drift/metrics, COD-Guard ops alerts' },
      { name: 'Automation & Scraping', usedIn: 'Playwright, Selenium, Google Sheets, Judge.me API, n8n' },
      { name: 'Testing & CI/CD', usedIn: 'pytest, Vitest, Playwright, Docker, Azure, GitHub Actions' },
    ],
  },
];

export const CURRENT_FOCUS: FocusItem[] = [
  {
    category: 'Shipped',
    items: [
      'glycotwin-eval — public benchmark dossier, synthetic harness & live GitHub Pages site',
      'verity-fact-checker — SciFact Qwen2.5-1.5B evaluation, tracing & cost monitoring',
      'cod-guard & triageiq v2 — CI-green backend reliability and MLOps rebuilds',
    ],
  },
  {
    category: 'Next up',
    items: [
      'Live Gemini grading on Verity once API credentials are rotated',
      'Human relevance judgments for multilingual EN/UR/RU retrieval evaluation',
      'Preparing for AI/ML Engineer, Applied AI, and LLM Evaluation interviews',
    ],
  },
  {
    category: 'Open to',
    items: [
      'AI/ML Engineer, Applied AI, Generative AI, and LLM Evaluation roles',
      'AI Automation and Python backend roles with ML/LLM responsibilities',
      'Pakistan (Islamabad, Lahore, Karachi) and international remote teams',
    ],
  },
];

export const CONTACT = {
  email: 'arsalanqasim400@gmail.com',
  github: 'https://github.com/arsalanqasim',
  linkedin: 'https://www.linkedin.com/in/arsalan-qasim-416a7b258',
  location: 'Islamabad, Pakistan',
};

export const RESUME_PATH = '/Arsalan_Qasim.pdf';
export const PROFILE_IMAGE = '/assets/profile_image.png';
