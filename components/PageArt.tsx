import { BookOpen, Send, Sparkle } from 'lucide-react';
import PortfolioObjects from './PortfolioObjects';

export default function PageArt({ model }: { model: 'plane' | 'notebook' }) {
  const Icon = model === 'plane' ? Send : BookOpen;
  return (
    <div className={`page-art art-${model}`} aria-hidden="true">
      <PortfolioObjects />
      <svg className="art-path" fill="none" viewBox="0 0 490 340">
        <path className="line" stroke="currentColor" strokeLinecap="round" strokeDasharray="5 9" strokeWidth="2"
          d={model === 'plane'
            ? 'M-12 289 C89 346 203 223 105 213 C31 207 82 376 229 182'
            : 'M375 73 C600 65 347 316 93 255 C-28 227 85 99 219 97'} />
      </svg>
      <Sparkle className="glint glint-one" />
      <Sparkle className="glint glint-two" />
      <Sparkle className="glint glint-three" />
      <div className="art-object">
        <Icon className="fallback-art" />
        <canvas data-model={model} />
      </div>
    </div>
  );
}
