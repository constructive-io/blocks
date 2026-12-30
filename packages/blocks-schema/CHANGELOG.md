# Change Log

All notable changes to this project will be documented in this file.
See [Conventional Commits](https://conventionalcommits.org) for commit guidelines.

# [0.7.0](https://github.com/constructive-io/blocks/compare/blocks-schema@0.6.1...blocks-schema@0.7.0) (2026-12-30)


### Features

* **ui,blocks-schema:** expand ColorThemePickerField into full live Theme Picker ([#208](https://github.com/constructive-io/blocks/issues/208)) ([ba7d390](https://github.com/constructive-io/blocks/commit/ba7d3903d26d710ee157faafabaf8db75920edaf))





## [0.6.1](https://github.com/constructive-io/blocks/compare/blocks-schema@0.6.0...blocks-schema@0.6.1) (2026-12-30)

**Note:** Version bump only for package blocks-schema





# [0.6.0](https://github.com/constructive-io/blocks/compare/blocks-schema@0.5.9...blocks-schema@0.6.0) (2026-12-30)


### Bug Fixes

* **blocks-schema:** clear stale item fields in nested repeaters and on a first total ([ba1b8f1](https://github.com/constructive-io/blocks/commit/ba1b8f1fe4a1828028c8d9aabc3c25838f6f305c))
* **blocks-schema:** read empty rows and calculated nulls when tracking changes ([8cfaec9](https://github.com/constructive-io/blocks/commit/8cfaec93665eab48c60eeb009b1e7023218e55a9))
* **blocks-schema:** reset item fields only for changes that remain once values settle ([4e2c700](https://github.com/constructive-io/blocks/commit/4e2c7003d97b72957f41773ef3088137730ccc72))
* **blocks-schema:** settle form totals and repeater items in the same pass ([7f7c593](https://github.com/constructive-io/blocks/commit/7f7c593b6795a17974c10925f6d4aa39479f1d44))
* **blocks-schema:** share the storage prop with translated fields ([173dcc9](https://github.com/constructive-io/blocks/commit/173dcc993b80c7447fd655ea0154cf3af3a29462))
* **blocks-schema:** track nested item changes by value and treat items of a new item as new ([c5ca118](https://github.com/constructive-io/blocks/commit/c5ca118d6fdbd0874019389af3d7f09213727bd0))
* **blocks:** keep repeater items current, scoped, locked, and hidden with their repeater ([60939c6](https://github.com/constructive-io/blocks/commit/60939c6e71b7144783f657bad353473e08906375))


### Features

* add form field plugin registry and dynamic MIME-type renderer ([#192](https://github.com/constructive-io/blocks/issues/192)) ([92711ab](https://github.com/constructive-io/blocks/commit/92711ab43b64c34809ce542a6f0be01539cab6b9))
* add modular @constructive-io/country-flags and composite contact/address fields ([#174](https://github.com/constructive-io/blocks/issues/174)) ([1fdc8d2](https://github.com/constructive-io/blocks/commit/1fdc8d2a6903ebc2be6da8dd9a227552f106eee4))
* add node-type-registry relational pickers, cursor pagination, and meta-to-blocks mappings ([#181](https://github.com/constructive-io/blocks/issues/181)) ([35cab9c](https://github.com/constructive-io/blocks/commit/35cab9cece1fad4ab84c622c9987dedf8263c96d))
* add searchable relational, avatar, media, and autocomplete pickers and skip non-editable Postgres fields ([#172](https://github.com/constructive-io/blocks/issues/172)) ([a78a44e](https://github.com/constructive-io/blocks/commit/a78a44e32864042660a6a2cd1224a2d809add858))
* add TranslationsField and form-level LocaleSwitcher ([#180](https://github.com/constructive-io/blocks/issues/180)) ([b276d88](https://github.com/constructive-io/blocks/commit/b276d8895784f1645fed82ee8a91b889bf026f00))
* **blocks-schema,blocks-renderer:** add declarative cross-field rules engine and reactive form dynamics ([#178](https://github.com/constructive-io/blocks/issues/178)) ([d5efa36](https://github.com/constructive-io/blocks/commit/d5efa361a98691da51e519848bd89b6aeef755e1))
* **blocks,ui:** add multi-step FormWizard and FormStep nodes ([#176](https://github.com/constructive-io/blocks/issues/176)) ([56c4ab5](https://github.com/constructive-io/blocks/commit/56c4ab5b9a8ebdfee262d914cb5a88ebd764abed))
* **blocks:** add composable auth and security components and schema nodes ([#166](https://github.com/constructive-io/blocks/issues/166)) ([fce55dd](https://github.com/constructive-io/blocks/commit/fce55ddb09363cb0180285a744f8a5a1a7f8af67))
* **blocks:** add Row node and snapping widths to UI documents ([#164](https://github.com/constructive-io/blocks/issues/164)) ([a0f7b53](https://github.com/constructive-io/blocks/commit/a0f7b53e0c68d9a7b86b990705cbf5cd40487da7))
* **blocks:** auth and verification form nodes with a server gate contract ([#189](https://github.com/constructive-io/blocks/issues/189)) ([c74be2e](https://github.com/constructive-io/blocks/commit/c74be2e845921b4aa8b61d5f63cff274b4b51b2f))
* **forms:** add unified form field definitions across blocks-schema, ui, and blocks-ui ([#167](https://github.com/constructive-io/blocks/issues/167)) ([89c4a86](https://github.com/constructive-io/blocks/commit/89c4a868e7c2c081659136eaeeef2858d3039b49))
* **ui,blocks-schema,blocks-ui:** add opt-in UserPicker container and AvatarUploadField ([#185](https://github.com/constructive-io/blocks/issues/185)) ([c887458](https://github.com/constructive-io/blocks/commit/c887458f46584b40860d000496c98b677a615ecd))
* **ui,blocks:** add decorative form blocks, Matrix, Draw, Video, Audio fields and external upload links ([#184](https://github.com/constructive-io/blocks/issues/184)) ([95ddc6f](https://github.com/constructive-io/blocks/commit/95ddc6f6eb3ba196c862b3028a2aabb1dfc75434))
* **ui,blocks:** add essential text, payment card, textarea, number, choice, and delivery field variants ([#179](https://github.com/constructive-io/blocks/issues/179)) ([5e8c801](https://github.com/constructive-io/blocks/commit/5e8c80184c4d8716418a19eab21e3cb2e4f7813f))
* **ui,blocks:** add interactive color picker and color token fields ([#173](https://github.com/constructive-io/blocks/issues/173)) ([d5fff6a](https://github.com/constructive-io/blocks/commit/d5fff6a5fdaf15471e855a7fe6dc0358382e3f2d))
* **ui,blocks:** add logic and scheduling field components and widget nodes ([#169](https://github.com/constructive-io/blocks/issues/169)) ([2075a30](https://github.com/constructive-io/blocks/commit/2075a303ca3480d85f1ac98c2f0fb7b6fb103680))
* **ui,blocks:** add spatial input field components and schema widgets ([#168](https://github.com/constructive-io/blocks/issues/168)) ([0e574a9](https://github.com/constructive-io/blocks/commit/0e574a93d8c466020793bf7d8db403e922bf3fc6))
* **ui,blocks:** add TokenAmount, SwapPair, InlineSubmit, SliderInput fields and input appearances ([#182](https://github.com/constructive-io/blocks/issues/182)) ([1797e54](https://github.com/constructive-io/blocks/commit/1797e5454f2c31ed428f03be1c1a9bdf65302365))
* **ui,blocks:** bind one field to several columns, add terms, groups, repeater, and theme picker ([6a77437](https://github.com/constructive-io/blocks/commit/6a77437f26168c6e17038451401d2bee7e9e5a11))
* **ui:** add developer infrastructure field components and blocks-ui nodes ([#170](https://github.com/constructive-io/blocks/issues/170)) ([e157a8f](https://github.com/constructive-io/blocks/commit/e157a8ff8ee2c6638a5ebdaccb73875b6c20dee3))





## [0.5.9](https://github.com/constructive-io/blocks/compare/blocks-schema@0.5.8...blocks-schema@0.5.9) (2026-12-26)

**Note:** Version bump only for package blocks-schema





## [0.5.8](https://github.com/constructive-io/blocks/compare/blocks-schema@0.5.7...blocks-schema@0.5.8) (2026-12-25)

**Note:** Version bump only for package blocks-schema





## [0.5.7](https://github.com/constructive-io/blocks/compare/blocks-schema@0.5.6...blocks-schema@0.5.7) (2026-11-30)

**Note:** Version bump only for package blocks-schema





## [0.5.6](https://github.com/constructive-io/blocks/compare/blocks-schema@0.5.5...blocks-schema@0.5.6) (2026-11-30)

**Note:** Version bump only for package blocks-schema





## [0.5.5](https://github.com/constructive-io/blocks/compare/blocks-schema@0.5.4...blocks-schema@0.5.5) (2026-11-23)

**Note:** Version bump only for package blocks-schema





## [0.5.4](https://github.com/constructive-io/blocks/compare/blocks-schema@0.5.3...blocks-schema@0.5.4) (2026-11-21)

**Note:** Version bump only for package blocks-schema





## [0.5.3](https://github.com/constructive-io/blocks/compare/blocks-schema@0.5.2...blocks-schema@0.5.3) (2026-11-05)

**Note:** Version bump only for package blocks-schema





## [0.5.2](https://github.com/constructive-io/blocks/compare/blocks-schema@0.5.1...blocks-schema@0.5.2) (2026-11-03)

**Note:** Version bump only for package blocks-schema





## [0.5.1](https://github.com/constructive-io/blocks/compare/blocks-schema@0.5.0...blocks-schema@0.5.1) (2026-08-22)

**Note:** Version bump only for package blocks-schema





# [0.5.0](https://github.com/constructive-io/blocks/compare/blocks-schema@0.4.1...blocks-schema@0.5.0) (2026-08-22)

**Note:** Version bump only for package blocks-schema





## [0.4.1](https://github.com/constructive-io/blocks/compare/blocks-schema@0.4.0...blocks-schema@0.4.1) (2026-08-22)


### Bug Fixes

* make dist manifests publishable with npm/lerna ([0317c28](https://github.com/constructive-io/blocks/commit/0317c280a55066c9b9b4a93dc8719e126e9e34ab))
* rebuild dist on prepack so publishes carry the bumped version ([bce4819](https://github.com/constructive-io/blocks/commit/bce4819bb289539df78e536460697b507b62ec4d))





# [0.4.0](https://github.com/constructive-io/blocks/compare/blocks-schema@0.3.0...blocks-schema@0.4.0) (2026-08-22)

**Note:** Version bump only for package blocks-schema





# [0.3.0](https://github.com/constructive-io/blocks/compare/blocks-schema@0.2.1...blocks-schema@0.3.0) (2026-08-22)


### Features

* extract json-renderer core ([e623d25](https://github.com/constructive-io/blocks/commit/e623d2588e905d0947e8e0c03b3fa5f47186986d))





## [0.2.1](https://github.com/constructive-io/blocks/compare/blocks-schema@0.2.0...blocks-schema@0.2.1) (2026-08-22)

**Note:** Version bump only for package blocks-schema





# 0.2.0 (2026-08-21)


### Features

* add blocks-schema and block-renderer packages ([c18c8bf](https://github.com/constructive-io/blocks/commit/c18c8bfe958eb9941201d29b3889380701ffedf7))
