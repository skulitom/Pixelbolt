// Hash complete benchmark results, preserving field order, element types, file names and all binary bytes.
// Buffer.toJSON expands every byte to a number, so binary views go straight to SHA-256. Text is buffered
// in bounded chunks, including boundaries between values so two adjacent arrays cannot alias one another.
import { createHash } from 'node:crypto';

export function resultHash(value) {
  const digest = createHash('sha256');
  let text = '';
  function flush() {
    if (text) digest.update(text);
    text = '';
  }
  function put(s) {
    text += s;
    if (text.length >= 32768) flush();
  }
  function visit(item) {
    if (item === null || typeof item !== 'object') {
      if (item === undefined) put('undefined');
      else if (typeof item === 'function') put('function:' + JSON.stringify(String(item)));
      else if (typeof item === 'bigint') put('bigint:' + item);
      else if (typeof item === 'number' && !Number.isFinite(item)) put(String(item));
      else if (Object.is(item, -0)) put('-0');
      else put(JSON.stringify(item));
    } else if (ArrayBuffer.isView(item)) {
      put(item.constructor.name + ':' + item.byteLength + ':');
      flush();
      digest.update(Buffer.from(item.buffer, item.byteOffset, item.byteLength));
    } else if (Array.isArray(item) || item instanceof Set) {
      put(Array.isArray(item) ? '[' : 'set[');
      for (const entry of item) { visit(entry); put(','); }
      put(']');
    } else if (item instanceof Map) {
      put('map{');
      for (const [k, v] of item) { visit(k); put(':'); visit(v); put(','); }
      put('}');
    } else if (item instanceof RegExp) {
      put('regexp:' + JSON.stringify(item.source) + '/' + item.flags);
    } else {
      put('{');
      for (const key of Object.keys(item)) { put(JSON.stringify(key) + ':'); visit(item[key]); put(','); }
      put('}');
    }
  }
  visit(value);
  flush();
  return digest.digest('hex');
}
