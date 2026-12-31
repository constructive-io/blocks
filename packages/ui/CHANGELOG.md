# Change Log

All notable changes to this project will be documented in this file.
See [Conventional Commits](https://conventionalcommits.org) for commit guidelines.

## [0.31.1](https://github.com/constructive-io/blocks/compare/@constructive-io/ui@0.31.0...@constructive-io/ui@0.31.1) (2026-12-31)


### Bug Fixes

* **storage:** retry upload URL issuance while bucket reconciles ([#213](https://github.com/constructive-io/blocks/issues/213)) ([9a886fa](https://github.com/constructive-io/blocks/commit/9a886fab885973dc896aa3b505593d501b8ef202))





# [0.31.0](https://github.com/constructive-io/blocks/compare/@constructive-io/ui@0.30.0...@constructive-io/ui@0.31.0) (2026-12-31)


### Features

* **ui:** show rendered image sizes in resource-kit ([#210](https://github.com/constructive-io/blocks/issues/210)) ([a3ae9e9](https://github.com/constructive-io/blocks/commit/a3ae9e9a804810474c7b96a1533295ef4639697e))





# [0.30.0](https://github.com/constructive-io/blocks/compare/@constructive-io/ui@0.29.0...@constructive-io/ui@0.30.0) (2026-12-30)


### Features

* **ui,blocks-schema:** expand ColorThemePickerField into full live Theme Picker ([#208](https://github.com/constructive-io/blocks/issues/208)) ([ba7d390](https://github.com/constructive-io/blocks/commit/ba7d3903d26d710ee157faafabaf8db75920edaf))





# [0.29.0](https://github.com/constructive-io/blocks/compare/@constructive-io/ui@0.28.0...@constructive-io/ui@0.29.0) (2026-12-30)


### Features

* **sheets:** drag-and-drop from FilePickerDrawer and OS into cells ([#207](https://github.com/constructive-io/blocks/issues/207)) ([6aac3f1](https://github.com/constructive-io/blocks/commit/6aac3f1b9915270e2a3d73cf038cd64ea48505dd))





# [0.28.0](https://github.com/constructive-io/blocks/compare/@constructive-io/ui@0.27.0...@constructive-io/ui@0.28.0) (2026-12-30)


### Features

* **markdown:** add Storage-backed storage:// images and adaptive srcset ([#202](https://github.com/constructive-io/blocks/issues/202)) ([3532fe0](https://github.com/constructive-io/blocks/commit/3532fe0c0b8b78b35f5d9e1c3cf34d7175b7618b))





# [0.27.0](https://github.com/constructive-io/blocks/compare/@constructive-io/ui@0.26.0...@constructive-io/ui@0.27.0) (2026-12-30)


### Bug Fixes

* **forms:** hide optional primary-key id fields on create and tune form control height and spacing ([#163](https://github.com/constructive-io/blocks/issues/163)) ([6fe99df](https://github.com/constructive-io/blocks/commit/6fe99df99ff81c5d0d7bd7dcd8ec37f827d00c81))
* **ui:** give the theme radius options room for their labels ([2afc1e5](https://github.com/constructive-io/blocks/commit/2afc1e506cb1c82f1d60af2234da78c4e91f6cfd))
* **ui:** import the color picker by file so the registry build resolves it ([b2638df](https://github.com/constructive-io/blocks/commit/b2638df79891475a514c1291145158f9c8e777ea))
* **ui:** monochrome integration switches, dark contrast, spacing, and input defaults ([#171](https://github.com/constructive-io/blocks/issues/171)) ([2145e27](https://github.com/constructive-io/blocks/commit/2145e27cda16c6401ee0c61d60c0e9fee738f091))
* **ui:** render disabled country and locale flags in grayscale ([#186](https://github.com/constructive-io/blocks/issues/186)) ([6b52c02](https://github.com/constructive-io/blocks/commit/6b52c02c7e5fae64beb35d29111af930e8262b98))


### Features

* add modular @constructive-io/country-flags and composite contact/address fields ([#174](https://github.com/constructive-io/blocks/issues/174)) ([1fdc8d2](https://github.com/constructive-io/blocks/commit/1fdc8d2a6903ebc2be6da8dd9a227552f106eee4))
* add node-type-registry relational pickers, cursor pagination, and meta-to-blocks mappings ([#181](https://github.com/constructive-io/blocks/issues/181)) ([35cab9c](https://github.com/constructive-io/blocks/commit/35cab9cece1fad4ab84c622c9987dedf8263c96d))
* add searchable relational, avatar, media, and autocomplete pickers and skip non-editable Postgres fields ([#172](https://github.com/constructive-io/blocks/issues/172)) ([a78a44e](https://github.com/constructive-io/blocks/commit/a78a44e32864042660a6a2cd1224a2d809add858))
* add TranslationsField and form-level LocaleSwitcher ([#180](https://github.com/constructive-io/blocks/issues/180)) ([b276d88](https://github.com/constructive-io/blocks/commit/b276d8895784f1645fed82ee8a91b889bf026f00))
* **blocks-ui,data,ui:** pull user profile relations and add batched UserProfileAvatar ([#191](https://github.com/constructive-io/blocks/issues/191)) ([b13fdd7](https://github.com/constructive-io/blocks/commit/b13fdd7b721a6f14a0be740b803376c2d1f7acc8))
* **blocks-ui,ui,data:** add opt-in Constructive adapters for UserPicker and AvatarUploadField ([#188](https://github.com/constructive-io/blocks/issues/188)) ([8b0de90](https://github.com/constructive-io/blocks/commit/8b0de904d00319d16c8b2cb0338b90de74793b47))
* **blocks,ui:** add multi-step FormWizard and FormStep nodes ([#176](https://github.com/constructive-io/blocks/issues/176)) ([56c4ab5](https://github.com/constructive-io/blocks/commit/56c4ab5b9a8ebdfee262d914cb5a88ebd764abed))
* **blocks:** add composable auth and security components and schema nodes ([#166](https://github.com/constructive-io/blocks/issues/166)) ([fce55dd](https://github.com/constructive-io/blocks/commit/fce55ddb09363cb0180285a744f8a5a1a7f8af67))
* **blocks:** auth and verification form nodes with a server gate contract ([#189](https://github.com/constructive-io/blocks/issues/189)) ([c74be2e](https://github.com/constructive-io/blocks/commit/c74be2e845921b4aa8b61d5f63cff274b4b51b2f))
* **forms-markdown,blocks-ui:** add opt-in TipTap markdown pack and fix core MarkdownEditor registry ([#175](https://github.com/constructive-io/blocks/issues/175)) ([0899aed](https://github.com/constructive-io/blocks/commit/0899aedd2c4d8d483ff780b9ba495f9995a63123))
* **forms:** add unified form field definitions across blocks-schema, ui, and blocks-ui ([#167](https://github.com/constructive-io/blocks/issues/167)) ([89c4a86](https://github.com/constructive-io/blocks/commit/89c4a868e7c2c081659136eaeeef2858d3039b49))
* **stack:** size CardStack cards for phones and tablets ([#160](https://github.com/constructive-io/blocks/issues/160)) ([a7670a3](https://github.com/constructive-io/blocks/commit/a7670a371f1d6aef64332c4d40e597d8917a08d6))
* **ui,blocks-schema,blocks-ui:** add opt-in UserPicker container and AvatarUploadField ([#185](https://github.com/constructive-io/blocks/issues/185)) ([c887458](https://github.com/constructive-io/blocks/commit/c887458f46584b40860d000496c98b677a615ecd))
* **ui,blocks:** add decorative form blocks, Matrix, Draw, Video, Audio fields and external upload links ([#184](https://github.com/constructive-io/blocks/issues/184)) ([95ddc6f](https://github.com/constructive-io/blocks/commit/95ddc6f6eb3ba196c862b3028a2aabb1dfc75434))
* **ui,blocks:** add essential text, payment card, textarea, number, choice, and delivery field variants ([#179](https://github.com/constructive-io/blocks/issues/179)) ([5e8c801](https://github.com/constructive-io/blocks/commit/5e8c80184c4d8716418a19eab21e3cb2e4f7813f))
* **ui,blocks:** add interactive color picker and color token fields ([#173](https://github.com/constructive-io/blocks/issues/173)) ([d5fff6a](https://github.com/constructive-io/blocks/commit/d5fff6a5fdaf15471e855a7fe6dc0358382e3f2d))
* **ui,blocks:** add logic and scheduling field components and widget nodes ([#169](https://github.com/constructive-io/blocks/issues/169)) ([2075a30](https://github.com/constructive-io/blocks/commit/2075a303ca3480d85f1ac98c2f0fb7b6fb103680))
* **ui,blocks:** add spatial input field components and schema widgets ([#168](https://github.com/constructive-io/blocks/issues/168)) ([0e574a9](https://github.com/constructive-io/blocks/commit/0e574a93d8c466020793bf7d8db403e922bf3fc6))
* **ui,blocks:** add TokenAmount, SwapPair, InlineSubmit, SliderInput fields and input appearances ([#182](https://github.com/constructive-io/blocks/issues/182)) ([1797e54](https://github.com/constructive-io/blocks/commit/1797e5454f2c31ed428f03be1c1a9bdf65302365))
* **ui,blocks:** bind one field to several columns, add terms, groups, repeater, and theme picker ([6a77437](https://github.com/constructive-io/blocks/commit/6a77437f26168c6e17038451401d2bee7e9e5a11))
* **ui:** add developer infrastructure field components and blocks-ui nodes ([#170](https://github.com/constructive-io/blocks/issues/170)) ([e157a8f](https://github.com/constructive-io/blocks/commit/e157a8ff8ee2c6638a5ebdaccb73875b6c20dee3))
* **ui:** back integration config cards with blocks-schema UI documents ([#165](https://github.com/constructive-io/blocks/issues/165)) ([356b5ab](https://github.com/constructive-io/blocks/commit/356b5ab9437171ad63baa2d3cb1f9d15fbf007f7)), closes [#163](https://github.com/constructive-io/blocks/issues/163)
* **ui:** emit Page Context pointers from storage, dashboard and forms ([#196](https://github.com/constructive-io/blocks/issues/196)) ([3866322](https://github.com/constructive-io/blocks/commit/386632215e9b3303be733ff64dd308af253bae32))
* **ui:** refine developer infrastructure fields and extract shared field primitives ([#177](https://github.com/constructive-io/blocks/issues/177)) ([93c5266](https://github.com/constructive-io/blocks/commit/93c52664519e5f886d9c4c218050bcb604f23897))
* **ui:** upgrade EnvVarsField and JsonSchemaField to clean table layout ([#183](https://github.com/constructive-io/blocks/issues/183)) ([a3a563e](https://github.com/constructive-io/blocks/commit/a3a563e1c0861f8646dd8e7d749bc70b481700eb))





# [0.26.0](https://github.com/constructive-io/blocks/compare/@constructive-io/ui@0.25.0...@constructive-io/ui@0.26.0) (2026-12-29)


### Bug Fixes

* **sheets,ui:** remove camcorder icon from document fields and use Film icon for Add video link ([#153](https://github.com/constructive-io/blocks/issues/153)) ([92b14e9](https://github.com/constructive-io/blocks/commit/92b14e9106ff173d07579f1b630e2584c616df73))


### Features

* **sheets,ui:** streamline stacked File Picker with FilePickerDrawer and bordered stack close buttons ([#156](https://github.com/constructive-io/blocks/issues/156)) ([121427a](https://github.com/constructive-io/blocks/commit/121427a92bc6b8bd209809ec94e823987e49b995))
* **ui:** add theme-aware veil to peeking CardStack cards ([#152](https://github.com/constructive-io/blocks/issues/152)) ([ed3367e](https://github.com/constructive-io/blocks/commit/ed3367e8bb189ad1ece08b9a485b61b5cb116296))
* **ui:** polish CardStack peek veil, back sliver, settings icons and close arrow ([#154](https://github.com/constructive-io/blocks/issues/154)) ([79cafac](https://github.com/constructive-io/blocks/commit/79cafacf785e9d4d5a1a80ebde9bd9956ea7a13f))





# [0.25.0](https://github.com/constructive-io/blocks/compare/@constructive-io/ui@0.24.0...@constructive-io/ui@0.25.0) (2026-12-29)


### Bug Fixes

* **ui:** clip grouped settings list corners and use service name as detail card title ([#147](https://github.com/constructive-io/blocks/issues/147)) ([07b2ac6](https://github.com/constructive-io/blocks/commit/07b2ac6f13f71a6e13f36da58c94a8c2b5a33bf7))


### Features

* **sheets,ui:** add Record media and File Picker variants, Add video link, and standardized card headers ([#144](https://github.com/constructive-io/blocks/issues/144)) ([0788f46](https://github.com/constructive-io/blocks/commit/0788f46b25c7e2e4a4bcab99e16b8c202e604f7a))
* **ui:** add GoogleFontsIntegrationCard with snippet parser and live previews ([#148](https://github.com/constructive-io/blocks/issues/148)) ([9e76e48](https://github.com/constructive-io/blocks/commit/9e76e487d093aa9b83374e2f74341f39b17f9dff))
* **ui:** add sleek minimal FilePickerDrawer storage component ([#145](https://github.com/constructive-io/blocks/issues/145)) ([5c739b5](https://github.com/constructive-io/blocks/commit/5c739b515ac7cb235558b20edee73b66636fe546))
* **ui:** redesign IntegrationConfigCard and show connected-only Integrations list ([#142](https://github.com/constructive-io/blocks/issues/142)) ([8016040](https://github.com/constructive-io/blocks/commit/80160400f82d44ea0e2ad3f7326146be34de05d8))
* **ui:** restore full Integrations catalog with My integrations button and monochrome buttons ([#143](https://github.com/constructive-io/blocks/issues/143)) ([63c280b](https://github.com/constructive-io/blocks/commit/63c280b1d3f9ff4c32f9d7eadac0b8339b698294))





# [0.24.0](https://github.com/constructive-io/blocks/compare/@constructive-io/ui@0.23.0...@constructive-io/ui@0.24.0) (2026-12-29)


### Bug Fixes

* **ui:** increase default and small button heights ([#136](https://github.com/constructive-io/blocks/issues/136)) ([8835a17](https://github.com/constructive-io/blocks/commit/8835a17e3542c5497318ea1e5070bea5ddd820d3))


### Features

* **sheets,ui:** add external link, media grid/inspector, and side-by-side peeking to File Picker ([#137](https://github.com/constructive-io/blocks/issues/137)) ([c017d48](https://github.com/constructive-io/blocks/commit/c017d4895918d7e62e0f444891f1abb88f3e57ee))
* **sheets,ui:** standardize 440px record cards, add drag-drop previews, and stack external link card ([#140](https://github.com/constructive-io/blocks/issues/140)) ([dbbb7dc](https://github.com/constructive-io/blocks/commit/dbbb7dc5524aea161cd1e6f0e6ea3a47566f7b44))
* **sheets:** add CardStack File Picker card and cell drag-drop ([#134](https://github.com/constructive-io/blocks/issues/134)) ([9bd4f40](https://github.com/constructive-io/blocks/commit/9bd4f4088124381ffd435c8092c3cc4cf5e5145f))
* **ui:** add side-by-side Options and Integrations CardStack components ([#138](https://github.com/constructive-io/blocks/issues/138)) ([8f2a321](https://github.com/constructive-io/blocks/commit/8f2a321ac0a19fa5412e515f290faa74130c904b))





# [0.23.0](https://github.com/constructive-io/blocks/compare/@constructive-io/ui@0.22.0...@constructive-io/ui@0.23.0) (2026-12-28)


### Features

* **sheets:** add stacked Map peek card for PostGIS and point fields ([#132](https://github.com/constructive-io/blocks/issues/132)) ([4867ec8](https://github.com/constructive-io/blocks/commit/4867ec8d6002e96db4fe50bcb6ff05ca1ba3eded))





# [0.22.0](https://github.com/constructive-io/blocks/compare/@constructive-io/ui@0.21.0...@constructive-io/ui@0.22.0) (2026-12-27)


### Features

* unify storage transport, add bucket FilePicker, and add Sheets record-drawer host hook ([#131](https://github.com/constructive-io/blocks/issues/131)) ([076674f](https://github.com/constructive-io/blocks/commit/076674f9a155877efe1d4b0cc6ef58c01813b2f9))





# [0.21.0](https://github.com/constructive-io/blocks/compare/@constructive-io/ui@0.20.0...@constructive-io/ui@0.21.0) (2026-12-27)


### Bug Fixes

* **ui:** preserve insertion caret after Backspace in InputOtp ([#129](https://github.com/constructive-io/blocks/issues/129)) ([2379cf9](https://github.com/constructive-io/blocks/commit/2379cf9151e9587a11657eb16f4147f337d48877))


### Features

* **ui:** export coding-agent and CSV import cards from @constructive-io/ui ([#128](https://github.com/constructive-io/blocks/issues/128)) ([d09f485](https://github.com/constructive-io/blocks/commit/d09f485f85bcea69381bd3d1b4cb3f3cdb656104))





# [0.20.0](https://github.com/constructive-io/blocks/compare/@constructive-io/ui@0.19.2...@constructive-io/ui@0.20.0) (2026-12-27)


### Features

* **coding-agent:** add diff viewer, inline tool confirm and CSV import cards ([#127](https://github.com/constructive-io/blocks/issues/127)) ([6533352](https://github.com/constructive-io/blocks/commit/6533352c0b627fc83b36bccea648c52e0339b2f1))





## [0.19.2](https://github.com/constructive-io/blocks/compare/@constructive-io/ui@0.19.1...@constructive-io/ui@0.19.2) (2026-12-26)

**Note:** Version bump only for package @constructive-io/ui





## [0.19.1](https://github.com/constructive-io/blocks/compare/@constructive-io/ui@0.19.0...@constructive-io/ui@0.19.1) (2026-12-25)


### Features

* add connected container entrypoints over @constructive-io/react ([#103](https://github.com/constructive-io/blocks/issues/103)) ([17e1d56](https://github.com/constructive-io/blocks/commit/17e1d5610b5b70fe3e41a4569efff0ab2ebb8dfe))
* **ai:** converge Desktop AI forks and categorize blocks AI preview ([#109](https://github.com/constructive-io/blocks/issues/109)) ([1c10bbc](https://github.com/constructive-io/blocks/commit/1c10bbc1270a9fc8f53e6b525f413f43545038fc))
* **ai:** move agent-status indicator to @constructive/ai with thread status mapper ([#108](https://github.com/constructive-io/blocks/issues/108)) ([ead7454](https://github.com/constructive-io/blocks/commit/ead745410c71b0a615a0f6bb582ce20714034dee))
* emit data-page-context in blocks-renderer and ui surfaces ([#113](https://github.com/constructive-io/blocks/issues/113)) ([6230759](https://github.com/constructive-io/blocks/commit/6230759a0d5722a47718ce5ed235a202c01f193e))
* **ui:** collapse large plain-text pastes into pasted.txt chips ([#104](https://github.com/constructive-io/blocks/issues/104)) ([c9a2192](https://github.com/constructive-io/blocks/commit/c9a21929e7087c15b482fc7a4b1ea30939c4f773))
* **ui:** upstream HoldToDeleteButton and decouple React Flow CSS ([#107](https://github.com/constructive-io/blocks/issues/107)) ([0a45c0b](https://github.com/constructive-io/blocks/commit/0a45c0b5dc4c05ca1d5411e22371983f625e692a))
* **ui:** upstream shared MfaCodeForm and add apps/blocks preview ([#110](https://github.com/constructive-io/blocks/issues/110)) ([57f422f](https://github.com/constructive-io/blocks/commit/57f422f019e20914b5d1877612d8d3d930a30574))





# [0.19.0](https://github.com/constructive-io/blocks/compare/@constructive-io/ui@0.18.0...@constructive-io/ui@0.19.0) (2026-12-23)


### Features

* **ui:** export billing, storage, and org-chart subpaths ([#99](https://github.com/constructive-io/blocks/issues/99)) ([381e6ab](https://github.com/constructive-io/blocks/commit/381e6ab693621d4a08c15399622e4568b03a92fd))
* **ui:** upstream shared Dashboard and Desktop UI/AI primitives ([#100](https://github.com/constructive-io/blocks/issues/100)) ([ea1442a](https://github.com/constructive-io/blocks/commit/ea1442af820b5e6617bf9523d3be42ee238e8ae3))





# [0.18.0](https://github.com/constructive-io/blocks/compare/@constructive-io/ui@0.17.2...@constructive-io/ui@0.18.0) (2026-12-23)


### Features

* **ui:** add SidebarMorph and CollapsiblePanel primitives on react-resizable-panels v4 ([#95](https://github.com/constructive-io/blocks/issues/95)) ([1853191](https://github.com/constructive-io/blocks/commit/1853191592201433996372eca673e52d22316ee5))





## [0.17.2](https://github.com/constructive-io/blocks/compare/@constructive-io/ui@0.17.1...@constructive-io/ui@0.17.2) (2026-12-06)


### Bug Fixes

* **ui:** allow org chart pinches from report footers ([#85](https://github.com/constructive-io/blocks/issues/85)) ([5b96f00](https://github.com/constructive-io/blocks/commit/5b96f0022e5280520244f4eec84625f83cfd58b9))





## [0.17.1](https://github.com/constructive-io/blocks/compare/@constructive-io/ui@0.17.0...@constructive-io/ui@0.17.1) (2026-12-06)


### Bug Fixes

* **ui:** org chart pinch and drop-through-panel gestures ([#84](https://github.com/constructive-io/blocks/issues/84)) ([ab5406f](https://github.com/constructive-io/blocks/commit/ab5406f2833f4f3faae48ee67e720824ad67b188))





# [0.17.0](https://github.com/constructive-io/blocks/compare/@constructive-io/ui@0.16.1...@constructive-io/ui@0.17.0) (2026-12-05)


### Features

* **ui:** let SignUpPanel start with an email address ([3e267e5](https://github.com/constructive-io/blocks/commit/3e267e5185b7525f813ecf31b9583c131d5b2a99))





## [0.16.1](https://github.com/constructive-io/blocks/compare/@constructive-io/ui@0.16.0...@constructive-io/ui@0.16.1) (2026-11-30)

**Note:** Version bump only for package @constructive-io/ui





# [0.16.0](https://github.com/constructive-io/blocks/compare/@constructive-io/ui@0.15.2...@constructive-io/ui@0.16.0) (2026-11-30)


### Features

* **resource-kit:** image and file fields with host-injected upload ([#76](https://github.com/constructive-io/blocks/issues/76)) ([074a068](https://github.com/constructive-io/blocks/commit/074a0686b8117d1f398a8aae69f47d999c60b5e2))
* **ui:** a resource-kit upload control, a digits format and readable list rows ([ac8f80d](https://github.com/constructive-io/blocks/commit/ac8f80dba0779632739fe3c8f8c1103fb80bf800))





## [0.15.2](https://github.com/constructive-io/blocks/compare/@constructive-io/ui@0.15.1...@constructive-io/ui@0.15.2) (2026-11-23)

**Note:** Version bump only for package @constructive-io/ui





## [0.15.1](https://github.com/constructive-io/blocks/compare/@constructive-io/ui@0.15.0...@constructive-io/ui@0.15.1) (2026-11-21)

**Note:** Version bump only for package @constructive-io/ui





# [0.15.0](https://github.com/constructive-io/blocks/compare/@constructive-io/ui@0.14.2...@constructive-io/ui@0.15.0) (2026-11-16)


### Bug Fixes

* **auth-pages:** confirm an email with the sign-up password ([253aedd](https://github.com/constructive-io/blocks/commit/253aedd5557bf0d34b2195b62db30b31246426bb))
* **input-group:** keep an addon's icon inside its clip ([70377ba](https://github.com/constructive-io/blocks/commit/70377baac7c2747e7b71931eeb681faef17f06f8))
* **registry:** preserve tooltip trigger elements in Base UI installs ([59094b6](https://github.com/constructive-io/blocks/commit/59094b625de856527aa071f1f840d7415c35dc6b))
* **storage-browser:** leave the file total out when a bucket's count is unknown ([bca2e7a](https://github.com/constructive-io/blocks/commit/bca2e7af415b7dc432732f8ad85d94d977c2ae3b))


### Features

* **resource-kit:** honor write capabilities and create date defaults ([5e49160](https://github.com/constructive-io/blocks/commit/5e49160fc0b171387e0040151788480b41a5d64e))
* **resource-kit:** let a record page carry sections below its related lists ([be117f5](https://github.com/constructive-io/blocks/commit/be117f515e1f1cdfd399c6b01b980868e4e256fb))
* **resource-kit:** start a create form on a field's value default ([3ce30b3](https://github.com/constructive-io/blocks/commit/3ce30b35810e4116866d4398dd4f5bbfd0a29e5f))
* **ui:** instant list highlights, 5px menu items and a scale-only button press ([0982ff4](https://github.com/constructive-io/blocks/commit/0982ff4552dc17ff8df317b676466ebd1379a292))





## [0.14.2](https://github.com/constructive-io/blocks/compare/@constructive-io/ui@0.14.1...@constructive-io/ui@0.14.2) (2026-11-05)

**Note:** Version bump only for package @constructive-io/ui





## [0.14.1](https://github.com/constructive-io/blocks/compare/@constructive-io/ui@0.14.0...@constructive-io/ui@0.14.1) (2026-11-03)

**Note:** Version bump only for package @constructive-io/ui





# [0.14.0](https://github.com/constructive-io/blocks/compare/@constructive-io/ui@0.13.0...@constructive-io/ui@0.14.0) (2026-11-03)


### Bug Fixes

* **ui:** keep tone badge corners clean ([9bbd55c](https://github.com/constructive-io/blocks/commit/9bbd55c38d23884f8d77b94fc873aefd5e304d95))
* **ui:** let a view frame scroll inside a column layout ([3c3bab0](https://github.com/constructive-io/blocks/commit/3c3bab0672957d00eff7a8a7796e4a5dc18b1c2e))


### Features

* **agents-builder:** rail and ring status indicators ([d37eff6](https://github.com/constructive-io/blocks/commit/d37eff6ddd08863cb192413536fffd7d50bbf08c))
* **agents-builder:** simulate every agent, add status tags and projects ([9e70347](https://github.com/constructive-io/blocks/commit/9e7034735f8026d0d959e2ae180a3773238c1f6f))
* **ai:** page AskCard questions, add card eyebrows, and rail the tool trace ([408d630](https://github.com/constructive-io/blocks/commit/408d63013b6deff3a179d497992baaa6443fef69))
* **coding-agent:** add the coding agent workspace template ([8b0d727](https://github.com/constructive-io/blocks/commit/8b0d727446cb69324f3522659520a67f11f67e5b))
* **registry:** register the app kits and document blocks for wiring from the registry alone ([fe74762](https://github.com/constructive-io/blocks/commit/fe74762efa9a12eb86aeb5e42236701af9b28939))
* **ui:** add resource-kit, auth-pages and dashboard-tiles ([9bdc20b](https://github.com/constructive-io/blocks/commit/9bdc20b9a5fec6d439c8d17f6f13347862027b82))
* **ui:** compact model selector and shared kit helpers ([95ef062](https://github.com/constructive-io/blocks/commit/95ef0620381c4ff5b9db3cdc7c2a987aa8fd7ec2))





# [0.13.0](https://github.com/constructive-io/blocks/compare/@constructive-io/ui@0.12.0...@constructive-io/ui@0.13.0) (2026-10-19)


### Bug Fixes

* **data-rooms:** put the access map picker beside its prompt ([6e9d3d8](https://github.com/constructive-io/blocks/commit/6e9d3d8b47185b8a94adac1913f6f0444723d5bc))
* **storybook:** honor fullscreen layout and the theme background ([6b617dd](https://github.com/constructive-io/blocks/commit/6b617dd0e90527d766fec97997b2dca0b6adb256))
* **ui,blocks:** spacing and alignment pass across every preview card ([d479ddc](https://github.com/constructive-io/blocks/commit/d479ddce5d55ed85171c362037b76c577d8c0b00))
* **ui:** address react audit findings in inputs components ([cb04efa](https://github.com/constructive-io/blocks/commit/cb04efa1cd965403fb49d47482bac327957b19d4))
* **ui:** address react audit findings in kit components ([d477736](https://github.com/constructive-io/blocks/commit/d4777362bbb57b2796066411ebfeba1f69bdd4c5))
* **ui:** address react audit findings in overlay and data components ([fedf9dc](https://github.com/constructive-io/blocks/commit/fedf9dca2da89f42fcfa42a75148a24b85f1284f))
* **ui:** address react audit findings in primitive components ([cdab56f](https://github.com/constructive-io/blocks/commit/cdab56f6c6a1b32187cd793b26798962412c564d))
* **ui:** align FieldRow controls with the first label line ([d0fdf92](https://github.com/constructive-io/blocks/commit/d0fdf929cf957d5cb6b65fc9d264beecc5f7fcfd))
* **ui:** centre collapsed rail rows and drop empty section headers ([01bfbb8](https://github.com/constructive-io/blocks/commit/01bfbb84fd08f78881d4cff684bda1f7933f084e))
* **ui:** follow the Switch box change in kit tables and keep room tabs on one row ([92a9993](https://github.com/constructive-io/blocks/commit/92a9993415d98ac00ddb51d89e6342ba9e2ff9ef))
* **ui:** harden composite kit components against worst-case data ([bde972d](https://github.com/constructive-io/blocks/commit/bde972d5f9353d3b9978400a417122d3a85d2a34))
* **ui:** harden inputs components against worst-case data ([c305f4b](https://github.com/constructive-io/blocks/commit/c305f4b26367c30080f6b4a125e120038918e762))
* **ui:** harden overlays, layout and data components against worst-case data ([49f8512](https://github.com/constructive-io/blocks/commit/49f85125080cf85149c429d5cbbe2a4dee360c32))
* **ui:** harden primitive components against worst-case data ([f0af8ef](https://github.com/constructive-io/blocks/commit/f0af8ef364977265881479ce25cdb3c5dc915f7f))
* **ui:** keep card edges and focus rings clear of overflow clipping ([8364813](https://github.com/constructive-io/blocks/commit/8364813e712b65e8c2c2358ab8642e06253739c5))
* **ui:** keep the picked Select label when items unmount in the same commit ([1be2ed3](https://github.com/constructive-io/blocks/commit/1be2ed3caaab59482224cc8c3fee013bc08479ee))
* **ui:** keep toast details in the host tree and restore focus ([826560d](https://github.com/constructive-io/blocks/commit/826560d24f330e20dc4d61f325d61569527ff958))
* **ui:** keep truncated storage names whole for assistive tech ([20ee426](https://github.com/constructive-io/blocks/commit/20ee426983781c5ced61ac666786677c5c27765f))
* **ui:** let nested overlays handle Escape before card dismissal ([f90acc2](https://github.com/constructive-io/blocks/commit/f90acc218679e9cc2c813db4ee86eac4c142fc58))
* **ui:** make the text shimmer visible in light mode ([f3c4027](https://github.com/constructive-io/blocks/commit/f3c4027e903ab8597df84a987ee95bfb11f0a69f))
* **ui:** match Badge's text-run rule in input-group, toggle and toggle-group ([655a0f0](https://github.com/constructive-io/blocks/commit/655a0f04bfb425a5aa96d62a0d9ab783ffe5ef17))
* **ui:** spring the org chart's folds and stop drags sticking to the cursor ([0ff6b49](https://github.com/constructive-io/blocks/commit/0ff6b495642f2a6ea4fc5bbcb11df03f21c50d75))
* **ui:** square only the shared edges of a button group and draw its divider over the fill ([b7386c8](https://github.com/constructive-io/blocks/commit/b7386c8a2ef55c470f3fd4e77dcf47f839a59a9d))
* **ui:** wrap the inbox working line, schedule history row and diff table added row ([b914aa4](https://github.com/constructive-io/blocks/commit/b914aa4124d6c62e7dfa4651794727756c383e14))


### Features

* **ui:** add agent workspace primitives and model selector to the AI kit ([db6d3b5](https://github.com/constructive-io/blocks/commit/db6d3b5936416c0c86f6c3413075fd291a542eff))
* **ui:** add Data Rooms template ([db8350b](https://github.com/constructive-io/blocks/commit/db8350b6d0c929dda68bbf293c6a5d440d17423a))
* **ui:** add input-otp and phone-input primitives ([a791640](https://github.com/constructive-io/blocks/commit/a791640308bcbaf8aec0504a16e3775dce9e1ad9))
* **ui:** add table group rows with matching tinted bands ([7a953c2](https://github.com/constructive-io/blocks/commit/7a953c2299c00f81f33a612df11d0a35d51ade98))
* **ui:** add the agents-builder registry template ([4d7db42](https://github.com/constructive-io/blocks/commit/4d7db420436fa0e25c9ae9ac5202699fd83f2add))
* **ui:** add the billing kit and billing account and console templates ([dd92e3c](https://github.com/constructive-io/blocks/commit/dd92e3c8f2c1fb165445318870fa94bdc4335391))
* **ui:** add tinted header bands to dialogs and sheets ([958f405](https://github.com/constructive-io/blocks/commit/958f4052a515ec2af3479777a2f50d031dad2ddd))
* **ui:** align the accent with the Constructive brand blue and add a link token ([02fc482](https://github.com/constructive-io/blocks/commit/02fc482e81b608f0c61f2ad16d88af786750d079)), closes [#00A2](https://github.com/constructive-io/blocks/issues/00A2)
* **ui:** generalize billing provider descriptors and payment method display ([c0d2387](https://github.com/constructive-io/blocks/commit/c0d2387af977f45f90a673dd8bcde1885031453b))
* **ui:** lighten light-theme hairlines to read thinner ([924eddb](https://github.com/constructive-io/blocks/commit/924eddbec9115f413e348e4ce353316f61b7cd4a))
* **ui:** open model details as a side card in the model selector ([19eb0d6](https://github.com/constructive-io/blocks/commit/19eb0d6b9332fc7522fefd91cd03988dafcef46a))
* **ui:** rebuild InputOtp on a single input with slot motion ([a1927e0](https://github.com/constructive-io/blocks/commit/a1927e0a6b76133be957d743d115d03bd3149e64))
* **ui:** rebuild the org chart on the workspace canvas ([f9da315](https://github.com/constructive-io/blocks/commit/f9da31518c3b675e5181892d1f667e9310128953))
* **ui:** rebuild the storage browser on the workspace shell ([bea14fc](https://github.com/constructive-io/blocks/commit/bea14fc19440a067a2855d6f9ad8933461686a4b))
* **ui:** refined neutral + blue design system, motion tiers, and new primitives ([a4b4c50](https://github.com/constructive-io/blocks/commit/a4b4c50812312e30c234a95f38b87ce4b78d60ca))
* **ui:** sharpen the light theme's surface tiers and hairlines ([5b20adf](https://github.com/constructive-io/blocks/commit/5b20adfd049e35fb485c8caf6b242401336f8ee6))
* **ui:** strengthen status badge tints in light mode ([dafbc82](https://github.com/constructive-io/blocks/commit/dafbc8285b61a942ff27c4e453accc210c6f12e7))
* **workspace-kit:** add a framed shell mode ([a93aafa](https://github.com/constructive-io/blocks/commit/a93aafa41bd4bb25158487c40c77d6557d26bfd3))





# [0.12.0](https://github.com/constructive-io/blocks/compare/@constructive-io/ui@0.11.0...@constructive-io/ui@0.12.0) (2026-08-22)

**Note:** Version bump only for package @constructive-io/ui





# [0.11.0](https://github.com/constructive-io/blocks/compare/@constructive-io/ui@0.10.1...@constructive-io/ui@0.11.0) (2026-08-22)

**Note:** Version bump only for package @constructive-io/ui





## [0.10.1](https://github.com/constructive-io/blocks/compare/@constructive-io/ui@0.10.0...@constructive-io/ui@0.10.1) (2026-08-21)


### Bug Fixes

* **registry:** pin sugar-high v1 for AI installs ([b9d0014](https://github.com/constructive-io/blocks/commit/b9d0014c2f5b95bf00997ad73c92f372f392d051))
* **ui:** restore elevation shadow tokens ([ff2744a](https://github.com/constructive-io/blocks/commit/ff2744a8f4ce781c564cd61d14948f51ef006465))
* **ui:** restore stack enter and exit transitions ([1d45d5c](https://github.com/constructive-io/blocks/commit/1d45d5c0ddec879c2e60bb17a00cd30acc31570c))





# [0.10.0](https://github.com/constructive-io/blocks/compare/@constructive-io/ui@0.9.0...@constructive-io/ui@0.10.0) (2026-08-10)

**Note:** Version bump only for package @constructive-io/ui





# [0.9.0](https://github.com/constructive-io/blocks/compare/@constructive-io/ui@0.8.0...@constructive-io/ui@0.9.0) (2026-08-10)


### Bug Fixes

* harden AI registry delivery pipeline ([fae324d](https://github.com/constructive-io/blocks/commit/fae324d06a759759e052713f7690be2a6cab2f6a))
* **ui:** align Steps markers with flex-column timeline rail ([12fe307](https://github.com/constructive-io/blocks/commit/12fe307bb0df00d99f606ccbc5b2052d95f87ced))
* **ui:** center Steps timeline icons on the connector rail ([bca3eab](https://github.com/constructive-io/blocks/commit/bca3eab804896f9c6f3a3d99704c5fb5e7a3963f))
* **ui:** crisp Steps rail with calc(50% - 0.5px) connector ([35eb8da](https://github.com/constructive-io/blocks/commit/35eb8da207db6061d332035a1d53923bba059bd1))
* **ui:** pixel-snap Steps timeline axis without transforms ([9ae6561](https://github.com/constructive-io/blocks/commit/9ae6561d7f1de5dd32fd4c3e95324d08094a2e4c))
* **ui:** polish AI docs overview, ContextRing, and stream settle ([be34b31](https://github.com/constructive-io/blocks/commit/be34b3162663be5fe769d6ba9ee3fb2ae8699041))
* **ui:** polish ScrollButton and consolidate chat docs layout ([66b02b5](https://github.com/constructive-io/blocks/commit/66b02b5bf9be6606cfb5059c6dbc13a462938060))
* **ui:** polish Steps timeline and expand docs edge-case demos ([8118417](https://github.com/constructive-io/blocks/commit/8118417443588ae274684cad19ff6a32057278dd))
* **ui:** run Steps connector through marker centers ([c1d3583](https://github.com/constructive-io/blocks/commit/c1d3583b16c7e10e0b50c5e6ef654fe7ecac2e58))
* **ui:** use solid disk markers on Steps timeline rail ([290c1f2](https://github.com/constructive-io/blocks/commit/290c1f29ed0d6f2fbc55be619d3b62cc3322fee0))


### Features

* **ai:** DiffTable, ai-kit registry, and docs showcase ([40810eb](https://github.com/constructive-io/blocks/commit/40810ebb6185eaec767290b0bcc35a4860cf53b4))
* **ui:** add Phase 0 AI/agentic chat primitives ([705b77b](https://github.com/constructive-io/blocks/commit/705b77b634f7408a1aefaf4c739034a01e2ed03a))
* **ui:** add sugar-high CodeBlock highlighting, header, and collapse ([a205d95](https://github.com/constructive-io/blocks/commit/a205d95b709ec44de085c1f7bee7c42f978fa879))
* **ui:** complete AI kit phases 1–2 with visual polish ([e87e4a7](https://github.com/constructive-io/blocks/commit/e87e4a7967eb64e1a59b6f30df13d18c63660387))





# [0.8.0](https://github.com/constructive-io/blocks/compare/@constructive-io/ui@0.6.1...@constructive-io/ui@0.8.0) (2026-07-30)


### Features

* **blocks:** polish application docs and previews ([a00d896](https://github.com/constructive-io/blocks/commit/a00d89629894f89c2063da9632836b992949197c))
* **registry:** add dashboard source blocks ([11483a0](https://github.com/constructive-io/blocks/commit/11483a0b5dafa501f6962186931ece2f4b02a416))





## [0.6.1](https://github.com/constructive-io/blocks/compare/@constructive-io/ui@0.6.0...@constructive-io/ui@0.6.1) (2026-07-29)


### Bug Fixes

* **packages:** migrate builds to tsdown ([844c578](https://github.com/constructive-io/blocks/commit/844c5786e0892146805b41638e646307d377661f))





# 0.6.0 (2026-07-29)


### Bug Fixes

* **console-kit:** close adversarial integration gaps ([0bd49cf](https://github.com/constructive-io/blocks/commit/0bd49cfe864e6418730437a49d7e49decbc30310))
* **registry:** preserve complete generated theme ([82aaf7c](https://github.com/constructive-io/blocks/commit/82aaf7c19cb440bf2e138c921b1ce867f2616216))
* remove UI banner build race ([1f9bdbc](https://github.com/constructive-io/blocks/commit/1f9bdbc012fa563a3544cc972692ef2c195c90a5))
* **ui:** animate select exit states ([f67522f](https://github.com/constructive-io/blocks/commit/f67522fc71ed3beffb15de9adcf7f92767655c0b))
* **ui:** harden overlay composition and portals ([29b604c](https://github.com/constructive-io/blocks/commit/29b604cd7d1da17558aa9f0d92185166007d3675))
* **ui:** honor boolean aria-invalid state ([d0b0e02](https://github.com/constructive-io/blocks/commit/d0b0e027e37e996b06c41dcefa1a0dcd7ed7331d))
* **ui:** repair Pagination item layout and responsiveness ([cd03953](https://github.com/constructive-io/blocks/commit/cd0395351e8a0a92cb1286374eebc9bd5206850f))


### Features

* **console-kit:** align blocks with feature packs ([5c676fb](https://github.com/constructive-io/blocks/commit/5c676fbfb5e8cd0a71841b553746d4ac61e6195c))
* migrate blocks registry into standalone repository ([2f8fa14](https://github.com/constructive-io/blocks/commit/2f8fa14b4188d74a4a8cd394ad693de7900bda61))
* polish blocks UI and motion ([74560e0](https://github.com/constructive-io/blocks/commit/74560e0ee69f82c8a9e5e11db1310d2aa1d445f7))
* **ui:** add application shell blocks ([bc7144b](https://github.com/constructive-io/blocks/commit/bc7144b9c6eadbf4242c69963cc15482e2e2a9ff))
* **ui:** polish Alert layout and semantic variants ([eefa784](https://github.com/constructive-io/blocks/commit/eefa78492db0859f410671bda2e5378477b31032))
* **ui:** polish application shell and grid controls ([29213d1](https://github.com/constructive-io/blocks/commit/29213d11d00d9ebb5b944b0c8f3840398dc40179))
* **ui:** polish Table layout, scroll container, and demo ([7ceba6d](https://github.com/constructive-io/blocks/commit/7ceba6d5e165b04e208d4bffe8712421f9e4319d))
* **ui:** soft slow shimmer for Skeleton ([e22ab92](https://github.com/constructive-io/blocks/commit/e22ab925b9502e31da03e83e231429e0041a1215))
* **ui:** support manager-style app shell layouts ([6a45fcb](https://github.com/constructive-io/blocks/commit/6a45fcb01d9f79d2bed630cf4fa1bfa253ddc897))
* **ui:** unify theme and package distribution ([a3ad2a7](https://github.com/constructive-io/blocks/commit/a3ad2a7b3995000691b61532805eb24406689551))





## [0.4.2](https://github.com/constructive-io/blocks/releases/tag/%40constructive-io%2Fui%400.4.2) (2026-07-14)

### Changes

- Move the canonical UI package and shadcn registry source to the public Blocks repository.
- Publish CommonJS entry points for component subpaths and make Tailwind source scanning package-relative.
- Make the root-barrel and Tailwind runtime peer contracts explicit and accept current Lucide 0.x releases.

## [0.4.1](https://github.com/constructive-io/dashboard/compare/@constructive-io/ui@0.4.0...@constructive-io/ui@0.4.1) (2026-07-02)

**Note:** Version bump only for package @constructive-io/ui





# [0.4.0](https://github.com/constructive-io/dashboard/compare/@constructive-io/ui@0.3.1...@constructive-io/ui@0.4.0) (2026-07-02)


### Features

* **storage:** full-page Storage route, retire stack-card ([d260a60](https://github.com/constructive-io/dashboard/commit/d260a600b891cc59b3dab484c43bad6d7de38400))
* **ui:** stateless Storage UI kit ([85b02af](https://github.com/constructive-io/dashboard/commit/85b02afcdac4065122b43b65e62533fa06eb6307))





## [0.3.1](https://github.com/constructive-io/dashboard/compare/@constructive-io/ui@0.3.0...@constructive-io/ui@0.3.1) (2026-06-26)


### Bug Fixes

* improve error toast ([b900358](https://github.com/constructive-io/dashboard/commit/b900358d8e69039a25620a665890d65a820edd4f))





# [0.3.0](https://github.com/constructive-io/dashboard/compare/@constructive-io/ui@0.2.0...@constructive-io/ui@0.3.0) (2026-04-10)


### Bug Fixes

* dist shadcn registry ([#207](https://github.com/constructive-io/dashboard/issues/207)) ([abcdd3e](https://github.com/constructive-io/dashboard/commit/abcdd3e4f31cb0c4c99a5bd8c8d16486bc21aa99))
* scope combobox start addon opacity to svg only ([d66e7b0](https://github.com/constructive-io/dashboard/commit/d66e7b0e5acc23539c5272866a9d99c12e0ff6f9))
* use text-destructive for dropdown destructive variant ([60b12b5](https://github.com/constructive-io/dashboard/commit/60b12b59931c6453fcbc2be7305f60655825f8cf))


### Features

* **ui:** add controlled/uncontrolled mode to org-chart ([d680974](https://github.com/constructive-io/dashboard/commit/d680974038405b023866b23aee39b68acb6de625))
* **ui:** add org-chart component to ui package ([5e45cc3](https://github.com/constructive-io/dashboard/commit/5e45cc3cd4c8b7a8266f122712c1085ffc8dfdf8))





# [0.2.0](https://github.com/constructive-io/dashboard/compare/@constructive-io/ui@0.1.1...@constructive-io/ui@0.2.0) (2026-03-06)


### Bug Fixes

* revert responsive diagram to scale-down only ([f80aaa4](https://github.com/constructive-io/dashboard/commit/f80aaa4e2086376e8a775b6d70d51e6286d65c04))


### Features

* add command-palette package with background tasks ([9280459](https://github.com/constructive-io/dashboard/commit/92804593ef37ae2d7aab0969cd9b711d59bb17b6))
* improve responsive diagram component ([98c8f29](https://github.com/constructive-io/dashboard/commit/98c8f29d6a26ee58ce01db83acb9457459c395fd))
* shadcn registry ([#145](https://github.com/constructive-io/dashboard/issues/145)) ([8b4a5d4](https://github.com/constructive-io/dashboard/commit/8b4a5d4f6638f3f0fdde95ccef0723af48d14e9c))
* **stack:** add dismissable card support, lock during db creation ([#173](https://github.com/constructive-io/dashboard/issues/173)) ([5f74e18](https://github.com/constructive-io/dashboard/commit/5f74e1875cbd19e10bbda80694ad0f3faf10e47c))





## 0.1.1 (2026-01-22)


### Bug Fixes

* backend schema migration ([#102](https://github.com/hyperweb-io/launchql-client/issues/102)) ([18149ae](https://github.com/hyperweb-io/launchql-client/commit/18149aec92a3715bc0394e4ec4bd9caa3f59e31d))
* bugs with zindex and overlay system ([#99](https://github.com/hyperweb-io/launchql-client/issues/99)) ([d38b193](https://github.com/hyperweb-io/launchql-client/commit/d38b193c5db4858460ac96d233d4c4f4dd46094f))
* conflicts ([fcb0cf3](https://github.com/hyperweb-io/launchql-client/commit/fcb0cf3ad32624378627e392e00e208e26bf37b8))
* spacing issue policy form ([#100](https://github.com/hyperweb-io/launchql-client/issues/100)) ([72a917c](https://github.com/hyperweb-io/launchql-client/commit/72a917caa6effdd05dcd0582980638aaac61dec1))
* **ui:** multi-select item selection, select positioning, checkbox-group data-slot ([1615bce](https://github.com/hyperweb-io/launchql-client/commit/1615bce5dd6e289d38bc85da09a9b6769d47caeb))


### Features

* add description support to stack card headers with size variants ([ff2613b](https://github.com/hyperweb-io/launchql-client/commit/ff2613b619127825165ce4a6a7851914352c1dac))
* add graphiql explorer ([#84](https://github.com/hyperweb-io/launchql-client/issues/84)) ([adfc92c](https://github.com/hyperweb-io/launchql-client/commit/adfc92c740b694404e6fcdcccddfa4f392e3995d))
* add onClose callback to CardSpec for unsaved changes detection ([f232b42](https://github.com/hyperweb-io/launchql-client/commit/f232b42a03299dca5f392f847ccd712f14681a72))
* Core dashboard features ([#1](https://github.com/hyperweb-io/launchql-client/issues/1)) ([82959b7](https://github.com/hyperweb-io/launchql-client/commit/82959b786a679fde0e573140a25cceeccd73fcac))
* initial commit ([d644924](https://github.com/hyperweb-io/launchql-client/commit/d6449248363297ca109d0d82032cf6238a17eb47))
* **ui:** add per-card backdrop prop to Stack ([#109](https://github.com/hyperweb-io/launchql-client/issues/109)) ([064f536](https://github.com/hyperweb-io/launchql-client/commit/064f536173ef6fda14b4936c363bb77ffe87b9d1))
* **ui:** add README and test app for npm package verification ([ced76d1](https://github.com/hyperweb-io/launchql-client/commit/ced76d19071bc394c9c2cf4d89b75437518be8d7))
