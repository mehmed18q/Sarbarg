/**
 * Saving data as a JSON download, and letting the user pick a JSON file to read.
 */

export function downloadJson(fileName, data) {
  const blob = new Blob([`${JSON.stringify(data, null, 2)}\n`], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = Object.assign(document.createElement('a'), { href: url, download: fileName });
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/**
 * Opens the file chooser (call it from a click) and parses the chosen file.
 * @returns {Promise<unknown | null>} the parsed JSON, or null when nothing was chosen
 * @throws {SyntaxError} when the file is not JSON
 */
export function pickJsonFile() {
  return new Promise((resolve, reject) => {
    const input = Object.assign(document.createElement('input'), { type: 'file', accept: 'application/json,.json' });
    input.addEventListener('change', () => {
      const [file] = input.files;
      if (!file) return resolve(null);
      file.text().then((text) => resolve(JSON.parse(text)), reject);
    });
    input.addEventListener('cancel', () => resolve(null));
    input.click();
  });
}

/** "My API" → "my-api", safe as part of a file name in every operating system. */
export function fileNamePart(text, fallback) {
  const slug = text
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[<>:"/\\|?*\p{Cc}]/gu, '')
    .trim()
    .replace(/\s+/g, '-')
    .slice(0, 60);
  return slug || fallback;
}
