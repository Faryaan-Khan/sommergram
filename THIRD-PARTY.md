# Third-party software

These are included in `skills/project-report/scripts`. None were modified, apart from being bundled into one file. The full licence texts are in [THIRD-PARTY-LICENSES.txt](skills/project-report/THIRD-PARTY-LICENSES.txt), which travels with every copy of the skill.

| Component | Version | Licence | Source |
| --- | --- | --- | --- |
| docx | 9.19.0 | MIT | https://github.com/dolanmiu/docx |
| fflate, inside docx | as shipped with docx | MIT | https://github.com/101arrowz/fflate |
| nanoid, inside docx | as shipped with docx | MIT | https://github.com/ai/nanoid |
| Code adapted from stream-browserify, inside docx | 3.0.0 | MIT | https://github.com/browserify/stream-browserify |
| Pretext, inside docx | as shipped with docx | MIT, with parts under BSD licences | https://github.com/chenglou/pretext |
| Viz.js (`@viz-js/viz`) | 3.32.0 | MIT | https://github.com/mdaines/viz-js |
| Graphviz, inside Viz.js | 16.1.3 | EPL-2.0 | https://gitlab.com/graphviz/graphviz/-/tree/16.1.3 |
| Expat, inside Viz.js | as shipped with Viz.js | MIT | https://github.com/libexpat/libexpat |
| resvg-js (`@resvg/resvg-wasm`) and resvg | 2.6.2 | MPL-2.0 | https://github.com/thx/resvg-js/tree/v2.6.2 |
| About 100 Rust packages, inside resvg | listed in the full file | MIT, Apache-2.0, BSD, Zlib and similar | https://crates.io |
| Liberation Sans | see font files | OFL-1.1 | https://github.com/liberationfonts/liberation-fonts |

When a library changes, update this table and the texts in `assets/notices`, then run `npm run bundle`.
