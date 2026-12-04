export function parseJSON5(rawText) {
  const jsonText = rawText
    .trim()
    .replace(/([{,]\s*)([a-zA-Z0-9_$]+)\s*:/g, '$1"$2":');

  return JSON.parse(jsonText);
}