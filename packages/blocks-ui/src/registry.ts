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
	FormBlock,
	GridBlock,
	GridColumnBlock,
	PageBlock,
	RowBlock,
	SectionBlock,
	TabBlock,
	TabsBlock,
} from './containers';
import {
	CheckboxBlock,
	CodeBlock,
	DatePickerBlock,
	DateTimePickerBlock,
	FileUploadBlock,
	InputBlock,
	NumberInputBlock,
	PhoneInputBlock,
	RadioGroupBlock,
	SelectBlock,
	SwitchBlock,
	TextareaBlock,
	TimePickerBlock,
} from './widgets';

/** Every field widget in `WIDGET_NODE_TYPES`. */
export const widgetRegistry: BlockRegistry = {
	Input: InputBlock,
	Textarea: TextareaBlock,
	Select: SelectBlock,
	RadioGroup: RadioGroupBlock,
	Checkbox: CheckboxBlock,
	Switch: SwitchBlock,
	NumberInput: NumberInputBlock,
	DatePicker: DatePickerBlock,
	DateTimePicker: DateTimePickerBlock,
	TimePicker: TimePickerBlock,
	PhoneInput: PhoneInputBlock,
	CodeEditor: CodeBlock,
	MarkdownEditor: CodeBlock,
	JsonEditor: CodeBlock,
	FileUpload: FileUploadBlock,
	TurnstileField: TurnstileFieldBlock,
	OtpInput: OtpInputBlock,
	AccessControlField: AccessControlFieldBlock,
	ApiKeyField: ApiKeyFieldBlock,
};

/** Every layout type in `CONTAINER_NODE_TYPES`. */
export const containerRegistry: BlockRegistry = {
	Page: PageBlock,
	Form: FormBlock,
	Row: RowBlock,
	Section: SectionBlock,
	Grid: GridBlock,
	GridColumn: GridColumnBlock,
	Tabs: TabsBlock,
	Tab: TabBlock,
};

/** The blocks that need no data source. */
export const blockRegistry: BlockRegistry = {
	Button: ButtonBlock,
	ActionBar: ActionBarBlock,
	Markdown: MarkdownBlock,
	StatCard: StatCardBlock,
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
