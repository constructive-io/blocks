# One value, three views

This standalone demo is local only. A slider supplies `a` to an FBP subnet
in the `js` context. Its output is wired into a `web` subnet, where
two `latex2js:Tex` blocks render a formula and a PSTricks parabola
derived from `a`, while the authored `scene:orbit` reads `a` as its
frame. Try **2** and **8**: the equation changes, and the parabola's
vertex and the cube move from left to right.

Use Node.js 24+ and pnpm (the version in each repository's `packageManager`).
If needed, clone the three branches into the same directory:

```sh
git clone --branch feat/block-types git@github.com:constructive-io/blocks.git
git clone --branch feat/block-types git@github.com:Mathapedia/LaTeX2JS.git
git clone --branch feat/block-types git@github.com:pyramation/vim3d.git
```

From the parent directory, build and pack the unpublished packages:

```sh
packs="$(pwd)/tex-scene-packs"
mkdir -p "$packs"
(cd blocks && pnpm install --frozen-lockfile && pnpm --filter blocks-renderer... build &&
  pnpm --filter blocks-renderer pack --pack-destination "$packs")
(cd LaTeX2JS && pnpm install --frozen-lockfile && pnpm --filter latex2react... build &&
  pnpm --config.ignore-scripts=true --filter latex2react pack --pack-destination "$packs")
(cd vim3d/js && pnpm install --frozen-lockfile && pnpm --filter @vim3d/react... build &&
  pnpm --config.ignore-scripts=true --filter @vim3d/core --filter @vim3d/react pack --pack-destination "$packs")
```

If FBP 2.0 has not been published yet, build and pack the
[type-rule PR](https://github.com/constructive-io/fbp/pull/20) from the same parent directory:

```sh
git clone git@github.com:constructive-io/fbp.git
(cd fbp && git fetch origin refs/pull/20/head && git switch --detach FETCH_HEAD &&
  pnpm install --frozen-lockfile &&
  (cd packages/spec && npm pkg set version=2.0.0) &&
  (cd packages/evaluator && npm pkg set version=2.0.0) &&
  pnpm --filter @fbp/evaluator... build &&
  for package in tree spec evaluator; do
    (cd "packages/$package" && pnpm --config.ignore-scripts=true pack --pack-destination "$packs") || exit
  done)
```

From the parent directory, install the packed builds and start the demo:

```sh
cd blocks/examples/tex-scene
set -- "$packs"/blocks-renderer-*.tgz "$packs"/latex2react-*.tgz "$packs"/vim3d-core-*.tgz "$packs"/vim3d-react-*.tgz
if [ -f "$packs/fbp-spec-2.0.0.tgz" ]; then
  set -- "$@" "$packs"/fbp-tree-*.tgz "$packs/fbp-spec-2.0.0.tgz" "$packs/fbp-evaluator-2.0.0.tgz"
fi
npm install --no-save --no-package-lock "$@"
npm run dev
```

Open <http://127.0.0.1:5173> in a WebGL-capable browser. The TeX renderer
loads MathJax from its CDN.
