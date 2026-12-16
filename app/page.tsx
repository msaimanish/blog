import Link from 'next/link';
import Image from 'next/image';
import Glass from '@/components/Glass';
import LossLandscape from '@/components/LossLandscape';
import NameReveal from '@/components/NameReveal';
import FluidText from '@/components/FluidText';
import { ArrowDown, ArrowUpRight, ScanFace, Workflow, Layers3 } from 'lucide-react';

const projects = [
  {
    name: 'NexCord',
    artwork: 'nexcord',
    type: 'Agentic AI · Incident management',
    desc: 'Plans a fix for conflicting rooms and schedules, requests human approval, then verifies the change and records an audit trail.',
    stack: 'Python · LangGraph · MCP · PostgreSQL · pgvector',
    href: 'https://github.com/msaimanish/NexCord',
    featured: true,
  },
  {
    name: 'Forceboard',
    artwork: 'forceboard',
    type: 'Competitive programming · Developer tools',
    desc: 'Tracks Codeforces solves against daily goals, picks an unsolved problem at your level, and shows upcoming contests.',
    stack: 'JavaScript · Codeforces API · Vercel Functions',
    href: 'https://forceboard.vercel.app',
    source: 'https://github.com/msaimanish/forceboard',
    article: '/blog/building-forceboard-with-codex',
    featured: false,
  },
  {
    name: 'GHOSTNET',
    artwork: 'ghostnet',
    type: 'Offline systems · Android',
    desc: 'A prototype for connectivity drills. Android phones carry encrypted incident reports between disconnected sites and deliver them to a local coordinator.',
    stack: 'Kotlin · Android · Python · Next.js',
    href: 'https://ghostnet-rust.vercel.app/replay/',
    action: 'Replay demo',
    source: 'https://github.com/msaimanish/ghostnet',
    article: '/blog/how-i-built-ghostnet',
    featured: false,
  },
  {
    name: 'Raid Relay',
    artwork: 'raid-relay',
    type: 'Agentic AI · Twitch · Interactive experiences',
    desc: 'Turns a Twitch raid into a quest that travels between channels. Incoming viewers form a party and decide the next move together.',
    stack: 'Python · Twitch API · EventSub · LLM APIs · Agentic AI',
    href: 'https://github.com/msaimanish/raid-relay',
    featured: false,
  },
  {
    name: 'SIFSentinel',
    artwork: 'sifsentinel',
    type: 'AI · NLP · Safety intelligence',
    desc: 'Reads incident and near-miss reports, flags serious-injury precursors, and retrieves similar cases to help prioritize risk.',
    stack: 'Python · PyTorch · FastAPI · PostgreSQL · pgvector · Next.js · Docker',
    href: 'https://github.com/msaimanish/sifsentinel-final',
    featured: false,
  },
  {
    name: 'ClassSense AI',
    artwork: 'classsense',
    type: 'Computer vision · Education',
    desc: 'Recognizes registered students, records classroom attendance, and lets staff query the records in natural language.',
    stack: 'Python · MediaPipe · TensorFlow · Flask · Firestore · Gemini',
    href: 'https://github.com/msaimanish/ClassSense_AI',
    featured: false,
  },
  {
    name: 'SmartSpendAI',
    artwork: 'smartspend',
    type: 'Machine learning · Personal finance',
    desc: 'Tracks spending by category, forecasts next month’s expenses, and flags unusual transactions.',
    stack: 'Python · Flask · Firestore · scikit-learn · Chart.js',
    href: 'https://github.com/msaimanish/smartspendai',
    featured: false,
  },
  {
    name: 'Face Recognition Attendance',
    artwork: 'recognition',
    type: 'Computer vision · Web application',
    desc: 'Registers faces, verifies identities in real time, and organizes attendance logs in a searchable calendar.',
    stack: 'Python · Flask · OpenCV · PyTorch · SQLite · Pandas',
    href: 'https://github.com/msaimanish/face_recognition_web_app',
    featured: false,
  },
  {
    name: 'HAVANA 2025 Website',
    artwork: 'havana',
    type: 'Web development · Event website',
    desc: 'Brings festival events, venue details, contacts, and downloadable rulebooks together in a multi-page event guide.',
    stack: 'HTML · CSS · JavaScript · 3D and animation effects',
    href: 'https://github.com/msaimanish/HAVANA-Website',
    featured: false,
  },
];

const skills = [
  {
    group: 'AI / ML',
    icon: ScanFace,
    description: 'In ClassSense AI, I use MediaPipe and TensorFlow to recognize students. In SmartSpendAI, scikit-learn turns a history of expenses into a spending forecast.',
    items: ['PyTorch', 'TensorFlow', 'scikit-learn', 'XGBoost', 'OpenCV', 'MediaPipe', 'Hugging Face', 'RAG'],
  },
  {
    group: 'Agentic AI',
    icon: Workflow,
    description: 'In NexCord, I use LangGraph to connect planning, human approval, and verification. MCP gives the agent a way to call the tools it needs along the way.',
    items: ['LangGraph', 'MCP / FastMCP', 'Gemini API', 'Amazon Bedrock'],
  },
  {
    group: 'Engineering',
    icon: Layers3,
    description: 'SIFSentinel brings the pieces together. FastAPI serves the model, PostgreSQL and pgvector store and retrieve incident reports, and Docker packages the application.',
    items: ['Python', 'C++', 'JavaScript', 'FastAPI', 'PostgreSQL', 'Docker', 'Kubernetes', 'Linux', 'MLflow'],
  },
];

const socialLinks = [
  { label: 'GitHub', href: 'https://github.com/msaimanish' },
  { label: 'LinkedIn', href: 'https://www.linkedin.com/in/msaimanish/' },
  { label: 'X', href: 'https://x.com/msaimanish' },
  { label: 'Bluesky', href: 'https://bsky.app/profile/msaimanish.tech' },
  { label: 'DevPost', href: 'https://devpost.com/msaimanish' },
];

export default function Home() {
  return (
    <>
      <section className="hero">
        <div className="hero-intro">
          <NameReveal />
          <p className="hero-line">
            <FluidText>{'I build things, break things, learn new things, and occasionally make something cool.'}</FluidText>
          </p>
          <div className="hero-actions">
            <a className="primary-action" href="#projects">Explore work <span aria-hidden="true"><ArrowDown size={16} /></span></a>
            <Link href="/blog" className="writing-action">Read field notes <ArrowUpRight size={15} /></Link>
          </div>
        </div>
        <LossLandscape />
      </section>

      <section className="section work-section" id="projects">
        <div className="section-kicker">01 / SELECTED WORK</div>
        <div className="section-heading">
          <h2>Things I've been <em>building.</em></h2>
          <p>Ideas become interesting when they leave the notebook.</p>
        </div>
        <div className="work-gallery">
          {projects.map((project, index) => (
            <Glass
              className={`project-card${project.featured ? ' project-card--featured' : ''}`}
              key={project.name}
            >
              <div className="project-body">
                <div className="project-heading">
                  <Image className="project-symbol" src={`/studies/${project.artwork}.webp`} alt="" width={104} height={104} unoptimized />
                  <div>
                    <div className="project-top">{project.featured ? 'Featured' : String(index + 1).padStart(2, '0')} / {project.type}</div>
                    <h3>{project.name}</h3>
                  </div>
                </div>
                <p>{project.desc}</p>
                <div className="tech-line">{project.stack}</div>
                {project.source ? (
                  <div className="project-links">
                    <a href={project.href} target="_blank" rel="noreferrer" className="arrow-link">
                      {project.action ?? 'Open app'} <span><ArrowUpRight size={14} strokeWidth={1.8} aria-hidden="true" /></span>
                    </a>
                    <a href={project.source} target="_blank" rel="noreferrer" className="arrow-link">GitHub</a>
                    {project.article && <Link href={project.article} className="arrow-link">Build story</Link>}
                  </div>
                ) : (
                  <a href={project.href} target="_blank" rel="noreferrer" className="arrow-link">
                    Explore project <span><ArrowUpRight size={14} strokeWidth={1.8} aria-hidden="true" /></span>
                  </a>
                )}
              </div>
            </Glass>
          ))}
        </div>
      </section>

      <section className="section profile-section" id="about">
        <div className="section-kicker">02 / ABOUT</div>
        <div className="section-heading">
          <h2>Curiosity, with <em>follow-through.</em></h2>
        </div>
        <div className="profile-copy">
          <p>
            I'm a Computer Science undergraduate at GITAM University, Hyderabad, interested in building intelligent systems that bring machine learning, software engineering, and infrastructure together.
          </p>
          <p>
            I like understanding how things work—from model behavior and semantic search to the systems that keep an application reliable in production. My work spans AI-powered safety intelligence, agentic workflows, NLP, and computer vision. I enjoy building end-to-end: models, APIs, dashboards, and deployment.
          </p>
          <p>
            Before GITAM, I studied Mathematical &amp; Physical Sciences at the University of Toronto, where I made the Dean's List in 2023.
          </p>
        </div>
      </section>

      <section className="section experience-section" id="experience">
        <div className="section-kicker">03 / EXPERIENCE</div>
        <div className="section-heading">
          <h2>Leading by <em>building.</em></h2>
          <p>GITAM University · Hyderabad, India</p>
        </div>
        <div className="timeline experience-timeline">
          <article>
            <span className="timeline-date">AUG 2025 — AUG 2026</span>
            <div>
              <h3>Web Development Lead · G-ELECTRA Tech Club</h3>
              <p>Led the development of two websites for technology-fest promotion, event information, and participant engagement. Collaborated on interactive 3D features and responsive web experiences, optimizing rendering performance and cross-device compatibility.</p>
            </div>
          </article>
        </div>
      </section>
      <section className="section opensource-section" id="opensource">
        <div className="section-kicker">04 / OPEN SOURCE</div>

        <div className="section-heading">
          <h2>Building in the <em>open.</em></h2>
          <p>Contributing to the tools developers rely on.</p>
        </div>

        <div className="opensource-list">
          <article className="opensource-entry">
            <div className="opensource-meta">
              <span>01</span>
              <span>OCT — NOV 2026</span>
            </div>

            <div className="opensource-content">
              <div className="opensource-title">
                <h3>Matplotlib</h3>
                <span className="opensource-status">MERGED</span>
              </div>

              <p>
                Fixed a misleading version-warning banner on development
                documentation pages by implementing a page-specific Sphinx
                callback.
              </p>

              <div className="tech-line">
                Python · Sphinx · Documentation
              </div>

              <a
                href="https://github.com/matplotlib/matplotlib/pull/32543"
                target="_blank"
                rel="noreferrer"
                className="arrow-link"
              >
                View pull request
                <span>
                  <ArrowUpRight size={14} strokeWidth={1.8} />
                </span>
              </a>
            </div>
          </article>
        </div>
      </section>

      <section className="section toolkit-section" id="toolkit">
        <div className="section-kicker">05 / TOOLKIT</div>
        <div className="section-heading">
          <h2>Tools I reach for.</h2>
        </div>
        <div className="skill-grid">
          {skills.map(({group, icon: Icon, description, items}) => (
            <Glass key={group} className="skill-card">
              <div className="skill-heading"><Icon size={20} strokeWidth={1.65} aria-hidden="true" /><h3>{group}</h3></div>
              <p>{description}</p>
              <div className="chips">
                {items.map((item) => (
                  <span key={item} className="skill-chip">{item}</span>
                ))}
              </div>
            </Glass>
          ))}
        </div>
      </section>

      <section className="section timeline-section" id="milestones">
        <div className="section-kicker">06 / MILESTONES</div>
        <div className="timeline">
          <article>
            <span className="timeline-date">SEP 2026</span>
            <div>
              <h3>Smart India Hackathon</h3>
              <p>Internal round qualifier among 154 teams with SIFSentinel for Oil India Limited.</p>
            </div>
          </article>
          <article>
            <span className="timeline-date">DEC 2022</span>
            <div>
              <h3>EduHacks — First Overall</h3>
              <p>Built Slidesmart, an AI-powered tool for turning long videos and documents into presentation slides. <span className="muted">· Major League Hacking (MLH)</span></p>
            </div>
          </article>
          <article>
            <span className="timeline-date">NOV 2022</span>
            <div>
              <h3>NewHacks — Synopsys Sponsor Prize Winner</h3>
              <p>Built tPay, a face-recognition payment authentication prototype. <span className="muted">· Major League Hacking (MLH) × University of Toronto</span></p>
            </div>
          </article>
          <article>
            <span className="timeline-date">NOV 2022</span>
            <div>
              <h3>Harvest Hacks — 2nd Place Overall</h3>
              <p>Contributed to Weed Detech, a computer-vision application for weed detection and localization. <span className="muted">· Major League Hacking (MLH)</span></p>
            </div>
          </article>
        </div>
      </section>

      <section className="section education" id="education">
        <div className="section-kicker">07 / CURRENTLY</div>
        <Glass className="education-card">
          <div>
            <span className="muted">2024 — EXPECTED APR 2028</span>
            <h3>GITAM University</h3>
            <p>B.Tech in Computer Science · Hyderabad, India</p>
          </div>
          <div className="cgpa">
            <strong>9.67</strong>
            <span>/ 10.0 CGPA</span>
          </div>
        </Glass>
      </section>

      <section className="section social-links-section" id="elsewhere">
        <div className="section-kicker">08 / ELSEWHERE</div>
        <div className="section-heading">
          <h2>Find me <em>online.</em></h2>
          <p>Projects, notes, and occasional updates.</p>
        </div>
        <div className="social-row social-section-links">
          {socialLinks.map((link) => (
            <a
              className="glass social-button"
              href={link.href}
              target="_blank"
              rel="noreferrer"
              key={link.label}
            >
              {link.label} <ArrowUpRight size={14} strokeWidth={1.8} aria-hidden="true" />
            </a>
          ))}
          <a className="glass social-button" href="mailto:msaimanishreddy123@gmail.com">
            Email <ArrowUpRight size={14} strokeWidth={1.8} aria-hidden="true" />
          </a>
        </div>
      </section>

      <footer className="footer">
        <span>© {new Date().getFullYear()} Sai Manish Reddy M</span>
      </footer>
    </>
  );
}
