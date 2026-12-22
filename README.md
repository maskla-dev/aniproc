# Aniproc for Obsidian

An Obsidian plugin that renders `aniproc` fenced code blocks as readable,
scrollable code in reading view. If you want illustrate with `aniproc`

# Procedural Animations Language: `aniproc`

`aniproc` is a tiny language to describe animatios and shapes using procedural routines with natural language instead scripting code like JavaScript, Go or Lua. The motivation of constructing `aniproc` is to give simplicity and declarative vibes to bring to none technical users a way to embed demostrative animations in their documents.

## Syntax and language features
This is a declarative language and shape oriented, many features prioritize natural language readability.

### Shapes

Just need to know that in `aniproc` exists the following shapes:

- square
- circle
- triangle
- oval

When you want add a shape to the view just need to declare `Shape` keyword folled by the name/identifier of the shape and then `is` followed by the type shape. For example:

```anyproc
shape my_shape1 is Square
shape myShape2 is Circle
```

>[!TIP] Every line must contain one instruction per line, this allows readability to the code

### Shape Properties

Every shape have at least the following visual properties:
- border
    - color
    - weight
- text
    - color
    - weight
    - format
- background
    - color
- position
    - vertical
    - horizontal
- orientation
- size (readonly)
    - width (readonly)
    - height (readonly)

>[!WARNING] `readonly` properties
> This properties are only for read and cannot be modified outside the `move` instruction, use specific shape properties to define shape sizes. See [Shape specifications](#shape-specifications) to know more.


When you add a shape, you can specify in the same line, add `with` keyword to allow this capability:

```aniproc
shape myCustomizedShape is Square with border #ff22ff color
```

Also, properties definition is allowed in another line, just reference the shape identificator followed with `have` keyword:

```aniproc
shape myCustomizedShape is Circle
myCustomizedShape have border #0f02ff color
```

Declaring many properties in the same line requires the use of the `,` character and bundled properties (like `color`, `weight` and `format` from `text`) requires the `and` keyword.

```aniproc
shape myCustomizedShape1 is Circle with border #0343da color and 2 weight, background #234211 color, position 200 vertical and 10 horizontal
shape myCustomizedShape2 is Square
myCustomizedShape2 have border #2ec111 color, position 200 vertical and 100 horizontal
```

>[!IMPORTANT] Default properties
> Every properties contain a default value. If is not declared, behind the scenes the propety contain a value and displays as is. If you don't want to display with that property, declare `none` followed by the property to erase it, e.g. `myShape have none border`. See [Property specifications](#property-specifications) for more details.
>>[!CAUTION] `none` for `position` property
>> By definition, erasing position does not display the shape (exists but is not displayed), for `vertical` or `horizontal` sets the value to 0.
>>[!INFO] `text` content
>> If you want add text inside a shape use `contains` keyword, e.g. `myCustomShape contains "Text inside"`.

### Property changes with animation

When you have your desired shape you can provide instructions to properties change, available instructions are:

- `move`: changes position 
- `resize`: changes size
- `rotate`: changes orientation
- `recolor`: changes color

```aniproc
shape a_circle is Circle
move a_circle 20 up and 10 left
move a_circle 20 down
```

Time specification and curve change is allowed, you can select from the following transition curve types:
- linear
- ease-out
- ease-in
- ease-in-out
- ease

An example of change control:
```aniproc
move myCustomShape 20 left and 10 right in 10 seconds with ease-out
rotate myCustomShape 10deg left in 10 miliseconds with ease
```

>[!NOTE] Differences between `have`/`with` and `move`/`resize`/`rotate`/`recolor`
>First ones change the property instantly while second ones allows time and transition curve control, also properties change instructions wraps only a set of properties and `have`/`with` can contain all properties in one line.

>[!TIP] Split instructions if you want different transtion curve, for example
>```aniproc
>move myCustomShape 20 left with ease-in
>move myCustomShape 10 right with ease-out
>```

>[!TIP] Animate property copy
>Use `to` keyword if you want that a shape meet the same property of another. Concat with offset to indicate if you want add a deviation, e.g. `move square1 to square2 with 10 up offset and ease-out`

### Numerics and Strings
A second type of identifiable element is the numerics and strings, you can define this values to reuse or change through the process of animation

```aniproc
number customNumber is 10
string salute is "Hello"

shape myshape is Rectanble with position $customNumber vertical
```

### Control flow
The procedural way starts with control flow statements, you can use the following instructions:
- `when`: contional
- `while`: loops

This requires a logical condition that need to meet to enter or keeping in a statement block:
```aniproc
number customNumber is 10
shape myshape is Rectanble with position $customNumber vertical

when position vertical from myShape is ${customNumber} then 
    move mySecondShape 10 left 
else 
    move myFirstShape 10 up
```

>[!WARNING] Use identation to track block scopes

Loops operate with the same logic, block execution keeps working until logical condition is not met

```aniproc
number customNumber is 10
shape myshape is Rectanble with position $customNumber vertical

while position vertical is greater or equals than ${customNumber}
    move mySecondShape 10 left
```

>[!TIP] Concatenate logical operations
>Use `and`, `or`to concatenate a series of logical checks.

>[!INFO] `not` usage
>`not` comes after an `is`, e.g. `while position vertical is greater or equals`

### Activities
Reusable operations or code blocks are allowed, just use `activity` keyword and declare variable identifiers in the scope of the activity as parameters

```aniproc
activity moveSquares with square1, square2
    move $square1 to $square2 with ease-out

number customNumber is 10
shape myshapeOutside is Rectanble with position $customNumber vertical
shape myShape1 is Rectanble with position center
do moveSquares with myShapeOutsed, myShape1
```

### Collections

You can group a set of shapes, strings or numerics to iterate a bunch of operations:

```aniproc
set shapesCollection of square1, square2, square3, square4

while shape in shapesCollection
    move $shape to myShape with ease
```

>[!tip] use the same items type to avoid property access or incmpatibility errors

### Secuence rule

`aniproc` execute animations sequencially, when the animation ends, it start the next instruction or animation. Using the `async` enables "excute and don't wait", with this an animation executes without waiting for another.

>[!WARNING] Execution stack
>To allow this feature is important to notice that `async` stack the animations for the same properties. For example using `async move` and then another `async move` or just `move`, the second one waits for the first execution, on the other hand `async move` and `async rotate` does not relate at all and can executed in the same

### Helpers
Random numbers generation use `random` to generate in a rage
```aniproc
number customRandom is random from 10 to 20
```

>[!WARNING] Range random number are always set inclusive
>[!WARNING] Range avoids ambiguity with explicit `from` and `to`
>This mean that open ranges does not allowed

## Rules and specifications

Follow the next conventions for better understanding of the specifications:

- `[]` means a list
- `|` means interchangeable values
- `,` item separator
- `{}` means variable

Allowed Types:
- Shapes
- Number
- String

>[!IMPORTANT] Every string must quoted with double quotes `"` or single quotes `'`, use scape characters `\` if you need to use quotes inside the strings

### Shape specifications

#### Square

**Properties**
- border
    - color: String -> RGBA | RGB | HEX
    - weight: Number
- text
    - color: String -> RGBA | RGB | HEX
    - weight: Number
    - format: String -> italics | underline | bold | normal
- background
    - color: String -> RGBA | RGB | HEX
- position
    - vertical: Number
    - horizontal: Number
- orientation: Number -> Degrees | Radians
- size (readonly)
    - width (readonly): Number
    - height (readonly): Number
- **length**: Number

#### Circle

**Properties**
- border
    - color: String -> RGBA | RGB | HEX
    - weight: Number
- text
    - color: String -> RGBA | RGB | HEX
    - weight: Number
    - format: String -> italics | underline | bold | normal
- background
    - color: String -> RGBA | RGB | HEX
- position
    - vertical: Number
    - horizontal: Number
- orientation: Number -> Degrees | Radians
- size (readonly)
    - width (readonly): Number
    - height (readonly): Number
- **radius**: Number

#### Triangle

**Properties**
- border
    - color: String -> RGBA | RGB | HEX
    - weight: Number
- text
    - color: String -> RGBA | RGB | HEX
    - weight: Number
    - format: String -> italics | underline | bold | normal
- background
    - color: String -> RGBA | RGB | HEX
- position
    - vertical: Number
    - horizontal: Number
- orientation: Number -> Degrees | Radians
- size (readonly)
    - width (readonly): Number
    - height (readonly): Number
- **base**: Number
- **height**: Number
- **width**: Number

#### Oval

**Properties**
- border
    - color: String -> RGBA | RGB | HEX
    - weight: Number
- text
    - color: String -> RGBA | RGB | HEX
    - weight: Number
    - format: String -> italics | underline | bold | normal
- background
    - color: String -> RGBA | RGB | HEX
- position
    - vertical: Number
    - horizontal: Number
- orientation: Number -> Degrees | Radians
- size (readonly)
    - width (readonly): Number
    - height (readonly): Number
- **major**: Number
- **minor**: Number

### Property specifications


### Language Keywords

Language keywords are case-sensitive and drives the instruction flow, therefore do not use to declare identificators. Many of the usages are contextual and not specific, descriptions are omitted.

>[!TIP] `is` is a reserved keyword but `Is` or `IS` can be used as identificator

- `is`
- `in`
- `move`
- `shape`
- `circle`
- `and`
- `or`
- `not`
- `with`
- `text`
- `have`
- `width`
- `height`
- `border`
- `color`
- `weight`
- `format`
- `background`
- `position`
- `vertical`
- `horizontal`
- `none`
- `seconds`
- `minutes`
- `miliseconds`
- `deg`
- `rad`
- `left`
- `right`
- `up`
- `contains`
- `when`
- `while`
- `number`
- `string`
- `greater`
- `less`
- `equals`
- `activity`
- `to`
- `random`
- `from`