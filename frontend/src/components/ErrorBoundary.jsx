import { Component } from 'react';
import { reportError } from '../lib/report';

/**
 * ErrorBoundary — Catches React render errors and displays a fallback UI.
 * Prevents white screens and allows users to recover gracefully.
 * Following Nielsen's heuristic: Help users recognize, diagnose, and recover from errors.
 */
export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, info) {
    console.error('[ErrorBoundary] Caught error:', error, info);
    reportError(error, `render${info?.componentStack ? `: ${info.componentStack.trim().split('\n')[0]}` : ''}`);
  }

  render() {
    if (this.state.hasError) {
      // If a custom fallback is provided, use it
      if (this.props.fallback) {
        return typeof this.props.fallback === 'function'
          ? this.props.fallback(this.state.error)
          : this.props.fallback;
      }

      const box = { minHeight: '100vh', display: 'grid', placeItems: 'center', padding: 24, fontFamily: 'system-ui, sans-serif', background: 'var(--bg, #f7f8f6)', color: 'var(--ink, #111)' };
      return (
        <div role="alert" style={box}>
          <div style={{ maxWidth: 420, textAlign: 'center' }}>
            <h1 style={{ fontSize: 22, margin: '0 0 8px' }}>Something went wrong</h1>
            <p style={{ margin: '0 0 20px', opacity: 0.75 }}>
              This page hit an unexpected error. Reloading usually fixes it; nothing you entered was sent.
            </p>
            <button
              type="button"
              onClick={() => { this.setState({ hasError: false, error: null }); window.location.href = '/'; }}
              style={{ padding: '10px 20px', borderRadius: 999, border: 0, background: '#0f7a5a', color: '#fff', fontWeight: 600, cursor: 'pointer' }}
            >
              Back to home
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
