import GenerativeUi from './GenerativeUi';

// Standalone harness: renders the exposed component on its own so it can be developed
// and tested without the host. It is not part of what the remote exposes.
function App() {
  return (
    <main style={{ padding: 24 }}>
      <GenerativeUi />
    </main>
  );
}

export default App;
