import { lazy } from 'react';

import RemoteBoundary from './RemoteBoundary';

// Loaded at runtime from the remote, not bundled into the host.
const GenerativeUi = lazy(() => import('generative_ui_remote/GenerativeUi'));

function App() {
  return (
    <main style={{ padding: 24 }}>
      <h1>Host</h1>
      <RemoteBoundary name="GenerativeUi">
        <GenerativeUi theme={{ palette: { mode: 'dark' } }} />
      </RemoteBoundary>
    </main>
  );
}

export default App;
