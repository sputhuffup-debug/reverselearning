// Note Atlas: small helpers shared by the app and the tools.
'use strict';

// h('div', {class: 'x', onclick: fn}, 'text', child, [more children]) builds a DOM element.
function h(tag, attrs, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
    else if (k === 'html') el.innerHTML = v;
    else if (k === 'value') el.value = v;
    else if (k === 'checked') el.checked = !!v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  const add = c => {
    if (c == null || c === false) return;
    if (Array.isArray(c)) c.forEach(add);
    else el.appendChild(c instanceof Node ? c : document.createTextNode(String(c)));
  };
  children.forEach(add);
  return el;
}

const Num = (() => {
  // Parses a number the way the course writes them: 0x1f or 1fh (hex), 0b101 (binary), -5 or 42
  // (decimal). With hexDefault, a bare "1500" is hex, as addresses and bytes always are.
  function parse(text, hexDefault) {
    let s = String(text == null ? '' : text).trim().replace(/[_\s`']/g, '').toLowerCase();
    if (!s) return null;
    let neg = false;
    if (s[0] === '-') { neg = true; s = s.slice(1); }
    else if (s[0] === '+') s = s.slice(1);
    let v;
    try {
      if (/^0x[0-9a-f]+$/.test(s)) v = BigInt(s);
      else if (/^[0-9a-f]+h$/.test(s)) v = BigInt('0x' + s.slice(0, -1));
      else if (/^0b[01]+$/.test(s)) v = BigInt(s);
      else if (hexDefault && /^[0-9a-f]+$/.test(s)) v = BigInt('0x' + s);
      else if (/^[0-9]+$/.test(s)) v = BigInt(s);
      else if (/^[0-9a-f]+$/.test(s)) v = BigInt('0x' + s);
      else return null;
    } catch (e) { return null; }
    return neg ? -v : v;
  }

  const mask = bits => (1n << BigInt(bits)) - 1n;
  const toUnsigned = (v, bits) => ((v % (1n << BigInt(bits))) + (1n << BigInt(bits))) & mask(bits);
  const toSigned = (v, bits) => { const u = toUnsigned(v, bits); return u >> BigInt(bits - 1) ? u - (1n << BigInt(bits)) : u; };
  const hex = (v, digits) => '0x' + BigInt(v).toString(16).padStart(digits || 1, '0');
  const bin = (v, bits) => {
    const s = toUnsigned(v, bits).toString(2).padStart(bits, '0');
    return s.replace(/(.{4})(?=.)/g, '$1 ');
  };
  // Bytes of v, lowest first (little-endian), as "aa bb cc".
  const leBytes = (v, bytes) => {
    let u = toUnsigned(v, bytes * 8);
    const out = [];
    for (let i = 0; i < bytes; i++) { out.push(Number(u & 0xffn).toString(16).padStart(2, '0')); u >>= 8n; }
    return out;
  };
  // "48 65 6c" or "48656c" or "\x48\x65" -> [0x48, 0x65, 0x6c]; null if it isn't bytes.
  function bytes(text) {
    const s = String(text || '').toLowerCase().replace(/\\x|0x|,|\s/g, '');
    if (!s || s.length % 2 || !/^[0-9a-f]+$/.test(s)) return null;
    const out = [];
    for (let i = 0; i < s.length; i += 2) out.push(parseInt(s.slice(i, i + 2), 16));
    return out;
  }
  const bytesHex = arr => Array.from(arr, b => b.toString(16).padStart(2, '0')).join(' ');
  return { parse, toUnsigned, toSigned, hex, bin, leBytes, bytes, bytesHex, mask };
})();

// Addresses in the notes are offsets from the image base (Chapter 2, "Keep notes"), stored as
// "0x14d4". Typing a full address such as 0x1400014d4 converts it.
const Addr = {
  normalize(text, imageBase) {
    const v = Num.parse(text, true);
    if (v == null || v < 0n) return String(text || '').trim();
    const base = Num.parse(imageBase || '0x140000000', true) || 0n;
    const off = base && v >= base ? v - base : v;
    return Num.hex(off);
  },
  va(offset, imageBase) {
    const v = Num.parse(offset, true), base = Num.parse(imageBase || '0x140000000', true);
    if (v == null || base == null) return '';
    return Num.hex(v + base);
  },
  key(offset) { const v = Num.parse(offset, true); return v == null ? null : v; }
};

function slug(text) {
  return String(text || '').toLowerCase().replace(/\.exe$|\.dll$/, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 64) || 'program';
}

function debounce(fn, ms) {
  let t = null;
  const d = (...a) => { clearTimeout(t); t = setTimeout(() => { t = null; fn(...a); }, ms); };
  d.flush = (...a) => { if (t) { clearTimeout(t); t = null; fn(...a); } };
  d.pending = () => t !== null;
  return d;
}

function download(name, text, type) {
  const url = URL.createObjectURL(new Blob([text], { type: type || 'application/octet-stream' }));
  const a = h('a', { href: url, download: name });
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function nowIso() { return new Date().toISOString().replace(/\.\d{3}Z$/, 'Z'); }
