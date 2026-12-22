# 8. Keywords & Grammar Reference

[← Execution Model & Concurrency](07-execution-model.md) · [Reference Index](README.md) · [Language Guide →](../README.md)

## Plain-Language Summary

This chapter collects every reserved word in `aniproc` alongside a compact cheat sheet of all language instruction patterns. Keep this page handy when naming variables or building tools such as syntax highlighters and parsers.

---

## 8.1 Keyword Rules

- **Case-sensitive**: Reserved keywords are strictly lowercase. Do not use exact lowercase keywords when naming shapes, variables, collections, or activities. This includes the shape types: `square`, `circle`, `triangle`, and `oval` are keywords, while `Square` is just an identifier.
  - Example: `is` is reserved, whereas `Is` or `IS` is valid as an identifier.
- **Contextual phrasing**: Many keywords act as natural-language connectors (`is`, `in`, `with`, `from`, `to`) whose role is determined by the surrounding instruction.

---

## 8.2 Core Reserved Keywords

The `v0.1.0` language specification reserves the following 46 core keywords:

| Category | Reserved Keywords |
| :--- | :--- |
| **Declarations & Types** | `shape`, `square`, `circle`, `triangle`, `oval`, `number`, `string`, `activity` |
| **Connectors & Assignment** | `is`, `with`, `have`, `contains`, `from`, `to`, `in`, `none`, `random` |
| **Properties & Sub-Properties** | `border`, `text`, `background`, `position`, `color`, `weight`, `format`, `vertical`, `horizontal`, `width`, `height` |
| **Motion & Directions** | `move`, `up`, `left`, `right` |
| **Units (Time & Angle)** | `miliseconds`, `seconds`, `minutes`, `deg`, `rad` |
| **Control Flow & Logic** | `when`, `while`, `and`, `or`, `not`, `greater`, `less`, `equals` |

<details>
<summary>Alphabetical list of all 46 core reserved keywords</summary>

`activity`, `and`, `background`, `border`, `circle`, `color`, `contains`, `deg`, `equals`, `format`, `from`, `greater`, `have`, `height`, `horizontal`, `in`, `is`, `left`, `less`, `miliseconds`, `minutes`, `move`, `none`, `not`, `number`, `or`, `oval`, `position`, `rad`, `random`, `right`, `seconds`, `shape`, `square`, `string`, `text`, `to`, `triangle`, `up`, `vertical`, `weight`, `when`, `while`, `width`, `with`

</details>

---

## 8.3 Additional Contextual Words in `v0.1.0` Syntax

The following words also appear in `aniproc` syntax rules, built-in shapes, transition curves, and examples, and should be treated as contextual keywords by parsers and highlighters (avoid using them as identifiers for clarity):

| Category | Contextual Words |
| :--- | :--- |
| **Geometry & Read-Only Properties** | `orientation`, `size`, `length`, `radius`, `base`, `major`, `minor`, `center` |
| **Animations & Concurrency** | `resize`, `rotate`, `recolor`, `down`, `offset`, `async` |
| **Transition Curves** | `linear`, `ease`, `ease-in`, `ease-out`, `ease-in-out` |
| **Text Formats** | `normal`, `bold`, `italics`, `underline` |
| **Control Flow, Sets & Calls** | `then`, `else`, `than`, `set`, `of`, `do` |

---

## 8.4 Master Instruction Pattern Summary

Using the reference notation (`{}` = variable, `|` = choice, `[]` = list/optional group, `,` = separator):

```text
# 1. Variables & Random Helper
number {id} is {number}
number {id} is random from {min} to {max}
string {id} is {quotedString}

# 2. Shapes & Properties
shape {id} is {square | circle | triangle | oval} [with {propertyGroups}]
{shapeId} have {propertyGroups}
{shapeId} have none {property}
{shapeId} contains {string | $var}

# 3. Animations & Concurrency
[async] move {shapeId} {amount} {up | down | left | right} [and {amount} {direction}] [in {time} {unit}] [with {curve}]
[async] move {shapeId} to {targetShapeId} [with {amount} {direction} offset [and {curve}]]
[async] rotate {shapeId} {angle}{deg | rad} {left | right} [in {time} {unit}] [with {curve}]
[async] resize {shapeId} ... [in {time} {unit}] [with {curve}]
[async] recolor {shapeId} ... [in {time} {unit}] [with {curve}]

# 4. Control Flow
when {condition} then
	{instructions}
[else
	{instructions}]

while {condition}
	{instructions}

# 5. Collections & Reusable Activities
set {setId} of [{item1}, {item2}, ...]

while {itemVar} in {setId}
	{instructions}

activity {activityId} with [{param1}, {param2}, ...]
	{instructions}

do {activityId} with [{arg1}, {arg2}, ...]
```
