# 10. Keywords & Grammar Reference

[← Execution Model, Canvas, Playback & Error Handling](09-execution-model.md) · [Reference Index](README.md) · [Language Guide →](../README.md)

## Plain-Language Summary

This chapter collects every reserved word in `aniproc` alongside a compact cheat sheet of all language instruction patterns. Keep this page handy when naming variables or building tools such as syntax highlighters and parsers.

---

## 10.1 Keyword Rules

- **Case-sensitive**: Reserved keywords are strictly lowercase. Do not use exact lowercase keywords when naming shapes, groups, points, paths, variables, collections, or activities. This includes the shape types: `square`, `circle`, `triangle`, and `oval` are keywords, while `Square` is just an identifier.
  - Example: `is` is reserved, whereas `Is` or `IS` is valid as an identifier.
- **Contextual phrasing**: Many keywords act as natural-language connectors (`is`, `in`, `with`, `from`, `to`) whose role is determined by the surrounding instruction.

---

## 10.2 Core Reserved Keywords

The language specification reserves the following 59 core keywords:

| Category | Reserved Keywords |
| :--- | :--- |
| **Declarations & Types** | `shape`, `square`, `circle`, `triangle`, `oval`, `group`, `point`, `path`, `number`, `string`, `activity` |
| **Connectors & Assignment** | `is`, `with`, `have`, `contains`, `from`, `to`, `in`, `none`, `random` |
| **Properties & Sub-Properties** | `border`, `text`, `background`, `position`, `color`, `weight`, `format`, `vertical`, `horizontal`, `width`, `height` |
| **Motion, Paths, Layering & Directions** | `move`, `along`, `draw`, `erase`, `line`, `curve`, `start`, `via`, `close`, `goes`, `front`, `back`, `up`, `left`, `right` |
| **Units (Time & Angle)** | `milliseconds`, `seconds`, `minutes`, `deg`, `rad` |
| **Control Flow & Logic** | `when`, `while`, `and`, `or`, `not`, `greater`, `less`, `equals` |

<details>
<summary>Alphabetical list of all 59 core reserved keywords</summary>

`activity`, `along`, `and`, `back`, `background`, `border`, `circle`, `close`, `color`, `contains`, `curve`, `deg`, `draw`, `equals`, `erase`, `format`, `from`, `front`, `goes`, `greater`, `group`, `have`, `height`, `horizontal`, `in`, `is`, `left`, `less`, `line`, `milliseconds`, `minutes`, `move`, `none`, `not`, `number`, `or`, `oval`, `path`, `point`, `position`, `rad`, `random`, `right`, `seconds`, `shape`, `square`, `start`, `string`, `text`, `to`, `triangle`, `up`, `vertical`, `via`, `weight`, `when`, `while`, `width`, `with`

</details>

---

## 10.3 Additional Contextual Words in Language Syntax

The following words also appear in `aniproc` syntax rules, anchors, helpers, stroke styles, transition curves, and examples, and should be treated as contextual keywords by parsers and highlighters (avoid using them as identifiers for clarity):

| Category | Contextual Words |
| :--- | :--- |
| **Geometry, Anchors & Read-Only Properties** | `anchor`, `center`, `top`, `bottom`, `top-left`, `top-right`, `bottom-left`, `bottom-right`, `orientation`, `size`, `length`, `radius`, `base`, `major`, `minor` |
| **Animations, Motion Options & Concurrency** | `resize`, `rotate`, `recolor`, `wait`, `down`, `offset`, `pivot`, `at`, `percent`, `reverse`, `facing`, `async` |
| **Transition Curves** | `linear`, `ease`, `ease-in`, `ease-out`, `ease-in-out` |
| **Text & Stroke Formats** | `normal`, `bold`, `italics`, `underline`, `style`, `solid`, `dashed`, `dotted` |
| **Control Flow, Sets & Calls** | `then`, `else`, `than`, `set`, `of`, `do`, `add`, `remove`, `get`, `item` |
| **String & Math Helpers** | `concatenate`, `operation`, `sin`, `cos`, `tan`, `pow`, `sqrt`, `log`, `log10`, `abs`, `round`, `floor`, `ceil`, `min`, `max` |

---

## 10.4 Master Instruction Pattern Summary

Using the reference notation (`{}` = variable, `|` = choice, `[]` = list/optional group, `,` = separator):

```text
# 1. Variables, Reassignment & Built-in Helpers
number {id} is {number}
string {id} is {quotedString}
{id} is {number | quotedString | $var | helper}
[number] {id} is random from {min} to {max}
[string] {id} is concatenate [{val1}, {val2}, ...] with {separatorString}
[number] {id} is operation of {arithmeticExpression}
[number] {id} is {sin | cos | tan | sqrt | log | log10 | abs | round | floor | ceil} of {value}
[number] {id} is {pow | min | max} of [{val1}, {val2}, ...]

# 2. Shapes & Properties
shape {id} is {square | circle | triangle | oval} [with {propertyGroups}]
{targetId} have {propertyGroups}
{targetId} have none {property}
{targetId} contains {string | $var}

# 3. Animations & Concurrency
[async] move {targetId} {amount} {up | down | left | right} [and {amount} {direction}] [in {time} {unit}] [with {curve}]
[async] move {targetId} to {referenceId} [with {amount} {direction} offset [and {curve}]]
[async] rotate {targetId} {angle}{deg | rad} {left | right} [in {time} {unit}] [with {curve}]
[async] resize {shapeId} {geometryProp} {decimal | number percent} [in {time} {unit}] [with {curve}]
[async] resize {targetId} {size | size width | size height} {decimal | number percent} [in {time} {unit}] [with pivot at {pivot} [and {curve}]]
[async] recolor {targetId} {background | border | text} {colorString | $var} [in {time} {unit}] [with {curve}]
wait [{time} {unit} | async]

# 4. Control Flow
when {condition} then
	{instructions}
[else
	{instructions}]

while {condition}
	{instructions}

# 5. Collections & Reusable Activities
set {setId} of [{item1}, {item2}, ...]
add {item} to {setId}
remove {item} from {setId}
{id} is get {index} item from {setId}
item {index} from {setId} is {newItem}

while {itemVar} in {setId}
	{instructions}

activity {activityId} [with {param1}, {param2}, ...]
	{instructions}

do {activityId} [with {arg1}, {arg2}, ...]

# 6. Visual Hierarchy & Shape Grouping
{elementId} goes {front | back} [from {referenceElementId}]
{elementId} have {front | back} [from {referenceElementId}]
group {groupId} of [{member1}, {member2}, ...] [with {propertyGroups}]
add {shapeOrGroup} to {groupId}
remove {shapeOrGroup} from {groupId}

# 7. Points, Paths & Motion Paths
point {pointId} is {v} vertical and {h} horizontal
path {pathId} is line from {startTarget} to {endTarget} [with {propertyGroups}]
path {pathId} [with {propertyGroups}]
	start at {target}
	line to {target}
	curve to {target} via {c1} [and {c2}]
	[close]
[async] draw {pathId} [in {time} {unit}] [with {curve}]
[async] erase {pathId} [in {time} {unit}] [with {curve}]
[async] move {targetId} along {pathId} [from {start} percent to {end} percent] [in {time} {unit}] [with {curve} [and {reverse | facing | offset}]]
```
