// Minimal flat ESLint config that checks only undeclared identifiers (`no-undef`) across the toolkit without
// adding runtime or dev dependencies to package.json. Run locally or in CI with:
//   npx --yes eslint@10.0.0 --config scripts/eslint-undef.config.mjs src bin studio scripts playground
const shared = {
  // Standard ES2024 + Web/WHATWG globals shared by Node 20+ and browsers.
  URL: 'readonly', URLSearchParams: 'readonly', TextEncoder: 'readonly', TextDecoder: 'readonly',
  AbortController: 'readonly', AbortSignal: 'readonly', Blob: 'readonly', Response: 'readonly',
  CompressionStream: 'readonly', DecompressionStream: 'readonly', WebSocket: 'readonly',
  console: 'readonly', setTimeout: 'readonly', clearTimeout: 'readonly', setInterval: 'readonly', clearInterval: 'readonly',
  queueMicrotask: 'readonly', structuredClone: 'readonly', fetch: 'readonly', performance: 'readonly',
  crypto: 'readonly', btoa: 'readonly', atob: 'readonly'
};
const nodeGlobals = {
  process: 'readonly', Buffer: 'readonly', global: 'readonly', setImmediate: 'readonly', clearImmediate: 'readonly'
};
const browserGlobals = {
  window: 'readonly', document: 'readonly', navigator: 'readonly', location: 'readonly', history: 'readonly',
  localStorage: 'readonly', sessionStorage: 'readonly', requestAnimationFrame: 'readonly', cancelAnimationFrame: 'readonly',
  Image: 'readonly', ImageData: 'readonly', HTMLCanvasElement: 'readonly', HTMLImageElement: 'readonly',
  OffscreenCanvas: 'readonly', Option: 'readonly',
  Worker: 'readonly', MessageChannel: 'readonly', CustomEvent: 'readonly', Event: 'readonly',
  ResizeObserver: 'readonly', IntersectionObserver: 'readonly', matchMedia: 'readonly',
  addEventListener: 'readonly', removeEventListener: 'readonly', innerWidth: 'readonly', innerHeight: 'readonly',
  devicePixelRatio: 'readonly', getComputedStyle: 'readonly', confirm: 'readonly', alert: 'readonly', prompt: 'readonly',
  createImageBitmap: 'readonly', FileReader: 'readonly', self: 'readonly', postMessage: 'readonly'
};

const nodeFiles = ['src/**/*.js', 'bin/**/*.js', 'scripts/**/*.js', 'scripts/**/*.mjs'];
// review-player.js is served to Studio and embedded in offline review pages; Node only reads its source text.
const browserFiles = ['studio/**/*.js', 'src/runtime.js', 'src/mcp-app.js', 'src/review-player.js', 'playground/**/*.js'];
const browserQA = 'scripts/qa-quality-lab.mjs';

export default [
  {
    files: [...nodeFiles, ...browserFiles],
    languageOptions: { ecmaVersion: 'latest', sourceType: 'module', globals: shared },
    rules: { 'no-undef': 'error' }
  },
  {
    files: nodeFiles,
    ignores: [...browserFiles, browserQA],
    languageOptions: { globals: nodeGlobals }
  },
  {
    files: browserFiles,
    languageOptions: { globals: browserGlobals }
  },
  {
    // This Node script passes functions to a browser page for evaluation.
    files: [browserQA],
    languageOptions: { globals: { ...nodeGlobals, ...browserGlobals } }
  }
];
