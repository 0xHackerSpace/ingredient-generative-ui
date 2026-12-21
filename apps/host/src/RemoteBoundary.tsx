import { Component, type ReactNode, Suspense } from 'react';

type Props = { name: string; children: ReactNode };
type State = { failed: boolean };

// A remote can be down or mid-deploy; that must not take the host with it.
class ErrorBoundary extends Component<Props, State> {
  state: State = { failed: false };

  static getDerivedStateFromError(): State {
    return { failed: true };
  }

  render() {
    if (this.state.failed) {
      return <p role="alert">Could not load "{this.props.name}".</p>;
    }

    return this.props.children;
  }
}

function RemoteBoundary({ name, children }: Props) {
  return (
    <ErrorBoundary name={name}>
      <Suspense fallback={<p>Loading {name}…</p>}>{children}</Suspense>
    </ErrorBoundary>
  );
}

export default RemoteBoundary;
