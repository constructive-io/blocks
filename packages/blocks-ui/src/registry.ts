/**
 * The default registry: Constructive node types → components.
 *
 * It is split into three layers so a host can take only what it wants — the
 * widgets without the page chrome, say — and compose the rest itself.
 */

import type { BlockRegistry } from 'blocks-renderer';

import {
	AccessControlFieldBlock,
	ApiKeyFieldBlock,
	AuthGateBlock,
	MagicLinkCardBlock,
	OtpInputBlock,
	SignInPromptBlock,
	TotpSetupCardBlock,
	TurnstileFieldBlock,
} from './auth-security';
import { ActionBarBlock, ButtonBlock, MarkdownBlock, StatCardBlock } from './blocks';
import {
	AddressFieldBlock,
	CountryPickerFieldBlock,
	FullNameFieldBlock,
	PhoneNumberFieldBlock,
	SplitDateFieldBlock,
	StatePickerFieldBlock,
	VatIdFieldBlock,
} from './contact-fields';
import {
	FormBlock,
	GridBlock,
	GridColumnBlock,
	PageBlock,
	RowBlock,
	SectionBlock,
	TabBlock,
	TabsBlock,
} from './containers';
import { FormStepBlock, FormWizardBlock } from './form-wizard';
import { ColorPickerBlock, ColorTokenFieldBlock } from './color-widgets';
import {
	AnchorPointFieldBlock,
	CameraAngleFieldBlock,
	Dimensions3DFieldBlock,
	ElevationProfileFieldBlock,
	FloorPlanFieldBlock,
	LightDirectionFieldBlock,
	Rotation3DFieldBlock,
	RouteFieldBlock,
} from './spatial-widgets';
import {
	BranchPickerFieldBlock,
	CronScheduleFieldBlock,
	EnvVarsFieldBlock,
	JsonSchemaFieldBlock,
	ReleaseRolloutFieldBlock,
	RetryPolicyFieldBlock,
	SecretRefFieldBlock,
	WebhookFieldBlock,
} from './developer-fields';
import {
	AssigneePickerBlock,
	AutocompleteBlock,
	AvatarPickerBlock,
	CheckboxBlock,
	CheckboxGroupBlock,
	CodeBlock,
	CurrencyInputBlock,
	DatePickerBlock,
	DateRangePickerBlock,
	DateTimePickerBlock,
	FileUploadBlock,
	ImageUploadBlock,
	InputBlock,
	JsonEditorBlock,
	LocationInputBlock,
	MarkdownEditorBlock,
	MediaOptionPickerBlock,
	NumberInputBlock,
	PhoneInputBlock,
	PolymorphicRefBlock,
	QuantityInputBlock,
	RadioGroupBlock,
	RatingInputBlock,
	RelationPickerBlock,
	RichTextEditorBlock,
	SegmentedControlBlock,
	SelectBlock,
	SliderInputBlock,
	SwitchBlock,
	TagInputBlock,
	TeamPickerBlock,
	TextareaBlock,
	TimePickerBlock,
} from './widgets';
import {
	AvailabilitySlotsBlock,
	ConditionBuilderBlock,
	DurationPickerBlock,
	FieldMappingBlock,
	FormulaFieldBlock,
	KeyValuePairsBlock,
	PermissionsMatrixBlock,
	RangeSliderBlock,
	RecordTreeBlock,
	SignaturePadBlock,
	SlugFieldBlock,
	TimeZoneOverlapBlock,
	WeeklyScheduleBlock,
} from './logic-widgets';
import { FormLocaleProviderBlock, LocaleSwitcherBlock, TranslationsFieldBlock } from './locale-widgets';

/** Every field widget in `WIDGET_NODE_TYPES`. */
export const widgetRegistry: BlockRegistry = {
	Input: InputBlock,
	Textarea: TextareaBlock,
	Select: SelectBlock,
	RadioGroup: RadioGroupBlock,
	Checkbox: CheckboxBlock,
	CheckboxGroup: CheckboxGroupBlock,
	Switch: SwitchBlock,
	NumberInput: NumberInputBlock,
	QuantityInput: QuantityInputBlock,
	CurrencyInput: CurrencyInputBlock,
	SliderInput: SliderInputBlock,
	DatePicker: DatePickerBlock,
	DateTimePicker: DateTimePickerBlock,
	TimePicker: TimePickerBlock,
	DateRangePicker: DateRangePickerBlock,
	PhoneInput: PhoneInputBlock,
	TagInput: TagInputBlock,
	RelationPicker: RelationPickerBlock,
	PolymorphicRef: PolymorphicRefBlock,
	AvatarPicker: AvatarPickerBlock,
	MediaOptionPicker: MediaOptionPickerBlock,
	Autocomplete: AutocompleteBlock,
	AssigneePicker: AssigneePickerBlock,
	TeamPicker: TeamPickerBlock,
	RatingInput: RatingInputBlock,
	ColorPicker: ColorPickerBlock,
	ColorTokenField: ColorTokenFieldBlock,
	SegmentedControl: SegmentedControlBlock,
	RichTextEditor: RichTextEditorBlock,
	CodeEditor: CodeBlock,
	MarkdownEditor: MarkdownEditorBlock,
	JsonEditor: JsonEditorBlock,
	FileUpload: FileUploadBlock,
	ImageUpload: ImageUploadBlock,
	LocationInput: LocationInputBlock,
	TurnstileField: TurnstileFieldBlock,
	OtpInput: OtpInputBlock,
	AccessControlField: AccessControlFieldBlock,
	ApiKeyField: ApiKeyFieldBlock,
	FloorPlanField: FloorPlanFieldBlock,
	RouteField: RouteFieldBlock,
	Rotation3DField: Rotation3DFieldBlock,
	LightDirectionField: LightDirectionFieldBlock,
	AnchorPointField: AnchorPointFieldBlock,
	Dimensions3DField: Dimensions3DFieldBlock,
	CameraAngleField: CameraAngleFieldBlock,
	ElevationProfileField: ElevationProfileFieldBlock,
	CronScheduleField: CronScheduleFieldBlock,
	EnvVarsField: EnvVarsFieldBlock,
	JsonSchemaField: JsonSchemaFieldBlock,
	WebhookField: WebhookFieldBlock,
	BranchPickerField: BranchPickerFieldBlock,
	SecretRefField: SecretRefFieldBlock,
	RetryPolicyField: RetryPolicyFieldBlock,
	ReleaseRolloutField: ReleaseRolloutFieldBlock,
	WeeklySchedule: WeeklyScheduleBlock,
	TimeZoneOverlap: TimeZoneOverlapBlock,
	AvailabilitySlots: AvailabilitySlotsBlock,
	DurationPicker: DurationPickerBlock,
	ConditionBuilder: ConditionBuilderBlock,
	FormulaField: FormulaFieldBlock,
	FieldMapping: FieldMappingBlock,
	PermissionsMatrix: PermissionsMatrixBlock,
	KeyValuePairs: KeyValuePairsBlock,
	RecordTree: RecordTreeBlock,
	RangeSlider: RangeSliderBlock,
	SignaturePad: SignaturePadBlock,
	SlugField: SlugFieldBlock,
	FullNameField: FullNameFieldBlock,
	PhoneNumberField: PhoneNumberFieldBlock,
	CountryPickerField: CountryPickerFieldBlock,
	StatePickerField: StatePickerFieldBlock,
	AddressField: AddressFieldBlock,
	SplitDateField: SplitDateFieldBlock,
	VatIdField: VatIdFieldBlock,
	TranslationsField: TranslationsFieldBlock,
};

/** Every layout type in `CONTAINER_NODE_TYPES`. */
export const containerRegistry: BlockRegistry = {
	Page: PageBlock,
	Form: FormBlock,
	FormWizard: FormWizardBlock,
	FormStep: FormStepBlock,
	Row: RowBlock,
	Section: SectionBlock,
	Grid: GridBlock,
	GridColumn: GridColumnBlock,
	Tabs: TabsBlock,
	Tab: TabBlock,
	FormLocaleProvider: FormLocaleProviderBlock,
};

/** The blocks that need no data source. */
export const blockRegistry: BlockRegistry = {
	Button: ButtonBlock,
	ActionBar: ActionBarBlock,
	Markdown: MarkdownBlock,
	StatCard: StatCardBlock,
	LocaleSwitcher: LocaleSwitcherBlock,
	MagicLinkCard: MagicLinkCardBlock,
	AuthGate: AuthGateBlock,
	SignInPrompt: SignInPromptBlock,
	TotpSetupCard: TotpSetupCardBlock,
};

/**
 * Everything above, ready to render a generated document. Layer over it rather
 * than editing it: `composeRegistry(defaultBlockRegistry, myRegistry)`.
 */
export const defaultBlockRegistry: BlockRegistry = {
	...widgetRegistry,
	...containerRegistry,
	...blockRegistry,
};
