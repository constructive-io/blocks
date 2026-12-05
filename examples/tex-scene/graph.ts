import { evaluate, type NodeDefinitionWithImpl } from '@fbp/evaluator';
import { findDefinition, isRef, resolveRef, type Edge, type Graph, type Node } from '@fbp/spec';
import { compileScene, toStorageGraph } from '@vim3d/core';
import { blockDefinitions as sceneDefinitions } from '@vim3d/react';
import { createDocument, type UINode } from 'blocks-schema';
import { blockDefinitions as texDefinitions } from 'latex2react';

const compiled = compileScene({
  path: 'orbit.vim3d',
  text: [
    'position 3 4 11',
    'camera lookat 0 0 0',
    'add cube',
    'name moving-cube',
    'scale 0.2 0.2 0.2',
    'diffuse 0.16 0.48 0.94 1',
    'ambient 0.03 0.07 0.18 1',
    'expr /obj/moving-cube/tx "($F - 5) / 2"',
    'add cube',
    'name origin',
    'scale 0.06 0.06 0.06',
    'ambient 0.6 0.7 0.9 1',
    'add light',
    'position -3 6 5',
    'light dir',
  ].join('\n'),
}, { frameCount: 11 });
if ('diagnostics' in compiled) throw new Error(compiled.diagnostics.map(d => d.message).join('; '));

const sceneGraph = toStorageGraph(compiled.value);
const scene = {
  context: 'web',
  category: 'scene',
  name: 'orbit',
  graph: sceneGraph as unknown as Graph,
  props: sceneDefinitions[0].props.filter(prop => prop.name !== 'scene'),
};

const input = (name: string, portName: string): Node => ({
  name, type: 'graphInput', props: [{ name: 'portName', value: portName }, { name: 'dataType', value: 'number' }],
});
const output = (name: string, dataType: string): Node => ({
  name, type: 'graphOutput', props: [{ name: 'portName', value: name }, { name: 'dataType', value: dataType }],
});
const edge = (node: string, port: string, target: string, inputPort: string): Edge => ({
  src: { node, port }, dst: { node: target, port: inputPort },
});

const presentation: NodeDefinitionWithImpl = {
  context: 'web',
  category: 'demo',
  name: 'Presentation',
  inputs: [{ name: 'a', type: 'number' }],
  outputs: [{ name: 'value', type: 'string' }, { name: 'values', type: 'object' }],
  impl: ({ a }) => {
    const formula = `$$x = \\frac{${a} - 5}{2} = ${(a - 5) / 2}$$`;
    return { value: formula, values: { a, formula } };
  },
};

const paper: Node = {
  name: 'paper', type: 'subnet', context: 'web',
  nodes: [
    input('localA', 'a'),
    { name: 'presentation', type: 'demo:Presentation' },
    output('values', 'object'),
    { name: 'equation', type: 'latex2js:Tex', props: [{ name: 'content', value: { ref: './presentation' } }] },
    { name: 'figure', type: 'scene:orbit', props: [
      { name: 'frame', value: { ref: './localA' } }, { name: 'playing', value: false },
      { name: 'width', value: '100%' }, { name: 'height', value: 280 },
    ] },
  ],
  edges: [edge('localA', 'value', 'presentation', 'a'), edge('presentation', 'values', 'values', 'value')],
};

const graph: Graph = {
  context: 'web',
  nodes: [
    input('slider', 'a'),
    {
      name: 'controls', type: 'subnet', context: 'js',
      nodes: [input('input', 'a'), output('a', 'number')],
      edges: [edge('input', 'value', 'a', 'value')],
    },
    paper,
  ],
  edges: [edge('slider', 'value', 'controls', 'a'), edge('controls', 'a', 'paper', 'a')],
  definitions: [...texDefinitions, ...sceneDefinitions, scene, {
    context: presentation.context, category: presentation.category, name: presentation.name,
    inputs: presentation.inputs, outputs: presentation.outputs,
  }],
};

export async function demoDocument(a: number) {
  const { context, nodes, edges } = graph;
  const values: { a: number; formula: string } = await evaluate(
    { name: 'tex-scene', context, nodes, edges },
    { definitions: [presentation], inputs: { a }, outputNode: paper.name, outputPort: 'values' },
  );
  const localValues = new Map<string, unknown>([
    ['/paper/localA', values.a],
    ['/paper/presentation', values.formula],
  ]);
  const children: UINode[] = (paper.nodes ?? [])
    .filter(node => node.type === 'latex2js:Tex' || node.type.startsWith('scene:'))
    .map(node => {
      const definition = findDefinition({ ...graph, context: paper.context }, node);
      if (!definition) throw new Error(`No definition for ${node.type}`);
      const props = Object.fromEntries((node.props ?? []).map(({ name, value }) => [
        name, isRef(value) ? localValues.get(resolveRef('/paper', value.ref).path) : value,
      ]));
      return {
        key: node.name, type: node.type, children: [],
        props: { ...props, ...(definition.graph ? { definition } : {}) },
      };
    });
  return createDocument({ key: paper.name, type: 'demo:Layout', props: {}, children }, { id: 'tex-scene' });
}
