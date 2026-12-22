import type { Metadata } from 'next';
import { Collage } from './Collage';
import { LoginDialog } from './LoginDialog';
import './welcome.css';

export const metadata: Metadata = { title: 'B-AI Website Builders' };

// Ported unchanged from the B-AI Website Builders design (App.tsx).
export default function WelcomePage() {
  return (
    <main className="hero">
      <div className="sweep" aria-hidden="true" />
      <div className="floor" aria-hidden="true" />
      <div className="stage">
        <span className="dots dots-top" aria-hidden="true" />
        <div className="copy">
          <h1>
            <span className="brand">
              <span className="brand-blue">B-</span>AI
            </span>
            <span className="line-website">Website</span>{' '}
            <span className="line-builders">Builders</span>
          </h1>
          <LoginDialog />
          <p className="ai-note">B-AI is an AI assistant. Its answers can be wrong, so check important facts.</p>
        </div>
        <Collage />
      </div>
    </main>
  );
}
