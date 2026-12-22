import * as gv from './graphviz.mjs';
import { sequence } from './sequence.mjs';
import { swimlanes } from './swimlanes.mjs';
import { diagramKeys } from '../model.mjs';

export async function drawDiagram(model, key) {
  const d = diagramKeys(model).get(key);
  if (!d) throw new Error(`Unknown diagram "${key}".`);
  const draw = {
    'use-case': () => gv.useCase(model, d.include),
    class: () => gv.classes(model, d.include),
    er: () => gv.er(model, d.include),
    architecture: () => gv.architecture(model),
    activity: () => (new Set(d.item.nodes.map((n) => n.lane).filter(Boolean)).size > 1 ? swimlanes : gv.activity)(d.item),
    sequence: () => sequence(d.item),
  }[d.kind];
  if (!draw) throw new Error(`Diagram "${key}" has an unknown kind "${d.kind}".`);
  return { key, title: d.title, ...(await draw()) };
}
