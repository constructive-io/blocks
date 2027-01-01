# Cross-field rules engine (`blocks-schema`)

Constructive UI documents use a pure, zero-`eval` JSON AST rules engine defined
in `blocks-schema` (`packages/blocks-schema/src/rules.ts`). The exact same
evaluator runs on client and server (SSR, form validation, submission payload
filtering, and agent authoring).

## Condition AST (`RuleCondition`)

Every conditional prop takes a `RuleCondition`:

- **Leaf predicate (`FieldCondition`)**: `{ field, operator, value?, flags?, id? }`
  - `field`: dotted path (e.g. `"address.country"`) or flat key.
  - `operator` (`RULE_OPERATORS`, 14 operators): `'eq'`, `'neq'`, `'gt'`,
    `'gte'`, `'lt'`, `'lte'`, `'in'`, `'notIn'`, `'contains'`, `'startsWith'`,
    `'endsWith'`, `'isEmpty'`, `'isNotEmpty'`, `'matches'` (bounded safe regex
    with optional `flags` restricted to `i`, `m`, `u`; validated by
    `isSafeRegexPattern`).
  - `value`: literal or `{ fieldRef: "other_field" }` (`FieldRef`, checked via
    `isFieldRef`) to compare two fields dynamically.
- **Logical combinators**:
  - `AllCondition`: `{ all: RuleCondition[] }`
  - `AnyCondition`: `{ any: RuleCondition[] }`
  - `NotCondition`: `{ not: RuleCondition }`
  - `ConditionGroupCondition`: `{ combinator: 'AND' | 'OR', rules: RuleCondition[] }`
    (output of `ConditionBuilder`; accepted directly by `evaluateCondition` or
    normalized via `fromConditionGroup`).

## Node rule props (`UINodeProps`)

| Prop | Type | Behavior |
| --- | --- | --- |
| `visibleWhen` | `RuleCondition` | Show node only when true; hidden fields can be stripped from submission payloads |
| `disabledWhen` | `RuleCondition` | Disable control when true |
| `readOnlyWhen` | `RuleCondition` | Make field read-only when true |
| `requiredWhen` | `RuleCondition` | Dynamically require field when true |
| `computed` | `ComputedExpression` | Derive field value reactively from other fields |
| `dependsOn` | `string[]` | Upstream field names whose changes reset this field |
| `resetWhen` | `RuleCondition \| ResetRule` | Clear or reset field to `ResetRule.value` when condition matches |
| `optionsWhen` | `DynamicOptionsRule[]` | Replace (`options`) or filter (`allowValues` / `excludeValues`) choice options when `when` matches |
| `validateWhen` / `rules` | `CrossFieldValidationRule[]` | Cross-field invariants (`when` must hold, or `invalidWhen` must be false) with custom `message` |

## Computed expression AST (`ComputedExpression`)

Supports literals (`string | number | boolean | null`), `{ fieldRef }`, and
safe pure operations:

- Arithmetic: `{ op: 'add' | 'sub' | 'mul' | 'div', args }` and `{ op: 'round', value, decimals? }`
- Strings: `{ op: 'concat', args, separator? }`, `{ op: 'slugify', value }`, `{ op: 'lower', value }`, `{ op: 'upper', value }`
- Branching / fallback: `{ op: 'if', when, then, else }` and `{ op: 'coalesce', args }`

## Runtime helpers exported by `blocks-schema`

- Evaluation: `evaluateCondition`, `evaluateComputed`, `resolveDynamicOptions`,
  `resolveNodeRuleProps`, `isNodeVisible`, `collectVisibleFieldNames`
- Dependency & cycle checks: `collectConditionDependencies`,
  `collectExpressionDependencies`, `detectRuleCycles`
- Reactive state transitions: `computeInitialValues`, `applyReactiveRules`,
  `applyReactiveChanges`
- Validation & submission: `validateNodeRules`, `checkField`, `checkFields`,
  `validateDocumentValues`, `buildSubmissionValues`, `repeaterItemScope`

## Example (`UIDocument` snippet)

```json
{
  "type": "Section",
  "key": "pricing",
  "children": [
    {
      "type": "Select",
      "key": "plan",
      "props": { "name": "plan", "label": "Plan", "options": ["free", "pro", "enterprise"] }
    },
    {
      "type": "NumberInput",
      "key": "seats",
      "props": {
        "name": "seats",
        "label": "Seats",
        "visibleWhen": { "field": "plan", "operator": "neq", "value": "free" },
        "requiredWhen": { "field": "plan", "operator": "in", "value": ["pro", "enterprise"] }
      }
    },
    {
      "type": "CurrencyInput",
      "key": "monthly_total",
      "props": {
        "name": "monthly_total",
        "label": "Monthly total",
        "readOnly": true,
        "computed": {
          "op": "round",
          "decimals": 2,
          "value": { "op": "mul", "args": [{ "fieldRef": "seats" }, 29] }
        }
      }
    },
    {
      "type": "Select",
      "key": "support_tier",
      "props": {
        "name": "support_tier",
        "label": "Support tier",
        "dependsOn": ["plan"],
        "options": ["community", "priority", "dedicated"],
        "optionsWhen": [
          { "when": { "field": "plan", "operator": "eq", "value": "free" }, "allowValues": ["community"] }
        ]
      }
    },
    {
      "type": "DatePicker",
      "key": "end_date",
      "props": {
        "name": "end_date",
        "label": "End date",
        "validateWhen": [
          {
            "when": { "field": "end_date", "operator": "gte", "value": { "fieldRef": "start_date" } },
            "message": "End date must be on or after start date."
          }
        ]
      }
    }
  ]
}
```
