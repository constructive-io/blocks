# Change Log

All notable changes to this project will be documented in this file.
See [Conventional Commits](https://conventionalcommits.org) for commit guidelines.

## [0.14.1](https://github.com/constructive-io/blocks/compare/@constructive-io/data@0.14.0...@constructive-io/data@0.14.1) (2026-12-31)


### Bug Fixes

* **storage:** retry upload URL issuance while bucket reconciles ([#213](https://github.com/constructive-io/blocks/issues/213)) ([9a886fa](https://github.com/constructive-io/blocks/commit/9a886fab885973dc896aa3b505593d501b8ef202))





# [0.14.0](https://github.com/constructive-io/blocks/compare/@constructive-io/data@0.13.0...@constructive-io/data@0.14.0) (2026-12-30)


### Features

* **data,blocks-ui:** add shared Meta Containers layer ([#201](https://github.com/constructive-io/blocks/issues/201)) ([4457bb3](https://github.com/constructive-io/blocks/commit/4457bb3f69f6feb24a44e193b7d6ff7aa8627ff2))
* **markdown:** add Storage-backed storage:// images and adaptive srcset ([#202](https://github.com/constructive-io/blocks/issues/202)) ([3532fe0](https://github.com/constructive-io/blocks/commit/3532fe0c0b8b78b35f5d9e1c3cf34d7175b7618b))





# [0.13.0](https://github.com/constructive-io/blocks/compare/@constructive-io/data@0.12.0...@constructive-io/data@0.13.0) (2026-12-30)


### Features

* **blocks-ui,data,ui:** pull user profile relations and add batched UserProfileAvatar ([#191](https://github.com/constructive-io/blocks/issues/191)) ([b13fdd7](https://github.com/constructive-io/blocks/commit/b13fdd7b721a6f14a0be740b803376c2d1f7acc8))
* **blocks-ui,ui,data:** add opt-in Constructive adapters for UserPicker and AvatarUploadField ([#188](https://github.com/constructive-io/blocks/issues/188)) ([8b0de90](https://github.com/constructive-io/blocks/commit/8b0de904d00319d16c8b2cb0338b90de74793b47))
* **data,schema-builder:** add container binding harness and decouple schema-builder defaults ([#198](https://github.com/constructive-io/blocks/issues/198)) ([8883cbf](https://github.com/constructive-io/blocks/commit/8883cbf741ddcde9e502edbefce70918d66b3f73))





# [0.12.0](https://github.com/constructive-io/blocks/compare/@constructive-io/data@0.11.3...@constructive-io/data@0.12.0) (2026-12-27)


### Features

* unify storage transport, add bucket FilePicker, and add Sheets record-drawer host hook ([#131](https://github.com/constructive-io/blocks/issues/131)) ([076674f](https://github.com/constructive-io/blocks/commit/076674f9a155877efe1d4b0cc6ef58c01813b2f9))





## [0.11.3](https://github.com/constructive-io/blocks/compare/@constructive-io/data@0.11.2...@constructive-io/data@0.11.3) (2026-12-26)


### Bug Fixes

* **data:** accept _meta endpoints without MetaTable.scope in the capability-aware loader ([#120](https://github.com/constructive-io/blocks/issues/120)) ([7737f3f](https://github.com/constructive-io/blocks/commit/7737f3f85874038062f7417d74b15a8cf7c2d177))





## [0.11.2](https://github.com/constructive-io/blocks/compare/@constructive-io/data@0.11.1...@constructive-io/data@0.11.2) (2026-12-25)


### Features

* add data-page-context-* scanner, emitters, and preview docs ([#112](https://github.com/constructive-io/blocks/issues/112)) ([a958cc1](https://github.com/constructive-io/blocks/commit/a958cc1a6aa4a65915ca495bbf9f0587586b90d9))
* **data:** add canonical _meta loader and dynamic bulk/projection builders ([#117](https://github.com/constructive-io/blocks/issues/117)) ([97de24d](https://github.com/constructive-io/blocks/commit/97de24ddeca41409b028b0c6d22900771ca59292))
* **sheets:** bulk CSV import and uploads via @constructive-io/data builders ([#118](https://github.com/constructive-io/blocks/issues/118)) ([77816c2](https://github.com/constructive-io/blocks/commit/77816c2fdb7497cb982a919200edaaf0bcfac698))





## [0.11.1](https://github.com/constructive-io/blocks/compare/@constructive-io/data@0.11.0...@constructive-io/data@0.11.1) (2026-11-30)

**Note:** Version bump only for package @constructive-io/data





# [0.11.0](https://github.com/constructive-io/blocks/compare/@constructive-io/data@0.10.3...@constructive-io/data@0.11.0) (2026-11-30)


### Features

* **data:** resolve a file column's files table, bucket and owner in one place ([fb87606](https://github.com/constructive-io/blocks/commit/fb876064e11600c8ca667532ab44539f49b04977))





## [0.10.3](https://github.com/constructive-io/blocks/compare/@constructive-io/data@0.10.2...@constructive-io/data@0.10.3) (2026-11-23)

**Note:** Version bump only for package @constructive-io/data





## [0.10.2](https://github.com/constructive-io/blocks/compare/@constructive-io/data@0.10.1...@constructive-io/data@0.10.2) (2026-11-22)


### Bug Fixes

* **sheets:** upload a file column into the bucket _meta binds it to ([#73](https://github.com/constructive-io/blocks/issues/73)) ([07e4326](https://github.com/constructive-io/blocks/commit/07e4326dec61cf828612d60408d10df69e779f5c)), closes [constructive-io/constructive-planning#2565](https://github.com/constructive-io/constructive-planning/issues/2565)





## [0.10.1](https://github.com/constructive-io/blocks/compare/@constructive-io/data@0.10.0...@constructive-io/data@0.10.1) (2026-11-21)

**Note:** Version bump only for package @constructive-io/data





# [0.10.0](https://github.com/constructive-io/blocks/compare/@constructive-io/data@0.9.5...@constructive-io/data@0.10.0) (2026-11-16)


### Features

* **data:** build grid documents from one table model per table ([d7c92a7](https://github.com/constructive-io/blocks/commit/d7c92a7ba9b1ff377f1f33f23ea722728b59b1cf))
* **data:** model what Sheets needs to check values and explain read-only tables ([0c39c6e](https://github.com/constructive-io/blocks/commit/0c39c6e953962cca4e10c369b98539aad08d107e))
* **data:** tell system tables apart with the platform catalog ([6a702dc](https://github.com/constructive-io/blocks/commit/6a702dc58d171dba6972fab3b3fc4220d660d43f))





## [0.9.5](https://github.com/constructive-io/blocks/compare/@constructive-io/data@0.9.4...@constructive-io/data@0.9.5) (2026-11-05)

**Note:** Version bump only for package @constructive-io/data





## [0.9.4](https://github.com/constructive-io/blocks/compare/@constructive-io/data@0.9.3...@constructive-io/data@0.9.4) (2026-11-05)

**Note:** Version bump only for package @constructive-io/data





## [0.9.3](https://github.com/constructive-io/blocks/compare/@constructive-io/data@0.9.2...@constructive-io/data@0.9.3) (2026-11-03)

**Note:** Version bump only for package @constructive-io/data





## [0.9.2](https://github.com/constructive-io/blocks/compare/@constructive-io/data@0.9.1...@constructive-io/data@0.9.2) (2026-11-03)


### Bug Fixes

* **data:** don't treat write-restricted tables as schema drift ([1e82a72](https://github.com/constructive-io/blocks/commit/1e82a7256c6c26502f9c95fc39e3171bca80a334))
* **data:** use MetaschemaTableQuery, cover create input, document the rule ([95030eb](https://github.com/constructive-io/blocks/commit/95030ebf08f7bbb1bc685e6c5735dd87bb86a404))





## [0.9.1](https://github.com/constructive-io/blocks/compare/@constructive-io/data@0.9.0...@constructive-io/data@0.9.1) (2026-10-19)

**Note:** Version bump only for package @constructive-io/data





# [0.9.0](https://github.com/constructive-io/blocks/compare/@constructive-io/data@0.8.0...@constructive-io/data@0.9.0) (2026-08-22)

**Note:** Version bump only for package @constructive-io/data





# [0.8.0](https://github.com/constructive-io/blocks/compare/@constructive-io/data@0.7.1...@constructive-io/data@0.8.0) (2026-08-22)

**Note:** Version bump only for package @constructive-io/data





## [0.7.1](https://github.com/constructive-io/blocks/compare/@constructive-io/data@0.7.0...@constructive-io/data@0.7.1) (2026-08-21)

**Note:** Version bump only for package @constructive-io/data





# [0.7.0](https://github.com/constructive-io/blocks/compare/@constructive-io/data@0.6.1...@constructive-io/data@0.7.0) (2026-08-10)

**Note:** Version bump only for package @constructive-io/data





## [0.6.1](https://github.com/constructive-io/blocks/compare/@constructive-io/data@0.6.0...@constructive-io/data@0.6.1) (2026-08-10)


### Bug Fixes

* **policies:** bind the capability picker to the array parameters ([ce2eb4c](https://github.com/constructive-io/blocks/commit/ce2eb4c8bb4615f8588b800bfb51636467639f79))





# [0.6.0](https://github.com/constructive-io/blocks/compare/@constructive-io/data@0.5.0...@constructive-io/data@0.6.0) (2026-08-10)


### Features

* rename the permissions platform concept to capabilities ([aceda0b](https://github.com/constructive-io/blocks/commit/aceda0b03c5bc4ae2d25fc04b4592df68fd0b9b6))





# [0.5.0](https://github.com/constructive-io/blocks/compare/@constructive-io/data@0.3.0...@constructive-io/data@0.5.0) (2026-07-30)


### Features

* **registry:** add dashboard source blocks ([11483a0](https://github.com/constructive-io/blocks/commit/11483a0b5dafa501f6962186931ece2f4b02a416))





# 0.3.0 (2026-07-29)


### Bug Fixes

* **console-kit:** align metadata with live API ([5cee276](https://github.com/constructive-io/blocks/commit/5cee276d8f58b9d6bf0eff0810fc0eb3667ba63d))
* **console-kit:** pass live tenant compatibility ([90aab45](https://github.com/constructive-io/blocks/commit/90aab457890b61a81c1d5b934509dba1201b111c))


### Features

* **console-kit:** align blocks with feature packs ([5c676fb](https://github.com/constructive-io/blocks/commit/5c676fbfb5e8cd0a71841b553746d4ac61e6195c))
* **console-kit:** complete tenant integration surface ([792c732](https://github.com/constructive-io/blocks/commit/792c7323925640750bcb63538a121e0ec8892174))
* **data:** support generic row identities ([60d45b4](https://github.com/constructive-io/blocks/commit/60d45b4ee2156be92248f64607b2afbcc9756f2b))
* **packages:** add data and sheets runtimes ([2c7f1f8](https://github.com/constructive-io/blocks/commit/2c7f1f886f6f7e6578a0eee289be56d707c0da8c))
* **sheets:** support metadata-defined row identities ([2ddb969](https://github.com/constructive-io/blocks/commit/2ddb969a1d39f4a90e6faefb261936dae68f29fa))
