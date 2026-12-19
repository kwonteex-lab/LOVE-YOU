import React from 'react';
import { Heart } from 'lucide-react';

export default class SceneErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch() {
    // Error captured cleanly so the user never sees a blank screen
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex h-full w-full flex-col items-center justify-center bg-[#050205] px-6 text-center">
          <Heart className="mb-4 h-9 w-9 fill-rose-400/50 text-rose-200" />
          <p className="max-w-sm font-serif text-xl italic text-rose-50 text-glow-rose">
            This star paused for a breath. Tap below to softly reopen it.
          </p>
          <button
            type="button"
            onClick={() => {
              this.setState({ hasError: false });
              if (this.props.onReset) this.props.onReset();
            }}
            className="rose-gold-btn mt-6 rounded-full px-7 py-2.5 text-sm font-medium text-rose-50"
          >
            Reopen Scene ✨
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}
