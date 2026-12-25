import { BookOpen } from 'lucide-react';
const models: Record<string, string> = {
  'building-forceboard-with-codex': 'forceboard',
  'how-i-built-ghostnet': 'ghostnet',
  'first-matplotlib-contribution': 'plot',
  'raid-relay-twitch-hackathon': 'raid-relay',
  'how-i-built-this-website': 'browser',
};

export default function NoteArt({ slug }: { slug: string }) {
  return (
    <div className="note-art" aria-hidden="true">
      <BookOpen className="fallback-art" />
      <canvas data-model={models[slug] ?? 'notebook'} />
    </div>
  );
}
