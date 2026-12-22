# 6. Collections & Activities

[← Expressions & Control Flow](05-control-flow.md) · [Reference Index](README.md) · [Next: Execution Model & Concurrency →](07-execution-model.md)

## Plain-Language Summary

When an illustration involves several shapes doing similar things, **Collections (`set`)** let you group items into a single named list, and **Activities (`activity` / `do`)** let you save a sequence of instructions as a reusable routine you can call whenever you need it.

---

## 6.1 Collections (`set ... of`)

A `set` groups multiple existing shapes, strings, or numbers under one identifier so you can step through them together.

### Syntax Pattern

```text
set {collectionIdentifier} of [{item1}, {item2}, ...]
```

### Type Consistency Rule

> [!TIP]
> **Keep all items in a `set` of the same type.**
> Mixing shapes with numbers or strings in the same `set` can cause property-access or type-incompatibility errors when iterating through the collection.

### Example

```aniproc
shape square1 is square
shape square2 is square
shape square3 is square
shape square4 is square

set shapesCollection of square1, square2, square3, square4
```

---

## 6.2 Iterating Over a Collection (`while ... in`)

Use `while {itemName} in {collectionIdentifier}` to run an indented block once for each element in the `set`. Inside the block, reference the current item with `$itemName` (or `${itemName}`).

### Syntax Pattern

```text
while {itemIdentifier} in {collectionIdentifier}
	{indentedInstructions}
```

### Example

```aniproc
set shapesCollection of square1, square2, square3, square4

while item in shapesCollection
	move $item to targetShape with ease
```

> [!NOTE]
> Choose a loop variable name (such as `item` or `currentShape`) that does not collide with lowercase reserved keywords like `shape` or `number`.

---

## 6.3 Activities (`activity` and `do`)

An `activity` packages one or more indented instructions into a named, reusable routine with its own parameters.

### Declaring an Activity

```text
activity {activityIdentifier} with [{param1}, {param2}, ...]
	{indentedInstructions}
```

- **Parameter scope**: Parameter identifiers listed after `with` belong strictly to the local scope of that `activity`.
- **Referencing parameters**: Prefix parameter names with `$` (or `${...}`) inside the indented body.

### Calling an Activity (`do`)

```text
do {activityIdentifier} with [{arg1}, {arg2}, ...]
```

- Arguments are matched in order to the parameters declared by the `activity`.

### Complete Example

```aniproc
activity moveSquares with firstSquare, secondSquare
	move $firstSquare to $secondSquare with ease-out

number customNumber is 10
shape myShapeOutside is square with position $customNumber vertical
shape myShape1 is square with position center

do moveSquares with myShapeOutside, myShape1
```

---

## 6.4 Open Specifications (`[Pending]`)

| Topic | Current Status | Notes / Decisions Needed |
| :--- | :--- | :--- |
| **Activities Without Parameters** | `[Pending]` | Confirm syntax when an activity takes no inputs (e.g., `activity pulseBanner` invoked via `do pulseBanner`). |
| **Collection Mutation & Indexing** | `[Pending]` | Specify whether items can be added/removed after `set` creation or accessed individually by position. |
| **Nested / Recursive Activities** | `[Pending]` | Define whether one `activity` can call `do` on another activity (or itself) and maximum call depth. |
