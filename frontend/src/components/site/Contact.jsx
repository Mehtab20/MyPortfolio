import { useEffect, useRef, useState } from 'react';
import { useContent } from '../../data/site';
import SectionHead from './SectionHead';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Three ways in, so a recruiter and a client each get the right questions.
const INQUIRIES = [
  { id: 'employment', label: 'A job or interview', hint: 'Roles, internships, interviews' },
  { id: 'freelance', label: 'A freelance project', hint: 'Build or improve an app or system' },
  { id: 'general', label: 'Something else', hint: 'Questions, collaboration, feedback' },
];
const SUBJECT_HINT = { employment: 'Role and company', freelance: 'What you want built', general: 'What it’s about' };
const EMPTY = { type: 'general', name: '', email: '', subject: '', message: '', budget: '', timeline: '', company: '' };

// One message per field, written as what to do rather than what went wrong.
function validate(f) {
  const e = {};
  if (!f.name.trim()) e.name = 'Add your name.';
  if (!f.email.trim()) e.email = 'Add your email so I can reply.';
  else if (!EMAIL_RE.test(f.email.trim())) e.email = 'Check the email address, for example you@company.com.';
  if (f.message.trim().length < 10) e.message = 'Write at least 10 characters.';
  return e;
}

export default function Contact() {
  const { profile } = useContent();
  const email = profile.email;
  const phone = profile.phone;
  const startedAt = useRef(0);
  useEffect(() => {
    startedAt.current = Date.now();
  }, []);

  const [form, setForm] = useState(EMPTY);
  // Hero buttons and links like /?inquiry=freelance#contact pick the path for the visitor.
  useEffect(() => {
    const pick = (type) => INQUIRIES.some((i) => i.id === type) && setForm((f) => ({ ...f, type }));
    pick(new URLSearchParams(window.location.search).get('inquiry'));
    const onPick = (e) => pick(e.detail);
    window.addEventListener('portfolio:inquiry', onPick);
    return () => window.removeEventListener('portfolio:inquiry', onPick);
  }, []);
  const [state, setState] = useState({ status: 'idle', msg: '' });
  const [errors, setErrors] = useState({});
  const onChange = (e) => {
    const { name, value } = e.target;
    setForm((f) => ({ ...f, [name]: value }));
    // Clear a field's error as soon as it becomes valid.
    if (errors[name]) setErrors((prev) => { const next = validate({ ...form, [name]: value }); return { ...prev, [name]: next[name] }; });
  };
  const fieldProps = (name) => ({
    'aria-invalid': errors[name] ? true : undefined,
    'aria-describedby': errors[name] ? `c-${name}-err` : undefined,
  });
  const fieldError = (name) => errors[name] ? <span id={`c-${name}-err`} className="s-field__err">{errors[name]}</span> : null;

  const onSubmit = async (e) => {
    e.preventDefault();
    const found = validate(form);
    setErrors(found);
    const first = ['name', 'email', 'message'].find((k) => found[k]);
    if (first) {
      setState({ status: 'error', msg: 'Please fix the highlighted field' + (Object.keys(found).length > 1 ? 's.' : '.') });
      document.getElementById(`c-${first}`)?.focus();
      return;
    }
    setState({ status: 'sending', msg: '' });
    const done = () => {
      setForm((f) => ({ ...EMPTY, type: f.type }));
      setState({ status: 'ok', msg: 'Thanks. Your message has been sent, and I’ll reply by email.' });
    };
    // /api/contact emails me and stores the message in the admin inbox.
    try {
      const r = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...form, ...(form.type === 'freelance' ? {} : { budget: '', timeline: '' }), startedAt: startedAt.current }),
      });
      if (r.status === 429) {
        setState({ status: 'error', msg: 'Too many messages in a short time. Please try again in a few minutes.' });
        return;
      }
      if (r.ok) return done();
    } catch (err) {
      console.error(err); // network failure: unexpected, worth logging
    }
    // Not configured, rejected or offline: the visitor still has a way to reach me.
    setState({ status: 'error', msg: `That didn’t go through. You can email me directly at ${email}.` });
  };


  const sending = state.status === 'sending';

  return (
    <section id="contact" className="s-section" aria-labelledby="contact-title" data-field="0.65">
      <div className="s-container">
        <SectionHead id="contact-title" eyebrow="Contact" title={['Let’s ', { em: 'talk' }]} subtitle="Hiring, or have a project in mind? Pick what fits and I’ll reply by email." />
        <div className="s-contact" data-reveal>
          <form className="s-form" onSubmit={onSubmit} noValidate aria-label="Send a message">
            {/* Spam trap: hidden from people, filled in by bots. */}
            <div aria-hidden="true" style={{ position: 'absolute', left: '-10000px', width: 1, height: 1, overflow: 'hidden' }}>
              <label htmlFor="c-company">Company</label>
              <input id="c-company" name="company" tabIndex={-1} autoComplete="off" value={form.company} onChange={onChange} />
            </div>
            <fieldset className="s-choices">
              <legend>What is this about?</legend>
              {INQUIRIES.map((i) => (
                <label key={i.id} className="s-choice">
                  <input type="radio" name="type" value={i.id} checked={form.type === i.id} onChange={onChange} />
                  <span className="s-choice__body"><b>{i.label}</b><span>{i.hint}</span></span>
                </label>
              ))}
            </fieldset>
            <div className="s-form__row">
              <div className="s-field">
                <label htmlFor="c-name">Name</label>
                <input id="c-name" name="name" className="s-input" autoComplete="name" required value={form.name} onChange={onChange} placeholder="Your name" {...fieldProps('name')} />
                {fieldError('name')}
              </div>
              <div className="s-field">
                <label htmlFor="c-email">Email</label>
                <input id="c-email" name="email" type="email" className="s-input" autoComplete="email" required value={form.email} onChange={onChange} placeholder="you@company.com" {...fieldProps('email')} />
                {fieldError('email')}
              </div>
            </div>
            <div className="s-field">
              <label htmlFor="c-subject">Subject</label>
              <input id="c-subject" name="subject" className="s-input" value={form.subject} onChange={onChange} placeholder={SUBJECT_HINT[form.type]} />
            </div>
            <div className="s-field">
              <label htmlFor="c-message">Message</label>
              <textarea id="c-message" name="message" className="s-input" required rows={5} value={form.message} onChange={onChange} placeholder={form.type === 'freelance' ? 'What it should do, who uses it and what exists today.' : 'A few lines about what you have in mind.'} {...fieldProps('message')} />
              {fieldError('message')}
            </div>
            {form.type === 'freelance' && (
              <div className="s-form__row">
                <div className="s-field">
                  <label htmlFor="c-budget">Budget <span className="s-field__opt">(optional)</span></label>
                  <input id="c-budget" name="budget" className="s-input" maxLength={100} value={form.budget} onChange={onChange} placeholder="A range is fine" />
                </div>
                <div className="s-field">
                  <label htmlFor="c-timeline">Timeline <span className="s-field__opt">(optional)</span></label>
                  <input id="c-timeline" name="timeline" className="s-input" maxLength={100} value={form.timeline} onChange={onChange} placeholder="For example, 6 weeks" />
                </div>
              </div>
            )}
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
