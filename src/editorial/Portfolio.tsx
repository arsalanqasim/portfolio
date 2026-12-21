import { lazy, Suspense, useEffect, useRef, useState, type ReactNode } from 'react';
import { motion, MotionConfig, useReducedMotion, useScroll } from 'motion/react';
import {
  ArrowUpRight,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  Check,
  Compass,
  Copy,
  Github,
  Linkedin,
  Menu,
  X,
  Cpu,
  ScanText,
  ShieldCheck,
  Workflow,
  Braces,
  ExternalLink,
} from 'lucide-react';
import { CASES, COLLECTION, type CaseStudy } from './content';
import { CONTACT, PROFILE_IMAGE, RESUME_PATH } from '../data';

const FILTERS = ['All work', 'Machine learning', 'Generative AI', 'Automation'];
const PortfolioChatbot = lazy(() => import('../components/PortfolioChatbot'));
const NAV = [
  ['work', 'Work'],
  ['experience', 'Experience'],
  ['about', 'About'],
] as const;

function Reveal({ children, className = '', delay = 0 }: { children: ReactNode; className?: string; delay?: number }) {
  const reduced = useReducedMotion();
  return (
    <motion.div
      className={className}
      initial={reduced ? false : { opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '0px 0px -30px 0px' }}
      transition={{ duration: 0.55, delay, ease: [0.23, 1, 0.32, 1] }}
    >
      {children}
    </motion.div>
  );
}

function Header({ active, casePage }: { active: string; casePage: boolean }) {
  const [menu, setMenu] = useState(false);
  const { scrollYProgress } = useScroll();
  const menuRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!menu) return;
    const key = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMenu(false);
        menuRef.current?.focus();
      }
    };
    document.addEventListener('keydown', key);
    return () => document.removeEventListener('keydown', key);
  }, [menu]);
  return (
    <header className="site-header">
      <div className="header-inner">
        <a href="#home" className="wordmark" aria-label="Arsalan Qasim home" onClick={() => setMenu(false)}>
          <span className="monogram">
            aq<span>.</span>
          </span>
          <span className="wordmark-name">
            ARSALAN QASIM<span>AI / ML ENGINEER</span>
          </span>
        </a>
        <nav className={menu ? 'main-nav is-open' : 'main-nav'} id="main-nav" aria-label="Main navigation">
          {NAV.map(([id, name]) => (
            <a
              key={id}
              href={`#${id}`}
              onClick={() => setMenu(false)}
              aria-current={!casePage && active === id ? 'location' : undefined}
            >
              {name}
              <span className="nav-dot" />
            </a>
          ))}
          <a href={RESUME_PATH} download="Arsalan_Qasim.pdf" className="resume-link">
            Resume <ArrowUpRight size={13} />
          </a>
        </nav>
        <a className="header-contact" href="#footer" onClick={() => setMenu(false)}>
          Let’s talk <ArrowUpRight size={15} />
        </a>
        <button
          ref={menuRef}
          className="mobile-menu"
          aria-label={menu ? 'Close navigation' : 'Open navigation'}
          aria-expanded={menu}
          aria-controls="main-nav"
          onClick={() => setMenu(!menu)}
        >
          {menu ? <X /> : <Menu />}
        </button>
      </div>
      <motion.div className="reading-progress" style={{ scaleX: scrollYProgress }} />
    </header>
  );
}

function Hero() {
  return (
    <section id="home" className="hero" data-anton-surface="section" data-anton-priority-type="content">
      <div className="hero-copy">
        <Reveal>
          <p className="eyebrow">
            <span className="status-dot" /> OPEN TO ROLES &amp; REMOTE WORK
          </p>
        </Reveal>
        <Reveal delay={0.06}>
          <h1>
            From models
            <br />
            to reliable
            <br />
            <em>systems.</em>
          </h1>
        </Reveal>
        <Reveal delay={0.12}>
          <p className="hero-intro">
            I’m <strong>Arsalan Qasim</strong>, an AI/ML engineer building machine learning applications,
            LLM-powered agents and automation tools. I take projects from the first model to cloud deployment.
          </p>
          <div className="hero-actions">
            <a className="button-primary" href="#work">
              Explore selected work <ArrowDown size={16} />
            </a>
            <a className="text-link" href="#footer">
              Get in touch <ArrowUpRight size={15} />
            </a>
          </div>
        </Reveal>
        <Reveal delay={0.18}>
          <div className="hero-location">
            <Compass size={15} />
            <span>Islamabad, Pakistan</span>
            <span className="small-separator">/</span>
            <span>Pakistan &amp; international remote</span>
          </div>
        </Reveal>
      </div>
      <Reveal className="hero-visual" delay={0.14}>
        <div className="portrait-composition">
          <span className="portrait-coordinate">33.6844° N &nbsp; 73.0479° E</span>
          <div className="portrait-frame">
            <img src={PROFILE_IMAGE} alt="Arsalan Qasim" fetchPriority="high" width="1122" height="1402" />
            <div className="portrait-caption">
              <span>THE PERSON BEHIND THE CODE</span>
              <span>01 / AQ</span>
            </div>
          </div>
          <span className="portrait-spark" aria-hidden="true">
            ✳
          </span>
        </div>
      </Reveal>
      <div className="hero-bottom">
        <span>2,000+ LISTINGS · 25+ STORES · 89% LESS TIME PER LISTING · 5-STAR REVIEW</span>
        <a href="#work">
          SCROLL TO EXPLORE <ArrowDown size={12} />
        </a>
      </div>
    </section>
  );
}

function ProjectVisual({ project, index, large = false }: { project: CaseStudy; index: number; large?: boolean }) {
  const idxLabel = String(index + 1).padStart(2, '0');
  const caption = project.image
    ? 'APPLICATION CAPTURE'
    : 'WORKFLOW ILLUSTRATION';
  return (
    <div className={`project-visual ${project.color} ${large ? 'large' : ''}`}>
      <span className="visual-index">{idxLabel} / PROJECT NOTES</span>
      {project.image ? (
        <img className={`project-capture ${project.slug}`} src={project.image} alt={project.imageAlt} loading="lazy" />
      ) : project.slug === 'cod-guard' ? (
        <div className="cod-guard-visual" aria-label="COD-Guard webhook reliability workflow illustration">
          <span className="diagram-label">IDEMPOTENT BY DEFAULT.</span>
          <div className="evidence-orbit" aria-hidden="true">
            <span className="orbit orbit-one" />
            <span className="orbit orbit-two" />
            <span className="orbit-core">
              <ShieldCheck size={38} strokeWidth={1.15} />
            </span>
            <span className="orbit-node n1">01</span>
            <span className="orbit-node n2">02</span>
            <span className="orbit-node n3">
              <Check size={15} />
            </span>
          </div>
          <div className="diagram-flow">
            <span>Webhook</span>
            <ArrowRight size={14} />
            <span>Idempotency &amp; Risk</span>
            <ArrowRight size={14} />
            <span>Audit</span>
          </div>
        </div>
      ) : (
        <div className="verity-visual" aria-label="Verity evaluation workflow illustration">
          <span className="diagram-label">EVIDENCE, BEFORE ANSWERS.</span>
          <div className="evidence-orbit" aria-hidden="true">
            <span className="orbit orbit-one" />
            <span className="orbit orbit-two" />
            <span className="orbit-core">
              <ScanText size={40} strokeWidth={1.15} />
            </span>
            <span className="orbit-node n1">01</span>
            <span className="orbit-node n2">02</span>
            <span className="orbit-node n3">
              <Check size={15} />
            </span>
          </div>
          <div className="diagram-flow">
            <span>Claim</span>
            <ArrowRight size={14} />
            <span>Sources</span>
            <ArrowRight size={14} />
            <span>Assessment</span>
          </div>
        </div>
      )}
      <span className="visual-caption">{caption}</span>
      {!large && (
        <span className="visual-open" aria-hidden="true">
          <ArrowUpRight size={22} strokeWidth={1.5} />
        </span>
      )}
    </div>
  );
}

function SelectedWork() {
  return (
    <section id="work" className="section selected-work" data-anton-surface="section" data-anton-priority-type="technical">
      <Reveal className="section-heading">
        <div>
          <p className="eyebrow">01 / SELECTED WORK</p>
          <h2>
            Four systems, tested<span className="accent">.</span>
          </h2>
        </div>
        <p>
          How I built each system,
          <br className="desktop-break" /> tested it and decided what to ship.
        </p>
      </Reveal>
      <div className="featured-grid">
        {CASES.map((project, index) => (
          <Reveal key={project.slug} className={`featured-project project-${index}`} delay={index * 0.05}>
            <a className="project-image-link" href={`#case/${project.slug}`} aria-label={`Read ${project.name} case study`}>
              <ProjectVisual project={project} index={index} />
            </a>
            <div className="project-content">
              <div className="project-meta">
                <span>{project.category}</span>
                <span>{project.type}</span>
              </div>
              <a className="project-title" href={`#case/${project.slug}`}>
                <h3>{project.name}</h3>
                <ArrowUpRight size={20} />
              </a>
              <p className="project-summary">{project.summary}</p>
              <div className="tag-list">
                {project.tags.map((tag) => (
                  <span key={tag}>{tag}</span>
                ))}
              </div>
            </div>
          </Reveal>
        ))}
      </div>
    </section>
  );
}

function Collection() {
  const [filter, setFilter] = useState('All work');
  const items = COLLECTION.filter((project) => filter === 'All work' || project.category === filter);
  return (
    <section className="collection section" aria-labelledby="collection-title">
      <Reveal>
        <div className="collection-header">
          <div>
            <p className="eyebrow">THE WIDER EXPLORATION</p>
            <h2 id="collection-title">More from the workbench.</h2>
          </div>
          <a className="text-link" href={CONTACT.github} target="_blank" rel="noreferrer">
            All repositories <Github size={16} />
          </a>
        </div>
        <div className="project-filters" role="group" aria-label="Filter projects">
          {FILTERS.map((item) => (
            <button key={item} onClick={() => setFilter(item)} aria-pressed={filter === item}>
              {item}
              {filter === item && <span> ↗</span>}
            </button>
          ))}
        </div>
        <div className="collection-list" aria-live="polite">
          {items.map((project) => (
            <a className="collection-row" key={project.name} href={project.url} target="_blank" rel="noreferrer">
              <div>
                <span className="collection-category">{project.category}</span>
                <h3>{project.name}</h3>
              </div>
              <div className="collection-details">
                <p className="collection-description">{project.description}</p>
                <span className="collection-stack">{project.tags}</span>
              </div>
              <ArrowUpRight size={21} />
            </a>
          ))}
        </div>
        <p className="collection-footnote">
          Secondary prototypes, computer vision systems, and collaborative builds. Each repository links directly to source.
        </p>
      </Reveal>
    </section>
  );
}

function Experience() {
  return (
    <section id="experience" className="section experience-section" data-anton-surface="section" data-anton-priority-type="content">
      <Reveal className="experience-intro">
        <p className="eyebrow">02 / EXPERIENCE</p>
        <h2>
          Built with people.
          <br />
          <em>Used by people.</em>
        </h2>
        <p>
          For a European retailer, I turned a 45-minute listing process into a five-minute workflow. My internships
          gave me experience leading a team and evaluating multilingual models.
        </p>
        <a href={RESUME_PATH} download="Arsalan_Qasim.pdf" className="text-link">
          Download my resume <ArrowDown size={15} />
        </a>
      </Reveal>
      <div className="experience-list">
        <Reveal className="experience-item">
          <div className="experience-top">
            <span className="eyebrow">MAR 2024 — OCT 2026</span>
            <span className="experience-kind">CLIENT WORK</span>
          </div>
          <h3>Freelance Automation Engineer</h3>
          <p className="experience-company">Upwork · European e-commerce client</p>
          <p>
            I built a Python and Streamlit dashboard that queued products in Google Sheets, automated sourcing
            with Playwright and generated multilingual listings with Gemini. I delivered 2,000+ listings across
            25+ Shopify stores in five or more countries.
          </p>
          <div className="experience-proof">
            <span>45 → 5 <small>minutes per product</small></span>
            <span>$4,000+ <small>across two contracts</small></span>
          </div>
          <blockquote className="source-note">
            “Communication was smooth, the work was completed efficiently, and everything was done as requested.”
            <br />Upwork client · 5/5 · October 2026
          </blockquote>
        </Reveal>
        <Reveal className="experience-item">
          <div className="experience-top">
            <span className="eyebrow">DEC 2026 — PRESENT</span>
            <span className="experience-kind">RESEARCH</span>
          </div>
          <h3>Winter Intern</h3>
          <p className="experience-company">CCRI, Asia University</p>
          <p>
            I audited hate speech labels across English, Urdu and Roman Urdu datasets and designed paired tests to isolate script changes. My poster abstract was accepted at SAIQ 2026.
          </p>
          <div className="experience-tags">
            <span>Paired NLP evaluation</span>
            <span>Multilingual safety</span>
            <span>SAIQ 2026 poster abstract</span>
          </div>
        </Reveal>
        <Reveal className="experience-item">
          <div className="experience-top">
            <span className="eyebrow">JUN — SEP 2026</span>
            <span className="experience-kind">INTERNSHIP</span>
          </div>
          <h3>AI/ML &amp; Automation Intern</h3>
          <p className="experience-company">SafeX Solutions · Group Leader</p>
          <p>
            Led a nine-person team through weekly sprints and code reviews. Integrated TF-IDF FAQ search and
            business automation tools into a shared Streamlit portal.
          </p>
          <div className="experience-tags">
            <span>Team coordination</span>
            <span>Python development</span>
            <span>Testing &amp; integration</span>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

function Capabilities() {
  const capabilities = [
    {
      icon: Cpu,
      number: '01',
      title: 'Machine learning',
      text: 'I train and compare models, check for data leakage and measure where predictions break down across groups.',
      stack: 'Python · SQL · PyTorch · scikit-learn · LightGBM · Hugging Face',
    },
    {
      icon: Workflow,
      number: '02',
      title: 'Generative AI',
      text: 'I build retrieval pipelines and tool-using agents, then check citations and trace failures. Verity tracks latency, token usage and cost.',
      stack: 'RAG · pgvector · LoRA · MCP · LangChain · LangGraph',
    },
    {
      icon: Braces,
      number: '03',
      title: 'Deployment & monitoring',
      text: 'I build APIs, optimize inference and test recovery. TriageIQ compares model versions while COD-Guard traces requests across workers.',
      stack: 'FastAPI · PostgreSQL · Redis · Docker · Azure · ONNX Runtime · MLflow · Prometheus · OpenTelemetry',
    },
  ];
  return (
    <section id="skills" className="section capabilities" data-anton-surface="section" data-anton-priority-type="technical">
      <Reveal>
        <div className="section-heading">
          <div>
            <p className="eyebrow">03 / HOW I WORK</p>
            <h2>Across the whole system.</h2>
          </div>
          <p>From training data to monitored services.</p>
        </div>
      </Reveal>
      <div className="capability-grid">
        {capabilities.map(({ icon: Icon, ...item }) => (
          <Reveal key={item.number} className="capability" delay={Number(item.number) * 0.04}>
            <div className="capability-top">
              <Icon size={27} strokeWidth={1.3} />
              <span>{item.number}</span>
            </div>
            <h3>{item.title}</h3>
            <p>{item.text}</p>
            <span className="capability-stack">{item.stack}</span>
          </Reveal>
        ))}
      </div>
    </section>
  );
}

function About() {
  return (
    <section id="about" className="section about-section" data-anton-surface="section" data-anton-priority-type="content">
      <Reveal className="about-heading">
        <p className="eyebrow">04 / A LITTLE CONTEXT</p>
        <h2>
          Curiosity is
          <br />
          the starting point<span className="accent">.</span>
        </h2>
        <Compass className="about-compass" size={88} strokeWidth={0.65} aria-hidden="true" />
      </Reveal>
      <Reveal className="about-copy">
        <p className="about-lead">
          I like finding where a model breaks.
          <br />
          Then building the system around that fact.
        </p>
        <p>
          I’m an AI/ML engineer completing my BS in Artificial Intelligence at COMSATS University Islamabad, originally
          from Quetta. My work spans predictive modeling, LLM evaluation harnesses, multilingual retrieval, and backend
          automation.
        </p>
        <p>
          I document negative results alongside wins—whether a reranker is too slow for CPU chat, a pooled conformal
          interval undercovers a subgroup, or a simpler LightGBM model beats foundation models on local hardware.
          Outside the screen, there’s calisthenics, football, and a good philosophical debate.
        </p>
        <div className="education-line">
          <span>BSAI · COMSATS Islamabad</span>
          <span>Expected January 2027</span>
        </div>
        <a className="text-link" href={CONTACT.linkedin} target="_blank" rel="noreferrer">
          More about my background <Linkedin size={15} />
        </a>
      </Reveal>
    </section>
  );
}

function Contact() {
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState(false);
  const timeout = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timeout.current), []);
  async function copyEmail() {
    try {
      await navigator.clipboard.writeText(CONTACT.email);
      setCopied(true);
      setCopyError(false);
      clearTimeout(timeout.current);
      timeout.current = setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopyError(true);
    }
  }
  return (
    <footer id="footer" className="contact-section" data-anton-surface="section" data-anton-priority-type="content">
      <div className="page-width">
        <Reveal>
          <p className="eyebrow">GOOD WORK STARTS WITH A CONVERSATION</p>
          <div className="contact-main">
            <h2>
              Let’s build something
              <br />
              <em>worth shipping.</em>
            </h2>
            <a className="contact-arrow" aria-label="Email Arsalan" href={`mailto:${CONTACT.email}`}>
              <ArrowUpRight size={50} strokeWidth={1} />
            </a>
          </div>
          <p className="contact-description">
            An AI/ML Engineer, LLM Evaluation, or AI Automation role.
            <br />
            Open to teams in Pakistan and international remote work.
          </p>
          <div className="contact-email">
            <a href={`mailto:${CONTACT.email}`}>{CONTACT.email}</a>
            <button onClick={copyEmail} aria-label={copied ? 'Email copied' : 'Copy email address'} title="Copy email">
              {copied ? <Check size={19} /> : <Copy size={18} />}
            </button>
            <span className="copy-status" role="status">
              {copied ? 'Copied' : copyError ? 'Please select the email to copy it.' : ''}
            </span>
          </div>
          <div className="contact-options">
            <a href={`mailto:${CONTACT.email}?subject=Project%20inquiry`}>
              Discuss a project <ArrowUpRight size={14} />
            </a>
            <a href={`mailto:${CONTACT.email}?subject=AI%2FML%20role%20opportunity`}>
              Discuss a role <ArrowUpRight size={14} />
            </a>
            <a href={RESUME_PATH} download="Arsalan_Qasim.pdf">
              Download resume <ArrowDown size={14} />
            </a>
          </div>
        </Reveal>
        <div className="footer-bottom">
          <a href="#home" className="footer-signature">
            Arsalan Qasim<span>AI / ML ENGINEER</span>
          </a>
          <div className="footer-socials">
            <a href={CONTACT.github} target="_blank" rel="noreferrer">
              GitHub <ArrowUpRight size={12} />
            </a>
            <a href={CONTACT.linkedin} target="_blank" rel="noreferrer">
              LinkedIn <ArrowUpRight size={12} />
            </a>
          </div>
          <span>© {new Date().getFullYear()} · Made with intention.</span>
        </div>
      </div>
    </footer>
  );
}

function Comparison({ chart }: { chart: NonNullable<CaseStudy['comparison']> }) {
  const [selected, setSelected] = useState(0);
  const metric = chart.metrics[selected];
  const max = metric.unit === '%' ? 100 : Math.max(...metric.values);

  return (
    <figure style={{ margin: '0 0 32px' }}>
      <div className="project-filters" role="group" aria-label="Compare benchmark metrics">
        {chart.metrics.map(({ name }, index) => (
          <button type="button" key={name} aria-pressed={selected === index} onClick={() => setSelected(index)}>
            {name}
          </button>
        ))}
      </div>
      <div aria-live="polite" aria-atomic="true">
        {chart.labels.map((label, index) => (
          <div key={label} style={{ marginBottom: 16 }}>
            <p style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
              <span>{label}</span>
              <strong>{metric.values[index]}{metric.unit}</strong>
            </p>
            <div aria-hidden="true" style={{ background: 'var(--border)', height: 8 }}>
              <div style={{
                background: index ? 'var(--accent)' : 'var(--ink-secondary)',
                height: '100%',
                width: (metric.values[index] / max) * 100 + '%',
              }} />
            </div>
          </div>
        ))}
        <p>{metric.note}</p>
      </div>
    </figure>
  );
}

function CasePage({ project }: { project: CaseStudy }) {
  const index = CASES.indexOf(project);
  const next = CASES[(index + 1) % CASES.length];
  return (
    <main id="main-content" className="case-page page-width" tabIndex={-1}>
      <a href="#work" className="back-link">
        <ArrowLeft size={16} /> All selected work
      </a>
      <Reveal className="case-hero">
        <p className="eyebrow">CASE STUDY / {project.name.toUpperCase()}</p>
        <h1>{project.title}</h1>
        <p>{project.summary}</p>
        <div className="tag-list">
          {project.tags.map((tag) => (
            <span key={tag}>{tag}</span>
          ))}
        </div>
      </Reveal>
      <div className="case-facts">
        <div>
          <span>PROJECT</span>
          <p>{project.name}</p>
        </div>
        <div>
          <span>MY ROLE</span>
          <p>{project.role}</p>
        </div>
        <div>
          <span>CONTEXT</span>
          <p>{project.status}</p>
        </div>
        <div className="case-fact-links">
          {project.showcase && (
            <a className="text-link" href={project.showcase} target="_blank" rel="noreferrer">
              Open app showcase <ExternalLink size={16} />
            </a>
          )}
          {project.liveUrl && (
            <a className="text-link" href={project.liveUrl} target="_blank" rel="noreferrer">
              {project.liveLabel ?? 'Open live site'} <ExternalLink size={16} />
            </a>
          )}
          {project.github && (
            <a className="text-link" href={project.github} target="_blank" rel="noreferrer">
              View repository <Github size={17} />
            </a>
          )}
        </div>
      </div>
      <ProjectVisual project={project} index={index} large />
      {project.image && (
        <a className="text-link capture-link" href={project.image} target="_blank" rel="noreferrer">
          Open full-size application capture <ArrowUpRight size={16} />
        </a>
      )}
      {project.image && (
        <p className="case-caption">
          {project.slug === 'glycotwin'
            ? 'GlycoTwin capstone demo with synthetic inputs. The 47 lab studies are documented separately in the evaluation repository.'
            : 'Local TriageIQ interface showing a sample password-recovery ticket. The confidence score belongs to this ticket. The ONNX comparison below uses a separate replay of 256 GitHub issues.'}
        </p>
      )}
      <div className="case-body">
        <aside className="case-toc">
          <p className="eyebrow">IN THIS CASE STUDY</p>
          <a href={`#case/${project.slug}/problem`}>The problem</a>
          <a href={`#case/${project.slug}/approach`}>Engineering decisions</a>
          <a href={`#case/${project.slug}/results`}>Results &amp; boundaries</a>
        </aside>
        <div className="case-prose">
          <section id="problem">
            <p className="eyebrow">01 / THE PROBLEM</p>
            <h2>Start with the question.</h2>
            <p>{project.problem}</p>
            <h3>My contribution</h3>
            <p>{project.contribution}</p>
          </section>
          <section id="approach">
            <p className="eyebrow">02 / THE APPROACH</p>
            <h2>Decisions behind the system.</h2>
            <div className="architecture-flow" aria-label="System workflow">
              {project.steps.map((step, i) => (
                <div key={step}>
                  <span>0{i + 1}</span>
                  <p>{step}</p>
                  {i < project.steps.length - 1 && <ArrowRight size={16} />}
                </div>
              ))}
            </div>
            {project.decisions.map((decision, i) => (
              <div className="decision" key={decision.title}>
                <span>0{i + 1}</span>
                <div>
                  <h3>{decision.title}</h3>
                  <p>{decision.text}</p>
                </div>
              </div>
            ))}
          </section>
          <section id="results">
            <p className="eyebrow">03 / RESULTS &amp; BOUNDARIES</p>
            <h2>What the work shows.</h2>
            {project.comparison && <Comparison key={project.slug} chart={project.comparison} />}
            <div className="finding-grid">
              {project.findings.map((finding) => (
                <div key={finding.label}>
                  <strong>{finding.value}</strong>
                  <h3>{finding.label}</h3>
                  <p>{finding.detail}</p>
                </div>
              ))}
            </div>
            <div className="limitations">
              <p className="eyebrow">WHERE THE EVIDENCE STOPS</p>
              <p>{project.limitations}</p>
            </div>
            <div className="case-result-links">
              {project.liveUrl && (
                <a className="text-link" href={project.liveUrl} target="_blank" rel="noreferrer">
                  {project.liveLabel ?? 'Open live showcase'} <ExternalLink size={15} />
                </a>
              )}
              {project.github && (
                <a className="text-link" href={project.github} target="_blank" rel="noreferrer">
                  Explore the repository <Github size={15} />
                </a>
              )}
            </div>
          </section>
        </div>
      </div>
      <a className="next-case" href={`#case/${next.slug}`}>
        <div>
          <span className="eyebrow">NEXT CASE STUDY</span>
          <h2>{next.name}</h2>
        </div>
        <ArrowUpRight size={40} strokeWidth={1} />
      </a>
    </main>
  );
}

export default function Portfolio() {
  const [hash, setHash] = useState(window.location.hash);
  const [active, setActive] = useState('home');
  const [companionReady, setCompanionReady] = useState(false);
  const parts = hash.replace(/^#/, '').split('/');
  const project = parts[0] === 'case' ? CASES.find((item) => item.slug === parts[1]) : undefined;
  const missingCase = parts[0] === 'case' && !project;
  const reduced = useReducedMotion();
  useEffect(() => {
    const timeout = setTimeout(() => setCompanionReady(true), 700);
    return () => clearTimeout(timeout);
  }, []);
  useEffect(() => {
    const update = () => setHash(window.location.hash);
    window.addEventListener('hashchange', update);
    return () => window.removeEventListener('hashchange', update);
  }, []);
  useEffect(() => {
    document.title = project ? `${project.name} — Case Study | Arsalan Qasim` : 'Arsalan Qasim | AI/ML Engineer';
    const target = project ? parts[2] : parts[0];
    const frame = requestAnimationFrame(() => {
      if (target && document.getElementById(target)) {
        document.getElementById(target)?.scrollIntoView({ behavior: reduced ? 'instant' : 'smooth', block: 'start' });
      } else {
        window.scrollTo({ top: 0, behavior: 'instant' });
      }
      if (project && !parts[2]) document.getElementById('main-content')?.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(frame);
  }, [hash, project, reduced]);
  useEffect(() => {
    if (project || missingCase) {
      setActive('work');
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) setActive(entry.target.id);
        });
      },
      { rootMargin: '-15% 0px -60% 0px' },
    );
    ['home', 'work', 'experience', 'skills', 'about', 'footer'].forEach((id) => {
      const element = document.getElementById(id);
      if (element) observer.observe(element);
    });
    return () => observer.disconnect();
  }, [project, missingCase]);
  return (
    <MotionConfig reducedMotion="user">
      <div className="editorial-site">
        <a className="skip-link" href="#main-content">
          Skip to content
        </a>
        <Header active={active} casePage={!!project} />
        {project ? (
          <CasePage project={project} />
        ) : missingCase ? (
          <main className="page-width not-found" id="main-content">
            <p className="eyebrow">CASE STUDY NOT FOUND</p>
            <h1>Let’s find the right project.</h1>
            <a className="button-primary" href="#work">
              Explore the work <ArrowRight size={16} />
            </a>
          </main>
        ) : (
          <main className="page-width" id="main-content">
            <Hero />
            <SelectedWork />
            <Collection />
            <Experience />
            <Capabilities />
            <About />
          </main>
        )}
        <Contact />
        {companionReady && (
          <Suspense fallback={null}>
            <PortfolioChatbot activeSection={active} />
          </Suspense>
        )}
      </div>
    </MotionConfig>
  );
}
