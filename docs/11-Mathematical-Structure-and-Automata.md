# 11. Mathematical Structure & Automata Specification (DFA / AFD)

[← Keywords & Grammar Reference](10-Keywords-and-Grammar) · [Reference Index](Home) · [Wiki Home →](Home)

## Plain-Language Summary

This chapter formalizes the mathematical structure of `aniproc` (`v0.1.0`) using **Deterministic Finite Automata** (**DFA**, or **AFD** — *Autómata Finito Determinista*) and finite-state runtime machines, organized feature by feature. Compiler, syntax-highlighter, and `aniproc-core` implementers can translate each section's 5-tuple and Mermaid state diagram directly into deterministic table-driven or `switch`-based state machines with zero backtracking.

---

## 11.1 Formal Foundations & Language Hierarchy

### Deterministic Finite Automaton (DFA / AFD) Definition

Every lexical, syntactic, and runtime state machine in this specification is defined as a deterministic 5-tuple:

$$M = (Q, \Sigma, \delta, q_0, F)$$

where:

- $Q$ is a finite, non-empty set of states.
- $\Sigma$ is a finite input alphabet ($\Sigma_{\text{char}}$ at the character tier; $\Sigma_{\text{tok}}$ at the token tier; $\Sigma_{\text{evt}}$ at the runtime tier).
- $\delta : Q \times \Sigma \rightharpoonup Q$ is a partial deterministic transition function (at most one target state per $(q, \sigma)$ pair). Any undefined pair $(q, \sigma) \notin \operatorname{dom}(\delta)$ transitions deterministically to the unique sink/rejection state $q_{\text{err}} \notin F$, producing a deterministic [Chapter 9 §9.7.1](09-Execution-Model#971-syntax-errors-condensed-summary--fix-tip) diagnostic.
- $q_0 \in Q$ is the unique initial state.
- $F \subseteq Q$ is the set of accepting (final) states.

With the extended transition function $\hat{\delta} : Q \times \Sigma^* \rightharpoonup Q$ defined inductively by $\hat{\delta}(q, \varepsilon) = q$ and $\hat{\delta}(q, w a) = \delta(\hat{\delta}(q, w), a)$, the language recognized by $M$ is:

$$L(M) = \{\, w \in \Sigma^* \mid \hat{\delta}(q_0, w) \in F \,\}$$

### Why `aniproc` Reduces Cleanly to Feature DFAs

Three design invariants in `aniproc` eliminate lookahead ambiguity and collapse nearly the entire grammar into regular languages:

1. **Disjoint Lexical Partition ([Chapter 1 §1.4](01-Lexical-Structure#14-identifiers-custom-names))**: User-defined identifiers start strictly with uppercase ASCII letters ($C_U = \{\texttt{A},\dots,\texttt{Z}\}$), whereas all **81 core keywords** ($K_{\text{core}}$) and **42 contextual words** ($K_{\text{ctx}}$) start strictly with lowercase ASCII letters ($C_L = \{\texttt{a},\dots,\texttt{z}\}$). Because $C_U \cap C_L = \emptyset$, the lexer classifies custom names vs. language syntax in $O(1)$ from the first character.
2. **Flat Single-Line Instructions**: Inline arithmetic is forbidden inside motion statements, and parenthesized grouping is forbidden inside `when` / `while` boolean conditions ([Chapter 5 §5.3](05-Control-Flow#53-combining-multiple-checks-and-or)). Every single-line statement family is therefore a **strictly regular language** over $\Sigma_{\text{tok}}$.
3. **Exactly Two Bounded Non-Regular Counters**:
   - **Tab Indentation Stack Counter** ($d \in \mathbb{N}_0$) at beginning-of-line (`BOL`): compares leading tab count $t$ against current block depth $d$ ($t = d + 1$ after a block header emits `INDENT`; $t < d$ emits $d - t$ `DEDENT` tokens; $t > d + 1$ or any leading space `' '` transitions to $q_{\text{err}}$).
   - **Parenthesis Depth Counter** ($p \in \mathbb{N}_0$) confined exclusively to `operation of` arithmetic expressions ($p \leftarrow p + 1$ on `(`, $p \leftarrow p - 1 \ge 0$ on `)`, accepting only when $p = 0$).

---

## 11.2 Feature 1: Lexical Structure & Tokenization DFA ($M_{\text{lex}}$)

*Specification reference: [Chapter 1 — Lexical Structure & Formatting](01-Lexical-Structure) & [Chapter 10 §§10.1–10.3](10-Keywords-and-Grammar#101-keyword--identifier-rules).*

### Character Alphabet Partition ($\Sigma_{\text{char}}$)

$$\Sigma_{\text{char}} = C_U \sqcup C_L \sqcup C_D \sqcup \{\texttt{\_}, \texttt{-}, \texttt{.}, \texttt{\$}, \texttt{\#}, \texttt{"}, \texttt{'}, \texttt{\textbackslash}, \texttt{\textbackslash t}, \texttt{\textvisiblespace}, \texttt{\textbackslash n}\} \sqcup C_{\text{punc}}$$

- $C_U = \{\texttt{A},\dots,\texttt{Z}\}$, $C_L = \{\texttt{a},\dots,\texttt{z}\}$, $C_D = \{\texttt{0},\dots,\texttt{9}\}$, $C_{\text{punc}} = \{\texttt{(}, \texttt{)}, \texttt{,}, \texttt{+}, \texttt{*}, \texttt{/}, \texttt{\%}\}$.
- Token output alphabet $\Sigma_{\text{tok}}$:

| Token Class | Regular Expression over $\Sigma_{\text{char}}$ | Post-Classification |
| :--- | :--- | :--- |
| `IDENT` | $[A\text{-}Z][A\text{-}Za\text{-}z0\text{-}9\_]^*$ | User-defined identifier (shapes, vars, sets, activities, params) |
| `WORD` | $[a\text{-}z][a\text{-}z0\text{-}9\text{-}]^*$ | Lookup in $K_{\text{core}}$ (81) $\sqcup$ $K_{\text{ctx}}$ (42); else $q_{\text{err}}$ |
| `NUM` | $-?[0\text{-}9]+(\.[0\text{-}9]+)?$ | IEEE 754 float *(inside `operation of`, binary `-` splits as `OP_MINUS`)* |
| `ANGLE` | $-?[0\text{-}9]+(\.[0\text{-}9]+)?(\texttt{deg}\mid\texttt{rad})$ | Angle literal in degrees or radians |
| `VAR_REF` | `\$`$([A\text{-}Z][A\text{-}Za\text{-}z0\text{-}9\_]^*\mid\texttt{\{}[A\text{-}Z][A\text{-}Za\text{-}z0\text{-}9\_]^*\texttt{\}})$ | Shorthand `$Var` or braced `${Var}` reference |
| `STR` | $\texttt{"}(\text{[\^{}"\textbackslash\textbackslash n]}\mid\texttt{\textbackslash .})^*\texttt{"} \;\mid\; \texttt{'}(\text{[\^{}'\textbackslash\textbackslash n]}\mid\texttt{\textbackslash .})^*\texttt{'}$ | Quoted text or color literal (`"#12aabb"`, `"rgb(...)"`) |
| `INDENT` / `DEDENT` / `EOL` | `^\t*` at `BOL` + `\n` | Block boundary and line-termination tokens |

### Formal 5-Tuple

- $Q_{\text{lex}} = \{q_{\text{bol}}, q_0, q_{\text{id}}, q_{\text{word}}, q_{\text{sign}}, q_{\text{int}}, q_{\text{dot}}, q_{\text{frac}}, q_{\text{unit}}, q_{\text{var}}, q_{\text{vbody}}, q_{\text{vbrace}}, q_{\text{vclose}}, q_{\text{dq}}, q_{\text{dqesc}}, q_{\text{sq}}, q_{\text{sqesc}}, q_{\text{str}}, q_{\text{punc}}, q_{\text{cmt}}, q_{\text{eol}}\}$
- $F_{\text{lex}} = \{q_{\text{id}}, q_{\text{word}}, q_{\text{int}}, q_{\text{frac}}, q_{\text{unit}}, q_{\text{vbody}}, q_{\text{vclose}}, q_{\text{str}}, q_{\text{punc}}, q_{\text{eol}}\}$ *(maximal-munch emission before returning to $q_0$, or $q_{\text{bol}}$ after `EOL`)*

### Lexical State Machine Diagram

```mermaid
stateDiagram-v2
    direction LR
    state "q_bol - BOL Tab Scan" as q_bol
    state "q0 - Token Dispatch" as q0
    state "q_id - IDENT (Accept)" as q_id
    state "q_word - KW_CORE or KW_CTX (Accept)" as q_word
    state "q_sign - Leading Minus" as q_sign
    state "q_int - Integer NUM (Accept)" as q_int
    state "q_dot - Decimal Point" as q_dot
    state "q_frac - Decimal NUM (Accept)" as q_frac
    state "q_unit - ANGLE deg or rad (Accept)" as q_unit
    state "q_var - Dollar Prefix" as q_var
    state "q_vbody - Shorthand Var (Accept)" as q_vbody
    state "q_vbrace - Braced Var Body" as q_vbrace
    state "q_vclose - Braced Var (Accept)" as q_vclose
    state "q_dq - Quoted String Body" as q_dq
    state "q_dqesc - Backslash Escape" as q_dqesc
    state "q_str - STR Literal (Accept)" as q_str
    state "q_cmt - Line Comment" as q_cmt
    state "q_eol - EOL (Accept)" as q_eol
    state "q_err - Syntax Error Sink" as q_err

    [*] --> q_bol
    q_bol --> q_bol : Tab (increment t)
    q_bol --> q_err : Space at BOL
    q_bol --> q0 : Non-whitespace (emit INDENT or DEDENT)
    q_bol --> q_cmt : Hash comment start
    q_bol --> q_eol : Newline (blank line)

    q0 --> q0 : Space
    q0 --> q_id : A..Z
    q_id --> q_id : A..Z, a..z, 0..9, _

    q0 --> q_word : a..z
    q_word --> q_word : a..z, 0..9, hyphen

    q0 --> q_sign : Minus (-)
    q0 --> q_int : 0..9
    q_sign --> q_int : 0..9
    q_int --> q_int : 0..9
    q_int --> q_dot : Dot (.)
    q_dot --> q_frac : 0..9
    q_frac --> q_frac : 0..9
    q_int --> q_unit : deg / rad
    q_frac --> q_unit : deg / rad

    q0 --> q_var : Dollar sign
    q_var --> q_vbody : A..Z
    q_vbody --> q_vbody : A..Z, a..z, 0..9, _
    q_var --> q_vbrace : OpenBrace then A..Z
    q_vbrace --> q_vbrace : A..Z, a..z, 0..9, _
    q_vbrace --> q_vclose : CloseBrace

    q0 --> q_dq : Opening quote
    q_dq --> q_dq : Unescaped char (not quote or newline)
    q_dq --> q_dqesc : Backslash
    q_dqesc --> q_dq : Escaped char
    q_dq --> q_str : Matching closing quote

    q0 --> q_cmt : Hash comment start
    q_cmt --> q_cmt : Any char except newline
    q_cmt --> q_eol : Newline
    q0 --> q_eol : Newline
    q_eol --> q_bol : Next line
```

---

## 11.3 Feature 2: Coordinates, `(h, v)` Tuples & Unified Compass DFA ($M_{\text{coord}}$)

*Specification reference: [Chapter 3 §§3.2–3.3](03-Shapes-and-Properties#33-graphical-representation-canvas-coordinates-anchors--wrapping-box-size) & [Chapter 8 §§8.1–8.2](08-Points-and-Paths#81-named-points--horizontal-vertical-coordinates-point-current).*

Every 2D target position, `anchor`, or `pivot at` expression is recognized by $M_{\text{coord}} = M_{\text{tuple}} \cup M_{\text{compass}} \cup \{\texttt{IDENT}, \texttt{VAR\_REF}\}$.

### Compass Pair Sub-Automaton ($M_{\text{compass}}$)

Let $V = \{\texttt{up}, \texttt{down}\}$ (vertical indicators), $H = \{\texttt{left}, \texttt{right}\}$ (horizontal indicators), and $C = \{\texttt{center}\}$. To accept all 5 single indicators and all 13 valid two-word combinations while **deterministically rejecting** contradictory same-axis pairs (`up down`, `down up`, `left right`, `right left`, `up up`, `left left`) and retired `top` / `bottom`:

- $Q_{\text{compass}} = \{c_0, c_V, c_H, c_C, c_{\text{pair}}\}$, $q_0 = c_0$, $F_{\text{compass}} = \{c_V, c_H, c_C, c_{\text{pair}}\}$.
- Transition function $\delta_{\text{compass}}$:

$$\delta_{\text{compass}}(c_0, w) = \begin{cases} c_V & w \in V \\ c_H & w \in H \\ c_C & w \in C \end{cases}, \qquad \delta_{\text{compass}}(c_V, w) = \begin{cases} c_{\text{pair}} & w \in H \cup C \\ q_{\text{err}} & w \in V \end{cases}$$

$$\delta_{\text{compass}}(c_H, w) = \begin{cases} c_{\text{pair}} & w \in V \cup C \\ q_{\text{err}} & w \in H \end{cases}, \qquad \delta_{\text{compass}}(c_C, w) = \begin{cases} c_{\text{pair}} & w \in V \cup H \cup C \end{cases}$$

### Parenthesized `(horizontal, vertical)` Tuple Sub-Automaton ($M_{\text{tuple}}$)

Each coordinate slot accepts $S_{\text{axis}} = \texttt{NUM}\,[\texttt{percent}] \;\mid\; \texttt{VAR\_REF} \;\mid\; \texttt{current}$, enclosed in mandatory parentheses `( ... , ... )`.

### Coordinate & Compass State Machine Diagram

```mermaid
stateDiagram-v2
    direction LR
    state "p0 - Coordinate Entry" as p0
    state "c_V - Vertical up or down (Accept)" as c_V
    state "c_H - Horizontal left or right (Accept)" as c_H
    state "c_C - Center (Accept)" as c_C
    state "c_pair - Valid 2-Word Compass (Accept)" as c_pair
    state "p_ref - Named Point or Shape (Accept)" as p_ref
    state "t_open - After LParen" as t_open
    state "t_hnum - Horizontal NUM" as t_hnum
    state "t_hdone - Horizontal Ready" as t_hdone
    state "t_comma - After Comma" as t_comma
    state "t_vnum - Vertical NUM" as t_vnum
    state "t_vdone - Vertical Ready" as t_vdone
    state "t_close - (h, v) Tuple (Accept)" as t_close
    state "q_err - Same-Axis or Syntax Error" as q_err

    [*] --> p0

    p0 --> c_V : up / down
    c_V --> c_pair : left / right / center
    c_V --> q_err : up / down (same-axis error)

    p0 --> c_H : left / right
    c_H --> c_pair : up / down / center
    c_H --> q_err : left / right (same-axis error)

    p0 --> c_C : center
    c_C --> c_pair : up / down / left / right / center

    p0 --> p_ref : IDENT / VAR_REF

    p0 --> t_open : LParen
    t_open --> t_hnum : NUM
    t_hnum --> t_hdone : percent
    t_hnum --> t_comma : Comma
    t_open --> t_hdone : VAR_REF / current
    t_hdone --> t_comma : Comma

    t_comma --> t_vnum : NUM
    t_vnum --> t_vdone : percent
    t_vnum --> t_close : RParen
    t_comma --> t_vdone : VAR_REF / current
    t_vdone --> t_close : RParen

    c_V --> [*]
    c_H --> [*]
    c_C --> [*]
    c_pair --> [*]
    p_ref --> [*]
    t_close --> [*]
```

---

## 11.4 Feature 3: Variables, Built-in Helpers & `operation of` Automaton ($M_{\text{var}}, M_{\text{arith}}$)

*Specification reference: [Chapter 2 — Types, Variables & Built-in Helpers](02-Types-and-Values) & [Chapter 6 §6.4](06-Collections-and-Activities#64-reading--replacing-items-by-position-get-item).*

### Variable Declaration, Mutation & Helper DFA ($M_{\text{var}}$)

Let $T_{\text{val}} = \{\texttt{number}, \texttt{string}\}$, $T_{\text{vis}} = \{\texttt{shape}, \texttt{group}, \texttt{point}, \texttt{path}\}$, $H_1 = \{\texttt{sin}, \texttt{cos}, \texttt{tan}, \texttt{sqrt}, \texttt{log}, \texttt{log10}, \texttt{abs}, \texttt{round}, \texttt{floor}, \texttt{ceil}\}$, and $H_n = \{\texttt{pow}, \texttt{min}, \texttt{max}\}$.

- Inside `activity` blocks, initial transitions on $T_{\text{val}} \cup T_{\text{vis}}$ are **disabled** ($\delta(v_0, \tau) = q_{\text{err}}$ for $\tau \in T_{\text{val}} \cup T_{\text{vis}}$), enforcing **F6** (*mutation only, never local creation*) directly in the parser automaton.
- `operation of` hands off to the arithmetic sub-automaton $M_{\text{arith}}$ over pure numeric tokens $A_{\text{num}} = \{\texttt{NUM}, \texttt{IDENT}, \texttt{VAR\_REF}\}$ and operators $O_{\text{bin}} = \{\texttt{+}, \texttt{-}, \texttt{*}, \texttt{/}, \texttt{\%}\}$ equipped with parenthesis counter $p \in \mathbb{N}_0$ (explicitly excluding `percent`, `ANGLE`, and time-unit tokens per **F11**):

$$Q_{\text{arith}} = \{a_{\text{opnd}}, a_{\text{op}}\}, \quad q_0 = a_{\text{opnd}}, \quad F_{\text{arith}} = \{\, (a_{\text{op}}, p) \mid p = 0 \,\}$$

### Variable & Arithmetic State Machine Diagram

```mermaid
stateDiagram-v2
    direction LR
    state "v0 - Statement Start" as v0
    state "v_tval - After number or string" as v_tval
    state "v_tvis - After shape/group/point/path" as v_tvis
    state "v_id - Target IDENT" as v_id
    state "v_vis_id - Visual Alias IDENT" as v_vis_id
    state "v_rhs - After is" as v_rhs
    state "v_vis_is - Visual Alias is" as v_vis_is
    state "v_get - After get" as v_get
    state "v_gidx - 1-Based Index" as v_gidx
    state "v_gitem - After item" as v_gitem
    state "v_gfrom - After from" as v_gfrom
    state "v_rand1 - random from" as v_rand1
    state "v_rand2 - random min to" as v_rand2
    state "v_cat1 - concatenate item" as v_cat1
    state "v_catw - concatenate with" as v_catw
    state "v_hlp - Math Helper" as v_hlp
    state "v_hlp_arg - Helper Arg (Accept)" as v_hlp_arg
    state "a_opnd - Arith Expect Operand" as a_opnd
    state "a_op - Arith After Operand (Accept if p is 0)" as a_op
    state "v_done - Statement Complete (Accept)" as v_done

    [*] --> v0
    v0 --> v_tval : number / string (top-level only)
    v_tval --> v_id : IDENT
    v0 --> v_id : IDENT (mutate existing)
    v_id --> v_rhs : is

    v0 --> v_tvis : shape / group / point / path (top-level)
    v_tvis --> v_vis_id : IDENT
    v_vis_id --> v_vis_is : is
    v_vis_is --> v_get : get

    v_rhs --> v_done : NUM / STR / VAR_REF / CoordTuple / Compass
    v_rhs --> v_get : get
    v_get --> v_gidx : NUM / VAR_REF
    v_gidx --> v_gitem : item
    v_gitem --> v_gfrom : from
    v_gfrom --> v_done : IDENT

    v_rhs --> v_rand1 : random + from
    v_rand1 --> v_rand2 : NUM or VAR_REF + to
    v_rand2 --> v_done : NUM / VAR_REF

    v_rhs --> v_cat1 : concatenate + (STR / VAR_REF / IDENT)
    v_cat1 --> v_cat1 : Comma + (STR / VAR_REF / IDENT)
    v_cat1 --> v_catw : with
    v_catw --> v_done : STR / VAR_REF

    v_rhs --> v_hlp : HelperName + of
    v_hlp --> v_hlp_arg : NUM / ANGLE / IDENT / VAR_REF
    v_hlp_arg --> v_hlp_arg : Comma + (NUM / IDENT / VAR_REF)

    v_rhs --> a_opnd : operation + of (init p = 0)
    a_opnd --> a_opnd : Unary Minus (-) / LParen (increment p)
    a_opnd --> a_op : NUM / IDENT / VAR_REF
    a_op --> a_op : RParen (when p is positive, decrement p)
    a_op --> a_opnd : + / - / * / slash / %

    v_done --> [*]
    v_hlp_arg --> [*]
    a_op --> [*] : EOL when p == 0
```

---

## 11.5 Feature 4: Shapes, Property Groups, `with` / `have`, `contains` & `none` ($M_{\text{shape}}$)

*Specification reference: [Chapter 3 — Shapes & Properties](03-Shapes-and-Properties) & [Chapter 7 §7.1.3](07-Hierarchy-and-Grouping#713-front-and-back-as-shape-properties-with-have-and-conditions).*

### Formal Structure of Property Lists (`with` and `have`)

Let the shape kinds be $K_{\text{shape}} = \{\texttt{square}, \texttt{rectangle}, \texttt{circle}, \texttt{triangle}, \texttt{oval}\}$, direct numeric geometry properties be:

$$P_{\text{geom}} = \{\texttt{length}, \texttt{radius}, \texttt{width}, \texttt{height}, \texttt{hypotenuse}, \texttt{adjacent}, \texttt{opposite}, \texttt{major}, \texttt{minor}\}$$

and `none`-erasable optional properties be $P_{\text{none}} = \{\texttt{border}, \texttt{background}, \texttt{text}, \texttt{position}, \texttt{anchor}, \texttt{draw}\}$.

Inside a property-assignment list $M_{\text{props}}$:
- **`,` (comma)** transitions from any completed property back to the **group-dispatch state** $s_{\text{prop}}$.
- **`and`** stays strictly inside the **active grouped property** (`border` sub-automaton or `text` sub-automaton), preventing cross-group `and` ambiguity:
  - `border` sub-pairs: `(STR|VAR_REF) color` $\mid$ `(NUM|VAR_REF) weight` $\mid$ `(solid|dashed|dotted) style`
  - `text` sub-pairs: `(STR|VAR_REF) color` $\mid$ `(NUM|VAR_REF) weight` $\mid$ `(normal|bold|italics|underline) format`
  - `background` sub-pair: `(STR|VAR_REF) color`

### Shape & Property Assignment State Machine Diagram

```mermaid
stateDiagram-v2
    direction LR
    state "s0 - Line Start" as s0
    state "s_decl - shape IDENT is" as s_decl
    state "s_kind - ShapeKind (Accept)" as s_kind
    state "s_tgt - Target IDENT" as s_tgt
    state "s_have - After have" as s_have
    state "s_none - After have none" as s_none
    state "s_prop - Property Dispatch" as s_prop
    state "s_bdr - border Group" as s_bdr
    state "s_bdr_ok - border Sub-Prop (Accept)" as s_bdr_ok
    state "s_txt - text Group" as s_txt
    state "s_txt_ok - text Sub-Prop (Accept)" as s_txt_ok
    state "s_bg - background Group" as s_bg
    state "s_pos - position at" as s_pos
    state "s_anc - anchor" as s_anc
    state "s_geom - Direct Geometry Prop" as s_geom
    state "s_ori - orientation" as s_ori
    state "s_lay - front or back (Accept)" as s_lay
    state "s_ok - Property Complete (Accept)" as s_ok

    [*] --> s0
    s0 --> s_decl : shape + IDENT + is
    s_decl --> s_kind : square / rectangle / circle / triangle / oval
    s_kind --> s_prop : with

    s0 --> s_tgt : IDENT
    s_tgt --> s_ok : contains + (STR / VAR_REF)
    s_tgt --> s_have : have
    s_have --> s_none : none
    s_none --> s_ok : border / background / text / position / anchor / draw
    s_have --> s_prop : Property entry

    s_prop --> s_bdr : border
    s_bdr --> s_bdr_ok : Value + (color / weight / style)
    s_bdr_ok --> s_bdr : and
    s_bdr_ok --> s_prop : Comma

    s_prop --> s_txt : text
    s_txt --> s_txt_ok : Value + (color / weight / format)
    s_txt_ok --> s_txt : and
    s_txt_ok --> s_prop : Comma

    s_prop --> s_bg : background
    s_bg --> s_ok : (STR / VAR_REF) + color

    s_prop --> s_pos : position + at
    s_pos --> s_ok : CoordTuple / Compass / IDENT / VAR_REF

    s_prop --> s_anc : anchor
    s_anc --> s_ok : Compass

    s_prop --> s_geom : length / radius / width / height / hypotenuse / adjacent / opposite / major / minor
    s_geom --> s_ok : Positive NUM / VAR_REF

    s_prop --> s_ori : orientation
    s_ori --> s_ok : ANGLE / VAR_REF

    s_prop --> s_lay : front / back
    s_lay --> s_ok : from + IDENT
    s_lay --> s_prop : Comma

    s_ok --> s_prop : Comma

    s_kind --> [*]
    s_bdr_ok --> [*]
    s_txt_ok --> [*]
    s_lay --> [*]
    s_ok --> [*]
```

---

## 11.6 Feature 5: Animations, `to` Matching & Order-Independent `with` Bitmask DFA ($M_{\text{anim}}$)

*Specification reference: [Chapter 4 — Animations & Transitions](04-Animations), [Chapter 8 §§8.4–8.5](08-Points-and-Paths#84-animating-paths-draw-erase--standard-verbs), & [Chapter 9 §§9.2–9.4](09-Execution-Model#92-non-blocking-animations-async).*

### Finite Power-Set Bitmask Automaton for Order-Independent `with` Modifiers ($M_{\text{with}}^{(K)}$)

Each animation verb permits a specific subset $K \subseteq \mathcal{M} = \{\text{curve}, \text{offset}, \text{pivot}, \text{reverse}, \text{facing}\}$ of `with` modifiers in **any order**, with each modifier category allowed **at most once**:

| Animation Form | Allowed Modifier Set $K$ | Power-Set Size $\|Q_{\text{mod}}\| = 2^{\|K\|}$ |
| :--- | :--- | :--- |
| `move {dir}`, `rotate`, `recolor`, `resize {geomProp}`, `draw`, `erase` | $\{\text{curve}\}$ | $2^1 = 2$ states |
| `move ... to` | $\{\text{curve}, \text{offset}\}$ | $2^2 = 4$ states |
| `resize ... size [width\|height]` | $\{\text{curve}, \text{pivot}\}$ | $2^2 = 4$ states |
| `move ... along` | $\{\text{curve}, \text{offset}, \text{reverse}, \text{facing}\}$ | $2^4 = 16$ states |

Formally, $M_{\text{with}}^{(K)} = (\mathcal{P}(K), K, \delta_{\text{mod}}, \emptyset, \mathcal{P}(K) \setminus \{\emptyset\})$ with transitions separated by `and` or `,`:

$$\delta_{\text{mod}}(S, m) = \begin{cases} S \cup \{m\} & \text{if } m \in K \setminus S \\ q_{\text{err}} & \text{if } m \in S \text{ (duplicate) or } m \notin K \text{ (unsupported)} \end{cases}$$

where:
- $\text{curve} \in \{\texttt{linear}, \texttt{ease}, \texttt{ease-in}, \texttt{ease-out}, \texttt{ease-in-out}\}$
- $\text{offset} = \{\texttt{NUM}\,[\texttt{percent}] \mid \texttt{VAR\_REF}\}\;\{\texttt{up}\mid\texttt{down}\mid\texttt{left}\mid\texttt{right}\}\;\texttt{offset}$
- $\text{pivot} = \texttt{pivot}\;\texttt{at}\;L(M_{\text{coord}})$

### Animation & Timing State Machine Diagram

```mermaid
stateDiagram-v2
    direction LR
    state "m0 - Statement Start" as m0
    state "m_async - After async" as m_async
    state "m_move - move IDENT" as m_move
    state "m_delta - Distance + Dir (Accept)" as m_delta
    state "m_to - move to Target (Accept)" as m_to
    state "m_along - move along Path (Accept)" as m_along
    state "m_slice - from Start% to End% (Accept)" as m_slice
    state "m_rsz - resize IDENT" as m_rsz
    state "m_rprop - Geometry or size Target" as m_rprop
    state "m_rot - rotate IDENT" as m_rot
    state "m_rec - recolor IDENT Channel" as m_rec
    state "m_pathv - draw or erase Path (Accept)" as m_pathv
    state "m_body - Core Clause Ready (Accept)" as m_body
    state "m_dur - in Duration Unit (Accept)" as m_dur
    state "m_with - with Bitmask S in P(K) (Accept)" as m_with
    state "m_wait - wait (Accept)" as m_wait
    state "m_wdone - wait Clause (Accept)" as m_wdone

    [*] --> m0
    m0 --> m_wait : wait
    m_wait --> m_wdone : async
    m_wait --> m_wdone : Non-negative NUM + (milliseconds / seconds / minutes)

    m0 --> m_async : async
    m0 --> m_move : move + IDENT
    m_async --> m_move : move + IDENT
    m_move --> m_delta : Amount + (up / down / left / right)
    m_delta --> m_delta : and + Amount + Dir
    m_move --> m_to : to + (IDENT / VAR_REF / Compass)
    m_move --> m_along : along + IDENT
    m_along --> m_slice : from + Amount% + to + Amount%

    m0 --> m_rsz : resize + IDENT
    m_async --> m_rsz : resize + IDENT
    m_rsz --> m_rprop : GeomProp / size / size width / size height
    m_rprop --> m_body : PosScale / PosPercent / (to + IDENT)

    m0 --> m_rot : rotate + IDENT
    m_async --> m_rot : rotate + IDENT
    m_rot --> m_body : ANGLE + (left / right)
    m_rot --> m_body : to + IDENT

    m0 --> m_rec : recolor + IDENT + (background / border / text)
    m_async --> m_rec : recolor + IDENT + (background / border / text)
    m_rec --> m_body : STR / VAR_REF / (to + IDENT)

    m0 --> m_pathv : (draw / erase) + IDENT
    m_async --> m_pathv : (draw / erase) + IDENT

    m_delta --> m_dur : in + NUM + TimeUnit
    m_to --> m_dur : in + NUM + TimeUnit
    m_along --> m_dur : in + NUM + TimeUnit
    m_slice --> m_dur : in + NUM + TimeUnit
    m_body --> m_dur : in + NUM + TimeUnit
    m_pathv --> m_dur : in + NUM + TimeUnit

    m_delta --> m_with : with + Mod (unseen m in K)
    m_to --> m_with : with + Mod (unseen m in K)
    m_along --> m_with : with + Mod (unseen m in K)
    m_slice --> m_with : with + Mod (unseen m in K)
    m_body --> m_with : with + Mod (unseen m in K)
    m_pathv --> m_with : with + Mod (unseen m in K)
    m_dur --> m_with : with + Mod (unseen m in K)
    m_with --> m_with : (and / Comma) + unseen Mod m (add m to mask S)

    m_wait --> [*]
    m_wdone --> [*]
    m_delta --> [*]
    m_to --> [*]
    m_along --> [*]
    m_slice --> [*]
    m_body --> [*]
    m_pathv --> [*]
    m_dur --> [*]
    m_with --> [*]
```

---

## 11.7 Feature 6: Control Flow, `from` Reads & Left-to-Right Condition DFA ($M_{\text{cond}}$)

*Specification reference: [Chapter 5 — Expressions & Control Flow](05-Control-Flow) & [Chapter 7 §7.1.3](07-Hierarchy-and-Grouping#713-front-and-back-as-shape-properties-with-have-and-conditions).*

### Why `aniproc` Conditions Are Purely Regular

Because grouping parentheses are disallowed inside conditions ([Chapter 5 §5.3](05-Control-Flow#53-combining-multiple-checks-and-or)), every `when {condition} then` and `while {condition}` header is recognized by a **pure finite-state automaton** $M_{\text{cond}}$ whose left-to-right loop over `and` / `or` directly mirrors left-associative boolean evaluation:

$$E_1 \;\circ_1\; E_2 \;\circ_2\; \cdots \;\circ_{n-1}\; E_n \;=\; (((\!E_1 \circ_1 E_2) \circ_2 E_3) \cdots \circ_{n-1} E_n), \quad \circ_i \in \{\land, \lor\}$$

Valid left-hand operands are either:
1. **Property reads**: `{PropPath} from {IDENT | VAR_REF}` (including `position horizontal`, `position vertical`, `horizontal`, `vertical`, `size width`, `size height`, `orientation`, `border color`, `border weight`, `background color`, `text color`, `text weight`, `text format`, `anchor`, `length`, or shape geometry properties), or
2. **Direct values**: `IDENT | VAR_REF | NUM | STR | ANGLE | CoordTuple | Compass`.

### Condition & Comparison State Machine Diagram

```mermaid
stateDiagram-v2
    direction LR
    state "k0 - Clause Start" as k0
    state "k_lhs_p - Property Tokens" as k_lhs_p
    state "k_from - After from" as k_from
    state "k_lhs_ok - LHS Operand Ready" as k_lhs_ok
    state "k_is - After is" as k_is
    state "k_not - After is not" as k_not
    state "k_rel - greater or less" as k_rel
    state "k_oreq - or equals" as k_oreq
    state "k_than - After than" as k_than
    state "k_lay - front or back" as k_lay
    state "k_rhs_p - RHS Property Tokens" as k_rhs_p
    state "k_done - Atomic Check Complete" as k_done
    state "k_block - Expect INDENT Block (Accept)" as k_block

    [*] --> k0
    k0 --> k_lhs_p : PropertyGroup (optional SubProp)
    k_lhs_p --> k_from : from
    k_from --> k_lhs_ok : IDENT / VAR_REF
    k0 --> k_lhs_ok : IDENT / VAR_REF / NUM / STR / ANGLE / Tuple

    k_lhs_ok --> k_is : is
    k_is --> k_not : not

    k_is --> k_rel : greater / less
    k_not --> k_rel : greater / less
    k_rel --> k_oreq : or + equals
    k_rel --> k_than : than
    k_oreq --> k_than : than

    k_is --> k_lay : front / back
    k_not --> k_lay : front / back
    k_lay --> k_done : from + (IDENT / VAR_REF)

    k_is --> k_done : DirectValue
    k_not --> k_done : DirectValue
    k_than --> k_done : DirectValue

    k_is --> k_rhs_p : PropertyGroup (optional SubProp)
    k_not --> k_rhs_p : PropertyGroup (optional SubProp)
    k_than --> k_rhs_p : PropertyGroup (optional SubProp)
    k_rhs_p --> k_done : from + (IDENT / VAR_REF)

    k_done --> k0 : and / or (left-to-right chain)
    k_done --> k_block : then + EOL (for when)
    k_done --> k_block : EOL (for while)
    k_block --> [*]
```

---

## 11.8 Feature 7: Collections (`set`), Hierarchy (`goes`), Grouping (`group`) & Activities ($M_{\text{coll}}, M_{\text{grp}}$)

*Specification reference: [Chapter 6 — Collections & Activities](06-Collections-and-Activities) & [Chapter 7 — Visual Hierarchy & Shape Grouping](07-Hierarchy-and-Grouping).*

### Scoped Grammar Restriction & Reference Mutability Invariants

1. **Activity Body Sub-Alphabet (F6)**: Let $\Sigma_{\text{decl}} = \{\texttt{shape}, \texttt{group}, \texttt{point}, \texttt{path}, \texttt{number}, \texttt{string}, \texttt{set}, \texttt{activity}\}$. Inside an `activity` block, the statement-dispatch automaton restricts its initial transitions to $\Sigma_{\text{stmt}} \setminus \Sigma_{\text{decl}}$, statically forbidding local variable or nested activity creation while allowing all mutating instructions (`is`, `have`, `contains`, `goes`, `add`, `remove`, `item ... is`, animations, `when`/`else`, `while`, and `do`).
2. **Sole Local Scope Frame (`while ... in`)**: `while {ItemId} in {SetId | VAR_REF}` is the unique grammar transition that binds a block-scoped identifier `{ItemId}` (popped automatically upon matching the block's `DEDENT`), referencing 1-based slots $1 \dots N$ of `{SetId}` live by reference (**F5, F6**).

### Collections, Grouping, Layering & Activities Syntax DFA

```mermaid
stateDiagram-v2
    direction LR
    state "g0 - Statement Start" as g0
    state "g_set - set IDENT of" as g_set
    state "g_slist - Set Item List (Accept)" as g_slist
    state "g_grp - group IDENT of" as g_grp
    state "g_glist - Group Member List (Accept)" as g_glist
    state "g_gprops - with Container Props (Accept)" as g_gprops
    state "g_mut - add or remove Item" as g_mut
    state "g_item - item Index from Set is" as g_item
    state "g_win - while LocalItem in" as g_win
    state "g_act - activity IDENT (Accept Header)" as g_act
    state "g_aprm - with Param List (Accept Header)" as g_aprm
    state "g_do - do IDENT (Accept)" as g_do
    state "g_darg - with Arg List (Accept)" as g_darg
    state "g_goes - IDENT goes front/back (Accept)" as g_goes
    state "g_ok - Complete (Accept)" as g_ok

    [*] --> g0
    g0 --> g_set : set + IDENT + of (top-level)
    g_set --> g_slist : Item
    g_slist --> g_slist : Comma + Item

    g0 --> g_grp : group + IDENT + of (top-level)
    g_grp --> g_glist : MemberIDENT
    g_glist --> g_glist : Comma + MemberIDENT
    g_glist --> g_gprops : with + PropertyList

    g0 --> g_mut : add + Item + to
    g0 --> g_mut : remove + Item + from
    g_mut --> g_ok : TargetSetOrGroupIDENT

    g0 --> g_item : item + (NUM / VAR_REF) + from + IDENT + is
    g_item --> g_ok : NewItem

    g0 --> g_win : while + IDENT + in
    g_win --> g_ok : IDENT / VAR_REF (push LocalItem on INDENT)

    g0 --> g_act : activity + IDENT (top-level)
    g_act --> g_aprm : with + ParamIDENT
    g_aprm --> g_aprm : Comma + ParamIDENT

    g0 --> g_do : do + IDENT
    g_do --> g_darg : with + Arg
    g_darg --> g_darg : Comma + Arg

    g0 --> g_goes : IDENT + goes + (front / back)
    g_goes --> g_ok : from + RefIDENT

    g_slist --> [*]
    g_glist --> [*]
    g_gprops --> [*]
    g_act --> [*]
    g_aprm --> [*]
    g_do --> [*]
    g_darg --> [*]
    g_goes --> [*]
    g_ok --> [*]
```

### Runtime `group` Visibility & Wrapping-Box State Machine ($M_{\text{grp-vis}}$)

Let $n_{\text{vis}}(G)$ denote the count of members inside `group` $G$ that are currently displayed (non-`none` `position` and, for nested groups, recursively displayed). Per **F12**, $G$ renders on the canvas (including its outer container `border`, `background`, and `contains` caption) **if and only if** $G.\text{position} \neq \texttt{none} \land n_{\text{vis}}(G) > 0$:

```mermaid
stateDiagram-v2
    direction LR
    state "Displayed - Rendered on Canvas (size positive)" as Displayed
    state "EmptyHidden - Zero Visible Members (not displayed, size = 0)" as EmptyHidden
    state "ExplicitHidden - Group none position (not displayed, size = 0)" as ExplicitHidden

    [*] --> Displayed : group G of M1..Mk (visible members present)
    [*] --> EmptyHidden : group G of M1..Mk (all members hidden)
    [*] --> ExplicitHidden : group G with none position

    Displayed --> EmptyHidden : remove last visible member or member hidden (n_vis == 0)
    EmptyHidden --> Displayed : add visible member or member shown (n_vis positive)

    Displayed --> ExplicitHidden : G have none position
    EmptyHidden --> ExplicitHidden : G have none position

    ExplicitHidden --> Displayed : G have position at ... (when n_vis positive)
    ExplicitHidden --> EmptyHidden : G have position at ... (when n_vis == 0)
```

---

## 11.9 Feature 8: Multi-Segment `path` Blocks & Persistent Stroke-Reveal Automaton ($M_{\text{path}}$)

*Specification reference: [Chapter 8 §§8.3–8.4](08-Points-and-Paths#83-paths-path).*

### `path` Block Step Automaton ($M_{\text{path-syntax}}$)

A multi-segment `path` block enforces three structural invariants via a 6-state DFA over indented step lines:
1. Line 1 inside `INDENT` **must** be `start at {target}`.
2. **At least one** drawing segment (`line to {target}` or `curve to {target} via {c1} [and {c2}]`) must follow `start at` before `close` or `DEDENT` (guaranteeing every valid `path` has $\ge 1$ segment, per **F13**).
3. `close` (if present) transitions to a terminal state $r_{\text{closed}} \in F$ that accepts **only** `DEDENT`, statically guaranteeing `close` is the final step of the path.

```mermaid
stateDiagram-v2
    direction LR
    state "r0 - path IDENT" as r0
    state "r_1line - Single-Line Shortcut (Accept)" as r_1line
    state "r_hdr - Block Header Ready" as r_hdr
    state "r_start - After start at" as r_start
    state "r_seg - 1+ Segments Added (Accept on DEDENT)" as r_seg
    state "r_closed - Closed Region (Accept on DEDENT)" as r_closed
    state "r_done - Path Complete (Accept)" as r_done

    [*] --> r0
    r0 --> r_1line : is + line + from + Target + to + Target (optional with Props)
    r0 --> r_hdr : (optional with Props) + EOL + INDENT

    r_hdr --> r_start : start + at + Target + EOL
    r_start --> r_seg : line + to + Target + EOL
    r_start --> r_seg : curve + to + Target + via + C1 (optional and C2) + EOL

    r_seg --> r_seg : line + to + Target + EOL
    r_seg --> r_seg : curve + to + Target + via + C1 (optional and C2) + EOL
    r_seg --> r_closed : close + EOL

    r_seg --> r_done : DEDENT
    r_closed --> r_done : DEDENT

    r_1line --> [*]
    r_done --> [*]
```

### Persistent Stroke-Reveal Runtime State Machine ($M_{\text{reveal}}$)

Every `path` maintains an orthogonal tuple $(b, r) \in \{\text{styled}, \text{noneBorder}\} \times [0, 100]$ where $r$ is the persistent stroke-reveal percentage (**C4**):

```mermaid
stateDiagram-v2
    direction LR
    state "Drawn100 - Visible Stroke (r = 100%, border active)" as Drawn100
    state "Hidden0 - Retracted Stroke (r = 0%, border preserved)" as Hidden0
    state "Revealing - Tweening 0%..100% (draw)" as Revealing
    state "Erasing - Tweening 100%..0% (erase)" as Erasing
    state "NoBorder - Stroke Disabled (none border)" as NoBorder

    [*] --> Drawn100 : Default path declaration
    [*] --> Hidden0 : Declared with none draw
    [*] --> NoBorder : Declared with none border

    Drawn100 --> Erasing : erase Path
    Revealing --> Erasing : queued erase Path
    Erasing --> Hidden0 : Duration elapsed (stays at r = 0%)

    Hidden0 --> Revealing : draw Path
    Erasing --> Revealing : queued draw Path
    NoBorder --> Revealing : draw Path (restores default or assigned border)
    Revealing --> Drawn100 : Duration elapsed (stays at r = 100%)

    Drawn100 --> Hidden0 : Path have none draw
    Drawn100 --> NoBorder : Path have none border
    Hidden0 --> NoBorder : Path have none border
    NoBorder --> Drawn100 : Path have border Color color (when r == 100%)
    NoBorder --> Hidden0 : Path have border Color color (when r == 0%)
```

---

## 11.10 Feature 9: Execution Engine, Playback Lifecycle & 7-Channel Queue Automaton ($M_{\text{exec}}$)

*Specification reference: [Chapter 9 — Execution Model, Canvas, Playback & Error Handling](09-Execution-Model).*

### Formal 7-Channel Per-Element Queue Product Space

For each active element $e \in \mathcal{E}$ (`shape`, `group`, `point`, or `path`), the scheduler maintains 7 independent FIFO queues (**F8**):

$$\mathcal{C} = \{\texttt{pos}, \texttt{dim}, \texttt{ori}, \texttt{bg}, \texttt{bd}, \texttt{txt}, \texttt{rev}\}$$

Each scheduled animation operation $\alpha$ declares a non-empty lock set $L(\alpha) \subseteq \mathcal{C}$:

$$L(\alpha) = \begin{cases}
\{\texttt{pos}\} & \alpha = \texttt{move}\;\text{(without \texttt{facing})} \\
\{\texttt{pos}, \texttt{ori}\} & \alpha = \texttt{move ... along ... with facing} \\
\{\texttt{dim}\} & \alpha = \texttt{resize}\;\text{(when }\text{pivot} = e.\text{anchor}\text{)} \\
\{\texttt{dim}, \texttt{pos}\} & \alpha = \texttt{resize}\;\text{(when }\text{pivot} \neq e.\text{anchor}\text{)} \\
\{\texttt{ori}\} & \alpha = \texttt{rotate} \\
\{\texttt{bg}\} \;\text{or}\; \{\texttt{bd}\} \;\text{or}\; \{\texttt{txt}\} & \alpha = \texttt{recolor}\;(\texttt{background} \mid \texttt{border} \mid \texttt{text}) \\
\{\texttt{rev}\} & \alpha \in \{\texttt{draw}, \texttt{erase}\}
\end{cases}$$

- **Queue ordering & target sampling (F7)**: $\alpha$ begins executing at tick $t$ as soon as it sits at the head of $\text{Queue}_{e,c}$ for **all** $c \in L(\alpha)$, sampling any `to {ReferenceTarget}` property at that exact start instant.
- **Blocking vs. `async`**: Without `async`, the interpreter program counter suspends until $\alpha$ completes; with `async`, the program counter advances immediately to the next instruction.
- **`wait async` synchronization barrier**: Suspends the program counter until $\forall e \in \mathcal{E}, \forall c \in \mathcal{C} : |\text{Queue}_{e,c}| = 0$.
- **Zero-time loop guard (F13)**: Let $z \in \mathbb{N}_0$ count consecutive `while` loop iterations executed at identical virtual clock time $T_{\text{virt}}$ (`dt == 0`). Advancing $T_{\text{virt}} > 0$ resets $z \leftarrow 0$; reaching $z > 10{,}000$ transitions immediately to `HaltedRuntimeError`.

### Viewer Playback & Engine Lifecycle DFA ($M_{\text{player}}$)

```mermaid
stateDiagram-v2
    direction LR
    state "Unvalidated - Raw Source" as Unvalidated
    state "HaltedSyntaxError - Syntax Card + Fix Tip" as HaltedSyntaxError
    state "Idle - Pre-Play Initial Snapshot (t = 0)" as Idle
    state "Playing - Advancing Statement PC and 7-Channel Queues" as Playing
    state "Paused - Timers and Queues Frozen at t" as Paused
    state "Completed - Final Frame Held" as Completed
    state "HaltedRuntimeError - Stopped at Line N Diagnostic" as HaltedRuntimeError

    [*] --> Unvalidated : Load source
    Unvalidated --> HaltedSyntaxError : Static validation errors found
    Unvalidated --> Idle : Static validation passed

    Idle --> Playing : Play
    Playing --> Paused : Pause
    Paused --> Playing : Play (resume at exact t)

    Playing --> Completed : PC at EOF and all queues empty
    Playing --> HaltedRuntimeError : Runtime error or 10000+ zero-time loops

    Playing --> Idle : Stop (clear queues, reset env and elements)
    Paused --> Idle : Stop (clear queues, reset env and elements)
    Completed --> Idle : Stop
    Completed --> Playing : Play (restart from line 1)
    HaltedRuntimeError --> Idle : Stop
```

### Statement Program Counter & Per-Channel Scheduler State Machine

```mermaid
stateDiagram-v2
    direction LR
    state "FetchNext - Read Instruction at PC (cap 10000)" as FetchNext
    state "InstantExec - Mutate Env or Scene (0ms)" as InstantExec
    state "AsyncEnqueue - Push to Queue(e, L(a))" as AsyncEnqueue
    state "SyncWaitAnim - Push to Queue(e, L(a)) and Block PC" as SyncWaitAnim
    state "WaitTimer - Hold PC for Duration d" as WaitTimer
    state "WaitAsyncBarrier - Block PC Until All Queues Empty" as WaitAsyncBarrier
    state "Completed - Script Done" as Completed
    state "RuntimeError - Halt Playback Safely" as RuntimeError

    [*] --> FetchNext : Play
    FetchNext --> Completed : EOF and all async queues empty
    FetchNext --> WaitAsyncBarrier : EOF while async queues active

    FetchNext --> InstantExec : Declaration / is / have / contains / goes / add / remove
    InstantExec --> FetchNext : Advance PC (increment z on while back-edge)
    InstantExec --> RuntimeError : Bounds / Type / Triangle / Undeclared / z exceeds 10000

    FetchNext --> AsyncEnqueue : async Animation
    AsyncEnqueue --> FetchNext : Advance PC immediately

    FetchNext --> SyncWaitAnim : Blocking Animation
    SyncWaitAnim --> FetchNext : Animation a finishes (reset z = 0 when d positive)
    SyncWaitAnim --> RuntimeError : Invalid target / non-positive scale / negative d

    FetchNext --> WaitTimer : wait (optional d unit)
    WaitTimer --> FetchNext : Timer d elapsed (reset z = 0 when d positive)
    WaitTimer --> RuntimeError : Negative duration d

    FetchNext --> WaitAsyncBarrier : wait async
    WaitAsyncBarrier --> FetchNext : All 7*N element queues empty
    WaitAsyncBarrier --> Completed : If triggered at EOF
```

---

## 11.11 Summary Matrix of Formal Language Classes by Feature

| Feature Domain | Formal Automaton Class | State / Stack Complexity | Determinism Guarantee |
| :--- | :--- | :--- | :--- |
| **Lexical Tokens (`§11.2`)** | DFA + `BOL` tab counter $d \in \mathbb{N}_0$ | $\|Q_{\text{lex}}\| = 21$ states | 1-char lookahead (`[A-Z]` vs. `[a-z]` disjoint) |
| **Coordinates & Compass (`§11.3`)** | Pure DFA ($M_{\text{coord}}$) | 14 states | Rejects all same-axis compass pairs in finite state |
| **Variables & Helpers (`§11.4`)** | Pure DFA ($M_{\text{var}}$) | 18 states | `activity` scope disables declaration arcs at $v_0$ |
| **`operation of` Math (`§11.4`)** | DFA + parenthesis counter $p \in \mathbb{N}_0$ | 2 states + integer $p$ | Deterministic operator/operand alternation |
| **Shapes & Properties (`§11.5`)** | Pure DFA ($M_{\text{shape}}$) | 18 states | `and` loops locally in group; `,` loops to dispatch |
| **Animations & `with` (`§11.6`)** | Pure DFA + Bitmask Lattice $\mathcal{P}(K)$ | $\le 16$ modifier states | Provably enforces order-independence & non-repetition |
| **`when` / `while` Conditions (`§11.7`)** | Pure DFA ($M_{\text{cond}}$) | 13 states | Left-to-right `and`/`or` without nested parentheses |
| **Collections, Groups & Activities (`§11.8`)** | DFA + single-slot `while-in` scope | 15 syntax + 3 runtime states | Empty-group visibility ($n_{\text{vis}} > 0$) is a 3-state DFA |
| **Multi-Segment `path` & Reveal (`§11.9`)** | Pure DFA ($M_{\text{path}}, M_{\text{reveal}}$) | 7 syntax + 5 runtime states | Guarantees `start at` first, $\ge 1$ segment, `close` last |
| **Playback & 7-Queue Engine (`§11.10`)** | Product FIFO Automaton + cap $z \le 10^4$ | 7 lifecycle + 7 queues/elem | Deterministic FIFO per channel + freeze-proof loop cap |
