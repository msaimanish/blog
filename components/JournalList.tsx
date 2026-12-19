'use client';

import Link from 'next/link';
import { useState } from 'react';
import { ArrowUpRight, Search, X } from 'lucide-react';
import type { Post } from '@/lib/blog';
import Glass from './Glass';
import NoteArt from './NoteArt';

type Entry = Pick<Post,'slug' | 'title' | 'date' | 'tags' | 'summary' | 'readingTime'>;
export default function JournalList({ posts }: { posts: Entry[] }) {
  const [query, setQuery] = useState('');
  const term = query.trim().toLowerCase();
  const matches = posts.map(post => [post.title, post.summary, ...post.tags].join(' ').toLowerCase().includes(term));
  const count = matches.filter(Boolean).length;
  return (
    <>
      <div className="journal-tools">
        <span className="section-kicker" aria-live="polite">{term ? 'MATCHING' : 'ALL'} NOTES ({count})</span>
        <div className="note-search">
          <Search size={16} aria-hidden="true" />
          <input aria-label="Search notes" placeholder="Search notes" value={query} onChange={e => setQuery(e.target.value)} />
          {query && <button type="button" aria-label="Clear search" onClick={() => setQuery('')}><X size={16} /></button>}
        </div>
      </div>
      <div className="post-list journal-list">
        {posts.map((post, index) => (
          <Link href={`/blog/${post.slug}`} key={post.slug} hidden={!matches[index]}>
            <Glass className="post-card">
              <NoteArt slug={post.slug} />
              <div className="entry-copy">
                <div className="post-meta">
                  <span className="entry-number">{String(posts.length - index).padStart(2, '0')}</span>
                  <time dateTime={post.date}>{post.date}</time><span>{post.readingTime} MIN READ</span>
                </div>
                <h2>{post.title}</h2>
                <p>{post.summary}</p>
                <div className="chips">{post.tags.map(tag => <span className="skill-chip" key={tag}>{tag}</span>)}</div>
              </div>
              <span className="post-arrow"><ArrowUpRight size={20} aria-hidden="true" /></span>
            </Glass>
          </Link>
        ))}
        {!count && <p className="no-results">No matching notes. <button onClick={() => setQuery('')}>Show all notes</button></p>}
      </div>
    </>
  );
}
