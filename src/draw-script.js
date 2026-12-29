// Entry point for local drawing scripts. Both launchers load only a file named by the caller,
// relative to the current working directory. This runs ordinary trusted JavaScript. Keep it
// outside the server and MCP. The array form has exactly the default writer's argument order.
// For function exports preserve the named helpers and print returned notes just once.
import { pathToFileURL } from 'node:url';
import { PixelError } from './raster.js';

export async function runDrawing(command, load, samples) {
  const [file, kind, ...rest] = process.argv.slice(2);
  const error = message => {
    console.error(message);
    process.exitCode = 1;
  };
  if (file === '--help') {
    const key = kind ?? 'sheet', examples = await samples();
    if (!Object.hasOwn(examples, key) || rest.length) return error('Use --help png, icon, gif or sheet.');
    console.log('// ' + command + '\n' + examples[key]);
    return;
  }
  if (!file || file.startsWith('-')) return error('Pass a drawing script. Example: ' + command);
  const api = await load();
  const { default: script } = await import(pathToFileURL(file));
  // Keep validation messages short. Preserve the stack and source location of script errors.
  try {
    if (Array.isArray(script)) {
      await api.default(...script);
    } else if (typeof script === 'function') {
      const { sprite, sheet, still, gif, preset } = api;
      const result = await script({ sprite, sheet, still, gif, preset });
      if (result?.notes?.length) api.printNotes(result);
    } else {
      error('Use export default with a drawing array or function.');
    }
  } catch (cause) {
    if (!(cause instanceof PixelError)) throw cause;
    error(cause.message);
  }
}
