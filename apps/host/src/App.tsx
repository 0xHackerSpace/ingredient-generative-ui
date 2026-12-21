import { lazy } from 'react';

import RemoteBoundary from './RemoteBoundary';

// Loaded at runtime from the remote, not bundled into the host.
const GenerativeUi = lazy(() => import('generative_ui_remote/GenerativeUi'));

function App() {
  return (
    <main style={{ padding: 24 }}>
      <h1>Host</h1>
      <RemoteBoundary name="GenerativeUi">
        <GenerativeUi
          title="GenerativeUi component (from the remote)"
          user={{ name: 'Host user' }}
        />
      </RemoteBoundary>
    </main>
  );
}

export default App;
