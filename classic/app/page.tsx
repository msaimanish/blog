import { Fragment } from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import Image from 'next/image';
import Glass from '@/components/Glass';
import PortfolioObjects from '@/components/PortfolioObjects';
import MarketCortex from '@/components/MarketCortex';
import LocalTime from '@/components/LocalTime';
import NameReveal from '@/components/NameReveal';
import FluidText from '@/components/FluidText';
import { ArrowDown, ArrowUpRight, ScanFace, Workflow, Layers3 } from 'lucide-react';
import { cgpa, internship, projects, socialLinks } from '@/lib/portfolio';

export const metadata: Metadata = { alternates: { canonical: '/' } };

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

// The contour behind each miniature echoes the strands under the hero.
function Contours({ index }: { index: number }) {
  const bend = 20 + (index * 17) % 50;
  const lines = Array.from({ length: 18 }, (_, i) =>
    `M${i * 5} -10 C${bend + i * 8} 70 ${65 + i * 3} ${150 - i * 8} 230 ${165 - i * 6}`
  );
  return (
    <svg className="contours" viewBox="0 0 210 180" fill="none" stroke="currentColor" aria-hidden="true">
      <path d={lines.join(' ')} />
    </svg>
  );
}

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
        <MarketCortex />
        <LocalTime />
        <canvas className="hero-wave" aria-hidden="true" />
      </section>

      <section className="section work-section" id="projects">
        <div className="section-kicker">01 / SELECTED WORK</div>
        <div className="section-heading">
          <h2>Things I&apos;ve been <em>building.</em></h2>
          <p>Ideas become interesting when they leave the notebook.</p>
        </div>
        <PortfolioObjects />
        <div className="work-gallery">
          {projects.map((project, index) => (
            <Fragment key={project.name}>
            {!project.featured && projects[index - 1]?.featured && <h3 className="more-projects">More projects</h3>}
            <Glass
              className={`project-card${project.featured ? ' project-card--featured' : ''}`}
            >
              <div className="project-body">
                <Contours index={index} />
                <div className="project-heading">
                  <div className="project-object" aria-hidden="true">
                    <Image className="project-symbol" src={`${process.env.NEXT_PUBLIC_BASE ?? ''}/studies/${project.artwork}.webp`} alt="" width={104} height={104} unoptimized />
                    <canvas data-model={project.artwork} />
                  </div>
                  <div>
                    <div className="project-top"><b>{project.featured ? 'Featured' : String(index + 1).padStart(2, '0')}</b> / {project.type}</div>
                    <h3>{project.name}</h3>
                  </div>
                </div>
                <p>{project.desc}</p>
                {project.proof && <p className="project-proof">{project.proof}</p>}
                <div className="tech-line">{project.stack}</div>
                <div className="project-links">
                  <a href={project.href} target="_blank" rel="noreferrer" className="arrow-link">
                    {project.action ?? (project.source ? 'Open app' : 'Explore project')} <span><ArrowUpRight size={14} strokeWidth={1.8} aria-hidden="true" /></span>
                  </a>
                  {project.source && <a href={project.source} target="_blank" rel="noreferrer" className="arrow-link">{project.sourceLabel ?? 'GitHub'}</a>}
                  {project.article && <Link href={project.article} className="arrow-link">Build story</Link>}
                </div>
              </div>
            </Glass>
            </Fragment>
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
            I study Computer Science at GITAM University in Hyderabad. I’m drawn to <mark>applied AI</mark> problems where a small decision can save someone a lot of manual work.
          </p>
          <p>
            My personal projects help people catch invoice discrepancies and spot scheduling conflicts before an event. I build <mark>the whole workflow</mark>, from the model and API to the screen where a person reviews the result.
          </p>
          <p>
            Before GITAM, I studied Mathematical &amp; Physical Sciences at the University of Toronto, where I made the <mark>Dean&apos;s List</mark> in 2023.
          </p>
        </div>
      </section>

      <section className="section experience-section" id="experience">
        <div className="section-kicker">03 / EXPERIENCE</div>
        <div className="section-heading">
          <h2>Building for <em>real users.</em></h2>
        </div>
        <div className="timeline experience-timeline">
          <article>
            <span className="timeline-date">{internship.period.toUpperCase()}</span>
            <div>
              <h3>{internship.role} · {internship.company}</h3>
              <p>{internship.summary}</p>
            </div>
          </article>
          <article>
            <span className="timeline-date">AUG 2025 — AUG 2026</span>
            <div>
              <h3>Web Development Lead · G-ELECTRA Tech Club, GITAM University</h3>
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
          <h2>Tools I <em>reach for.</em></h2>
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
            <strong>{cgpa}</strong>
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
        <span>© {new Date().getFullYear()} Manish</span>
      </footer>
    </>
  );
}
