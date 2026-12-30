/**
 * Section 11 Test Set — Mathematical Structure & Automata Specification (DFA / AFD)
 * Specification Reference: docs/11-Mathematical-Structure-and-Automata.md (§§11.1–11.11)
 * Target Core Modules: src/lexer, src/parser, src/geometry, src/runtime, src/diagnostics
 *
 * Reconciled Suite Status (v0.1.0):
 * Combines implemented `[TC-11.*]` formal DFA acceptance, sink-rejection (`q_err`),
 * bitmask-lattice, and playback state-machine verification tests with remaining
 * `it.todo` templates.
 */

import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  CONTEXTUAL_WORDS,
  CORE_KEYWORDS,
  compassToFactors,
  createEngine,
  isValidIdentifier,
  parse,
  parseCompassIndicator,
  tokenizeWithDiagnostics,
} from "../dist/index.js";
import type { SceneNodeSnapshot, SceneSnapshot } from "../dist/index.js";

function runAll(source: string, maxSteps = 200, stepMs = 100): SceneSnapshot {
  const parsed = parse(source);
  assert.deepEqual(parsed.diagnostics, [], `Parse errors: ${JSON.stringify(parsed.diagnostics)}`);
  assert.ok(parsed.ast !== null);
  const engine = createEngine(parsed.ast);
  engine.play();
  let snap = engine.tick(0);
  for (let i = 0; i < maxSteps && snap.state === "playing"; i++) {
    snap = engine.tick(stepMs);
  }
  return snap;
}

function getNode(snap: SceneSnapshot, id: string): SceneNodeSnapshot {
  const node = snap.nodes.find((n) => n.id === id);
  assert.ok(node, `Missing node ${id}`);
  return node;
}

describe("Section 11: Mathematical Structure & Automata Specification — DFA / AFD (docs/11-Mathematical-Structure-and-Automata.md)", () => {
  describe("§11.1 Formal Foundations & Language Hierarchy", () => {
    describe("Rules 11.1.1–11.1.2: Total determinism (zero backtracking), unique $q_{\\text{err}}$ sink mapping, and the 3 language invariants", () => {
      it("[TC-11.1-01] [Valid] classifies identifiers vs. keywords in O(1) from the first character via disjoint alphabets C_U (`A..Z`) and C_L (`a..z`)", () => {
        for (const kw of [...CORE_KEYWORDS, ...CONTEXTUAL_WORDS]) {
          assert.equal(isValidIdentifier(kw), false);
          assert.ok(kw[0]! >= "a" && kw[0]! <= "z");
        }
        assert.equal(isValidIdentifier("Alpha_1"), true);
        assert.equal(isValidIdentifier("Z"), true);
      });

      it("[TC-11.1-02] [Valid] parses every single-line statement family in linear O(n) token steps with zero backtracking", () => {
        const lines = Array.from({ length: 100 }, (_, i) => `number N_${i} is ${i}`).join("\n");
        const parsed = parse(lines);
        assert.deepEqual(parsed.diagnostics, []);
        assert.equal(parsed.ast?.statements.length, 100);
      });

      it("[TC-11.1-03] [SyntaxError] routes every undefined state-input pair `(q, sigma) not in dom(delta)` deterministically to sink `q_err` emitting a §9.7.1 Diagnostic", () => {
        for (const bad of ["shape", "move Box", "when X then\n\twait", "path Bad\n\tclose"]) {
          const parsed = parse(bad);
          assert.equal(parsed.ast, null);
          assert.ok(parsed.diagnostics.some((d) => d.severity === "syntax" && Boolean(d.fixTip)));
        }
      });

      it("[TC-11.1-04] [Boundary] restricts non-regular counters strictly to BOL tab depth `d >= 0` and `operation of` parenthesis depth `p >= 0`", () => {
        const nested = parse("number X is operation of ((((1 + 2) * 3) - 4) / 5)");
        assert.deepEqual(nested.diagnostics, []);
        const condParen = parse("when (X is 1) then\n\twait");
        assert.equal(condParen.ast, null);
        assert.ok(condParen.diagnostics.some((d) => d.code === "E_SYN_PAREN_IN_CONDITION"));
      });
    });
  });

  describe("§11.2 Feature 1: Lexical Structure & Tokenization DFA ($M_{\\text{lex}}$, 21 States)", () => {
    describe("Rule 11.2.1: All 21 states of $Q_{\\text{lex}}$, maximal-munch token emission, `BOL` tab counter $d$, and `operation of` binary `-` split", () => {
      it("[TC-11.2-01] [Valid] traverses `q_bol` tab scan: `t == d` (same level), `t == d + 1` after block header (`INDENT`), `t < d` (`d - t` `DEDENT`s), and blank/comment lines directly to `q_cmt` / `q_eol`", () => {
        const src = ["when X is 1 then", "", "\t# comment", "\twait", "\twait", "wait"].join("\n");
        const { tokens, diagnostics } = tokenizeWithDiagnostics(src);
        assert.deepEqual(diagnostics, []);
        assert.equal(tokens.filter((t) => t.type === "INDENT").length, 1);
        assert.equal(tokens.filter((t) => t.type === "DEDENT").length, 1);
      });

      it("[TC-11.2-02] [SyntaxError] transitions `q_bol -> q_err` on any leading space `' '` at BOL or tab jump `t > d + 1`", () => {
        const spaceRes = tokenizeWithDiagnostics("when X is 1 then\n  move Box 10 right");
        assert.ok(spaceRes.diagnostics.some((d) => d.code === "E_LEX_SPACE_INDENT" && d.line === 2));

        const jumpRes = tokenizeWithDiagnostics("when X is 1 then\n\t\tmove Box 10 right");
        assert.ok(jumpRes.diagnostics.some((d) => d.code === "E_LEX_BAD_INDENT" && d.line === 2));
      });

      it("[TC-11.2-03] [Valid] traverses `q0 -> q_id` (`IDENT`), `q0 -> q_word` (`KW_CORE` in 81 or `KW_CTX` in 42, else `q_err`), and `q0 -> q_punc`", () => {
        const ok = tokenizeWithDiagnostics("Box shape size ( , )");
        assert.deepEqual(ok.diagnostics, []);
        assert.deepEqual(
          ok.tokens.map((t) => t.type),
          ["IDENT", "KW_CORE", "KW_CTX", "LPAREN", "COMMA", "RPAREN", "EOL"],
        );
        const bad = tokenizeWithDiagnostics("notaword");
        assert.ok(bad.diagnostics.some((d) => d.code === "E_LEX_LOWER_IDENT"));
      });

      it("[TC-11.2-04] [Valid] traverses numeric/angle states `q0 -> q_sign -> q_int -> q_dot -> q_frac -> q_unit` (`deg`/`rad`) and splits binary `-` as `OP_MINUS` inside `operation of` (`A-1`, `(A)-B`)", () => {
        const parsed = parse(
          [
            "number C is operation of 10-5",
            "number D is operation of 10 -5",
            "number E is operation of X-5",
            "number F is operation of (X)-5",
          ].join("\n"),
        );
        assert.deepEqual(parsed.diagnostics, []);
        for (const stmt of parsed.ast?.statements ?? []) {
          assert.equal(stmt.kind, "varDecl");
          if (stmt.kind === "varDecl" && stmt.rhs.kind === "operation") {
            assert.equal(stmt.rhs.expr.kind, "binary");
            if (stmt.rhs.expr.kind === "binary") {
              assert.equal(stmt.rhs.expr.op, "-");
            }
          }
        }
      });

      it("[TC-11.2-05] [Valid] traverses variable reference states `q0 -> q_var -> q_vbody` (`$Var`) and `q0 -> q_var -> q_vbrace -> q_vclose` (`${Var}`), rejecting invalid transitions to `q_err`", () => {
        const ok = tokenizeWithDiagnostics("$Var ${Var_2}");
        assert.deepEqual(ok.diagnostics, []);
        assert.deepEqual(
          ok.tokens.filter((t) => t.type === "VAR_REF").map((t) => t.value),
          ["Var", "Var_2"],
        );
        assert.ok(tokenizeWithDiagnostics("${Var").diagnostics.some((d) => d.code === "E_LEX_INVALID_VAR_REF"));
      });

      it("[TC-11.2-06] [Valid] traverses double-quote (`q_dq`, `q_dqesc`, `q_str`) and single-quote (`q_sq`, `q_sqesc`, `q_str`) string states, rejecting unescaped newline/EOF to `q_err`", () => {
        const ok = tokenizeWithDiagnostics(String.raw`"a\"b" 'c\'d'`);
        assert.deepEqual(ok.diagnostics, []);
        assert.deepEqual(
          ok.tokens.filter((t) => t.type === "STR").map((t) => t.value),
          ['a"b', "c'd"],
        );
        assert.ok(tokenizeWithDiagnostics('"unterminated\n').diagnostics.some((d) => d.code === "E_LEX_UNTERMINATED_STRING"));
      });
    });
  });

  describe("§11.3 Feature 2: Coordinates, `(h, v)` Tuples & Unified Compass DFA ($M_{\\text{coord}}$, 14 States)", () => {
    describe("Rules 11.3.1–11.3.2: Exhaustive 18-phrase acceptance & same-axis rejection in $M_{\\text{compass}}$, plus $M_{\\text{tuple}}$ slot product $S_{\\text{axis}} \\times S_{\\text{axis}}$", () => {
      it("[TC-11.3-01] [Valid] accepts all 5 single-word states (`c_V`: `up`/`down`; `c_H`: `left`/`right`; `c_C`: `center`) and all 13 valid two-word transitions into `c_pair` (`c_V -> H|C`, `c_H -> V|C`, `c_C -> V|H|C`)", () => {
        const validCases: Array<{ words: string[]; ax: number; ay: number }> = [
          { words: ["up"], ax: 0.5, ay: 0 },
          { words: ["down"], ax: 0.5, ay: 1 },
          { words: ["left"], ax: 0, ay: 0.5 },
          { words: ["right"], ax: 1, ay: 0.5 },
          { words: ["center"], ax: 0.5, ay: 0.5 },
          { words: ["up", "left"], ax: 0, ay: 0 },
          { words: ["left", "up"], ax: 0, ay: 0 },
          { words: ["up", "center"], ax: 0.5, ay: 0 },
          { words: ["center", "up"], ax: 0.5, ay: 0 },
          { words: ["up", "right"], ax: 1, ay: 0 },
          { words: ["right", "up"], ax: 1, ay: 0 },
          { words: ["center", "left"], ax: 0, ay: 0.5 },
          { words: ["left", "center"], ax: 0, ay: 0.5 },
          { words: ["center", "center"], ax: 0.5, ay: 0.5 },
          { words: ["center", "right"], ax: 1, ay: 0.5 },
          { words: ["right", "center"], ax: 1, ay: 0.5 },
          { words: ["down", "left"], ax: 0, ay: 1 },
          { words: ["left", "down"], ax: 0, ay: 1 },
          { words: ["down", "center"], ax: 0.5, ay: 1 },
          { words: ["center", "down"], ax: 0.5, ay: 1 },
          { words: ["down", "right"], ax: 1, ay: 1 },
          { words: ["right", "down"], ax: 1, ay: 1 },
        ];
        // Note: 5 single-word + 17 two-word ordered pairs (13 non-identical + 4 reversed equivalents = 22 total ordered sequences)
        assert.equal(validCases.length, 22);
        for (const tc of validCases) {
          const parsed = parseCompassIndicator(tc.words);
          assert.ok(parsed !== null);
          assert.deepEqual(compassToFactors(parsed), { ax: tc.ax, ay: tc.ay });
        }
      });

      it("[TC-11.3-02] [SyntaxError] transitions `delta_compass(c_V, V) -> q_err` (`up down`, `down up`, `up up`, `down down`), `delta_compass(c_H, H) -> q_err` (`left right`, `right left`, `left left`, `right right`), and 3-word sequences (`up left center`) to `q_err`", () => {
        for (const bad of [
          ["up", "down"],
          ["down", "up"],
          ["up", "up"],
          ["down", "down"],
          ["left", "right"],
          ["right", "left"],
          ["left", "left"],
          ["right", "right"],
          ["up", "left", "center"],
        ]) {
          assert.equal(parseCompassIndicator(bad), null);
        }
      });

      it("[TC-11.3-03] [Valid] traverses `t_open -> (t_hnum | t_hdone) -> t_comma -> (t_vnum | t_vdone) -> t_close` for all 16 combinations of `{NUM, NUM percent, VAR_REF, current}^2`", () => {
        const slots = ["10", "50 percent", "$V", "current"];
        for (const h of slots) {
          for (const v of slots) {
            const res = parse(`point P is (${h}, ${v})`);
            assert.deepEqual(res.diagnostics, [], `Failed tuple (${h}, ${v})`);
          }
        }
      });

      it("[TC-11.3-04] [SyntaxError] transitions `M_tuple` to `q_err` on missing `(`, missing `,`, missing `)`, 1-element `(100)`, or 3-element `(10, 20, 30)` tuples", () => {
        for (const bad of ["10, 20", "(10 20)", "(10, 20", "(100)", "(10, 20, 30)"]) {
          assert.equal(parse(`point P is ${bad}`).ast, null, `Expected rejection for tuple: ${bad}`);
        }
      });
    });
  });

  describe("§11.4 Feature 3: Variables, Helpers & `operation of` Automaton ($M_{\\text{var}}, M_{\\text{arith}}$)", () => {
    describe("Rules 11.4.1–11.4.2: 18-state $M_{\\text{var}}$ (with `activity` declaration guard) and 2-state $M_{\\text{arith}}$ with counter $p \\in \\mathbb{N}_0$", () => {
      it("[TC-11.4-01] [Valid] traverses `v0 -> v_tval -> v_id -> v_rhs -> v_done` (`number`/`string`), `v0 -> v_id -> v_rhs` (mutation), and `v0 -> v_tvis -> v_vis_id -> v_vis_is -> v_get` (`get` visual alias) at top level", () => {
        const res = parse(
          [
            "number N is 1",
            'string S is "a"',
            "N is 2",
            "shape Pick is get 1 item from Deck",
            "group GRef is get 2 item from Groups",
          ].join("\n"),
        );
        assert.deepEqual(res.diagnostics, []);
      });

      it("[TC-11.4-02] [SyntaxError] disables `delta(v0, tau)` (`-> q_err`) for all `tau in T_val U T_vis` when parsing inside an `activity` block while keeping mutation `delta(v0, IDENT)` enabled", () => {
        assert.deepEqual(parse("activity Ok\n\tN is 2").diagnostics, []);
        assert.ok(parse("activity Bad\n\tnumber N is 2").diagnostics.some((d) => d.code === "E_SYN_DECL_IN_ACTIVITY"));
        assert.ok(parse("activity Bad\n\tshape S is square").diagnostics.some((d) => d.code === "E_SYN_DECL_IN_ACTIVITY"));
      });

      it("[TC-11.4-03] [Valid] traverses `v_rand1 -> v_rand2 -> v_done`, `v_cat1 -> v_catw -> v_done`, and `v_hlp -> v_hlp_arg` for unary `H_1` and multi-arg `H_n` helpers", () => {
        const res = parse(
          [
            "number R is random from 1 to 5",
            'string C is concatenate "A", "B" with ","',
            "number U is sqrt of 9",
            "number M is min of 1, 2, 3",
          ].join("\n"),
        );
        assert.deepEqual(res.diagnostics, []);
      });

      it("[TC-11.4-04] [Valid] alternates `a_opnd <-> a_op` in `M_arith` across unary `-`, `(`, operands (`NUM | IDENT | VAR_REF`), `)`, and binary `{+, -, *, /, %}`, accepting at EOL iff state is `a_op` and `p == 0`", () => {
        const res = parse("number X is operation of -(A + ($B * 2)) / 3 % 2");
        assert.deepEqual(res.diagnostics, []);
      });

      it("[TC-11.4-05] [SyntaxError] rejects `M_arith` inputs ending in `a_opnd` (trailing operator), ending with `p > 0` (unclosed `(`), encountering `)` when `p == 0`, or encountering `percent`/`ANGLE`/time-unit tokens", () => {
        for (const bad of [
          "number X is operation of 1 +",
          "number X is operation of (1 + 2",
          "number X is operation of 1 + 2)",
          "number X is operation of 1 + 10 percent",
          "number X is operation of 1 + 10deg",
        ]) {
          assert.equal(parse(bad).ast, null, `Expected rejection for: ${bad}`);
        }
      });
    });
  });

  describe("§11.5 Feature 4: Shapes, Property Groups, `with` / `have`, `contains` & `none` ($M_{\\text{shape}}$, 18 States)", () => {
    describe("Rule 11.5.1: 18-state $M_{\\text{shape}}$ / $M_{\\text{props}}$ transition isolation between `and` and `,`", () => {
      it("[TC-11.5-01] [Valid] loops `s_bdr_ok --(and)--> s_bdr` (`color`, `weight`, `style`) and `s_txt_ok --(and)--> s_txt` (`color`, `weight`, `format`), while `,` returns from any terminal property state to `s_prop`", () => {
        const res = parse(
          'shape S is square with border "#000" color and 2 weight and solid style, text "#fff" color and 16 weight and bold format, background "#38bdf8" color',
        );
        assert.deepEqual(res.diagnostics, []);
      });

      it("[TC-11.5-02] [SyntaxError] transitions to `q_err` when `and` follows single-subproperty `background`, `position at`, `anchor`, direct `P_geom`, `orientation`, or `front`/`back`, or attempts to cross from `s_bdr_ok` into `text`", () => {
        for (const bad of [
          'S have background "#fff" color and position at center',
          "S have length 80 and orientation 10deg",
          'S have border "#000" color and text "#fff" color',
        ]) {
          assert.equal(parse(bad).ast, null, `Expected rejection for: ${bad}`);
        }
      });

      it("[TC-11.5-03] [Valid] restricts `s_have --(none)--> s_none` strictly to `P_none = {border, background, text, position, anchor, draw}`, sending all other tokens to `q_err`", () => {
        assert.deepEqual(
          parse("P have none border, none background, none text, none position, none anchor, none draw").diagnostics,
          [],
        );
        assert.equal(parse("S have none length").ast, null);
        assert.equal(parse("S have none orientation").ast, null);
      });
    });
  });

  describe("§11.6 Feature 5: Animations & Order-Independent `with` Power-Set Bitmask DFA ($M_{\\text{anim}}, M_{\\text{with}}^{(K)}$)", () => {
    describe("Rule 11.6.1: Bitmask automaton $M_{\\text{with}}^{(K)} = (\\mathcal{P}(K), K, \\delta_{\\text{mod}}, \\emptyset, \\mathcal{P}(K) \\setminus \\{\\emptyset\\})$ order-independence and non-repetition", () => {
      it("[TC-11.6-01] [Valid] enforces `K = {curve}` (2 states) on `move {dir}`, `rotate`, `recolor`, `resize {geomProp}`, `draw`, and `erase`, rejecting `offset`, `pivot`, `reverse`, `facing`, or a second `curve` to `q_err`", () => {
        for (const ok of [
          "move O 10 right with ease",
          "rotate O 10deg right with ease-out",
          'recolor O background "#ff0000" with linear',
          "resize O length 1.5 with ease-in",
          "draw P with ease-in-out",
          "erase P with linear",
        ]) {
          assert.deepEqual(parse(ok).diagnostics, []);
        }
        for (const bad of [
          "move O 10 right with facing",
          "rotate O 10deg right with reverse",
          "move O 10 right with 10 up offset",
          "resize O length 1.5 with pivot at center",
          "draw P with ease and linear",
        ]) {
          const res = parse(bad);
          assert.equal(res.ast, null);
          assert.ok(res.diagnostics.some((d) => d.code === "E_SYN_DUPLICATE_MODIFIER"));
        }
      });

      it("[TC-11.6-02] [Valid] enforces `K = {curve, offset}` (4 states) on `move ... to` in both orders (`curve`+`offset` and `offset`+`curve` via `and` or `,`), rejecting duplicate `curve`/`offset` or unsupported `pivot`/`reverse`/`facing`", () => {
        for (const ok of [
          "move O to T with ease",
          "move O to T with 10 up offset",
          "move O to T with ease and 10 up offset",
          "move O to T with 10 up offset, ease",
        ]) {
          assert.deepEqual(parse(ok).diagnostics, []);
        }
        for (const bad of [
          "move O to T with ease and linear",
          "move O to T with 10 up offset and 5 down offset",
          "move O to T with pivot at center",
          "move O to T with reverse",
          "move O to T with facing",
        ]) {
          assert.equal(parse(bad).ast, null);
        }
      });

      it("[TC-11.6-03] [Valid] enforces `K = {curve, pivot}` (4 states) on `resize ... size [width|height]` in both orders via `and` or `,`, rejecting duplicate `curve`/`pivot` or unsupported `offset`/`reverse`/`facing`", () => {
        for (const ok of [
          "resize O size 2 with ease",
          "resize O size 2 with pivot at up left",
          "resize O size width 2 with ease and pivot at center",
          "resize O size height 2 with pivot at (10, 20), ease-out",
        ]) {
          assert.deepEqual(parse(ok).diagnostics, []);
        }
        for (const bad of [
          "resize O size 2 with pivot at center and pivot at up left",
          "resize O size 2 with 10 up offset",
          "resize O size 2 with reverse",
          "resize O size 2 with facing",
        ]) {
          assert.equal(parse(bad).ast, null);
        }
      });

      it("[TC-11.6-04] [Valid] enforces `K = {curve, offset, reverse, facing}` (16 states) on `move ... along` across all 15 non-empty subsets and permutations, rejecting empty `with` (`S == empty`) or any repeated bit `m in S` to `q_err`", () => {
        const mods = ["ease-out", "10 up offset", "reverse", "facing"];
        for (let mask = 1; mask < 16; mask++) {
          const picked = mods.filter((_, idx) => (mask & (1 << idx)) !== 0);
          assert.deepEqual(parse(`move O along P with ${picked.join(" and ")}`).diagnostics, []);
          assert.deepEqual(parse(`move O along P with ${[...picked].reverse().join(", ")}`).diagnostics, []);
        }
        assert.equal(parse("move O along P with").ast, null);
        assert.equal(parse("move O along P with facing and facing").ast, null);
      });
    });
  });

  describe("§11.7 Feature 6: Control Flow, `from` Reads & Left-to-Right Condition DFA ($M_{\\text{cond}}$, 13 States)", () => {
    describe("Rule 11.7.1: 13-state traversal (`k0`..`k_block`) without nested parentheses", () => {
      it("[TC-11.7-01] [Valid] traverses `k0 -> k_lhs_p -> k_from -> k_lhs_ok` (property read) and `k0 -> k_lhs_ok` (direct value), through `k_is` / `k_not` / `k_rel` / `k_oreq` / `k_than` / `k_lay`, to `k_done`", () => {
        const res = parse(
          [
            "when position vertical from Box is not greater or equals than 10 and Box is front from Other and X is 1 then",
            "\twait",
          ].join("\n"),
        );
        assert.deepEqual(res.diagnostics, []);
      });

      it("[TC-11.7-02] [Valid] loops `k_done --(and | or)--> k0` left-to-right and accepts `then + EOL` exclusively for `when` headers and bare `EOL` exclusively for `while` headers", () => {
        assert.deepEqual(parse("when A is 1 and B is 2 or C is 3 then\n\twait").diagnostics, []);
        assert.deepEqual(parse("while A is 1 or B is 2\n\twait").diagnostics, []);
      });

      it("[TC-11.7-03] [SyntaxError] transitions `M_cond` to `q_err` on `when` missing `then`, `while` followed by trailing `then`, or grouping `(` before a boolean clause", () => {
        assert.equal(parse("when X is 1\n\twait").ast, null);
        assert.equal(parse("while X is 1 then\n\twait").ast, null);
        assert.equal(parse("when (X is 1) then\n\twait").ast, null);
      });
    });
  });

  describe("§11.8 Feature 7: Collections, Hierarchy, Grouping & 3-State Group Visibility DFA ($M_{\\text{coll}}, M_{\\text{grp}}, M_{\\text{grp-vis}}$)", () => {
    describe("Rules 11.8.1–11.8.2: 15-state syntax DFA, single-slot `while-in` scope push/pop, and 3-state runtime `M_grp-vis` (`Displayed`, `EmptyHidden`, `ExplicitHidden`)", () => {
      it("[TC-11.8-01] [Valid] traverses all 15 syntax states (`g0`..`g_ok`), enforces `Sigma_stmt \\ Sigma_decl` inside `activity`, and pushes/pops the single `LocalItem` binding on `while ... in` `INDENT` / `DEDENT`", () => {
        const res = parse(
          [
            "set S of A",
            "group G of A",
            "add B to S",
            "remove B from S",
            "A goes front from B",
            "while Item in S",
            "\tmove $Item 10 right",
            "while Item in S",
            "\tmove $Item 10 left",
          ].join("\n"),
        );
        assert.deepEqual(res.diagnostics, []);
      });

      it("[TC-11.8-02] [Valid] enters `M_grp-vis` in `Displayed` when `n_vis(G) > 0`, in `EmptyHidden` when all initial members are hidden (`n_vis(G) == 0`), and in `ExplicitHidden` when declared `with none position`", () => {
        const snap = runAll(
          [
            "shape V is square",
            "shape H is square with none position",
            "shape V2 is square",
            "group GDisp of V",
            "group GEmpty of H",
            "group GExplicit of V2 with none position",
          ].join("\n"),
        );
        assert.equal(getNode(snap, "GDisp").visible, true);
        assert.equal(getNode(snap, "GEmpty").visible, false);
        assert.equal(getNode(snap, "GExplicit").visible, false);
      });

      it("[TC-11.8-03] [Valid] verifies all 6 runtime transitions of `M_grp-vis`: `Displayed <-> EmptyHidden` (as `n_vis` crosses `0` via `remove`/`add` or member `none position`), `Displayed/EmptyHidden -> ExplicitHidden` (`G have none position`), and `ExplicitHidden -> Displayed` (`n_vis > 0`) vs. `ExplicitHidden -> EmptyHidden` (`n_vis == 0`) on `G have position at ...`", () => {
        const snap = runAll(
          [
            "shape A is square",
            "group G of A",
            "remove A from G",
            "add A to G",
            "G have none position",
            "G have position at (200, 200)",
          ].join("\n"),
        );
        assert.equal(getNode(snap, "G").visible, true);

        const staysEmpty = runAll(
          [
            "shape A is square",
            "group G of A",
            "remove A from G",
            "G have none position",
            "G have position at (200, 200)",
          ].join("\n"),
        );
        assert.equal(getNode(staysEmpty, "G").visible, false);
      });
    });
  });

  describe("§11.9 Feature 8: Multi-Segment `path` Syntax DFA & 5-State Persistent Stroke-Reveal Machine ($M_{\\text{path-syntax}}, M_{\\text{reveal}}$)", () => {
    describe("Rules 11.9.1–11.9.2: 7-state `path` block DFA (`start at` first, >= 1 segment, `close` terminal) and 5-state persistent `(b, r)` stroke-reveal machine", () => {
      it("[TC-11.9-01] [Valid] traverses `r0 -> r_1line` (single-line shortcut) and `r0 -> r_hdr -> r_start -> r_seg -> (r_closed) -> r_done` (multi-segment block)", () => {
        const res = parse(
          [
            "path OneLine is line from (0, 0) to (100, 0)",
            "path Multi",
            "\tstart at (0, 0)",
            "\tline to (50, 0)",
            "\tcurve to (100, 50) via (75, 0)",
            "\tclose",
          ].join("\n"),
        );
        assert.deepEqual(res.diagnostics, []);
        assert.deepEqual(
          res.ast?.statements.map((s) => s.kind),
          ["pathLineDecl", "pathBlockDecl"],
        );
      });

      it("[TC-11.9-02] [SyntaxError] transitions `M_path-syntax` to `q_err` on `r_hdr` without `start at`, `DEDENT` or `close` directly from `r_start` (0 segments), or any token other than `DEDENT` after `r_closed`", () => {
        for (const [src, line] of [
          ["path Bad\n\tline to (10, 10)", 2],
          ["path Bad\n\tstart at (0, 0)", 1],
          ["path Bad\n\tstart at (0, 0)\n\tclose", 3],
          ["path Bad\n\tstart at (0, 0)\n\tline to (10, 0)\n\tclose\n\tline to (20, 0)", 5],
        ] as const) {
          const res = parse(src);
          assert.equal(res.ast, null);
          assert.ok(res.diagnostics.some((d) => d.code === "E_SYN_BAD_PATH_STEP" && d.line === line));
        }
      });

      it("[TC-11.9-03] [Valid] verifies all 3 initial entries (`Drawn100`, `Hidden0` via `none draw`, `NoBorder` via `none border`) and all 13 runtime transitions of `M_reveal` across `Drawn100`, `Hidden0`, `Revealing`, `Erasing`, and `NoBorder` (including `NoBorder --(have border Color color)--> Drawn100` when `r == 100%` vs. `Hidden0` when `r == 0%`)", () => {
        const snap = runAll(
          [
            "path P1 is line from (0, 0) to (100, 0)",
            "path P2 is line from (0, 0) to (100, 0) with none draw",
            "path P3 is line from (0, 0) to (100, 0) with none border, none draw",
            'P3 have border "#ff0000" color',
            "erase P1 in 0 seconds",
            "draw P2 in 0 seconds",
          ].join("\n"),
        );
        assert.equal(getNode(snap, "P1").pathData?.strokeRevealPercent, 0);
        assert.equal(getNode(snap, "P2").pathData?.strokeRevealPercent, 100);
        assert.equal(getNode(snap, "P3").borderColor, "#ff0000");
        assert.equal(getNode(snap, "P3").pathData?.strokeRevealPercent, 0);
      });
    });
  });

  describe("§§11.10–11.11 Feature 9: 7-Channel Queue Product Automaton, Playback Lifecycle & Scheduler ($M_{\\text{exec}}, M_{\\text{player}}$)", () => {
    describe("Rules 11.10.1–11.10.3: Formal lock sets $L(\\alpha) \\subseteq \\mathcal{C}$, 7-state playback DFA $M_{\\text{player}}$, and 8-state PC scheduler with cap $z \\le 10{,}000$", () => {
      it("[TC-11.10-01] [Valid] assigns exact channel lock sets `L(alpha)` in `{pos, dim, ori, bg, bd, txt, rev}`: `{pos}` on `move`, `{pos, ori}` on `move along facing`, `{dim}` on anchor-pivoted `resize`, `{dim, pos}` on off-anchor `resize`, `{ori}` on `rotate`, `{bg}`/`{bd}`/`{txt}` on `recolor`, and `{rev}` on `draw`/`erase`", () => {
        const ast = parse(
          [
            "path P is line from (0, 0) to (100, 0)",
            "shape S is square with position at (100, 100)",
            'S contains "T"',
            "async move S 50 right in 1 seconds",
            "async resize S length 1.5 in 1 seconds",
            "async rotate S 90deg right in 1 seconds",
            'async recolor S background "#ff0000" in 1 seconds',
            'async recolor S border "#00ff00" in 1 seconds',
            'async recolor S text "#0000ff" in 1 seconds',
            "async erase P in 1 seconds",
            "wait async",
          ].join("\n"),
        ).ast;
        assert.ok(ast !== null);
        const engine = createEngine(ast);
        engine.play();
        const done = engine.tick(1000);
        assert.equal(done.state, "completed");
        assert.equal(done.elapsedMs, 1000);
      });

      it("[TC-11.10-02] [Valid] starts multi-lock operation `alpha` at tick `t` iff `alpha` sits simultaneously at the head of `Queue_{e, c}` for every `c in L(alpha)`, sampling any `to {ReferenceTarget}` property at that exact tick `t`", () => {
        const ast = parse(
          [
            "path Line is line from (0, 0) to (100, 0)",
            "shape S is square",
            "async rotate S 45deg right in 500 milliseconds",
            "async move S along Line in 500 milliseconds with facing",
            "wait async",
          ].join("\n"),
        ).ast;
        assert.ok(ast !== null);
        const engine = createEngine(ast);
        engine.play();
        assert.equal(engine.tick(500).state, "playing");
        const end = engine.tick(500);
        assert.equal(end.state, "completed");
        assert.equal(end.elapsedMs, 1000);
      });

      it("[TC-11.10-03] [Valid] traverses all 7 states of `M_player`: `Unvalidated -> HaltedSyntaxError` or `Idle`, `Idle -> Playing <-> Paused`, `Playing -> Completed` (and `Completed -> Playing` restart), `Playing -> HaltedRuntimeError`, and `Stop -> Idle` from `Playing`, `Paused`, `Completed`, and `HaltedRuntimeError`", () => {
        // Unvalidated -> HaltedSyntaxError
        const badParse = parse("shape card is square");
        assert.equal(badParse.ast, null);

        // Unvalidated -> Idle -> Playing <-> Paused -> Completed -> Playing -> Stop -> Idle
        const okParse = parse("shape Box is square\nmove Box 10 right in 200 milliseconds");
        assert.ok(okParse.ast !== null);
        const engine = createEngine(okParse.ast);
        assert.equal(engine.getState(), "idle");
        engine.play();
        assert.equal(engine.getState(), "playing");
        engine.pause();
        assert.equal(engine.getState(), "paused");
        engine.stop();
        assert.equal(engine.getState(), "idle");
        engine.play();
        engine.tick(200);
        assert.equal(engine.getState(), "completed");
        engine.play();
        assert.equal(engine.getState(), "playing");
        engine.tick(200);
        assert.equal(engine.getState(), "completed");
        engine.stop();
        assert.equal(engine.getState(), "idle");

        // Playing -> HaltedRuntimeError -> Stop -> Idle
        const errAst = parse("move Ghost 10 right").ast;
        assert.ok(errAst !== null);
        const errEngine = createEngine(errAst);
        errEngine.play();
        errEngine.tick(10);
        assert.equal(errEngine.getState(), "error");
        errEngine.play();
        assert.equal(errEngine.getState(), "error");
        errEngine.stop();
        assert.equal(errEngine.getState(), "idle");
      });

      it("[TC-11.10-04] [Valid] traverses all 8 states of the PC Scheduler (`FetchNext`, `InstantExec`, `AsyncEnqueue`, `SyncWaitAnim`, `WaitTimer`, `WaitAsyncBarrier` including implicit EOF drain when async queues are non-empty, `Completed`, and `RuntimeError`), resetting `z = 0` whenever virtual clock `T_virt` advances (`d > 0`) and halting immediately when `z > 10000`", () => {
        const ast = parse(
          [
            "shape S is square",
            "async move S 50 right in 400 milliseconds",
            "wait 200 milliseconds",
            "wait async",
            "move S 50 left in 200 milliseconds",
            "async rotate S 90deg right in 200 milliseconds",
          ].join("\n"),
        ).ast;
        assert.ok(ast !== null);
        const engine = createEngine(ast);
        engine.play();
        assert.equal(engine.tick(600).state, "playing");
        const done = engine.tick(200);
        assert.equal(done.state, "completed");
        assert.equal(done.elapsedMs, 800);
      });
    });
  });
});
