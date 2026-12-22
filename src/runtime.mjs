// Loads the WebAssembly engines and fonts that ship beside the script. Nothing is downloaded.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { instance as vizInstance } from '@viz-js/viz';
import { initWasm, Resvg } from '@resvg/resvg-wasm';
import { Font } from './font.mjs';

const VENDOR = join(dirname(fileURLToPath(import.meta.url)), 'vendor');

let ready;
export function runtime() {
  ready ??= (async () => {
    const read = (name) => new Uint8Array(readFileSync(join(VENDOR, name)));
    const fonts = ['Regular', 'Bold', 'Italic'].map((w) => read(`LiberationSans-${w}.ttf`));
    const [viz] = await Promise.all([vizInstance(), initWasm(read('resvg.wasm'))]);
    return {
      viz,
      font: new Font(fonts[0]),
      bold: new Font(fonts[1]),
      toPng(svg, widthPx) {
        const r = new Resvg(svg, {
          background: 'white',
          fitTo: { mode: 'width', value: Math.round(widthPx) },
          font: { fontBuffers: fonts, defaultFontFamily: 'Liberation Sans', sansSerifFamily: 'Liberation Sans' },
        });
        return r.render().asPng();
      },
    };
  })();
  return ready;
}
