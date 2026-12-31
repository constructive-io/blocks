# Change Log

All notable changes to this project will be documented in this file.
See [Conventional Commits](https://conventionalcommits.org) for commit guidelines.

## [0.6.2](https://github.com/constructive-io/blocks/compare/@constructive-io/blocks-ui@0.6.1...@constructive-io/blocks-ui@0.6.2) (2026-12-31)

**Note:** Version bump only for package @constructive-io/blocks-ui





## [0.6.1](https://github.com/constructive-io/blocks/compare/@constructive-io/blocks-ui@0.6.0...@constructive-io/blocks-ui@0.6.1) (2026-12-31)

**Note:** Version bump only for package @constructive-io/blocks-ui





# [0.6.0](https://github.com/constructive-io/blocks/compare/@constructive-io/blocks-ui@0.5.1...@constructive-io/blocks-ui@0.6.0) (2026-12-30)


### Features

* **ui,blocks-schema:** expand ColorThemePickerField into full live Theme Picker ([#208](https://github.com/constructive-io/blocks/issues/208)) ([ba7d390](https://github.com/constructive-io/blocks/commit/ba7d3903d26d710ee157faafabaf8db75920edaf))





## [0.5.1](https://github.com/constructive-io/blocks/compare/@constructive-io/blocks-ui@0.5.0...@constructive-io/blocks-ui@0.5.1) (2026-12-30)

**Note:** Version bump only for package @constructive-io/blocks-ui





# [0.5.0](https://github.com/constructive-io/blocks/compare/@constructive-io/blocks-ui@0.4.0...@constructive-io/blocks-ui@0.5.0) (2026-12-30)


### Bug Fixes

* **markdown,blocks:** remove TipTap branding from public API, UI, and docs ([#204](https://github.com/constructive-io/blocks/issues/204)) ([e008e83](https://github.com/constructive-io/blocks/commit/e008e83935400086a1a3cafd55abcc42c757daa6))


### Features

* **data,blocks-ui:** add shared Meta Containers layer ([#201](https://github.com/constructive-io/blocks/issues/201)) ([4457bb3](https://github.com/constructive-io/blocks/commit/4457bb3f69f6feb24a44e193b7d6ff7aa8627ff2))
* **forms-builder:** add standalone @constructive-forms/builder studio and blocks-to-meta table generator ([#203](https://github.com/constructive-io/blocks/issues/203)) ([acbfb7f](https://github.com/constructive-io/blocks/commit/acbfb7f783263afc89f3bed6db2a3a28ad31d4fa))
* **markdown:** add Storage-backed storage:// images and adaptive srcset ([#202](https://github.com/constructive-io/blocks/issues/202)) ([3532fe0](https://github.com/constructive-io/blocks/commit/3532fe0c0b8b78b35f5d9e1c3cf34d7175b7618b))





# [0.4.0](https://github.com/constructive-io/blocks/compare/@constructive-io/blocks-ui@0.3.0...@constructive-io/blocks-ui@0.4.0) (2026-12-30)


### Bug Fixes

* **blocks-ui:** check repeater items like other fields of a wizard step ([d1b452a](https://github.com/constructive-io/blocks/commit/d1b452a7292eadcb2e2245abec597bc2e0272212))
* **blocks-ui:** offer colors, not tokens, when a color token field is bound to channels ([9566e00](https://github.com/constructive-io/blocks/commit/9566e0049a7397981a27801ae4b3785c216d3e56))
* **blocks:** keep repeater items current, scoped, locked, and hidden with their repeater ([60939c6](https://github.com/constructive-io/blocks/commit/60939c6e71b7144783f657bad353473e08906375))
* **ui:** render disabled country and locale flags in grayscale ([#186](https://github.com/constructive-io/blocks/issues/186)) ([6b52c02](https://github.com/constructive-io/blocks/commit/6b52c02c7e5fae64beb35d29111af930e8262b98))


### Features

* add form field plugin registry and dynamic MIME-type renderer ([#192](https://github.com/constructive-io/blocks/issues/192)) ([92711ab](https://github.com/constructive-io/blocks/commit/92711ab43b64c34809ce542a6f0be01539cab6b9))
* add modular @constructive-io/country-flags and composite contact/address fields ([#174](https://github.com/constructive-io/blocks/issues/174)) ([1fdc8d2](https://github.com/constructive-io/blocks/commit/1fdc8d2a6903ebc2be6da8dd9a227552f106eee4))
* add node-type-registry relational pickers, cursor pagination, and meta-to-blocks mappings ([#181](https://github.com/constructive-io/blocks/issues/181)) ([35cab9c](https://github.com/constructive-io/blocks/commit/35cab9cece1fad4ab84c622c9987dedf8263c96d))
* add searchable relational, avatar, media, and autocomplete pickers and skip non-editable Postgres fields ([#172](https://github.com/constructive-io/blocks/issues/172)) ([a78a44e](https://github.com/constructive-io/blocks/commit/a78a44e32864042660a6a2cd1224a2d809add858))
* add TranslationsField and form-level LocaleSwitcher ([#180](https://github.com/constructive-io/blocks/issues/180)) ([b276d88](https://github.com/constructive-io/blocks/commit/b276d8895784f1645fed82ee8a91b889bf026f00))
* **blocks-schema,blocks-renderer:** add declarative cross-field rules engine and reactive form dynamics ([#178](https://github.com/constructive-io/blocks/issues/178)) ([d5efa36](https://github.com/constructive-io/blocks/commit/d5efa361a98691da51e519848bd89b6aeef755e1))
* **blocks-ui,data,ui:** pull user profile relations and add batched UserProfileAvatar ([#191](https://github.com/constructive-io/blocks/issues/191)) ([b13fdd7](https://github.com/constructive-io/blocks/commit/b13fdd7b721a6f14a0be740b803376c2d1f7acc8))
* **blocks-ui,ui,data:** add opt-in Constructive adapters for UserPicker and AvatarUploadField ([#188](https://github.com/constructive-io/blocks/issues/188)) ([8b0de90](https://github.com/constructive-io/blocks/commit/8b0de904d00319d16c8b2cb0338b90de74793b47))
* **blocks,ui:** add multi-step FormWizard and FormStep nodes ([#176](https://github.com/constructive-io/blocks/issues/176)) ([56c4ab5](https://github.com/constructive-io/blocks/commit/56c4ab5b9a8ebdfee262d914cb5a88ebd764abed))
* **blocks:** add composable auth and security components and schema nodes ([#166](https://github.com/constructive-io/blocks/issues/166)) ([fce55dd](https://github.com/constructive-io/blocks/commit/fce55ddb09363cb0180285a744f8a5a1a7f8af67))
* **blocks:** add Row node and snapping widths to UI documents ([#164](https://github.com/constructive-io/blocks/issues/164)) ([a0f7b53](https://github.com/constructive-io/blocks/commit/a0f7b53e0c68d9a7b86b990705cbf5cd40487da7))
* **blocks:** auth and verification form nodes with a server gate contract ([#189](https://github.com/constructive-io/blocks/issues/189)) ([c74be2e](https://github.com/constructive-io/blocks/commit/c74be2e845921b4aa8b61d5f63cff274b4b51b2f))
* **forms-markdown,blocks-ui:** add opt-in TipTap markdown pack and fix core MarkdownEditor registry ([#175](https://github.com/constructive-io/blocks/issues/175)) ([0899aed](https://github.com/constructive-io/blocks/commit/0899aedd2c4d8d483ff780b9ba495f9995a63123))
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
* **ui:** refine developer infrastructure fields and extract shared field primitives ([#177](https://github.com/constructive-io/blocks/issues/177)) ([93c5266](https://github.com/constructive-io/blocks/commit/93c52664519e5f886d9c4c218050bcb604f23897))
* **ui:** upgrade EnvVarsField and JsonSchemaField to clean table layout ([#183](https://github.com/constructive-io/blocks/issues/183)) ([a3a563e](https://github.com/constructive-io/blocks/commit/a3a563e1c0861f8646dd8e7d749bc70b481700eb))





# [0.3.0](https://github.com/constructive-io/blocks/compare/@constructive-io/blocks-ui@0.2.23...@constructive-io/blocks-ui@0.3.0) (2026-12-29)

**Note:** Version bump only for package @constructive-io/blocks-ui





## [0.2.23](https://github.com/constructive-io/blocks/compare/@constructive-io/blocks-ui@0.2.22...@constructive-io/blocks-ui@0.2.23) (2026-12-29)

**Note:** Version bump only for package @constructive-io/blocks-ui





## [0.2.22](https://github.com/constructive-io/blocks/compare/@constructive-io/blocks-ui@0.2.21...@constructive-io/blocks-ui@0.2.22) (2026-12-29)

**Note:** Version bump only for package @constructive-io/blocks-ui





## [0.2.21](https://github.com/constructive-io/blocks/compare/@constructive-io/blocks-ui@0.2.20...@constructive-io/blocks-ui@0.2.21) (2026-12-28)

**Note:** Version bump only for package @constructive-io/blocks-ui





## [0.2.20](https://github.com/constructive-io/blocks/compare/@constructive-io/blocks-ui@0.2.19...@constructive-io/blocks-ui@0.2.20) (2026-12-27)

**Note:** Version bump only for package @constructive-io/blocks-ui





## [0.2.19](https://github.com/constructive-io/blocks/compare/@constructive-io/blocks-ui@0.2.18...@constructive-io/blocks-ui@0.2.19) (2026-12-27)

**Note:** Version bump only for package @constructive-io/blocks-ui





## [0.2.18](https://github.com/constructive-io/blocks/compare/@constructive-io/blocks-ui@0.2.17...@constructive-io/blocks-ui@0.2.18) (2026-12-27)

**Note:** Version bump only for package @constructive-io/blocks-ui





## [0.2.17](https://github.com/constructive-io/blocks/compare/@constructive-io/blocks-ui@0.2.16...@constructive-io/blocks-ui@0.2.17) (2026-12-26)

**Note:** Version bump only for package @constructive-io/blocks-ui





## [0.2.16](https://github.com/constructive-io/blocks/compare/@constructive-io/blocks-ui@0.2.15...@constructive-io/blocks-ui@0.2.16) (2026-12-25)

**Note:** Version bump only for package @constructive-io/blocks-ui





## [0.2.15](https://github.com/constructive-io/blocks/compare/@constructive-io/blocks-ui@0.2.14...@constructive-io/blocks-ui@0.2.15) (2026-12-23)

**Note:** Version bump only for package @constructive-io/blocks-ui





## [0.2.14](https://github.com/constructive-io/blocks/compare/@constructive-io/blocks-ui@0.2.13...@constructive-io/blocks-ui@0.2.14) (2026-12-23)

**Note:** Version bump only for package @constructive-io/blocks-ui





## [0.2.13](https://github.com/constructive-io/blocks/compare/@constructive-io/blocks-ui@0.2.12...@constructive-io/blocks-ui@0.2.13) (2026-12-06)

**Note:** Version bump only for package @constructive-io/blocks-ui





## [0.2.12](https://github.com/constructive-io/blocks/compare/@constructive-io/blocks-ui@0.2.11...@constructive-io/blocks-ui@0.2.12) (2026-12-06)

**Note:** Version bump only for package @constructive-io/blocks-ui





## [0.2.11](https://github.com/constructive-io/blocks/compare/@constructive-io/blocks-ui@0.2.10...@constructive-io/blocks-ui@0.2.11) (2026-12-05)

**Note:** Version bump only for package @constructive-io/blocks-ui





## [0.2.10](https://github.com/constructive-io/blocks/compare/@constructive-io/blocks-ui@0.2.9...@constructive-io/blocks-ui@0.2.10) (2026-11-30)

**Note:** Version bump only for package @constructive-io/blocks-ui





## [0.2.9](https://github.com/constructive-io/blocks/compare/@constructive-io/blocks-ui@0.2.8...@constructive-io/blocks-ui@0.2.9) (2026-11-30)


### Bug Fixes

* **meta-to-blocks,blocks-ui:** lower file columns to FileUpload controls ([#75](https://github.com/constructive-io/blocks/issues/75)) ([f8b463e](https://github.com/constructive-io/blocks/commit/f8b463e455ab99ff83498044f94e4f94b0113baf))





## [0.2.8](https://github.com/constructive-io/blocks/compare/@constructive-io/blocks-ui@0.2.7...@constructive-io/blocks-ui@0.2.8) (2026-11-23)

**Note:** Version bump only for package @constructive-io/blocks-ui





## [0.2.7](https://github.com/constructive-io/blocks/compare/@constructive-io/blocks-ui@0.2.6...@constructive-io/blocks-ui@0.2.7) (2026-11-21)

**Note:** Version bump only for package @constructive-io/blocks-ui





## [0.2.6](https://github.com/constructive-io/blocks/compare/@constructive-io/blocks-ui@0.2.5...@constructive-io/blocks-ui@0.2.6) (2026-11-16)

**Note:** Version bump only for package @constructive-io/blocks-ui





## [0.2.5](https://github.com/constructive-io/blocks/compare/@constructive-io/blocks-ui@0.2.4...@constructive-io/blocks-ui@0.2.5) (2026-11-05)

**Note:** Version bump only for package @constructive-io/blocks-ui





## [0.2.4](https://github.com/constructive-io/blocks/compare/@constructive-io/blocks-ui@0.2.3...@constructive-io/blocks-ui@0.2.4) (2026-11-05)

**Note:** Version bump only for package @constructive-io/blocks-ui





## [0.2.3](https://github.com/constructive-io/blocks/compare/@constructive-io/blocks-ui@0.2.2...@constructive-io/blocks-ui@0.2.3) (2026-11-03)

**Note:** Version bump only for package @constructive-io/blocks-ui





## [0.2.2](https://github.com/constructive-io/blocks/compare/@constructive-io/blocks-ui@0.2.1...@constructive-io/blocks-ui@0.2.2) (2026-11-03)

**Note:** Version bump only for package @constructive-io/blocks-ui





## [0.2.1](https://github.com/constructive-io/blocks/compare/@constructive-io/blocks-ui@0.2.0...@constructive-io/blocks-ui@0.2.1) (2026-10-19)


### Bug Fixes

* **blocks-ui:** show option labels and keep pattern strings on one line ([cffa21b](https://github.com/constructive-io/blocks/commit/cffa21b007e66cc7be9147e0f1fd3b271b4e924a))





# 0.2.0 (2026-08-22)


### Bug Fixes

* **blocks-ui:** keep the datetime zone and never store NaN ([706814d](https://github.com/constructive-io/blocks/commit/706814d032d7c8be38f1c87cd645c6915d3ecd6a))


### Features

* **blocks-ui:** add the default widget registry and a live document demo ([6dacca3](https://github.com/constructive-io/blocks/commit/6dacca3841c25b3e1a016cb0590a5f6e2e8e9638))
