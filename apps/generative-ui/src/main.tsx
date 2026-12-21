// Async boundary required by Module Federation: the shared modules (react, react-dom)
// must be negotiated before any code that imports them runs. Do not import them here.
import('./bootstrap');
