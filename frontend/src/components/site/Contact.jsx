import { useEffect, useRef, useState } from 'react';
import { useContent } from '../../data/site';
import SectionHead from './SectionHead';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function Contact() {
  const { profile } = useContent();
  const email = profile.email;
  const phone = profile.phone;
  const startedAt = useRef(0);
  useEffect(() => {
    startedAt.current = Date.now();
  }, []);

  const [form, setForm] = useState({ name: '', email: '', subject: '', message: '', company: '' });
  const [state, setState] = useState({ status: 'idle', msg: '' });
  const onChange = (e) => setForm((f) => ({ ...f, [e.target.name]: e.target.value }));

  const onSubmit = async (e) => {
    e.preventDefault();
    if (!form.name.trim() || !EMAIL_RE.test(form.email) || form.message.trim().length < 10) {
      setState({ status: 'error', msg: 'Please add your name, a valid email and a message of at least 10 characters.' });
      return;
    }
    setState({ status: 'sending', msg: '' });
    const done = () => {
      setForm({ name: '', email: '', subject: '', message: '', company: '' });
      setState({ status: 'ok', msg: 'Thanks. Your message has been sent, and I’ll reply by email.' });
    };
    // 1. Straight into the admin inbox (Convex), when configured.
    const url = import.meta.env.VITE_CONVEX_URL;
    if (url) {
      try {
        const [{ ConvexHttpClient }, { anyApi }] = await Promise.all([import('convex/browser'), import('convex/server')]);
        const res = await new ConvexHttpClient(url).mutation(anyApi.messages.submit, { ...form, startedAt: startedAt.current });
        if (res?.ok) return done();
        if (res?.error === 'busy') {
          setState({ status: 'error', msg: 'Too many messages right now. Please try again in a few minutes.' });
          return;
        }
      } catch (err) {
        console.error(err);
      }
    }
    // 2. Fallback: the email pipeline at /api/contact.
    try {
      const r = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...form, startedAt: startedAt.current }),
      });
      if (r.status === 429) {
        setState({ status: 'error', msg: 'Too many messages in a short time. Please try again in a few minutes.' });
        return;
      }
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      done();
    } catch (err) {
      console.error(err);
      setState({ status: 'error', msg: `That didn’t go through. You can email me directly at ${email}.` });
    }
  };


  const sending = state.status === 'sending';

  return (
    <section id="contact" className="s-section" aria-labelledby="contact-title">
      <div className="s-container">
        <SectionHead id="contact-title" eyebrow="Contact" title={['Let’s ', { em: 'talk' }]} subtitle="Have a role, a project or a hard problem? Send a message." />
        <div className="s-contact" data-reveal>
          <form className="s-form" onSubmit={onSubmit} noValidate aria-label="Send a message">
            {/* Spam trap: hidden from people, filled in by bots. */}
            <div aria-hidden="true" style={{ position: 'absolute', left: '-10000px', width: 1, height: 1, overflow: 'hidden' }}>
              <label htmlFor="c-company">Company</label>
              <input id="c-company" name="company" tabIndex={-1} autoComplete="off" value={form.company} onChange={onChange} />
            </div>
            <div className="s-form__row">
              <div className="s-field">
                <label htmlFor="c-name">Name</label>
                <input id="c-name" name="name" className="s-input" autoComplete="name" required value={form.name} onChange={onChange} placeholder="Your name" />
              </div>
              <div className="s-field">
                <label htmlFor="c-email">Email</label>
                <input id="c-email" name="email" type="email" className="s-input" autoComplete="email" required value={form.email} onChange={onChange} placeholder="you@company.com" />
              </div>
            </div>
            <div className="s-field">
              <label htmlFor="c-subject">Subject</label>
              <input id="c-subject" name="subject" className="s-input" value={form.subject} onChange={onChange} placeholder="Role, project, question…" />
            </div>
            <div className="s-field">
              <label htmlFor="c-message">Message</label>
              <textarea id="c-message" name="message" className="s-input" required rows={5} value={form.message} onChange={onChange} placeholder="A few lines about what you have in mind." />
            </div>
            <p className={`s-form__status${state.status === 'ok' ? ' s-form__status--ok' : state.status === 'error' ? ' s-form__status--err' : ''}`} role="status" aria-live="polite">
              {state.msg}
            </p>
            <button type="submit" className="s-btn s-btn--block" disabled={sending}>
              {sending ? 'Sending…' : <>Send message <span className="s-btn__arrow" aria-hidden="true">→</span></>}
            </button>
          </form>
          <p className="s-contact__line">
            Or email <a href={`mailto:${email}`}>{email}</a>{phone ? ` · ${phone}` : ''} · {profile.location}
          </p>
        </div>
      </div>
    </section>
  );
}
