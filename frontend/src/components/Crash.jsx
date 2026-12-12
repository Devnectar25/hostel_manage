import { Component } from 'react';
import { Problem } from './ui.jsx';

/** Shows a message with a retry button instead of a blank page when a screen fails to load or crashes. */
export class Crash extends Component {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() {
    if (!this.state.failed) return this.props.children;
    return <main className="grid min-h-dvh place-items-center"><Problem error={{ message: 'This page could not be opened. Check your connection and try again.' }} retry={() => window.location.reload()} /></main>;
  }
}
