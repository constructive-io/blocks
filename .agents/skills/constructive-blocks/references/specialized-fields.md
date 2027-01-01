# Specialized form fields, layout containers, and workspace surfaces

Every widget in `@constructive-io/blocks-ui` (`widgetRegistry`,
`containerRegistry`, `blockRegistry`) maps one-to-one to `blocks-schema` node
types and wraps `@constructive-io/ui` primitives. For autocomplete, image/avatar
pickers, avatar upload, and relational pickers, see
[form pickers, avatars, and relational fields](form-pickers-and-avatars.md).

## Specialized form field families (`@constructive-io/blocks-ui`)

| Family | `UIDocument` node types (`widgetRegistry` / `blockRegistry`) | When to use |
| --- | --- | --- |
| Core inputs & variants | `Input`, `Textarea`, `Select`, `MultiSelect`, `RadioGroup`, `Checkbox`, `CheckboxGroup`, `ConsentCheckbox`, `Switch`, `NumberInput`, `NumberRangeInput`, `QuantityInput`, `CurrencyInput`, `SliderInput`, `SliderInputField`, `RangeSlider`, `RatingInput`, `SegmentedControl`, `TagInput`, `MaskedInput`, `CreditCardInput`, `PasswordStrengthInput`, `DeliveryMethod`, `TokenAmountField`, `SwapPairField`, `InlineSubmitField` | Standard scalar, choice, range, financial, masked, and inline-action inputs |
| Date, time & scheduling | `DatePicker`, `DateTimePicker`, `TimePicker`, `DateRangePicker`, `SplitDateField`, `DurationPicker`, `WeeklySchedule`, `TimeZoneOverlap`, `AvailabilitySlots` | Dates, ranges, durations, recurring weekly availability, and timezone overlap |
| Contact & identity | `FullNameField`, `PhoneInput`, `PhoneNumberField`, `CountryPickerField`, `StatePickerField`, `AddressField`, `VatIdField`, `TermsOfServiceField` | Structured person/billing/locale-aware contact forms (backed by `@constructive-forms/country-flags`) |
| Developer & infrastructure | `BranchPickerField`, `CronScheduleField`, `EnvVarsField`, `JsonSchemaField`, `WebhookField`, `SecretRefField`, `RetryPolicyField`, `ReleaseRolloutField`, `CodeEditor`, `JsonEditor`, `ApiKeyField` | CI/CD, webhooks, cron expressions, secrets, rollout percentages, and schema/code editing |
| Spatial & 3D inputs | `LocationInput`, `FloorPlanField`, `RouteField`, `ElevationProfileField`, `Rotation3DField`, `LightDirectionField`, `AnchorPointField`, `Dimensions3DField`, `CameraAngleField` | Coordinates, routes, floor plans, elevation profiles, and 3D transforms/lighting (pair with `@constructive-forms/postgis` or `@constructive-forms/3d` for PostGIS/GLTF assets) |
| Logic, data & permissions | `ConditionBuilder`, `FormulaField`, `FieldMapping`, `PermissionsMatrix`, `AccessControlField`, `KeyValuePairs`, `RecordTree`, `SlugField`, `MatrixField` | Rule authoring (`ConditionGroupCondition`), formulas, column mappings, RBAC matrices, key/value editors, trees |
| Auth & security | `AuthGate`, `StepUpGate`, `SignInPrompt`, `MagicLinkCard`, `TotpSetupCard`, `OtpInput`, `ContactVerification`, `BotChallenge`, `TurnstileField` | Step-up auth, MFA/TOTP setup, OTP verification, and bot challenges |
| i18n & localization | `FormLocaleProvider`, `LocaleSwitcher`, `TranslationsField` | Multi-locale forms with per-language translation maps |
| Media, drawing, color & decorative | `FileUpload`, `ImageUpload`, `AudioUploadField`, `VideoUploadField`, `FilePreview`, `DrawField`, `SignaturePad`, `RichTextEditor`, `MarkdownEditor`, `ColorPicker`, `ColorTokenField`, `ColorThemePickerField`, `FormTitle`, `StaticText`, `StaticImage`, `StaticVideo`, `FormDivider`, `FormSpacer`, `Divider`, `Markdown`, `StatCard`, `Button`, `ActionBar` | Rich uploads, MIME previews, signatures/sketches, color tokens/themes, and unbound decorative/static form elements |

## Multi-step forms, groups, and repeaters (`containerRegistry`)

- **`Page` / `Form` / `Section` / `Row` / `Grid` / `GridColumn` / `Tabs` / `Tab`**:
  declarative layout hierarchy for single-page and tabbed forms.
- **`FormWizard` + `FormStep`** (`FormWizard` in `@constructive-io/ui`,
  `FormWizardBlock` / `FormStepBlock` in `@constructive-io/blocks-ui`):
  multi-step form progression with step validation, progress variants, and
  review summary step.
- **`FieldGroup` / `CollapsibleGroup`** (`FieldGroupBlock`): visual and
  collapsible grouping of related fields.
- **`RepeaterGroup`** (`RepeaterGroupBlock`): repeating array sub-item editor
  with per-row rule scoping (`repeaterItemScope` in `blocks-schema`) so
  `visibleWhen`, `computed`, and `validateWhen` evaluate within each item.

## Workspace & application surfaces

- **`CardStack`** (`@constructive-io/ui`: `CardStackProvider`,
  `CardStackViewport`, `useCardStack`): horizontally stacked sliding card
  drawers for master-detail navigation, record inspection, file pickers, and
  map/geometry overlays without leaving the current workspace view.
- **`workspace-kit`** (subpath `@constructive-io/ui/workspace-kit` and registry
  `workspace-kit`, requires `motion >= 13.4`): shared application shell,
  sidebar rail and drawer, view frames, filter pills, `Panel` / `TableSurface`
  surfaces, `ViewTransition` fallback wrapper, and pan-and-zoom canvas used by
  Agents Builder, Coding Agent, Billing, and Org Chart.
- **`schema-builder`** (`@constructive-io/schema-builder` or registry
  `schema-builder`): framework-agnostic PostgreSQL schema workspace (`SchemaBuilder`,
  `SchemaBuilderProvider`, `SchemaBuilderDataProvider`,
  `defineSchemaBuilderAdapter`) bound to the host via an explicit
  `SchemaBuilderAdapter`.
- **`command-palette`** (`@constructive-io/command-palette` headless engine +
  registry `command-palette` presentation): `createCommandRegistry`, `kbd`,
  `useGlobalShortcuts`, `usePageCommands`, `multiStepCommand`,
  `useMultiStepExecution`, and `useBackgroundTasks` paired with installed
  `CommandPalette` and `BackgroundTaskStack` source.
