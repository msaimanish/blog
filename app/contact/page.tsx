import type { Metadata } from 'next';
import { ArrowUpRight, Mail, GitBranch, BriefcaseBusiness, CodeXml } from 'lucide-react';
import PageArt from '@/components/PageArt';
import CopyAddress from '@/components/CopyAddress';
import LocalTime from '@/components/LocalTime';

const description = 'Get in touch with Sai Manish Reddy M about machine learning, open source, and software projects by email or on social platforms.';

export const metadata: Metadata = {
  title: 'Contact',
  description,
  alternates: { canonical: '/contact' },
  openGraph: { images: ['/opengraph-image'], type: 'website', url: '/contact', title: 'Contact Manish', description },
};

const email = 'msaimanishreddy123@gmail.com';
const contacts = [
  ['Email', email, `mailto:${email}`, Mail],
  ['GitHub', 'github.com/msaimanish', 'https://github.com/msaimanish', GitBranch],
  ['LinkedIn', 'linkedin.com/in/msaimanish', 'https://www.linkedin.com/in/msaimanish/', BriefcaseBusiness],
  ['X/Twitter', '@msaimanish', 'https://x.com/msaimanish', XIcon],
  ['Bluesky', '@msaimanish.tech', 'https://bsky.app/profile/msaimanish.tech', Butterfly],
  ['DevPost', 'msaimanish', 'https://devpost.com/msaimanish', CodeXml],
] as const;

function XIcon() {
  return <svg viewBox="0 0 24 24" fill="currentColor"><path d="M2 2h6.3l5.1 7L19.5 2H22l-7.5 8.6L22.8 22h-6.4l-5.5-7.5L4.4 22H2l7.8-9L2 2Zm3.5 1.8 12 16.4h1.9L7.4 3.8Z" /></svg>;
}

function Butterfly() {
  return <svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 11C10 7 4 1 2 3 1 4 1 10 2.5 12c1 1.3 3 1.3 5.1.9-5.3 1-4.8 4.1-1.2 7.1 3 2.5 4.7-1.9 5.6-4 .9 2.1 2.6 6.5 5.6 4 3.6-3 4.1-6.1-1.2-7.1 2.1.4 4.1.4 5.1-.9C23 10 23 4 22 3c-2-2-8 4-10 8Z" /></svg>;
}

export default function Contact() {
  return (
    <div className="inner-page contact-page">
      <header className="contact-head page-lead">
        <div className="lead-copy">
          <div className="section-kicker">A GOOD CONVERSATION STARTS SOMEWHERE</div>
          <h1 className="page-title">Have something <em>in mind?</em></h1>
          <p className="page-intro">
            I&apos;m always happy to talk about machine learning, agentic systems, open-source projects, or an idea you can&apos;t stop thinking about.
          </p>
          <div className="contact-actions">
            <a className="glass email-cta" href={`mailto:${email}`}>
              Send me an email <ArrowUpRight size={17} aria-hidden="true" />
            </a>
            <CopyAddress email={email} />
          </div>
        </div>
        <PageArt model="plane" />
      </header>
      <div className="contact-context">
        <LocalTime />
        <span className="contact-status"><span className="status-dot" /> Usually building something</span>
      </div>
      <div className="contact-list">
        {contacts.map(([label, value, href, Icon]) => (
          <a href={href} key={label} target={label === 'Email' ? undefined : '_blank'}
            rel={label === 'Email' ? undefined : 'noreferrer'} className="contact-item">
            <span className="contact-icon" aria-hidden="true"><Icon /></span>
            <span className="contact-label">{label}</span>
            <strong>{value}</strong>
            <ArrowUpRight size={18} aria-hidden="true" />
          </a>
        ))}
      </div>
    </div>
  );
}
