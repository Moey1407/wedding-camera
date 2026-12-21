// The card scan check reads codes with ZXing (the decoder behind most phone QR scanners), so the check
// matches what guests' phones will do. Built to public/js/scan.js; the wasm file lives in /vendor.
import { readBarcodes, prepareZXingModule } from 'zxing-wasm/reader';

prepareZXingModule({ overrides: { locateFile: (path, prefix) => (path.endsWith('.wasm') ? '/vendor/zxing_reader.wasm' : prefix + path) } });

/** True if the picture holds a QR code that reads as exactly this text. */
export async function scans(blob, text) {
  const found = await readBarcodes(blob, { formats: ['QRCode'], tryHarder: false, maxNumberOfSymbols: 1 });
  return found.some(r => r.text === text);
}
