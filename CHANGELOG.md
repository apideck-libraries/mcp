# Changelog

## [1.2.0](https://github.com/apideck-libraries/mcp/compare/v1.1.0...v1.2.0) (2026-12-23)


### Features

* **spec:** regenerate tools from OpenAPI 50742277425 ([#284](https://github.com/apideck-libraries/mcp/issues/284)) ([d335199](https://github.com/apideck-libraries/mcp/commit/d335199d2a180245b51529fc7906b4471b496f56))


### Bug Fixes

* **code-tools:** close node:vm sandbox escape in apideck_run ([#286](https://github.com/apideck-libraries/mcp/issues/286)) ([f46722f](https://github.com/apideck-libraries/mcp/commit/f46722f8b9aad29cc4515f7cb25263db7153ec86))

## [1.1.0](https://github.com/apideck-libraries/mcp/compare/v1.0.0...v1.1.0) (2026-12-19)


### Features

* **workflows:** plan and provision chart-of-accounts mappings ([#277](https://github.com/apideck-libraries/mcp/issues/277)) ([9d4994d](https://github.com/apideck-libraries/mcp/commit/9d4994d2a09cbb7aab7464532bf15fb9af00a950))


### Bug Fixes

* **workflows:** declare the tools the chart-of-accounts workflows call ([#281](https://github.com/apideck-libraries/mcp/issues/281)) ([8266374](https://github.com/apideck-libraries/mcp/commit/82663747c16fa1ac4a23cec6b70747525e1f561f))

## [1.0.0](https://github.com/apideck-libraries/mcp/compare/v0.35.0...v1.0.0) (2026-12-17)


### ⚠ BREAKING CHANGES

* lock identity and hide delete tools by default for Vault session tokens ([#268](https://github.com/apideck-libraries/mcp/issues/268))

### Features

* detect the connector from the consumer's connections when no service_id is set ([#267](https://github.com/apideck-libraries/mcp/issues/267)) ([c3c1e10](https://github.com/apideck-libraries/mcp/commit/c3c1e108f29cd81dbfddfd8e281975a8e3c891bb))
* lock identity and hide delete tools by default for Vault session tokens ([#268](https://github.com/apideck-libraries/mcp/issues/268)) ([9aa5c32](https://github.com/apideck-libraries/mcp/commit/9aa5c32a91cf240cda513594bec1ceef8fe6ccc9))
* scopes per domain and resource (e.g. accounting.invoices:read) ([#269](https://github.com/apideck-libraries/mcp/issues/269)) ([16453f0](https://github.com/apideck-libraries/mcp/commit/16453f0eee4a074f4cc744f190d0f705fc1bfa53))


### Bug Fixes

* **workflows:** call the tools that exist, with flat bodies and the service id ([#274](https://github.com/apideck-libraries/mcp/issues/274)) ([8e25fba](https://github.com/apideck-libraries/mcp/commit/8e25fba632cb8b9b7ff24147326135f3cc3f37ba))
* **workflows:** honour service_id and send a valid HRIS employee body ([#276](https://github.com/apideck-libraries/mcp/issues/276)) ([320079d](https://github.com/apideck-libraries/mcp/commit/320079db7ab699521dba4f0e22bbc42f168c7d29))

## [0.35.0](https://github.com/apideck-libraries/mcp/compare/v0.34.0...v0.35.0) (2026-12-14)


### Features

* **spec:** regenerate tools from OpenAPI 49227277452 ([#272](https://github.com/apideck-libraries/mcp/issues/272)) ([ba5ebb7](https://github.com/apideck-libraries/mcp/commit/ba5ebb7d428933b8ee259102c05184b6f7bb299c))

## [0.34.0](https://github.com/apideck-libraries/mcp/compare/v0.33.1...v0.34.0) (2026-12-11)


### Features

* **spec:** regenerate tools.ts from spec ([#270](https://github.com/apideck-libraries/mcp/issues/270)) ([dcf85a3](https://github.com/apideck-libraries/mcp/commit/dcf85a3cdffc84d316dcd957f1abd6a0f3b9d912))

## [0.33.1](https://github.com/apideck-libraries/mcp/compare/v0.33.0...v0.33.1) (2026-12-10)


### Bug Fixes

* never resend a write that may have reached the server; add idempotency_key ([#265](https://github.com/apideck-libraries/mcp/issues/265)) ([b7782c3](https://github.com/apideck-libraries/mcp/commit/b7782c3acfe0b98fac306e40afc17b78709d10db))

## [0.33.0](https://github.com/apideck-libraries/mcp/compare/v0.32.0...v0.33.0) (2026-12-08)


### Features

* **spec:** regenerate tools from OpenAPI 47763599930 ([#263](https://github.com/apideck-libraries/mcp/issues/263)) ([9bde66a](https://github.com/apideck-libraries/mcp/commit/9bde66af11cdc57532953c951d18305e57eba2b5))

## [0.32.0](https://github.com/apideck-libraries/mcp/compare/v0.31.0...v0.32.0) (2026-11-30)


### Features

* **spec:** regenerate tools from OpenAPI 46366230610 ([#261](https://github.com/apideck-libraries/mcp/issues/261)) ([495b518](https://github.com/apideck-libraries/mcp/commit/495b51844e3042a96164f2ab42f2b243acb280c1))

## [0.31.0](https://github.com/apideck-libraries/mcp/compare/v0.30.0...v0.31.0) (2026-11-23)


### Features

* **spec:** regenerate tools from OpenAPI 45123915754 ([#259](https://github.com/apideck-libraries/mcp/issues/259)) ([e921382](https://github.com/apideck-libraries/mcp/commit/e9213825ddb6afb1ce9dc3123bd66e36e78386e7))

## [0.30.0](https://github.com/apideck-libraries/mcp/compare/v0.29.0...v0.30.0) (2026-11-16)


### Features

* **spec:** regenerate tools from OpenAPI 43816783516 ([#257](https://github.com/apideck-libraries/mcp/issues/257)) ([aa5f174](https://github.com/apideck-libraries/mcp/commit/aa5f174598052889cb9c579a46cf0d3b58b64dde))

## [0.29.0](https://github.com/apideck-libraries/mcp/compare/v0.28.0...v0.29.0) (2026-11-09)


### Features

* **spec:** regenerate tools from OpenAPI 42572787440 ([#255](https://github.com/apideck-libraries/mcp/issues/255)) ([2dd7ee1](https://github.com/apideck-libraries/mcp/commit/2dd7ee1d5e8d57707e0f3a733fe2f748c5bc7bb1))

## [0.28.0](https://github.com/apideck-libraries/mcp/compare/v0.27.0...v0.28.0) (2026-11-02)


### Features

* **spec:** regenerate tools from OpenAPI 41399620892 ([#253](https://github.com/apideck-libraries/mcp/issues/253)) ([3d61407](https://github.com/apideck-libraries/mcp/commit/3d61407fcf05006cdc31333e2d452252d8d15453))

## [0.27.0](https://github.com/apideck-libraries/mcp/compare/v0.26.0...v0.27.0) (2026-10-27)


### Features

* **spec:** regenerate tools from OpenAPI 40280779329 ([#250](https://github.com/apideck-libraries/mcp/issues/250)) ([5a5a5f2](https://github.com/apideck-libraries/mcp/commit/5a5a5f2fd9a35d637773de71a1b8bd23563147e0))


### Bug Fixes

* **server:** register endpoint tools in static mode ([#232](https://github.com/apideck-libraries/mcp/issues/232)) ([#246](https://github.com/apideck-libraries/mcp/issues/246)) ([c42255a](https://github.com/apideck-libraries/mcp/commit/c42255a0518ada918c7c86e80e48963510371f09))

## [0.26.0](https://github.com/apideck-libraries/mcp/compare/v0.25.1...v0.26.0) (2026-10-22)


### Features

* **spec:** regenerate tools from OpenAPI 39210905395 ([#237](https://github.com/apideck-libraries/mcp/issues/237)) ([82c1dee](https://github.com/apideck-libraries/mcp/commit/82c1dee4592b7538043dc7b1a9d98db64f714935))

## [0.25.1](https://github.com/apideck-libraries/mcp/compare/v0.25.0...v0.25.1) (2026-10-14)


### Bug Fixes

* address review follow-ups from [#230](https://github.com/apideck-libraries/mcp/issues/230) and [#231](https://github.com/apideck-libraries/mcp/issues/231) ([#234](https://github.com/apideck-libraries/mcp/issues/234)) ([0c2b78a](https://github.com/apideck-libraries/mcp/commit/0c2b78a7121c58bf5b368c9042b6264663f0aab1))

## [0.25.0](https://github.com/apideck-libraries/mcp/compare/v0.24.0...v0.25.0) (2026-10-14)


### Features

* **auth:** accept Vault session tokens via x-apideck-auth-type: JWT ([#231](https://github.com/apideck-libraries/mcp/issues/231)) ([6f04cfe](https://github.com/apideck-libraries/mcp/commit/6f04cfe40ed645abee0584d599311c0cfdda766a))


### Bug Fixes

* validate dynamic tool inputs and project writable request schemas ([#230](https://github.com/apideck-libraries/mcp/issues/230)) ([2545f60](https://github.com/apideck-libraries/mcp/commit/2545f601bbb1f2e19f572b9a51d9330e984b3178))

## [0.24.0](https://github.com/apideck-libraries/mcp/compare/v0.23.0...v0.24.0) (2026-10-13)


### Features

* **spec:** regenerate tools from OpenAPI 38439498315 ([#227](https://github.com/apideck-libraries/mcp/issues/227)) ([d3d9840](https://github.com/apideck-libraries/mcp/commit/d3d98408b9d9069c59e3b9a4e2df28b745c2b583))

## [0.23.0](https://github.com/apideck-libraries/mcp/compare/v0.22.0...v0.23.0) (2026-10-12)


### Features

* **spec:** regenerate tools.ts from spec ([#224](https://github.com/apideck-libraries/mcp/issues/224)) ([d82c6cd](https://github.com/apideck-libraries/mcp/commit/d82c6cd115642ae122663c3be6b307070ab5d378))

## [0.22.0](https://github.com/apideck-libraries/mcp/compare/v0.21.0...v0.22.0) (2026-10-05)


### Features

* **spec:** regenerate tools.ts from spec ([#222](https://github.com/apideck-libraries/mcp/issues/222)) ([abdeabc](https://github.com/apideck-libraries/mcp/commit/abdeabcf1bec6ae2171ee484b2f5aec53617d628))

## [0.21.0](https://github.com/apideck-libraries/mcp/compare/v0.20.1...v0.21.0) (2026-09-28)


### Features

* **spec:** regenerate tools.ts from spec ([#220](https://github.com/apideck-libraries/mcp/issues/220)) ([8bd6d00](https://github.com/apideck-libraries/mcp/commit/8bd6d0063894b450e858240ae0755b3fe251b044))

## [0.20.1](https://github.com/apideck-libraries/mcp/compare/v0.20.0...v0.20.1) (2026-09-25)


### Bug Fixes

* apply scopes, add opt-in identity lock, keep vault path params ([#218](https://github.com/apideck-libraries/mcp/issues/218)) ([ff66b11](https://github.com/apideck-libraries/mcp/commit/ff66b11d54d747ccbca38aa4045ee0eb107f35f1))

## [0.20.0](https://github.com/apideck-libraries/mcp/compare/v0.19.0...v0.20.0) (2026-09-25)


### Features

* **spec:** regenerate tools.ts from spec ([#215](https://github.com/apideck-libraries/mcp/issues/215)) ([b677bb3](https://github.com/apideck-libraries/mcp/commit/b677bb385267835b87eb34df9b02c25b699b5f89))

## [0.19.0](https://github.com/apideck-libraries/mcp/compare/v0.18.1...v0.19.0) (2026-08-10)


### Features

* **spec:** regenerate tools.ts from spec ([#206](https://github.com/apideck-libraries/mcp/issues/206)) ([b7559a7](https://github.com/apideck-libraries/mcp/commit/b7559a78db82f3212e5631dbc995a2da21bc5bd6))

## [0.18.1](https://github.com/apideck-libraries/mcp/compare/v0.18.0...v0.18.1) (2026-08-01)


### Bug Fixes

* **deploy:** stop serving the repository root over HTTP ([#202](https://github.com/apideck-libraries/mcp/issues/202)) ([9c055d7](https://github.com/apideck-libraries/mcp/commit/9c055d72732732fad2bb731b8447a93b65f9f30b))

## [0.18.0](https://github.com/apideck-libraries/mcp/compare/v0.17.0...v0.18.0) (2026-07-27)


### Features

* **spec:** regenerate tools.ts from spec ([#200](https://github.com/apideck-libraries/mcp/issues/200)) ([2e16cda](https://github.com/apideck-libraries/mcp/commit/2e16cda127bf02b507d113cdea01637f0909796d))

## [0.17.0](https://github.com/apideck-libraries/mcp/compare/v0.16.0...v0.17.0) (2026-07-22)


### Features

* **consumer:** make consumer ID optional with per-call override ([#197](https://github.com/apideck-libraries/mcp/issues/197)) ([2881609](https://github.com/apideck-libraries/mcp/commit/2881609d5046a0cdd7d3a60547b1df01fc71f8ec)), closes [#196](https://github.com/apideck-libraries/mcp/issues/196)

## [0.16.0](https://github.com/apideck-libraries/mcp/compare/v0.15.0...v0.16.0) (2026-07-20)


### Features

* **spec:** regenerate tools.ts from spec ([#194](https://github.com/apideck-libraries/mcp/issues/194)) ([84dac72](https://github.com/apideck-libraries/mcp/commit/84dac72ba11617aa064c115b69e2430b4287f2f3))

## [0.15.0](https://github.com/apideck-libraries/mcp/compare/v0.14.0...v0.15.0) (2026-07-13)


### Features

* **spec:** regenerate tools.ts from spec ([#192](https://github.com/apideck-libraries/mcp/issues/192)) ([49d6ae3](https://github.com/apideck-libraries/mcp/commit/49d6ae39a3e668bd4e1393b0d9ea798f704bda6f))

## [0.14.0](https://github.com/apideck-libraries/mcp/compare/v0.13.0...v0.14.0) (2026-07-06)


### Features

* **spec:** regenerate tools.ts from spec ([#189](https://github.com/apideck-libraries/mcp/issues/189)) ([72b4cba](https://github.com/apideck-libraries/mcp/commit/72b4cba303dff3f021b4e71103b3d79167fa5abf))

## [0.13.0](https://github.com/apideck-libraries/mcp/compare/v0.12.1...v0.13.0) (2026-06-29)


### Features

* **spec:** regenerate tools.ts from spec ([#186](https://github.com/apideck-libraries/mcp/issues/186)) ([eb681fb](https://github.com/apideck-libraries/mcp/commit/eb681fb7d32aca04f1ff6acb3fcbe9f91b18554f))

## [0.12.1](https://github.com/apideck-libraries/mcp/compare/v0.12.0...v0.12.1) (2026-06-22)


### Bug Fixes

* **code-tools:** marshal apideck_run vm boundary values to close sandbox escape ([#184](https://github.com/apideck-libraries/mcp/issues/184)) ([d8f64bc](https://github.com/apideck-libraries/mcp/commit/d8f64bc75d8ea5dcc0518868cf6153dce86ff10d)), closes [#174](https://github.com/apideck-libraries/mcp/issues/174)

## [0.12.0](https://github.com/apideck-libraries/mcp/compare/v0.11.3...v0.12.0) (2026-06-22)


### Features

* **spec:** regenerate tools.ts from spec ([#182](https://github.com/apideck-libraries/mcp/issues/182)) ([56d3567](https://github.com/apideck-libraries/mcp/commit/56d3567dd3f9473595fea9c2f8ebc599c5834fb4))

## [0.11.3](https://github.com/apideck-libraries/mcp/compare/v0.11.2...v0.11.3) (2026-06-19)


### Bug Fixes

* **glama:** ship pinned Dockerfile to stop flaky directory build ([#180](https://github.com/apideck-libraries/mcp/issues/180)) ([864e6a5](https://github.com/apideck-libraries/mcp/commit/864e6a507a4434f92ee2f8eabff33effeef72161))

## [0.11.2](https://github.com/apideck-libraries/mcp/compare/v0.11.1...v0.11.2) (2026-06-18)


### Bug Fixes

* **docs:** render voke MTQS badge via shields.io static badge ([#178](https://github.com/apideck-libraries/mcp/issues/178)) ([a021650](https://github.com/apideck-libraries/mcp/commit/a0216504ca6a14df971b8a624c25b9ba98a595b4))

## [0.11.1](https://github.com/apideck-libraries/mcp/compare/v0.11.0...v0.11.1) (2026-06-18)


### Bug Fixes

* **mcp:** surface downstream error body on tool errors ([#175](https://github.com/apideck-libraries/mcp/issues/175)) ([c3f72a8](https://github.com/apideck-libraries/mcp/commit/c3f72a8987a72e30a3be195d204521302bf587e7))

## [0.11.0](https://github.com/apideck-libraries/mcp/compare/v0.10.0...v0.11.0) (2026-06-16)


### Features

* **spec:** regenerate tools.ts from spec ([#167](https://github.com/apideck-libraries/mcp/issues/167)) ([ace2328](https://github.com/apideck-libraries/mcp/commit/ace23289269eedb2579ef33c1b6a771c08fe6471))

## [0.10.0](https://github.com/apideck-libraries/mcp/compare/v0.9.0...v0.10.0) (2026-06-16)


### Features

* **mcp:** raise voke MCP tool-quality score to Tier A ([#170](https://github.com/apideck-libraries/mcp/issues/170)) ([f7cf976](https://github.com/apideck-libraries/mcp/commit/f7cf976d875740ac11388f7832360ea881b45fc5))

## [0.9.0](https://github.com/apideck-libraries/mcp/compare/v0.8.1...v0.9.0) (2026-06-11)


### Features

* **observability:** add x-correlation-id tracing across MCP calls ([#164](https://github.com/apideck-libraries/mcp/issues/164)) ([b953408](https://github.com/apideck-libraries/mcp/commit/b953408ccb885e7162d3d6793ab4fbb29e897851))

## [0.8.1](https://github.com/apideck-libraries/mcp/compare/v0.8.0...v0.8.1) (2026-06-11)


### Bug Fixes

* decode JSON-encoded string input in execute_tool (GH-11152) ([#162](https://github.com/apideck-libraries/mcp/issues/162)) ([e263cf7](https://github.com/apideck-libraries/mcp/commit/e263cf7cf3f437045635301b2974367cda060944))

## [0.8.0](https://github.com/apideck-libraries/mcp/compare/v0.7.0...v0.8.0) (2026-06-10)


### Features

* **spec:** regenerate tools.ts from spec ([#159](https://github.com/apideck-libraries/mcp/issues/159)) ([35ae2dc](https://github.com/apideck-libraries/mcp/commit/35ae2dcb036bd52a0dba933c9a609a13be53f51c))

## [0.7.0](https://github.com/apideck-libraries/mcp/compare/v0.6.0...v0.7.0) (2026-06-05)


### Features

* **observability:** correct version source, User-Agent header, query-key telemetry ([#156](https://github.com/apideck-libraries/mcp/issues/156)) ([c4762ad](https://github.com/apideck-libraries/mcp/commit/c4762adb6725c47c5cfab534a6944ab8c49c0b24))

## [0.6.0](https://github.com/apideck-libraries/mcp/compare/v0.5.0...v0.6.0) (2026-06-03)


### Features

* **spec:** regenerate tools.ts from spec ([#153](https://github.com/apideck-libraries/mcp/issues/153)) ([1da6bf0](https://github.com/apideck-libraries/mcp/commit/1da6bf09388f3dae3e4a6cf85f73359fcb164d73))

## [0.5.0](https://github.com/apideck-libraries/mcp/compare/v0.4.0...v0.5.0) (2026-05-25)


### Features

* **spec:** regenerate tools.ts from spec ([#148](https://github.com/apideck-libraries/mcp/issues/148)) ([74eb130](https://github.com/apideck-libraries/mcp/commit/74eb130e22f31b2870dfd26de5faa9c342a761a4))
* **spec:** regenerate tools.ts from spec ([#150](https://github.com/apideck-libraries/mcp/issues/150)) ([bc98f1e](https://github.com/apideck-libraries/mcp/commit/bc98f1ef9f84473776884bedff3deacc52c8e33b))

## [0.4.0](https://github.com/apideck-libraries/mcp/compare/v0.3.0...v0.4.0) (2026-05-14)


### Features

* **spec:** regenerate tools.ts from spec ([#142](https://github.com/apideck-libraries/mcp/issues/142)) ([fcd96cc](https://github.com/apideck-libraries/mcp/commit/fcd96cca403e8a0eae23b1377c2367e7b62ddeae))

## [0.3.0](https://github.com/apideck-libraries/mcp/compare/v0.2.8...v0.3.0) (2026-05-14)


### Features

* **runtime:** accept service_id as a per-call tool argument ([#145](https://github.com/apideck-libraries/mcp/issues/145)) ([ba113e5](https://github.com/apideck-libraries/mcp/commit/ba113e5456f6cc25b670a48c1c7e55af87922a6c))

## [0.2.8](https://github.com/apideck-libraries/mcp/compare/v0.2.7...v0.2.8) (2026-05-13)


### Bug Fixes

* **runtime:** throw on missing required path parameter ([#143](https://github.com/apideck-libraries/mcp/issues/143)) ([3ed9312](https://github.com/apideck-libraries/mcp/commit/3ed9312cd858b137e6c1c76207027ced4e80ee38))

## [0.2.7](https://github.com/apideck-libraries/mcp/compare/v0.2.6...v0.2.7) (2026-05-08)


### Bug Fixes

* **runtime:** expand object/array query params (deepObject style) ([#140](https://github.com/apideck-libraries/mcp/issues/140)) ([1eedd58](https://github.com/apideck-libraries/mcp/commit/1eedd588aa1ff992fca1459c396fc88ee4d99825))

## [0.2.6](https://github.com/apideck-libraries/mcp/compare/v0.2.5...v0.2.6) (2026-05-08)


### Bug Fixes

* **runtime:** forward x-apideck-service-id header to Unify ([#138](https://github.com/apideck-libraries/mcp/issues/138)) ([55607dc](https://github.com/apideck-libraries/mcp/commit/55607dcca7d535dff68621819cd0a981aefc467a))

## [0.2.5](https://github.com/apideck-libraries/mcp/compare/v0.2.4...v0.2.5) (2026-05-08)


### Bug Fixes

* **runtime:** forward x-apideck-service-id header to Unify ([#136](https://github.com/apideck-libraries/mcp/issues/136)) ([4075d8c](https://github.com/apideck-libraries/mcp/commit/4075d8c7ccfb64b914b0aa9b67c4f7ac44eab9d0))

## [0.2.4](https://github.com/apideck-libraries/mcp/compare/v0.2.3...v0.2.4) (2026-05-06)


### Bug Fixes

* **cli:** resolve symlinks when detecting CLI entrypoint ([#133](https://github.com/apideck-libraries/mcp/issues/133)) ([329b6f7](https://github.com/apideck-libraries/mcp/commit/329b6f7b95f0cdf21b4701897351f7372a7c9841))
* **mirror:** preserve commit history across releases ([#131](https://github.com/apideck-libraries/mcp/issues/131)) ([c6f415a](https://github.com/apideck-libraries/mcp/commit/c6f415a842c6405903d66fc4b83df7e478d24d45))

## [0.2.3](https://github.com/apideck-libraries/mcp/compare/v0.2.2...v0.2.3) (2026-05-06)


### Bug Fixes

* **cli:** accept --transport stdio on start subcommand ([#129](https://github.com/apideck-libraries/mcp/issues/129)) ([9dd9ff8](https://github.com/apideck-libraries/mcp/commit/9dd9ff8e92f12e91259c57dd71ad865354f5e286))

## [0.2.2](https://github.com/apideck-libraries/mcp/compare/v0.2.1...v0.2.2) (2026-05-05)


### Bug Fixes

* **mirror:** drop --target from gh release create ([#127](https://github.com/apideck-libraries/mcp/issues/127)) ([ba0e409](https://github.com/apideck-libraries/mcp/commit/ba0e40947beb6998b40cd5b4a97ca8e6cc0c1811))

## [0.2.1](https://github.com/apideck-libraries/mcp/compare/v0.2.0...v0.2.1) (2026-05-05)


### Bug Fixes

* **mirror:** unblock Glama.ai D-rating signals on public mirror ([#125](https://github.com/apideck-libraries/mcp/issues/125)) ([ee13504](https://github.com/apideck-libraries/mcp/commit/ee13504bed0b439e162ae95c729164dee9664a57))

## [0.2.0](https://github.com/apideck-libraries/mcp/compare/v0.1.18...v0.2.0) (2026-05-05)


### Features

* **spec:** regenerate tools.ts from spec ([#121](https://github.com/apideck-libraries/mcp/issues/121)) ([9f8ad8f](https://github.com/apideck-libraries/mcp/commit/9f8ad8f12b82aa0d8321696857247e2741285b01))

## [0.1.18](https://github.com/apideck-libraries/mcp/compare/v0.1.17...v0.1.18) (2026-05-05)


### Bug Fixes

* **analytics:** thread CallContext and dispatched tool name into mcp_tool_called ([#122](https://github.com/apideck-libraries/mcp/issues/122)) ([5df95e3](https://github.com/apideck-libraries/mcp/commit/5df95e316f9a4f0c7cd396c5a84eb27c655bcfa7))

## [0.1.17](https://github.com/apideck-libraries/mcp/compare/v0.1.16...v0.1.17) (2026-04-30)


### Bug Fixes

* **mirror:** strip internal-only sections from public README ([#119](https://github.com/apideck-libraries/mcp/issues/119)) ([ec3f055](https://github.com/apideck-libraries/mcp/commit/ec3f055b8f66b7a5f23f56978c3fa477edf4d049))

## [0.1.16](https://github.com/apideck-libraries/mcp/compare/v0.1.15...v0.1.16) (2026-04-30)


### Bug Fixes

* **docs:** canonicalize mcp-native references to mcp ([#117](https://github.com/apideck-libraries/mcp/issues/117)) ([5f216b0](https://github.com/apideck-libraries/mcp/commit/5f216b0e76578e622f65fc0cfd73fb901dccc825))

## [0.1.15](https://github.com/apideck-libraries/mcp/compare/v0.1.14...v0.1.15) (2026-04-30)


### Bug Fixes

* **release:** scrub private mcp-native URLs from npm tarball ([#115](https://github.com/apideck-libraries/mcp/issues/115)) ([14462f2](https://github.com/apideck-libraries/mcp/commit/14462f2c4b6c96704e2c17ea12bec3e72341850c))

## [0.1.14](https://github.com/apideck-libraries/mcp/compare/v0.1.13...v0.1.14) (2026-04-30)


### Bug Fixes

* **docs:** scrub @apideck/mcp from tool descriptions ([#113](https://github.com/apideck-libraries/mcp/issues/113)) ([14ef094](https://github.com/apideck-libraries/mcp/commit/14ef094fb9de8ab5f7643d9a46b739a2578c19ea))

## Changelog
