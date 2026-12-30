import React from 'react';
import CosmicNotFound from './ui/cosmic-404';

export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidUpdate(prevProps) {
    if (this.state.hasError && prevProps.resetKey !== this.props.resetKey) {
      this.setState({ hasError: false });
    }
  }

  componentDidCatch(error, info) {
    console.error('Uncaught UI Error:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <CosmicNotFound
          codeLeft="5"
          codeRight="0"
          title="Something went wrong"
          description="An unexpected error occurred while rendering this page. Return home to continue."
          backText="Back to Home"
          onBack={() => {
            this.setState({ hasError: false });
            window.location.href = '/';
          }}
        />
      );
    }

    return this.props.children;
  }
}

