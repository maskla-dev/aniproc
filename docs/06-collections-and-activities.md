# 6. Collections & Activities

[← Expressions & Control Flow](05-control-flow.md) · [Reference Index](README.md) · [Next: Visual Hierarchy & Shape Grouping →](07-hierarchy-and-grouping.md)

## Plain-Language Summary

When an illustration involves several shapes doing similar things, **Collections (`set`)** let you group items into a single named list, and **Activities (`activity` / `do`)** let you save a sequence of instructions as a reusable routine you can call whenever you need it.

---

## 6.1 Collections (`set ... of`)

A `set` groups multiple existing shapes, strings, or numbers under one initial-uppercase identifier so you can step through them one by one. Elements in a `set` are stored and accessed **by reference** (see Section 6.5). *(If you instead want multiple shapes locked together so they move, rotate, and resize as one combined shape, use `group` in [Chapter 7](07-hierarchy-and-grouping.md#72-shape-grouping-group).)*

### Syntax Pattern

```text
set {CollectionIdentifier} of [{item1}, {item2}, ...]
```

### Type Consistency Rule

> [!TIP]
> **Keep all items in a `set` of the same type.**
> Mixing shapes with numbers or strings in the same `set` can cause property-access or type-incompatibility errors when iterating through the collection.

### Example

```aniproc
shape Square1 is square
shape Square2 is square
shape Square3 is square
shape Square4 is square

set ShapesCollection of Square1, Square2, Square3, Square4
```

---

## 6.2 Iterating Over a Collection (`while ... in`)

Use `while {ItemIdentifier} in {CollectionIdentifier}` to run an indented block once for each element in the `set` (from 1-based position `1` through the last item). Inside the block, reference the current item with `$ItemIdentifier` (or `${ItemIdentifier}`).

### Syntax Pattern

```text
while {ItemIdentifier} in {CollectionIdentifier}
	{indentedInstructions}
```

### Scoping & Reference Mutability Rules

1. **Sole local variable in `aniproc`**: Across the entire language, **`while {ItemIdentifier} in {CollectionIdentifier}` is the only construct that creates a block-local variable**. `{ItemIdentifier}` (an initial-uppercase identifier `[A-Z][A-Za-z0-9_]*` that must not shadow an already-declared outer script variable or enclosing parameter/loop variable) exists strictly inside that `while` block and disappears when the loop finishes.
2. **Bound by reference (Section 6.5)**: On each iteration, `{ItemIdentifier}` binds **by reference** to the current item in `{CollectionIdentifier}`—never a disconnected copy. Animating or updating `$ItemIdentifier` (`move $CurrentShape ...`, `$CurrentShape have ...`, or reassigning `ItemIdentifier is ...`) mutates the underlying item/slot directly, while any other variable assignment inside the loop body mutates an existing outer variable (never creating another local variable).
3. **Live collection reference**: Because `{CollectionIdentifier}` is iterated directly by reference (without hidden snapshot copying), replacing an element with `item {index} from {CollectionIdentifier} is ...` updates the live collection, `add` appends items to the end that the live 1-based cursor visits in order, and `remove` shifts live indices in place.

> [!CAUTION]
> Avoid running `add` or `remove` on the exact same `set` currently being iterated by `while ... in` unless you deliberately want to grow or shrink the live loop in flight (`add` without a stopping condition will keep extending the loop).

### Example

```aniproc
set ShapesCollection of Square1, Square2, Square3, Square4

while CurrentShape in ShapesCollection
	move $CurrentShape to TargetShape with ease
```

---

## 6.3 Changing a Collection (`add`, `remove`)

Collections are mutated in place at any point in a script.

### Syntax Pattern

```text
add {item} to {SetIdentifier}
remove {item} from {SetIdentifier}
```

- **`add`** appends `{item}` (by reference when `{item}` is a variable) to the end of the collection.
- **`remove`** removes the **first matching occurrence** of `{item}` (from 1-based index `1` onward) from the collection. The underlying element itself (for example, a shape) still exists and stays on screen; it is only no longer part of `{SetIdentifier}`.
- **Missing item throws a runtime error**: Attempting to `remove` an item that is **not currently present** in `{SetIdentifier}` immediately halts playback with an explicit runtime error ([Chapter 9 §9.7.2](09-execution-model.md#972-runtime-errors-explicit-plain-language-cause)).

### Example

```aniproc
set Deck of Card1, Card2
add Card3 to Deck
remove Card1 from Deck
# Deck now holds Card2 (index 1), Card3 (index 2)
```

---

## 6.4 Reading & Replacing Items by Position (`get`, `item`)

Each item in a collection has a **1-based** numbered position (its **index**, starting at **`1`** for the first item up to **`N`**, the collection's item count).

### Syntax Pattern

```text
[shape | group | point | path | number | string] {Identifier} is get {index} item from {SetIdentifier}
item {index} from {SetIdentifier} is {newItem}
```

- **1-based indexing**: Position `1` is the first item, `2` is the second item, and `N` is the last item *(when converting a `point` to a `set` per [Chapter 2 §2.6](02-types-and-values.md#26-automatic-type-conversion-type-compatibility), item `1` is `horizontal` and item `2` is `vertical`)*.
- **Out-of-range runtime error**: `{index}` (a number literal or numeric `$Var`) must evaluate to a whole integer satisfying `1 ≤ index ≤ N`. Any index `< 1` (including `0` and negative numbers), `> N` (including accessing an empty `set`), or fractional non-integer (`1.5`) stops playback with an explicit **runtime error** ([Chapter 9 §9.7.2](09-execution-model.md#972-runtime-errors-explicit-plain-language-cause)).
- **Reference binding & mutability (Section 6.5)**: Prefixing `{Identifier}` with a type keyword at top level declares a variable bound **by reference** to the retrieved collection item (never a detached copy); omitting the type keyword mutates an existing variable binding. `item {index} from {SetIdentifier} is {newItem}` mutates `{SetIdentifier}` in place at position `{index}`.

### Example

```aniproc
set Deck of Card1, Card2, Card3

shape TopCard is get 1 item from Deck
move $TopCard 40 up

item 1 from Deck is Card4
```

---

## 6.5 Activities (`activity` and `do`)

An `activity` packages one or more indented instructions into a named, reusable routine that **mutates caller and outer variables directly by reference—never creating local variables**.

### Declaring an Activity

```text
activity {ActivityIdentifier} with [{Param1}, {Param2}, ...]
	{indentedInstructions}
```

### Variable Scoping, Mutation & Pass-by-Reference Rules

1. **Pass by reference (all types)**: Every variable passed via `do {ActivityIdentifier} with {Arg1}, {Arg2}, ...`—across **all** types (`shape`, `group`, `point`, `path`, `set`, `number`, and `string`)—is **passed by reference**. Animating `$Param`, mutating a collection/point through `$Param`, or reassigning `Param is ...` inside the `activity` **mutates the caller's variable directly**. *(Passing a raw constant literal such as `10` or `"Hi"` allows reading `$Param`, while attempting to mutate/reassign `Param is ...` throws a runtime error because a literal has no variable binding to mutate.)*
2. **Mutation only — never local creation**:
   - New declarations (`shape`, `group`, `point`, `path`, `number`, `string`, `set`, `activity`) are **not allowed inside an `activity` body**.
   - Writing `{Identifier} is ...` inside an `activity` **never creates a local variable**: if `{Identifier}` is one of the activity's parameters, it mutates the caller's passed-by-reference variable; otherwise it mutates the existing outer script variable `{Identifier}` (throwing an explicit runtime error if `{Identifier}` does not exist).
   - Only `while {Item} in {Set}` (Section 6.2) introduces a temporary loop-local item reference for the duration of that loop.
3. **Unambiguous parameter names**: Parameter names must begin with an uppercase letter (`[A-Z][A-Za-z0-9_]*`) and **must not shadow** an already-declared outer script variable or activity name.
4. **Referencing parameters**: Prefix parameter names with `$` (or `${...}`) when reading/passing them inside instructions, or write `{Param} is ...` on the left side of `is` to mutate the caller's variable by reference.

### Activities Without Parameters

Leave out `with` both when declaring and when calling (mutating outer elements/variables directly):

```text
activity {ActivityIdentifier}
	{indentedInstructions}

do {ActivityIdentifier}
```

```aniproc
activity PulseBanner
	resize Banner size 1.2 with pivot at center
	resize Banner size 0.8333 with pivot at center

do PulseBanner
```

### Calling an Activity (`do`)

```text
do {ActivityIdentifier} with [{Arg1}, {Arg2}, ...]
```

- Arguments are matched in order to the parameters declared by the `activity` and bound by reference.

### Complete Examples

```aniproc
activity MoveSquares with FirstSquare, SecondSquare
	move $FirstSquare to $SecondSquare with ease-out

activity AdvanceStep with StepCounter, ActivePoint
	StepCounter is operation of $StepCounter + 1
	ActivePoint is (current, 40)

number CustomNumber is 10
point TargetSpot is (160, 10)
shape MyShapeOutside is square with position at (current, $CustomNumber)
shape MyShape1 is square with position at center

do MoveSquares with MyShapeOutside, MyShape1
do AdvanceStep with CustomNumber, TargetSpot
# CustomNumber is now 11, and TargetSpot is now (160, 40)
```

### Nested & Recursive Activities

- An `activity` can call another activity with `do`, and it can also call **itself** (recursion).
- The maximum depth of nested calls follows the **default JavaScript engine call-stack limit**. The limit depends on the engine running Obsidian and is not a fixed number. Exceeding it stops the animation with an error.

> [!WARNING]
> A recursive activity needs a `when` condition that eventually stops calling itself (for example, mutating a pass-by-reference counter until it reaches a limit). Without one, it keeps nesting calls until it reaches the call-stack limit and the animation stops with an error.
