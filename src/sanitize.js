'use strict';
// Removes from a short text what should not show on the panel:
// e-mails, amounts, long numbers and strings that look like keys.
function sanitize(text, max = 80) {
  if (typeof text !== 'string') return '';
  const clean = text.replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069]+/g, ' ').replace(/\s+/g, ' ').trim()
    .replace(/\S+@\S+\.\S+/g, '…')
    .replace(/([$€£¥])\s*[\d.,]+/g, '$1…')
    .replace(/\b\d{1,3}(?:,\d{3})+(?:\.\d+)?\b/g, '…')
    .replace(/\b(?=[\w-]*\d)(?=[\w-]*[a-z])[\w-]{20,}\b/gi, '…')
    .replace(/\d{5,}(?:\.\d+)?/g, '…');
  return clean.length > max ? clean.slice(0, max - 1).trimEnd() + '…' : clean;
}
module.exports = { sanitize };
