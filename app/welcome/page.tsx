import type { Metadata } from 'next';
import { LoginDialog } from './LoginDialog';
import './welcome.css';

export const metadata: Metadata = { title: 'B-AI Website Builders' };

// The B-AI Website Builders welcome board: wordmark and LOG IN on the left, the clay duck on the right.
export default function WelcomePage() {
  return (
    <main className="hero">
      <div className="copy">
        <h1>
          <span className="brand">
            <span className="brand-blue">B-</span>AI
          </span>
          <span className="line-website">Website</span>{' '}
          <span className="line-builders">Builders</span>
        </h1>
        <LoginDialog />
        <p className="ai-note">B-AI is an AI. Its answers can be wrong.</p>
      </div>
      {/* eslint-disable-next-line @next/next/no-img-element -- one fixed decorative picture, sized by CSS */}
      <img className="duck" src="/art/duck.webp" alt="" width={474} height={660} fetchPriority="high" />
    </main>
  );
}
