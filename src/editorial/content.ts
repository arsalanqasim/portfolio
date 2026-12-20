export interface CaseStudy {
  slug: string;
  name: string;
  category: string;
  type: string;
  title: string;
  summary: string;
  color: string;
  tags: string[];
  role: string;
  status: string;
  image?: string;
  imageAlt?: string;
  github?: string;
  liveUrl?: string;
  liveLabel?: string;
  problem: string;
  contribution: string;
  steps: string[];
  decisions: { title: string; text: string }[];
  findings: { value: string; label: string; detail: string }[];
  limitations: string;
}

export const CASES: CaseStudy[] = [
  {
    slug: 'glycotwin',
    name: 'GlycoTwin',
    category: 'Machine learning',
    type: 'Evaluation lab & Azure FYP capstone',
    title: 'Benchmarking glucose models without hiding failures.',
    summary:
      'A 47-experiment offline ML evaluation lab (solely owned) separated cleanly from the two-person Azure FYP capstone, covering forecasting, conformal fairness, multilingual RAG, and dish vision.',
    color: 'sage',
    tags: ['LightGBM', 'Conformal Prediction', 'Multilingual RAG'],
    role: 'Backend, ML pipelines & complete offline lab',
    status: 'Live evaluation showcase · FYP capstone',
    image: '/images/projects/glycotwin-console.jpg',
    imageAlt: 'GlycoTwin FYP demo console comparing synthetic meal and activity scenarios',
    github: 'https://github.com/arsalanqasim/glycotwin-eval',
    liveUrl: 'https://arsalanqasim.github.io/glycotwin-eval/',
    liveLabel: 'Open live evaluation showcase',
    problem:
      'Glucose modeling claims break easily when participant leakage, pooled uncertainty metrics, or offline-versus-deployed boundaries are blurred. The evaluation had to answer what actually generalizes across people and cohorts—and what should stay offline.',
    contribution:
      'I built the FastAPI backend services, Azure deployment, ML forecasting pipelines, multilingual retrieval and safety evaluation, and solely own the 47-experiment offline research lab. The mobile frontend of the deployed FYP demo was built collaboratively.',
    steps: ['LOPO data split', '48h personal stats', 'Fairness & latency gates', 'Public eval harness'],
    decisions: [
      {
        title: 'Keep simple models in the race',
        text: 'Across 10 time-series foundation model families, known-future carbs drove major gains in EXP-020, yet personalized LightGBM with 12 48-hour statistics remained champion on Shanghai T2D (30.92 vs 33.75 mg/dL) and tied Chronos-2 on CGMacros (30.17 vs 31.95 mg/dL).',
      },
      {
        title: 'Audit uncertainty by subgroup',
        text: 'On AI-READI (3,925 subjects, 708,058 anchors), pooled split-conformal intervals hit nominal 80% coverage overall but dropped to 72.3% for T2D while healthy subjects reached 88.7% at +120 min. Six of 24 cohort cells fell outside ±5 pts.',
      },
      {
        title: 'Hold slow rerankers behind a latency gate',
        text: 'Nemotron-3.5-Rerank-1B (top-20) raised pooled EN/UR/RU Recall@5 from 54.62% to 60.39% (+5.8 pts), but regressed 16/180 queries and cost ~19s/query on CPU—so it stayed out of the deployed chat path.',
      },
    ],
    findings: [
      {
        value: '30.17',
        label: 'CGMacros rise MAE · mg/dL',
        detail: 'Personalized LightGBM (P1, 45 subjects, 1,132 LOPO windows). Shanghai T2D: 30.92 mg/dL (102 subjects).',
      },
      {
        value: '72.3%',
        label: 'T2D coverage @ 80% target',
        detail: 'AI-READI +120 min pooled split-conformal vs 88.7% healthy (16.4-pt gap across 708,058 anchors).',
      },
      {
        value: '+5.8 pts',
        label: 'Multilingual RAG Recall@5',
        detail: 'Nemotron top-20 (60.39% vs 54.62% shipped), held offline due to ~19s/query CPU latency and 16 regressions.',
      },
      {
        value: '70.8%',
        label: 'Dish vision top-1 (SMF)',
        detail: 'Frozen CLIP linear head (93.8% top-5) vs 48.4% ViT-B/32 zero-shot; refuted GlycoCare+ 87.5% claim (45.4%).',
      },
    ],
    limitations:
      'Academic capstone and offline research only—not clinically validated. Meal-rise MAE (CGMacros/Shanghai) and AI-READI ambient MAE measure different targets and are never pooled. SMF-trained vision weights stay offline under dataset license terms.',
  },
  {
    slug: 'verity',
    name: 'Verity',
    category: 'Generative AI',
    type: 'LLM evaluation & observability',
    title: 'Evaluating whether answers actually follow their sources.',
    summary:
      'A Slack fact-checking agent upgraded into a reproducible LLM evaluation suite with SciFact benchmarking, agent tracing, token cost monitoring, and failure analysis.',
    color: 'lavender',
    tags: ['LLM Evaluation', 'Agent Tracing', 'Cost Monitoring'],
    role: 'Agent workflow, eval harness & dashboard',
    status: 'CI green · 101 automated tests',
    github: 'https://github.com/arsalanqasim/verity-fact-checker',
    problem:
      'Prompt tweaks often look better on surface fluency while quietly hurting abstention or citation grounding. Verity needed repeatable evidence, traces, and cost visibility instead of ad-hoc spot checks.',
    contribution:
      'I built the Slack Bolt and MCP verification pipeline, the leakage-checked SciFact evaluation builder (130 claims across dev and holdout), the 260-call local Qwen2.5-1.5B benchmark runner, agent tracing, budget alerts, and the interactive evaluation dashboard.',
    steps: ['Claim & rubric', 'Traced inference', 'Citation scoring', 'Cost & error review'],
    decisions: [
      {
        title: 'Separate verdict quality from citation grounding',
        text: 'The rubric prompt lifted macro F1 from 0.257 to 0.478 on 100 held-out claims and raised correct abstentions from 0/33 to 12/33—yet joint verdict-and-citation correctness stayed flat at 37% because the model still cited evidence while abstaining.',
      },
      {
        title: 'Measure token cost and latency alongside accuracy',
        text: 'Every run logs per-stage latency, token consumption, missing usage records, and adjustable API cost projections with budget alert thresholds.',
      },
      {
        title: 'Keep evaluation scopes honest',
        text: 'The published benchmark tests single-document evidence verification using local Qwen2.5-1.5B inference; live web-search accuracy and Gemini API grading remain explicitly separated.',
      },
    ],
    findings: [
      {
        value: '0.478',
        label: 'Held-out macro F1',
        detail: 'Rubric prompt vs 0.257 direct prompt across 100 held-out SciFact claims (260 total local Qwen2.5-1.5B calls).',
      },
      {
        value: '12/33',
        label: 'Correct abstentions',
        detail: 'Up from 0/33 with the direct prompt; fixed 19 verdicts and introduced 7 new errors.',
      },
      {
        value: '37%',
        label: 'Joint verdict + citation accuracy',
        detail: 'Unchanged across both prompts—diagnosing a concrete grounding failure for interviews and follow-up work.',
      },
    ],
    limitations:
      'Benchmark covers single-document evidence verification with local Qwen2.5-1.5B inference (live Gemini benchmarking awaits key rotation). Live web-search fact-checking accuracy is not claimed.',
  },
  {
    slug: 'cod-guard',
    name: 'COD-Guard',
    category: 'Automation',
    type: 'Commercial AI backend',
    title: 'Hardening a Shopify risk engine for duplicate webhooks and retries.',
    summary:
      'A multi-tenant Cash-on-Delivery risk scoring and WhatsApp confirmation backend engineered for reliability, idempotency, observability, and disaster recovery.',
    color: 'sand',
    tags: ['FastAPI', 'PostgreSQL', 'Prometheus'],
    role: 'Backend, reliability & observability engineering',
    status: '4/4 CI jobs green · Pilots deferred',
    github: 'https://github.com/arsalanqasim/cod-guard',
    problem:
      'COD orders carry return-to-origin losses, and real e-commerce webhooks arrive duplicated, out of order, or during downstream timeouts. Risk scoring only helps if the backend never double-messages buyers or leaks state across stores.',
    contribution:
      'I built the multi-tenant backend, idempotent webhook replay and timeout recovery paths, concurrent load benchmark, Prometheus metrics and ops alerts, drift monitoring endpoint, backup/restore verification script, operating cost model, and interactive sandbox.',
    steps: ['Signed webhook', 'Idempotency & risk', 'WhatsApp confirmation', 'Metrics & recovery'],
    decisions: [
      {
        title: 'Prove concurrency safety before chasing users',
        text: 'Across 312 concurrent synthetic webhook requests (c=1/4/8), peak throughput reached 58.9 RPS with 0 duplicate sends, 0 cross-tenant leaks, and 0 5xx errors.',
      },
      {
        title: 'Separate engineering readiness from commercial proof',
        text: 'The held-out synthetic benchmark (1,184 orders) currently scores 71.85% precision and 40.77% recall (16.47% false-positive rate). That trade-off is documented upfront alongside the case study and cost model.',
      },
      {
        title: 'Design for operations on day one',
        text: 'Added Prometheus `/metrics/prometheus`, `/ops/alerts`, `/monitoring/model` drift checks, automated backup/restore tests, and a merchant operator runbook.',
      },
    ],
    findings: [
      {
        value: '58.9',
        label: 'Peak synthetic RPS',
        detail: '312 concurrent webhook requests across c=1/4/8 with 0 duplicate sends, 0 tenant leaks, and 0 5xx errors.',
      },
      {
        value: '71.85%',
        label: 'Synthetic precision',
        detail: '1,184 held-out synthetic orders; recall is 40.77% with 16.47% false-positive rate.',
      },
      {
        value: '4/4',
        label: 'CI matrix jobs green',
        detail: 'Ubuntu, Windows, PostgreSQL 17 + Redis 8 merchant platform, and Node 22 Vite portal build.',
      },
    ],
    limitations:
      'All reliability and scoring numbers are synthetic controlled evaluations. Live merchant pilots and customer acquisition are intentionally deferred, so real-world return-rate reduction is unverified.',
  },
  {
    slug: 'triageiq',
    name: 'TriageIQ v2',
    category: 'Machine learning',
    type: 'NLP & MLOps platform',
    title: 'Fixing evaluation leakage and shipping an MLOps rebuild.',
    summary:
      'A complete v2 upgrade comparing TF-IDF, frozen MiniLM-L12-v2, and fine-tuned DistilBERT on leakage-free SHA-256 grouped splits, backed by validation, drift monitoring, and a model registry.',
    color: 'clay',
    tags: ['DistilBERT', 'MLflow', 'Prometheus'],
    role: 'ML evaluation, training & MLOps engineering',
    status: 'CI green · 80/80 tests passing',
    image: '/images/projects/triage-result.jpg',
    imageAlt: 'Local TriageIQ interface showing a sample password-recovery ticket prediction',
    github: 'https://github.com/arsalanqasim/triageiq',
    problem:
      'The v1 transformer script selected checkpoints on the test split and reported metrics on that same data. Local artifacts also carried mismatched label configs, making headline comparisons unreliable.',
    contribution:
      'I rebuilt the split pipeline with SHA-256 grouped deduplication, trained all 9 models (TF-IDF, Frozen MiniLM-L12-v2, Fine-tuned DistilBERT in bf16 on RTX 4060), and built data validation, drift detection, model registry, confidence review queue, duplicate search, FastAPI + Prometheus metrics, and a 5-tab Streamlit console.',
    steps: ['SHA-256 grouped split', '9-model benchmark', 'Drift & registry', 'API & review queue'],
    decisions: [
      {
        title: 'Preserve v1 history and document the leak',
        text: 'Rather than deleting the original repo, v2 keeps full commit history alongside a model card and before/after upgrade notes explaining why test-split checkpoint selection invalidated earlier numbers.',
      },
      {
        title: 'Compare classical, embedding, and transformer paths fairly',
        text: 'Every model family runs on the exact same `triageiq-v2-sha256-text-70-10-20` splits across Category, Priority, and Intent tasks.',
      },
      {
        title: 'Route uncertain tickets to humans',
        text: 'Low-confidence predictions go into a structured review queue alongside semantic duplicate search, rather than forcing silent automation.',
      },
    ],
    findings: [
      {
        value: '9',
        label: 'Models benchmarked cleanly',
        detail: 'TF-IDF, Frozen MiniLM-L12-v2, and fine-tuned DistilBERT (bf16) across Category, Priority, and Intent.',
      },
      {
        value: '0.972',
        label: 'Baseline intent Macro F1',
        detail: 'Repaired leakage-free classical baseline (Category 0.594, Priority 0.615) before transformer comparison.',
      },
      {
        value: '80/80',
        label: 'Automated tests passing',
        detail: 'Covers leakage checks, validation, drift, registry, API, and CI fixtures on Python 3.10 and 3.11.',
      },
    ],
    limitations:
      'Dataset benchmarks reflect historical public ticket corpora rather than live enterprise support traffic. Human-in-the-loop review thresholds require calibration against each team’s cost of misrouting.',
  },
];

export const COLLECTION = [
  {
    name: 'SafeDrive Pro',
    category: 'Machine learning',
    description: 'Real-time driver drowsiness detection combining YOLOv8 appearance cues with MediaPipe facial geometry.',
    tags: 'YOLOv8 · MediaPipe · OpenCV',
    url: 'https://github.com/arsalanqasim/real-time-driver-drowsiness-detection',
  },
  {
    name: 'OpportunityPulse AI',
    category: 'Generative AI',
    description: 'An opportunity discovery and application workspace with matching, AI drafting, and local heuristic fallbacks.',
    tags: 'React · Gemini · Supabase',
    url: 'https://github.com/arsalanqasim/act-ai-final-project',
  },
  {
    name: 'SafeX Internship Suite',
    category: 'Automation',
    description: 'A shared team workspace integrating semantic FAQ search, invoice parsing, and automation prototypes from a 9-intern cohort.',
    tags: 'Python · Streamlit · pytest',
    url: 'https://github.com/arsalanqasim/safex-internship-portfolio',
  },
  {
    name: 'Neon DQN Drone Lab',
    category: 'Machine learning',
    description: 'A custom Pygame navigation environment exploring reinforcement learning under sparse rewards.',
    tags: 'PyTorch · Pygame · DQN',
    url: 'https://github.com/arsalanqasim/neon-dqn-drone-lab',
  },
  {
    name: 'EcoFlow',
    category: 'Generative AI',
    description: 'A capstone exploration of multi-agent planning, recovery, and carbon-auditing workflows.',
    tags: 'Google ADK · FastAPI · React',
    url: 'https://github.com/arsalanqasim/ecoflow',
  },
];
