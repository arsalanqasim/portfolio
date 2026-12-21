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
  showcase?: string;
  comparison?: {
    labels: [string, string];
    metrics: { name: string; unit: string; values: [number, number]; note: string }[];
  };
}

export const CASES: CaseStudy[] = [
  {
    slug: 'verity',
    name: 'Verity',
    category: 'Generative AI',
    type: 'LLM evaluation',
    title: 'When the verdict is right but the citation is wrong.',
    summary: 'I built a Slack fact-checking agent and tested whether its answers cite the right evidence. A prompt change improved 12 verdicts on balance, yet complete answers stayed at 37 out of 100.',
    color: 'lavender',
    tags: ['LLM evaluation', 'OpenTelemetry', 'MLflow'],
    role: 'Agent, evaluation suite and monitoring',
    status: 'Slack integration · Local benchmarks',
    github: 'https://github.com/arsalanqasim/verity-fact-checker',
    liveUrl: '/verity-dashboard.html',
    liveLabel: 'Explore the dashboard',
    problem: 'A reviewer needs to know which source supports an answer. If an agent says there is insufficient evidence and still cites a document, a verdict-only score can count that as a success.',
    contribution: 'I connected Gemini to Brave Search through MCP and built a Slack workflow with citation checks. I also built a separate SciFact benchmark, traced 200 replayed requests with OpenTelemetry and logged evaluation metrics in MLflow. The dashboard tracks latency and tokens. Budget alerts use configured API prices.',
    steps: ['Check a claim', 'Retrieve evidence', 'Score citations', 'Review failures'],
    decisions: [
      {
        title: 'Score the whole answer',
        text: 'I ran two prompts on the same 100 held-out claims, each paired with one abstract. With Qwen2.5 1.5B, the rubric fixed 19 verdicts and broke seven. All 12 correct abstentions still cited an abstract. I made joint accuracy part of the release check.',
      },
      {
        title: 'Test the search layer separately',
        text: 'I searched 5,183 abstracts for 300 SciFact development claims. TF-IDF recovered 72.8% of cited documents in the top five. Multilingual MiniLM with exact pgvector search recovered 53.0%. I kept TF-IDF as the baseline. The dense encoder saw only the first 128 tokens.',
      },
      {
        title: 'Check each class before promoting a model',
        text: 'I trained a DistilBERT classifier with LoRA on 383 examples. Macro F1 rose from 0.269 to 0.315 over a frozen encoder, but both missed all 42 contradictions in the 221-example evaluation. I kept the adapter out of Slack.',
      },
    ],
    comparison: {
      labels: ['Direct prompt', 'Rubric prompt'],
      metrics: [
        { name: 'Verdict only', unit: '%', values: [37, 49], note: 'Correct verdicts on the same 100 claims with Qwen2.5 1.5B.' },
        { name: 'Verdict and citations', unit: '%', values: [37, 37], note: 'Requiring the exact citation set erased the gain. Seven answers improved and seven regressed.' },
      ],
    },
    findings: [
      { value: '0.478', label: 'Verdict macro F1', detail: 'The direct prompt scored 0.257. The paired 95% bootstrap interval for the gain was +0.118 to +0.317.' },
      { value: '31 / 37', label: 'Complete answers by model size', detail: 'On 100 attempts each with the rubric, Qwen2.5 0.5B got 31 complete answers and 1.5B got 37. One invalid small-model response counted as a failure.' },
    ],
    limitations: 'The local runs use fixed evidence. They measure a different task from live Gemini web search. Local inference has no API price, so the dashboard leaves its dollar cost unset.',
  },
  {
    slug: 'glycotwin',
    name: 'GlycoTwin',
    category: 'Machine learning',
    type: 'Forecasting & RAG',
    title: 'Who gets a reliable glucose forecast?',
    summary: 'A mobile app for exploring meal choices and glucose forecasts. I built the backend and ML pipelines, then studied how forecast reliability varied across patient groups.',
    color: 'sage',
    tags: ['LightGBM', 'Multilingual RAG', 'Azure'],
    role: 'Backend, ML and the evaluation lab',
    status: 'Two-person capstone · 47 lab studies',
    image: '/images/projects/glycotwin-console.jpg',
    imageAlt: 'GlycoTwin demo console comparing synthetic meal and activity scenarios',
    github: 'https://github.com/arsalanqasim/glycotwin-eval',
    liveUrl: 'https://arsalanqasim.github.io/glycotwin-eval/',
    liveLabel: 'Explore the evaluations',
    showcase: 'https://stranmous.github.io/GlycoTwin-Showcase/',
    problem: 'The app shows how a meal might affect glucose. A single average can hide whose forecasts are least reliable, especially when the same person contributes many readings.',
    contribution: 'I built the FastAPI backend, forecasting pipelines and multilingual retrieval for our capstone and deployed the demo on Azure with Docker, PostgreSQL and Redis. I separately ran 47 lab studies covering forecasting, retrieval, vision and safety.',
    steps: ['Log a meal', 'Estimate nutrients', 'Forecast glucose', 'Compare scenarios'],
    decisions: [
      {
        title: 'Hold out one participant at a time',
        text: 'I compared personalized LightGBM with ten families of time-series foundation models. On CGMacros, LightGBM averaged 30.17 mg/dL peak-rise error versus 31.95 for fine-tuned Chronos-2. The paired interval for the difference included zero.',
      },
      {
        title: 'Check coverage within each group',
        text: 'I audited 708,058 forecast points from 3,925 AI-READI participants. Two-hour prediction intervals covered about 80% of observations overall. Coverage fell to 72.3% in the type 2 diabetes group and reached 88.7% in the healthy group.',
      },
      {
        title: 'Keep the original search in the app',
        text: 'Reranking 20 candidates with Nemotron improved Recall@5 from 54.62% to 60.39% across English, Urdu and Roman Urdu. The reranker reduced recall on 16 of 180 queries, and the lab estimated about 19 seconds per query on CPU.',
      },
    ],
    findings: [
      { value: '16.4 pp', label: 'Two-hour coverage gap', detail: 'The gap between the healthy and type 2 diabetes groups in the AI-READI audit.' },
      { value: '30.17', label: 'Meal peak-rise MAE in mg/dL', detail: 'Personalized LightGBM across 1,132 meal windows from 45 CGMacros participants.' },
      { value: '+5.8 pp', label: 'Recall@5 gain', detail: 'Offline reranking across 60 questions per language, with judgments from a single grader.' },
      { value: '70.8%', label: 'Top-1 dish accuracy', detail: 'A classifier trained on frozen CLIP embeddings reached 70.8% on 1,466 held-out images compared with 48.4% for zero-shot CLIP.' },
    ],
    limitations: 'GlycoTwin is an academic demo without clinical validation. The AI-READI study used glucose readings without meal logs. The separate CGMacros study measured post-meal rises. The lab results describe offline experiments.',
  },
  {
    slug: 'triageiq',
    name: 'TriageIQ',
    category: 'Machine learning',
    type: 'NLP & model deployment',
    title: 'How much faster can a ticket classifier run on CPU?',
    summary: 'I trained a support ticket classifier and reduced its model size by 75% with INT8 quantization. CPU p95 inference time fell from 211 to 88 ms in a replay of 256 issues.',
    color: 'clay',
    tags: ['DistilBERT', 'ONNX Runtime', 'MLflow'],
    role: 'Training, inference and model operations',
    status: 'FastAPI service · Offline INT8 candidate',
    image: '/images/projects/triage-result.jpg',
    imageAlt: 'TriageIQ interface showing a sample password-recovery ticket prediction',
    github: 'https://github.com/arsalanqasim/triageiq',
    liveUrl: 'https://github.com/arsalanqasim/triageiq/blob/main/reports/priority_onnx.json',
    liveLabel: 'View the ONNX report',
    problem: 'A priority classifier needs to respond quickly without silently changing which tickets get attention first. I wanted to know which decisions a smaller model would change and whether those changes justified switching.',
    contribution: 'I benchmarked TF-IDF, MiniLM and DistilBERT, built a FastAPI prediction service and added MLflow model promotion, rollback checks, drift monitoring and a human review queue.',
    steps: ['Group duplicates', 'Train and validate', 'Replay predictions', 'Review changes'],
    decisions: [
      {
        title: 'Keep duplicate tickets together',
        text: 'I grouped duplicate texts across 106,909 GitHub issues before splitting the data. I used validation data for threshold selection. On the held-out split, DistilBERT achieved 0.677 priority macro F1 compared with 0.615 for TF-IDF.',
      },
      {
        title: 'Run both models before switching',
        text: 'I exported the priority model to ONNX and compared FP32 with dynamic INT8. The models disagreed on 11 issues. A shadow helper lets me compare predictions while returning the baseline decision.',
      },
      {
        title: 'Simulate incomplete input',
        text: 'I truncated 1,024 held-out issues to 80 characters. TF-IDF macro F1 fell from 0.638 to 0.356 as the confidence distribution shifted. The replay tests whether the drift monitor can flag a broken input pipeline.',
      },
    ],
    comparison: {
      labels: ['FP32', 'INT8'],
      metrics: [
        { name: 'CPU p95', unit: ' ms', values: [210.9, 88.2], note: 'Inference time in ONNX Runtime with two CPU threads, excluding HTTP and tokenization.' },
        { name: 'Model size', unit: ' MB', values: [267.9, 67.3], note: 'The quantized model uses roughly one quarter of the original disk space.' },
        { name: 'Throughput', unit: ' issues/s', values: [6.9, 17.7], note: 'Single-issue inference throughput from mean session time.' },
      ],
    },
    findings: [
      { value: '95.7%', label: 'Prediction agreement', detail: 'The two ONNX models returned the same priority for 245 of 256 issues.' },
      { value: '165', label: 'Issues routed to INT8', detail: 'In a simulated cascade, 165 of 256 cases fell below 80% TF-IDF confidence. Routing raised macro F1 from 0.609 to 0.626 on this sample.' },
    ],
    limitations: 'The ONNX comparison used a held-out sample and excluded five warm-up timings. The full benchmark and replay have different denominators. INT8 and confidence routing remain offline experiments.',
  },
  {
    slug: 'cod-guard',
    name: 'COD-Guard',
    category: 'Automation',
    type: 'Backend reliability',
    title: 'One order, one confirmation, even after a retry.',
    summary: 'A cash-on-delivery platform for Shopify and WooCommerce. I tested duplicate webhooks, WhatsApp outages and database recovery across four simulated stores.',
    color: 'sand',
    tags: ['FastAPI', 'PostgreSQL', 'Prometheus'],
    role: 'Backend, monitoring and recovery',
    status: 'Synthetic workloads · Isolated services',
    github: 'https://github.com/arsalanqasim/cod-guard',
    problem: 'A store can resend the same order while a messaging provider is down. A retry could send duplicate confirmations, ignore withdrawn consent or expose another store’s data.',
    contribution: 'I built a multi-tenant FastAPI backend with PostgreSQL row-level security, WhatsApp confirmation and Redis-backed Celery jobs. I added request tracing, Prometheus alerts, a cost calculator and a merchant onboarding guide.',
    steps: ['Verify webhook', 'Score order', 'Check consent', 'Confirm and log'],
    decisions: [
      {
        title: 'Check consent again after an outage',
        text: 'I simulated two WhatsApp template failures and withdrew consent before retrying. The retry stayed blocked. After consent returned, the provider received one send even when the request repeated.',
      },
      {
        title: 'Verify each store after a restore',
        text: 'I replayed 80 requests for 40 unique orders against PostgreSQL 17. After restoring the backup, I queried the database with the restricted application role. Each store could see only its own ten orders.',
      },
      {
        title: 'Measure the cost of more aggressive screening',
        text: 'On 1,184 held-out synthetic orders, the selected policy flagged 51 more failed deliveries than the rules baseline. It also flagged 31 additional successful deliveries. Merchant data would be needed to price those mistakes.',
      },
    ],
    findings: [
      { value: '40/40', label: 'Unique orders restored', detail: 'The local PostgreSQL drill preserved all orders across four concurrent stores.' },
      { value: '1.77 s', label: 'Backup, restore and checks', detail: 'Elapsed time on the small PostgreSQL test database.' },
      { value: '191 ms', label: 'PostgreSQL replay p95', detail: 'The local FastAPI test client recorded 26.94 requests per second across 80 calls.' },
      { value: '0', label: 'Duplicate sends', detail: 'A separate SQLite replay exercised 312 requests at three concurrency levels with a simulated WhatsApp provider.' },
    ],
    limitations: 'The synthetic workloads measure software behavior under controlled conditions. Merchant return rates, savings and provider costs still require field data.',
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
