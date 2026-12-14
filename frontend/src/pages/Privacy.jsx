import { Link } from 'react-router-dom';
import SiteLayout from '../components/site/SiteLayout';
import { usePageMeta } from '../components/site/hooks';
import { useContent } from '../data/site';

/* What this site keeps about visitors, stated plainly. Update it when the code changes. */
export default function Privacy() {
  const { profile } = useContent();
  usePageMeta({
    title: `Privacy — ${profile.name}`,
    description: 'What this portfolio keeps when you visit or send a message, and how to have it removed.',
    path: '/privacy',
  });
  return (
    <SiteLayout>
      <article className="s-container s-404 s-privacy">
        <p className="s-label">Privacy</p>
        <h1 className="s-display">Your data, <em>briefly.</em></h1>
        <p className="s-lede">This site has no ads, no analytics and no tracking cookies.</p>
        <h2>When you send a message</h2>
        <p>The contact form keeps your name, email, the inquiry type, subject, message and any budget or timeline you add, so I can read and answer it. It is stored in a Postgres database on Neon (United States) and, when email delivery is switched on, sent to my inbox through Resend.</p>
        <h2>Spam and abuse protection</h2>
        <p>To limit repeated messages, the site keeps a one-way hash of your IP address for a short time. The IP address itself is not stored.</p>
        <h2>Error reports</h2>
        <p>If a page breaks in your browser, it may send the error text and the page address, so I can fix it. No personal details are included.</p>
        <h2>On your device</h2>
        <p>Your theme and animation choices are saved in your browser’s local storage and never leave your device.</p>
        <h2>Removal</h2>
        <p>To have a message you sent deleted, email <a href={`mailto:${profile.email}`}>{profile.email}</a>.</p>
        <div className="s-hero__ctas">
          <Link to="/" className="s-btn s-btn--outline">Back to home</Link>
        </div>
      </article>
    </SiteLayout>
  );
}
