# 6. Collections & Activities

[← Expressions & Control Flow](05-control-flow.md) · [Reference Index](README.md) · [Next: Visual Hierarchy & Shape Grouping →](07-hierarchy-and-grouping.md)

## Plain-Language Summary

When an illustration involves several shapes doing similar things, **Collections (`set`)** let you group items into a single named list, and **Activities (`activity` / `do`)** let you save a sequence of instructions as a reusable routine you can call whenever you need it.

---

## 6.1 Collections (`set ... of`)

A `set` groups multiple existing shapes, strings, or numbers under one identifier so you can step through them one by one. *(If you instead want multiple shapes locked together so they move, rotate, and resize as one combined shape, use `group` in [Chapter 7](07-hierarchy-and-grouping.md#72-shape-grouping-group).)*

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

while currentShape in shapesCollection
	move $currentShape to targetShape with ease
```

> [!NOTE]
> Choose a loop variable name (such as `currentShape` or `card`) that does not collide with lowercase reserved keywords like `shape`, `number`, or `item`.

---

## 6.3 Changing a Collection (`add`, `remove`)

Collections can be changed at any point in a script.

### Syntax Pattern

```text
add {item} to {setIdentifier}
remove {item} from {setIdentifier}
```

- **`add`** places `{item}` at the end of the collection.
- **`remove`** takes `{item}` out of the collection. The item itself (for example, a shape) still exists and stays on screen; it is only no longer part of the collection.

### Example

```aniproc
set deck of card1, card2
add card3 to deck
remove card1 from deck
# deck now holds card2, card3
```

---

## 6.4 Reading & Replacing Items by Position (`get`, `item`)

Each item in a collection has a numbered position (its **index**).

### Syntax Pattern

```text
{identifier} is get {index} item from {setIdentifier}
item {index} from {setIdentifier} is {newItem}
```

- **Reading**: `get {index} item from {setIdentifier}` returns the item at that position. Assign it to a variable with `is`.
- **Replacing**: `item {index} from {setIdentifier} is {newItem}` puts `{newItem}` in that position, replacing what was there.
- `{index}` may be a number or a number variable (`$position`).

### Example

```aniproc
set deck of card1, card2, card3

shape topCard is get 0 item from deck
move $topCard 40 up

item 0 from deck is card4
```

---

## 6.5 Activities (`activity` and `do`)

An `activity` packages one or more indented instructions into a named, reusable routine with its own parameters.

### Declaring an Activity

```text
activity {activityIdentifier} with [{param1}, {param2}, ...]
	{indentedInstructions}
```

- **Parameter scope**: Parameter identifiers listed after `with` belong strictly to the local scope of that `activity`.
- **Referencing parameters**: Prefix parameter names with `$` (or `${...}`) inside the indented body.

### Activities Without Parameters

Leave out `with` both when declaring and when calling:

```text
activity {activityIdentifier}
	{indentedInstructions}

do {activityIdentifier}
```

```aniproc
activity pulseBanner
	resize banner size 1.2 with pivot at center
	resize banner size 0.8333 with pivot at center

do pulseBanner
```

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

### Nested & Recursive Activities

- An `activity` can call another activity with `do`, and it can also call **itself** (recursion).
- The maximum depth of nested calls follows the **default JavaScript engine call-stack limit**. The limit depends on the engine running Obsidian and is not a fixed number. Exceeding it stops the animation with an error.

> [!WARNING]
> A recursive activity needs a `when` condition that eventually stops calling itself. Without one, it keeps nesting calls until it reaches the call-stack limit and the animation stops with an error.

---

## 6.6 Open Specifications (`[Pending]`)

| Topic | Current Status | Notes / Decisions Needed |
| :--- | :--- | :--- |
| **First Index Number** | `[Pending]` | Examples assume the first item is `0` (JavaScript convention). Confirm `0` or `1`, which may read more naturally for non-technical users. |
| **Out-of-Range Index** | `[Pending]` | Define what happens when `get` or `item ... is` uses a position that does not exist. |
| **Removing Missing or Duplicate Items** | `[Pending]` | Define `remove` when the item is not in the collection, or appears more than once. |
