// Utilities
export { cn } from './lib/utils';
export { Slot, Slottable, composeRefs, mergeProps } from './lib/slot';
export { initials, type InitialsOptions } from './lib/initials';
export { useControllableState } from './lib/use-controllable-state';
export { easings, durations, springs, transitions, variants, tierSpring, tierExit } from './lib/motion/motion-config';
export { DEFAULT_SPRING_TIERS, getSpringTiers, setSpringTiers, useSpringTiers, type SpringTier, type SpringTiers } from './lib/motion/tuning';

// Theme definition + live-tuning math (shared with the docs theme playground)
export { constructiveTheme, type ConstructiveTheme, type ThemeTokenMap } from './theme';
export {
	parseColor,
	parseOklch,
	formatOklch,
	oklchToLinearSrgb,
	relativeLuminance,
	contrastRatio,
	NEUTRAL_CHROMA_WEIGHTS,
	NEUTRAL_REFERENCE_HUE,
	modeTuningDefaults,
	deriveModeTokens,
	shadowBorderRecipe,
	toCssDeclarations,
	themeOverrideStyleSheet,
	defaultThemeTuning,
	resolveThemeTuning,
	type OklchParts,
	type ModeTuning,
	type ThemeTuning,
} from './theme-tuning';
export {
	THEME_PRESETS,
	THEME_PRESET_IDS,
	getThemePreset,
	isThemePresetId,
	fitModeTuning,
	PIN_FAMILIES,
	themePresetRegistryName,
	type GhosttyScheme,
	type PresetMode,
	type ThemePreset,
	type ThemePresetId,
	type ThemePresetSource,
} from './theme-presets';
export {
	buildThemeDialConfig,
	dialValuesToTuning,
	tuningToDialValues,
} from './theme-dials-config';

// Core primitives
export { Button, buttonVariants, type ButtonProps } from './components/button';
export {
	ButtonGroup,
	ButtonGroupSeparator,
	ButtonGroupText,
	buttonGroupVariants,
	type ButtonGroupProps,
} from './components/button-group';
export { Badge, badgeVariants, type BadgeProps } from './components/badge';
export { Label, type LabelProps } from './components/label';
export { Kbd, KbdGroup, type KbdProps, type KbdGroupProps } from './components/kbd';
export { Skeleton, type SkeletonProps } from './components/skeleton';
export { Spinner, type SpinnerProps } from './components/spinner';
export {
	Card,
	CardHeader,
	CardFooter,
	CardTitle,
	CardAction,
	CardDescription,
	CardContent,
	cardVariants,
	type CardProps,
} from './components/card';
export { Separator, type SeparatorProps } from './components/separator';
export { Alert, AlertTitle, AlertDescription, AlertAction, alertVariants } from './components/alert';

// Form primitives
export { Input, INPUT_APPEARANCES, type InputAppearance, type InputProps } from './components/input';
export { Textarea, type TextareaProps } from './components/textarea';
export { Checkbox, type CheckboxProps } from './components/checkbox';
export { CheckboxGroup, type CheckboxGroupProps } from './components/checkbox-group';
export { RadioGroup, Radio, RadioGroupItem, type RadioGroupProps, type RadioProps } from './components/radio-group';
export { Switch, type SwitchProps } from './components/switch';
export { Slider, type SliderProps } from './components/slider';
export { Toggle, toggleVariants, type ToggleProps } from './components/toggle';
export {
	ToggleGroup,
	ToggleGroupItem,
	type ToggleGroupProps,
	type ToggleGroupItemProps,
} from './components/toggle-group';
export {
	Select,
	SelectTrigger,
	SelectValue,
	SelectPopup,
	SelectContent,
	SelectItem,
	SelectRichItem,
	SelectFieldItem,
	SelectSeparator,
	SelectGroup,
	SelectGroupLabel,
	SelectLabel,
} from './components/select';
export { Progress, type ProgressProps } from './components/progress';
export {
	useFormField,
	Form,
	FormItem,
	FormLabel,
	FormControl,
	FormDescription,
	FormMessage,
	FormField,
} from './components/form';
export { FormControl as FormControlComponent, type FormControlLayout } from './components/form-control';
export {
	FORM_FIELD_TONES,
	DEFAULT_CURRENCIES,
	StatusPill,
	TextFieldInput,
	QuantityInput,
	CurrencyInput,
	ProgressSlider,
	DateFieldInput,
	TimeFieldInput,
	DateRangeFieldInput,
	StatusSelect,
	TagFieldInput,
	RelationFieldInput,
	AssigneeFieldInput,
	TeamFieldInput,
	RatingInput,
	SegmentedControl,
	RichTextFieldInput,
	AttachmentDropzone,
	CompactImageUpload,
	JsonFieldInput,
	LocationFieldInput,
	type FormFieldTone,
	type FormFieldToneStyle,
	type FormFieldOption,
	type StatusPillProps,
	type TextFieldInputProps,
	type QuantityInputProps,
	type CurrencyOption,
	type CurrencyValue,
	type CurrencyInputProps,
	type ProgressSliderProps,
	type DateFieldInputProps,
	type TimeFieldInputProps,
	type DateRangeValue,
	type DateRangeFieldInputProps,
	type StatusSelectProps,
	type TagFieldInputProps,
	type RelationFieldInputProps,
	type AssigneeFieldInputProps,
	type TeamFieldInputProps,
	type RatingInputProps,
	type SegmentedControlProps,
	type RichTextFieldInputProps,
	type AttachmentDropzoneProps,
	type ImageFieldValue,
	type CompactImageUploadProps,
	type JsonFieldInputProps,
	type LocationFieldInputProps,
} from './components/form-fields';
export {
	normalizePickerRecords,
	RelationPickerField,
	PolymorphicRefField,
	AvatarPickerField,
	PeoplePickerField,
	MediaOptionPickerField,
	AutocompleteField,
	useCursorPaginatedPicker,
	type PickerOption,
	type PickerFieldMapping,
	type PickerSearchHandler,
	type PickerFetchPageHandler,
	type PickerFetchParams,
	type PickerPageInfo,
	type PickerPageResult,
	type RelationQueryParams,
	type PolymorphicRefValue,
	type PolymorphicTarget,
	type RelationPickerFieldProps,
	type PolymorphicRefFieldProps,
	type AvatarPickerFieldProps,
	type PeoplePickerFieldProps,
	type MediaOptionPickerFieldProps,
	type AutocompleteFieldProps,
} from './components/relation-pickers';
export {
	AvatarUploadField,
	type AvatarChooseFileHandler,
	type AvatarChooseFileOptions,
	type AvatarFileChoice,
	type AvatarUploadFieldProps,
	type AvatarUploadHandler,
	type AvatarUploadResult,
	type AvatarUploadSize,
	type AvatarUrlResolver,
} from './components/avatar-upload-field';
export {
	FormWizard,
	type FormWizardProgressVariant,
	type FormWizardProps,
	type FormWizardReviewStep,
	type FormWizardStepItem,
	type FormWizardSummaryField,
	type FormWizardSummaryGroup,
} from './components/form-wizard';
export {
	HasOnePickerField,
	HasManyPickerField,
	ManyToManyPickerField,
	HierarchyPickerField,
	SpatialRelationPickerField,
	collectDescendantIds,
	SPATIAL_OPERATORS,
	type HasOnePickerFieldProps,
	type HasManyPickerFieldProps,
	type ManyToManyPickerFieldProps,
	type ManyToManyLinkItem,
	type JunctionFieldDef,
	type HierarchyPickerFieldProps,
	type HierarchyOption,
	type SpatialRelationPickerFieldProps,
	type SpatialRelationValue,
	type SpatialOperator,
} from './components/node-relation-pickers';
export {
	InputGroup,
	InputGroupAddon,
	InputGroupText,
	InputGroupInput,
	InputGroupTextarea,
} from './components/input-group';
export {
	CompoundInputGroup,
	InputAddon,
	IconButton,
	RemoveButton,
	CollectionAddButton,
	FieldChip,
	CircularIndicator,
	StepIndicator,
	DotMatrix,
	TreeConnector,
	TreeConnectorItem,
	SelectionRow,
	type CompoundInputGroupProps,
	type InputAddonProps,
	type IconButtonProps,
	type RemoveButtonProps,
	type CollectionAddButtonProps,
	type FieldChipProps,
	type CircularIndicatorProps,
	type StepIndicatorItem,
	type StepIndicatorProps,
	type DotMatrixProps,
	type TreeConnectorProps,
	type TreeConnectorItemProps,
	type SelectionRowProps,
} from './components/field-primitives';
export {
	Field,
	FieldContent,
	FieldDescription,
	FieldError,
	FieldGroup,
	FieldLabel,
	FieldLegend,
	FieldRow,
	FieldSeparator,
	FieldSet,
	FieldTitle,
	type FieldProps,
	type FieldRowProps,
	type LegacyFieldProps,
	type StructuralFieldProps,
} from './components/field';
export * from './components/color-fields';
export * from './components/color-theme-picker';
export * from './components/form-groups';
export * from './components/terms-of-service-field';
export { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from './components/empty';

// Overlay components
export { Tooltip, TooltipTrigger, TooltipContent, TooltipProvider } from './components/tooltip';
export {
	Popover,
	PopoverTrigger,
	PopoverContent,
	PopoverClose,
	PopoverTitle,
	PopoverDescription,
} from './components/popover';
export {
	Dialog,
	DialogPortal,
	DialogBackdrop,
	DialogTrigger,
	DialogClose,
	DialogContent,
	DialogHeader,
	DialogFooter,
	DialogTitle,
	DialogDescription,
} from './components/dialog';
export {
	AlertDialog,
	AlertDialogPortal,
	AlertDialogTrigger,
	AlertDialogContent,
	AlertDialogHeader,
	AlertDialogFooter,
	AlertDialogTitle,
	AlertDialogDescription,
	AlertDialogAction,
	AlertDialogCancel,
} from './components/alert-dialog';
export {
	DropdownMenu,
	DropdownMenuPortal,
	DropdownMenuTrigger,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuCheckboxItem,
	DropdownMenuRadioItem,
	DropdownMenuLabel,
	DropdownMenuSeparator,
	DropdownMenuShortcut,
	DropdownMenuGroup,
	DropdownMenuSub,
	DropdownMenuSubContent,
	DropdownMenuSubTrigger,
	DropdownMenuRadioGroup,
} from './components/dropdown-menu';
export {
	Sheet,
	SheetTrigger,
	SheetClose,
	SheetContent,
	SheetHeader,
	SheetFooter,
	SheetTitle,
	SheetDescription,
} from './components/sheet';
export {
	Drawer,
	DrawerPortal,
	DrawerOverlay,
	DrawerTrigger,
	DrawerClose,
	DrawerContent,
	DrawerHeader,
	DrawerFooter,
	DrawerTitle,
	DrawerDescription,
} from './components/drawer';

// Layout & navigation
export { Tabs, TabsList, TabsTrigger, TabsContent } from './components/tabs';
export {
	Accordion,
	AccordionItem,
	AccordionTrigger,
	AccordionContent,
	type AccordionProps,
	type AccordionItemProps,
	type AccordionTriggerProps,
	type AccordionContentProps,
} from './components/accordion';
export { Collapsible, CollapsibleTrigger, CollapsibleContent } from './components/collapsible';
export { ScrollArea, ScrollBar } from './components/scroll-area';
export { ResizablePanelGroup, ResizablePanel, ResizableHandle, usePanelRef } from './components/resizable';
export {
	PANEL_SEPARATOR,
	PANEL_CLIP_STYLE,
	useCollapsiblePanel,
	type UseCollapsiblePanelOptions,
} from './components/collapsible-panel';
export {
	SidebarMorph,
	nextRecordedExpandedWidth,
	SIDEBAR_MORPH_SETTLE_MS,
	type SidebarMorphProps,
} from './components/sidebar-morph';
export {
	Table,
	TableHeader,
	TableBody,
	TableFooter,
	TableGroupRow,
	TableHead,
	TableRow,
	TableCell,
	TableCaption,
	type TableCellProps,
	type TableGroupRowProps,
} from './components/table';
export {
	Pagination,
	PaginationContent,
	PaginationItem,
	PaginationLink,
	PaginationPrevious,
	PaginationNext,
	PaginationEllipsis,
} from './components/pagination';
export {
	Breadcrumb,
	BreadcrumbList,
	BreadcrumbItem,
	BreadcrumbLink,
	BreadcrumbPage,
	BreadcrumbSeparator,
	BreadcrumbEllipsis,
} from './components/breadcrumb';
export { Avatar, AvatarImage, AvatarFallback } from './components/avatar';
export { UserAvatar, type UserAvatarProps, type UserAvatarSize } from './components/user-avatar';
export {
	Item,
	ItemMedia,
	ItemContent,
	ItemActions,
	ItemGroup,
	ItemSeparator,
	ItemTitle,
	ItemDescription,
	ItemHeader,
	ItemFooter,
	itemVariants,
	itemMediaVariants,
	type ItemProps,
} from './components/item';
export {
	Autocomplete,
	AutocompleteInput,
	AutocompletePopup,
	AutocompleteItem,
	AutocompleteSeparator,
	AutocompleteEmpty,
} from './components/autocomplete';

// Complex components
export { FlowZoomPanel } from './components/flow-zoom-panel';
export { Command, CommandInput, CommandList, CommandEmpty, CommandGroup, CommandItem } from './components/command';
export {
	Combobox,
	ComboboxTrigger,
	ComboboxContent,
	ComboboxInput,
	ComboboxList,
	ComboboxItem,
	ComboboxEmpty,
	ComboboxGroup,
	ComboboxSeparator,
	type ComboboxProps,
	type ComboboxTriggerProps,
	type ComboboxContentProps,
	type ComboboxInputProps,
	type ComboboxListProps,
	type ComboboxEmptyProps,
	type ComboboxGroupProps,
	type ComboboxItemProps,
	type ComboboxSeparatorProps,
} from './components/combobox';
export { InputOtp, type InputOtpProps } from './components/input-otp';
// PhoneInput is subpath-only (`@constructive-io/ui/phone-input`) so the root never needs its optional peer.
// The workspace kit is subpath-only (`@constructive-io/ui/workspace-kit`) because it needs motion >= 13.4.
export {
	MultiSelect,
	type MultiSelectRef,
	type MultiSelectOption,
	type MultiSelectGroup,
	type MultiSelectProps,
} from './components/multi-select';
export {
	Tags,
	TagsTrigger,
	TagsValue,
	TagsContent,
	TagsInput,
	TagsList,
	TagsEmpty,
	TagsGroup,
	TagsItem,
	type TagsProps,
	type TagsTriggerProps,
	type TagsValueProps,
	type TagsContentProps,
	type TagsInputProps,
	type TagsListProps,
	type TagsEmptyProps,
	type TagsGroupProps,
	type TagsItemProps,
} from './components/tags';
export { RecordPicker } from './components/record-picker';
export {
	Stepper,
	StepperItem,
	StepperTrigger,
	StepperIndicator,
	StepperSeparator,
	StepperTitle,
	StepperDescription,
} from './components/stepper';
export {
	Sidebar,
	SidebarContent,
	SidebarFooter,
	SidebarGroup,
	SidebarGroupAction,
	SidebarGroupContent,
	SidebarGroupLabel,
	SidebarHeader,
	SidebarInput,
	SidebarInset,
	SidebarMenu,
	SidebarMenuAction,
	SidebarMenuBadge,
	SidebarMenuButton,
	SidebarMenuItem,
	SidebarMenuSkeleton,
	SidebarMenuSub,
	SidebarMenuSubButton,
	SidebarMenuSubItem,
	SidebarProvider,
	SidebarRail,
	SidebarSeparator,
	SidebarTrigger,
	useSidebar,
} from './components/sidebar';

// Specialized components
export { Calendar, RangeCalendar } from './components/calendar-rac';
export { JsonInput, JsonEditor, validateJson } from './components/json-input';
export { Toaster } from './components/sonner';
export { Dock, DockIcon, dockVariants } from './components/dock';
export { PageHeader } from './components/page-header';
export { FlickeringGrid } from './components/flickering-grid';
export { MotionGrid, type MotionGridProps, type FrameDot, type Frame, type Frames } from './components/motion-grid';
export { ProgressiveBlur } from './components/progressive-blur';
export { ProgressiveBlurScrollContainer } from './components/progressive-blur-scroll-container';
export { ResponsiveDiagram } from './components/responsive-diagram';
export {
	PortalRoot,
	usePortalContext,
	useRootPortalContainer,
	useInModalOverlay,
	useFloatingOverlayPortalProps,
	ModalPortalScope,
	PORTAL_ROOT_ID,
	type OverlayLayer,
	type FloatingPortalStrategy,
	type FloatingZIndex,
} from '@constructive-io/ui/portal';
export { UnlinkButton } from './components/unlink-button';
export { HoldToDeleteButton, type HoldToDeleteButtonProps } from './components/hold-to-delete-button';
export { MfaCodeForm, type MfaCodeFormProps, type MfaCodeMode, type MfaDeliveryMethod } from './components/mfa-code-form';

// Complex subsystems
export * from './components/auth-security';
export * from './components/contact-fields';
export * from './components/stack';
export * from './components/settings-cards';
export * from './components/spatial-inputs';
export * from './components/developer-fields';
export * from './components/form-field-variants';
export * from './components/toast';

// AI / agentic surfaces
export * from './components/ai';
export * from './components/coding-agent/cards';
export * from './components/column-top-bar';
export * from './components/confirm-dialog';
export * from './components/constructive-icon';
export * from './components/constructive-loader';
export * from './components/key-caps';
export * from './components/markdown-editor';
export * from './components/refresh-button';
export * from './components/shimmer';
export * from './components/upgrade-button';

// Logic & scheduling field components
export {
	WeeklySchedule,
	type WeeklyScheduleDay,
	type WeeklyScheduleValue,
	type WeeklyScheduleProps,
} from './components/weekly-schedule';
export {
	TimeZoneOverlap,
	computeTimeZoneOverlap,
	type TimeZoneWindow,
	type TimeZoneOverlapProps,
} from './components/time-zone-overlap';
export {
	AvailabilitySlots,
	type AvailabilitySlot,
	type AvailabilitySlotsProps,
} from './components/availability-slots';
export {
	DurationPicker,
	type DurationValue,
	type DurationPickerProps,
} from './components/duration-picker';
export {
	ConditionBuilder,
	type ConditionCombinator,
	type ConditionRule,
	type ConditionGroupValue,
	type ConditionFieldOption,
	type ConditionOperatorOption,
	type ConditionBuilderProps,
} from './components/condition-builder';
export {
	FormulaField,
	evaluateFormulaTokens,
	type FormulaTone,
	type FormulaOperator,
	type FormulaToken,
	type FormulaVariable,
	type FormulaFieldProps,
} from './components/formula-field';
export {
	FieldMapping,
	type FieldMappingIcon,
	type FieldMappingNode,
	type FieldMappingEdge,
	type FieldMappingProps,
} from './components/field-mapping';
export {
	PermissionsMatrix,
	type PermissionRoleIcon,
	type PermissionRole,
	type PermissionAction,
	type PermissionsMatrixValue,
	type PermissionsMatrixProps,
} from './components/permissions-matrix';
export {
	KeyValuePairs,
	type KeyValuePair,
	type KeyValuePairsProps,
} from './components/key-value-pairs';
export {
	RecordTree,
	type RecordTreeNode,
	type RecordTreeProps,
} from './components/record-tree';
export {
	RangeSlider,
	type RangeSliderValue,
	type RangeSliderProps,
} from './components/range-slider';
export {
	SignaturePad,
	type SignatureFontStyle,
	type SignatureMode,
	type SignaturePadProps,
	type SignatureValue,
} from './components/signature-pad';
export {
	SlugField,
	slugify,
	type SlugFieldProps,
} from './components/slug-field';
export {
	COMMON_LOCALES,
	FormLocaleProvider,
	useFormLocale,
	type FormLocaleProviderProps,
	type LocaleInput,
	type LocaleOption,
} from './components/form-locale';
export { LocaleSwitcher, type LocaleSwitcherProps, type LocaleSwitcherVariant } from './components/locale-switcher';
export {
	TranslationsField,
	translationsFromRows,
	translationsToRows,
	type TranslationControl,
	type TranslationRow,
	type TranslationRowsBinding,
	type TranslationsFieldProps,
	type TranslationsValue,
} from './components/translations-field';

// Decorative form blocks & generic media/matrix/draw fields
export {
	FormTitle,
	StaticText,
	StaticImage,
	StaticVideo,
	FormDivider,
	FormSpacer,
	type FormTitleSize,
	type FormTitleAlign,
	type FormTitleProps,
	type StaticTextTone,
	type StaticTextVariant,
	type StaticTextProps,
	type StaticMediaAspectRatio,
	type StaticImageVariant,
	type StaticImageProps,
	type StaticVideoProps,
	type FormDividerProps,
	type FormSpacerSize,
	type FormSpacerProps,
} from './components/decorative-blocks';
export {
	MatrixField,
	type MatrixMode,
	type MatrixOption,
	type MatrixValue,
	type MatrixFieldProps,
} from './components/matrix-field';
export {
	DrawField,
	type DrawStrokeColor,
	type DrawTool,
	type DrawStroke,
	type DrawValue,
	type DrawFieldProps,
} from './components/draw-field';
export {
	VideoUploadField,
	type VideoUploadValue,
	type VideoUploadFieldProps,
} from './components/video-upload-field';
export {
	AudioUploadField,
	type AudioUploadValue,
	type AudioUploadFieldProps,
} from './components/audio-upload-field';
export {
	TokenAmountField,
	SwapPairField,
	DEFAULT_TOKENS,
	DEFAULT_SLIPPAGE_PRESETS,
	type TokenOption,
	type TokenAmountValue,
	type TokenAmountFieldProps,
	type SwapPairValue,
	type SwapPairFieldProps,
} from './components/token-amount-field';
export {
	InlineSubmitField,
	type InlineSubmitFieldProps,
} from './components/inline-submit-field';
export {
	SliderInputField,
	type SliderInputFieldProps,
} from './components/slider-input-field';
