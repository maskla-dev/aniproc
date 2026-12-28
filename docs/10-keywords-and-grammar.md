# 10. Keywords & Grammar Reference

[← Execution Model, Canvas, Playback & Error Handling](09-Execution-Model) · [Reference Index](Home) · [Next: Mathematical Structure & Automata (DFA) →](11-Mathematical-Structure-and-Automata)

## Plain-Language Summary

This chapter collects every reserved word in `aniproc` alongside a compact cheat sheet of all language instruction patterns. Keep this page handy when naming variables or building tools such as syntax highlighters and parsers.

---

## 10.1 Keyword & Identifier Rules

- **Case-separated namespaces**: Built-in keywords (Section 10.2) and contextual syntax words (Section 10.3) are strictly **lowercase**, whereas **every user-defined identifier must begin with an uppercase letter (`[A-Z][A-Za-z0-9_]*`)** ([Chapter 1 §1.4](01-Lexical-Structure#14-identifiers-custom-names)).
  - Example: `square`, `is`, `size`, and `min` are built-in lowercase syntax words, while `Square`, `Is`, `Size`, and `Min` are valid user-defined identifiers that never collide with keywords.
- **Contextual phrasing**: Many keywords act as natural-language connectors (`is`, `in`, `with`, `from`, `to`, `of`, `at`) whose role is determined by the surrounding instruction.

---

## 10.2 Core Reserved Keywords

The language specification reserves the following **81 core keywords** (covering all declarations, statement-starting verbs, control-flow clauses, unified `up`/`down`/`left`/`right`/`center` spatial indicators, and core helpers):

| Category | Reserved Keywords |
| :--- | :--- |
| **Declarations & Types** | `shape`, `square`, `rectangle`, `circle`, `triangle`, `oval`, `group`, `point`, `path`, `number`, `string`, `set`, `activity` |
| **Connectors, Assignment & Helpers** | `is`, `of`, `at`, `with`, `have`, `contains`, `from`, `to`, `in`, `none`, `current`, `random`, `operation`, `concatenate`, `do`, `add`, `remove`, `get`, `item` |
| **Properties & Read-Only Sub-Properties** | `border`, `text`, `background`, `position`, `color`, `weight`, `format`, `horizontal`, `vertical`, `width`, `height` |
| **Animations, Paths, Layering & Compass/Directions** | `move`, `resize`, `rotate`, `recolor`, `wait`, `async`, `along`, `draw`, `erase`, `line`, `curve`, `start`, `via`, `close`, `goes`, `front`, `back`, `up`, `down`, `center`, `left`, `right` |
| **Units (Time & Angle)** | `milliseconds`, `seconds`, `minutes`, `deg`, `rad` |
| **Control Flow & Logic** | `when`, `then`, `else`, `while`, `and`, `or`, `not`, `greater`, `less`, `equals`, `than` |

<details>
<summary>Alphabetical list of all 81 core reserved keywords</summary>

`activity`, `add`, `along`, `and`, `async`, `at`, `back`, `background`, `border`, `center`, `circle`, `close`, `color`, `concatenate`, `contains`, `current`, `curve`, `deg`, `do`, `down`, `draw`, `else`, `equals`, `erase`, `format`, `from`, `front`, `get`, `goes`, `greater`, `group`, `have`, `height`, `horizontal`, `in`, `is`, `item`, `left`, `less`, `line`, `milliseconds`, `minutes`, `move`, `none`, `not`, `number`, `of`, `operation`, `or`, `oval`, `path`, `point`, `position`, `rad`, `random`, `recolor`, `rectangle`, `remove`, `resize`, `right`, `rotate`, `seconds`, `set`, `shape`, `square`, `start`, `string`, `text`, `than`, `then`, `to`, `triangle`, `up`, `vertical`, `via`, `wait`, `weight`, `when`, `while`, `width`, `with`

</details>

---

## 10.3 Additional Contextual Words in Language Syntax

The following lowercase words appear in `aniproc` property options, math helpers, stroke styles, and transition curves, and are interpreted contextually in their respective positions (because user-defined variables always begin with an uppercase letter `A-Z`, these words never collide with variable names):

| Category | Contextual Words |
| :--- | :--- |
| **Geometry & Read-Only Properties** | `anchor`, `orientation`, `size`, `length`, `radius`, `hypotenuse`, `adjacent`, `opposite`, `major`, `minor` |
| **Animation Modifiers & Units** | `offset`, `pivot`, `percent`, `reverse`, `facing` |
| **Transition Curves** | `linear`, `ease`, `ease-in`, `ease-out`, `ease-in-out` |
| **Text & Stroke Formats** | `normal`, `bold`, `italics`, `underline`, `style`, `solid`, `dashed`, `dotted` |
| **Math Calculation Helpers** | `sin`, `cos`, `tan`, `pow`, `sqrt`, `log`, `log10`, `abs`, `round`, `floor`, `ceil`, `min`, `max` |

---

## 10.4 Master Instruction Pattern Summary

Using the reference notation (`{}` = variable, `|` = choice, `[]` = list/optional group, `,` = separator):

```text
# Identifier Rule (All User-Defined Names Must Start With an Uppercase Letter A-Z)
# {Id} := [A-Z][A-Za-z0-9_]*

# Compass Indicator Helper Rule (Space-Separated; Same-Axis Pairs Like 'up down' or 'left right' Rejected; 'top'/'bottom' Retired)
# {compass} := up | center | down | left | right | {up | center | down} {left | center | right} | {left | center | right} {up | center | down}

# 1. Variables, Reassignment & Built-in Helpers (Top-Level Declarations; 'is' Mutates Existing Bindings)
number {Id} is {number}
string {Id} is {quotedString}
{Id} is {number | quotedString | ({h}, {v}) | {compass} | $Var | helper | getExpression}
[number] {Id} is random from {min} to {max}
[string] {Id} is concatenate [{val1}, {val2}, ...] with {separatorString}
[number] {Id} is operation of {arithmeticExpression}
[number] {Id} is {sin | cos | tan | sqrt | log | log10 | abs | round | floor | ceil} of {value}
[number] {Id} is {pow | min | max} of [{val1}, {val2}, ...]

# 2. Shapes & Properties (Grouped, Position 'at', & Direct Assignments)
shape {Id} is {square | rectangle | circle | triangle | oval} [with {propertyAssignments}]
{TargetId} have {propertyAssignments}
  # Grouped:  {border | text | background} {val1} {subProp1} [and {val2} {subProp2}]
  # Position: position at {({h | current}, {v | current}) | PointId | $Point | {compass}}
  # Anchor:   anchor {compass}
  # Direct:   {length | radius | width | height | hypotenuse | adjacent | opposite | major | minor | orientation} {val} | {front | back} [from {RefId}]
{TargetId} have none {border | background | text | position | anchor | draw}
{TargetId} contains {string | $Var}

# 3. Animations & Concurrency (Order-Independent 'with' Modifiers; Canvas-Axis 'percent' on Move & Offset)
[async] move {TargetId} {number | number percent | $Var} {up | down | left | right} [and {amount} {direction}] [in {time} {unit}] [with {curve}]
[async] move {TargetId} to {ReferenceId | {compass}} [in {time} {unit}] [with {{amount} {direction} offset | curve} [and ...]]
[async] rotate {TargetId} {{angle}{deg | rad} {left | right} | to {ReferenceId}} [in {time} {unit}] [with {curve}]
[async] resize {ShapeId} {geometryProp} {{decimal | number percent} | to {ReferenceShapeId}} [in {time} {unit}] [with {curve}]
[async] resize {TargetId} {size | size width | size height} {{decimal | number percent} | to {ReferenceId}} [in {time} {unit}] [with {pivot at {pivot} | curve} [and ...]]
[async] recolor {TargetId} {background | border | text} {{colorString | $Var} | to {ReferenceId}} [in {time} {unit}] [with {curve}]
wait [{time} {unit} | async]

# 4. Control Flow (horizontal & vertical Used Strictly for Property Reads)
when {condition} then
	{instructions}
[else
	{instructions}]

while {condition}
	{instructions}

# 5. Collections (1-Based Indexing) & Reusable Activities (Pass-by-Reference Mutation, Never Local Creation)
set {SetId} of [{item1}, {item2}, ...]
add {item} to {SetId}
remove {item} from {SetId}
[shape | group | point | path | number | string] {Id} is get {1BasedIndex} item from {SetId}
item {1BasedIndex} from {SetId} is {newItem}

while {LocalItemVar} in {SetId}
	{instructions}

activity {ActivityId} [with {Param1}, {Param2}, ...]
	{mutatingInstructions}

do {ActivityId} [with {Arg1}, {Arg2}, ...]

# 6. Visual Hierarchy & Shape Grouping (Empty Groups Are Not Displayed)
{ElementId} goes {front | back} [from {ReferenceElementId}]
{ElementId} have {front | back} [from {ReferenceElementId}]
group {GroupId} of [{Member1}, {Member2}, ...] [with {propertyAssignments}]
add {ShapeOrGroup} to {GroupId}
remove {ShapeOrGroup} from {GroupId}

# 7. Points, Paths & Motion Paths (Explicit Parentheses on Point Literals)
point {PointId} is {({h | current}, {v | current}) | {compass}}
path {PathId} is line from {startPoint} to {endPoint} [with {propertyAssignments}]
path {PathId} [with {propertyAssignments}]
	start at {({h}, {v}) | PointId | ShapeId | {compass}}
	line to {({h}, {v}) | PointId | ShapeId | {compass}}
	curve to {({h}, {v}) | PointId | ShapeId | {compass}} via {c1} [and {c2}]
	[close]
[async] draw {PathId} [in {time} {unit}] [with {curve}]
[async] erase {PathId} [in {time} {unit}] [with {curve}]
[async] move {TargetId} along {PathId} [from {start} percent to {end} percent] [in {time} {unit}] [with {curve | reverse | facing | offset} [and ...]]
```
