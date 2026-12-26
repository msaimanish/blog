import { cgpa, internship, projects, socialLinks } from './portfolio';
import { day, posts } from './posts';

export const email = 'msaimanishreddy123@gmail.com';
const out = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4.5 11.5l7-7M5.5 4.5h6v6"/></svg>';
const link = (href: string, text: string, main = false) => `<a class="${main ? 'button' : 'plain'}" href="${href}" target="_blank" rel="noreferrer">${text}${out}</a>`;
const tech = (s: string) => `<p class="tech">${s}</p>`;

export const intro = {
  work: `<h2>Things I've been <em>building.</em></h2><p>Ideas become interesting when they leave the notebook.</p>`,
};

export const project = (i: number) => {
  const p = projects[i] as (typeof projects)[number] & { action?: string; source?: string; sourceLabel?: string; article?: string; featured?: boolean; proof?: string };
  return `<p class="kind">${p.featured ? '<b>Featured</b> / ' : ''}${p.type}</p><h2>${p.name}</h2><p>${p.desc}</p>${p.proof ? `<p class="proof">${p.proof}</p>` : ''}${tech(p.stack)}
    <div class="links">${link(p.href, p.action ?? (p.source ? 'Open app' : 'Explore project'), true)}${p.source ? link(p.source, p.sourceLabel ?? 'GitHub') : ''}${p.article ? `<button class="plain" data-read="${p.article.split('/').pop()}">Build story</button>` : ''}</div>`;
};

export const about = [
  `<h2>Curiosity, with <em>follow-through.</em></h2><p>I study Computer Science at GITAM University in Hyderabad. I’m drawn to <mark>applied AI</mark> problems where a small decision can save someone a lot of manual work.</p>`,
  `<p class="large">My personal projects help people catch invoice discrepancies and spot scheduling conflicts before an event. I build <mark>the whole workflow</mark>, from the model and API to the screen where a person reviews the result.</p>`,
  `<p class="large">Before GITAM, I studied Mathematical &amp; Physical Sciences at the University of Toronto, where I made the <mark>Dean's List</mark> in 2023.</p>`,
];
export const experience = [
  `<h2>Building for <em>real users.</em></h2><p class="kind">${internship.period}</p><h3>${internship.role} · ${internship.company}</h3><p>${internship.summary}</p>`,
  `<p class="kind">Aug 2025 — Aug 2026</p><h3>Web Development Lead · G-ELECTRA Tech Club, GITAM University</h3><p>Led the development of two websites for technology-fest promotion, event information, and participant engagement. Collaborated on interactive 3D features and responsive web experiences, optimizing rendering performance and cross-device compatibility.</p>`,
];
export const open = `<h2>Building in the <em>open.</em></h2><p>Contributing to the tools developers rely on.</p><p class="kind">Oct — Nov 2026 <b class="merged">Merged</b></p><h3>Matplotlib</h3><p>Fixed a misleading version-warning banner on development documentation pages by implementing a page-specific Sphinx callback.</p>${tech('Python · Sphinx · Documentation')}<div class="links">${link('https://github.com/matplotlib/matplotlib/pull/32543', 'View pull request', true)}</div>`;
export const school = `<p class="kind">2024 — Expected Apr 2028</p><h2>GITAM University</h2><p>B.Tech in Computer Science · Hyderabad, India</p><p class="grade"><strong>${cgpa}</strong> / 10.0 CGPA</p>`;

export const skills = [
  { group: 'AI / ML', color: '#9b7bff', description: 'In ClassSense AI, I use MediaPipe and TensorFlow to recognize students. In SmartSpendAI, scikit-learn turns a history of expenses into a spending forecast.', items: ['PyTorch', 'TensorFlow', 'scikit-learn', 'XGBoost', 'OpenCV', 'MediaPipe', 'Hugging Face', 'RAG'] },
  { group: 'Agentic AI', color: '#34debc', description: 'In NexCord, I use LangGraph to connect planning, human approval, and verification. MCP gives the agent a way to call the tools it needs along the way.', items: ['LangGraph', 'MCP / FastMCP', 'Gemini API', 'Amazon Bedrock'] },
  { group: 'Engineering', color: '#ffad43', description: 'SIFSentinel brings the pieces together. FastAPI serves the model, PostgreSQL and pgvector store and retrieve incident reports, and Docker packages the application.', items: ['Python', 'C++', 'JavaScript', 'FastAPI', 'PostgreSQL', 'Docker', 'Kubernetes', 'Linux', 'MLflow'] },
];
export const toolkit = `<h2>Tools I <em>reach for.</em></h2>`;
export const skill = (i: number) => `<h2>${skills[i].group}</h2><p>${skills[i].description}</p><ul class="chips">${skills[i].items.map(s => `<li data-skill="${s}">${s}</li>`).join('')}</ul>`;

export const milestones = [
  { model: 'sifsentinel', when: 'Sep 2026', title: 'Smart India Hackathon', text: 'Internal round qualifier among 154 teams with SIFSentinel for Oil India Limited.', by: '' },
  { model: 'cup', when: 'Dec 2022', title: 'EduHacks — First Overall', text: 'Built Slidesmart, an AI-powered tool for turning long videos and documents into presentation slides.', by: 'Major League Hacking (MLH)' },
  { model: 'pay', when: 'Nov 2022', title: 'NewHacks — Synopsys Sponsor Prize Winner', text: 'Built tPay, a face-recognition payment authentication prototype.', by: 'Major League Hacking (MLH) × University of Toronto' },
  { model: 'sprout', when: 'Nov 2022', title: 'Harvest Hacks — 2nd Place Overall', text: 'Contributed to Weed Detech, a computer-vision application for weed detection and localization.', by: 'Major League Hacking (MLH)' },
];
export const milestone = (i: number) => { const m = milestones[i]; return `<p class="kind">${m.when}</p><h2 class="mid">${m.title}</h2><p>${m.text}</p>${m.by ? `<p class="muted">${m.by}</p>` : ''}`; };

export const noteModels: Record<string, string> = { 'building-forceboard-with-codex': 'forceboard', 'how-i-built-ghostnet': 'ghostnet', 'first-matplotlib-contribution': 'plot', 'raid-relay-twitch-hackathon': 'raid-relay', 'how-i-built-this-website': 'browser' };
export const notes = `<h2>Thinking out <em>loud.</em></h2><p>Notes on machine learning, systems, experiments, and the things I learn while building.</p><div class="links"><button class="button" data-find="posts">Search posts</button></div>`;
export const note = (i: number) => { const p = posts[i]; return `<p class="kind">${day(p.date)} / ${p.minutes} min read</p><h2 class="mid">${p.title}</h2><p>${p.summary}</p>${tech(p.tags.join(' · '))}<div class="links"><button class="button" data-read="${p.slug}">Read</button></div>`; };

export const contact = `<h2>Have something <em>in mind?</em></h2><p>I'm always happy to talk about machine learning, agentic systems, open-source projects, or an idea you can't stop thinking about.</p>
  <div class="links"><a class="button" href="mailto:${email}">Send me an email${out}</a><button class="plain" data-copy="${email}">Copy email</button></div>
  <p class="place"><button data-city title="Another city I’ve studied in">Hyderabad, India <time data-clock></time></button><span><i class="dot"></i>Usually building something</span></p>`;
export const online = `<h2>Find me <em>online.</em></h2><p>Projects, notes, and occasional updates.</p><ul class="social">${socialLinks.map(s => `<li>${link(s.href, s.label)}</li>`).join('')}</ul>`;
export { projects, socialLinks, posts };
