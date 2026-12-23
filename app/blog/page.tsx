import type { Metadata } from 'next';
import JournalList from '@/components/JournalList';
import Glass from '@/components/Glass';
import { getPosts } from '@/lib/blog';
import PageArt from '@/components/PageArt';

export const metadata: Metadata = {
  title: 'Blog',
  description: 'Notes on machine learning, systems, experiments, and lessons from building software.',
  alternates: { canonical: 'https://www.msaimanish.tech/blog' },
  openGraph: {
    images: ['/opengraph-image'],
    title: 'Blog',
    description: 'Notes on machine learning, systems, experiments, and lessons from building software.',
    url: 'https://www.msaimanish.tech/blog',
    type: 'website',
  },
};

export default function Blog() {
  const posts = getPosts().map(({ slug, title, date, summary, tags, readingTime }) =>
    ({ slug, title, date, summary, tags, readingTime })
  );

  return (
    <div className="inner-page blog-page">
      <header className="journal-head page-lead">
        <div className="lead-copy">
          <div className="section-kicker">FIELD NOTES / IDEAS IN PROGRESS</div>
          <h1 className="page-title">Thinking out <em>loud.</em></h1>
          <p className="page-intro">Notes on machine learning, systems, experiments, and the things I learn while building.</p>
        </div>
        <PageArt model="notebook" />
      </header>
      {posts.length ? (
        <JournalList posts={posts} />
      ) : (
        <Glass className="empty-post">
          <span className="muted">FIRST ENTRY / COMING SOON</span>
          <h2>The notebook is open.</h2>
          <p>Add a Markdown post with frontmatter to <code>content/blog/</code> to publish it. No CMS, no admin panel—just writing and Git.</p>
        </Glass>
      )}
    </div>
  );
}
