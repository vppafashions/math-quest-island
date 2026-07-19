/**
 * Math Quest Island — interactive practice for place value & arithmetic
 * Curriculum: Indian number system (lakhs), successor, expanded form, abacus
 */

(() => {
  "use strict";

  // ─── State ───────────────────────────────────────────────
  const state = {
    name: "Explorer",
    stars: 0,
    score: 0,
    correct: 0,
    attempts: {},
    completed: {}, // questionId -> true
    skipped: {}, // questionId -> true
    currentIsland: null,
    currentIndex: 0,
    currentQ: null,
    hintsUsed: 0,
    lives: 3,
  };

  // ─── Helpers ─────────────────────────────────────────────
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

  function normalize(str) {
    return String(str ?? "")
      .trim()
      .toLowerCase()
      .replace(/,/g, "")
      .replace(/\s+/g, " ")
      .replace(/\.$/, "");
  }

  /** Accept Indian or international comma styles and words for some answers */
  function numbersEqual(user, expected) {
    const u = normalize(user).replace(/[^\d\-]/g, "");
    const e = String(expected).replace(/,/g, "").replace(/\s/g, "");
    if (u === e) return true;
    // allow leading zeros stripped
    if (u !== "" && e !== "" && Number(u) === Number(e) && !Number.isNaN(Number(u))) return true;
    return false;
  }

  function textMatch(user, accepted) {
    const u = normalize(user);
    return accepted.some((a) => {
      const n = normalize(a);
      if (u === n) return true;
      // strip "only" words
      const strip = (s) => s.replace(/^(the|a|an)\s+/, "");
      return strip(u) === strip(n);
    });
  }

  function formatIndian(n) {
    const neg = n < 0;
    let s = String(Math.abs(Math.trunc(n)));
    if (s.length <= 3) return (neg ? "-" : "") + s;
    let last3 = s.slice(-3);
    let rest = s.slice(0, -3);
    const parts = [];
    while (rest.length > 2) {
      parts.unshift(rest.slice(-2));
      rest = rest.slice(0, -2);
    }
    if (rest) parts.unshift(rest);
    return (neg ? "-" : "") + parts.join(",") + "," + last3;
  }

  // ─── Audio (Web Audio API beeps) ─────────────────────────
  let audioCtx = null;
  function ensureAudio() {
    if (!audioCtx) {
      try {
        audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      } catch {
        audioCtx = null;
      }
    }
    if (audioCtx?.state === "suspended") audioCtx.resume();
  }

  function tone(freq, dur = 0.12, type = "sine", gain = 0.08) {
    if (!audioCtx) return;
    const t0 = audioCtx.currentTime;
    const o = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    o.type = type;
    o.frequency.value = freq;
    g.gain.setValueAtTime(gain, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    o.connect(g);
    g.connect(audioCtx.destination);
    o.start(t0);
    o.stop(t0 + dur);
  }

  function sfxCorrect() {
    ensureAudio();
    tone(523, 0.1, "triangle", 0.07);
    setTimeout(() => tone(659, 0.1, "triangle", 0.07), 90);
    setTimeout(() => tone(784, 0.18, "triangle", 0.08), 180);
  }

  function sfxWrong() {
    ensureAudio();
    tone(220, 0.15, "sawtooth", 0.05);
    setTimeout(() => tone(180, 0.2, "sawtooth", 0.05), 120);
  }

  function sfxClick() {
    ensureAudio();
    tone(640, 0.05, "square", 0.03);
  }

  // ─── Confetti / GSAP ─────────────────────────────────────
  function celebrate(big = false) {
    if (typeof confetti !== "function") return;
    const colors = ["#ff6b6b", "#feca57", "#1dd1a1", "#54a0ff", "#a29bfe", "#fd79a8"];
    confetti({
      particleCount: big ? 160 : 70,
      spread: big ? 90 : 60,
      origin: { y: 0.65 },
      colors,
    });
    if (big) {
      setTimeout(() => confetti({ particleCount: 100, angle: 60, spread: 0.1, colors }), 200);
      setTimeout(() => confetti({ particleCount: 100, angle: 120, origin: { x: 0.9 }, colors }), 350);
    }
  }

  function bounceEl(el) {
    if (!el || typeof gsap === "undefined") return;
    gsap.fromTo(el, { scale: 0.9, opacity: 0.6 }, { scale: 1, opacity: 1, duration: 0.45, ease: "back.out(1.7)" });
  }

  // ─── Question bank ───────────────────────────────────────
  /**
   * types: blank | multi-blank | number | order | multi-pick | box-add | story | abacus
   */
  function expandedHas(v, parts) {
    const compact = normalize(v).replace(/[,\s]/g, "");
    return parts.every((p) => compact.includes(String(p).replace(/,/g, "")));
  }

  function isNeg(v, n) {
    const u = normalize(v).replace(/\s/g, "").replace(/,/g, "");
    const abs = String(Math.abs(n));
    return (
      numbersEqual(v, n) ||
      u === `-${abs}` ||
      u === `−${abs}` ||
      u === `-${formatIndian(Math.abs(n)).replace(/,/g, "")}` 
    );
  }

  function nameCheck(v, needles) {
    const u = normalize(v).replace(/-/g, " ").replace(/\s+/g, " ");
    return needles.every((n) => u.includes(normalize(n).replace(/-/g, " ")));
  }

  const islands = [
    {
      id: "blanks",
      title: "Blank Blasters",
      emoji: "✏️",
      theme: "theme-coral",
      blurb: "Fill in the blanks — successors, sums & place value",
      questions: [
        {
          id: "b1",
          type: "blank",
          label: "Successor",
          prompt: "The successor of 50,255 is ________.",
          hint: "Successor means the next number. Add 1!",
          explain: "50,255 + 1 = 50,256. The successor is always 1 more.",
          check: (v) => numbersEqual(v, 50256),
          answerDisplay: "50,256",
        },
        {
          id: "b2",
          type: "blank",
          label: "Missing addend",
          prompt: "0 + ________ = 50,256",
          hint: "Zero plus any number equals that same number.",
          explain: "Adding 0 does not change a number. So the blank is 50,256.",
          check: (v) => numbersEqual(v, 50256),
          answerDisplay: "50,256",
        },
        {
          id: "b3",
          type: "blank",
          label: "Subtraction",
          prompt: "13,787 − 13,783 = ________",
          hint: "Subtract the ones and tens carefully: they are almost the same!",
          explain: "13,787 − 13,783 = 4. The numbers differ by only 4.",
          check: (v) => numbersEqual(v, 4),
          answerDisplay: "4",
        },
        {
          id: "b4",
          type: "blank",
          label: "Missing addend",
          prompt: "700 + ________ = 3,200",
          hint: "Think: what do you add to 700 to reach 3,200?",
          explain: "3,200 − 700 = 2,500. Check: 700 + 2,500 = 3,200.",
          check: (v) => numbersEqual(v, 2500),
          answerDisplay: "2,500",
        },
        {
          id: "b5",
          type: "blank",
          label: "After 10,000",
          prompt: "________ comes after ten thousand.",
          hint: "Ten thousand is 10,000. What is the next whole number?",
          explain: "Ten thousand = 10,000. The number after it is 10,001.",
          check: (v) =>
            numbersEqual(v, 10001) ||
            textMatch(v, ["10001", "10,001", "ten thousand one", "ten thousand and one"]),
          answerDisplay: "10,001 (ten thousand one)",
        },
        {
          id: "b6",
          type: "blank",
          label: "Place value",
          prompt: "The place value of 9 in 90,437 is ________.",
          hint: "9 is in the ten-thousands place (Indian: ten thousands).",
          explain: "In 90,437 the digit 9 is in the ten-thousands place, so place value = 9 × 10,000 = 90,000.",
          check: (v) =>
            numbersEqual(v, 90000) ||
            textMatch(v, [
              "90000", "90,000", "ninety thousand", "9 ten thousands",
              "9 × 10000", "9 x 10000", "9 × 10,000", "ten thousands", "ten thousand",
            ]),
          answerDisplay: "90,000 (9 × 10,000)",
        },
        {
          id: "b7",
          type: "blank",
          label: "Predecessor",
          prompt: "The predecessor of 10,000 is ________.",
          hint: "Predecessor means the number just before. Subtract 1.",
          explain: "10,000 − 1 = 9,999. The predecessor is always 1 less.",
          check: (v) => numbersEqual(v, 9999),
          answerDisplay: "9,999",
        },
        {
          id: "b8",
          type: "blank",
          label: "Successor",
          prompt: "The successor of 99,999 is ________.",
          hint: "Add 1 to 99,999. What happens to the places?",
          explain: "99,999 + 1 = 1,00,000 (one lakh).",
          check: (v) => numbersEqual(v, 100000) || textMatch(v, ["one lakh", "1 lakh", "100000", "1,00,000"]),
          answerDisplay: "1,00,000 (one lakh)",
        },
        {
          id: "b9",
          type: "blank",
          label: "Place value",
          prompt: "The place value of 6 in 2,65,430 is ________.",
          hint: "Find which place 6 sits in (ten thousands).",
          explain: "In 2,65,430 the digit 6 is in the ten-thousands place: 6 × 10,000 = 60,000.",
          check: (v) =>
            numbersEqual(v, 60000) ||
            textMatch(v, ["60,000", "60000", "sixty thousand", "6 × 10000", "6 x 10,000"]),
          answerDisplay: "60,000",
        },
        {
          id: "b10",
          type: "blank",
          label: "Face value",
          prompt: "The face value of 7 in 47,825 is ________.",
          hint: "Face value is the digit itself, not its place value.",
          explain: "Face value of any digit is the digit itself. Face value of 7 is 7.",
          check: (v) => numbersEqual(v, 7),
          answerDisplay: "7",
        },
        {
          id: "b11",
          type: "blank",
          label: "Missing number",
          prompt: "________ − 2,450 = 7,550",
          hint: "What number minus 2,450 gives 7,550? Add them.",
          explain: "Blank = 7,550 + 2,450 = 10,000.",
          check: (v) => numbersEqual(v, 10000),
          answerDisplay: "10,000",
        },
        {
          id: "b12",
          type: "blank",
          label: "Round thousands",
          prompt: "1,000 more than 48,675 is ________.",
          hint: "Add 1,000 to the thousands place.",
          explain: "48,675 + 1,000 = 49,675.",
          check: (v) => numbersEqual(v, 49675),
          answerDisplay: "49,675",
        },
      ],
    },
    {
      id: "solve",
      title: "Quick Solve",
      emoji: "⚡",
      theme: "theme-mango",
      blurb: "Add and subtract step by step",
      questions: [
        {
          id: "s1",
          type: "number",
          label: "Order of ops",
          prompt: "Solve: 55 + 41 − 29 = ?",
          hint: "Work left to right: first add, then subtract.",
          explain: "55 + 41 = 96, then 96 − 29 = 67.",
          check: (v) => numbersEqual(v, 67),
          answerDisplay: "67",
        },
        {
          id: "s2",
          type: "number",
          label: "Big subtraction",
          prompt: "What must be added to 45,905 to get 1,20,540?",
          hint: "Find the difference: 1,20,540 − 45,905.",
          explain: "1,20,540 − 45,905 = 74,635. Check: 45,905 + 74,635 = 1,20,540.",
          check: (v) => numbersEqual(v, 74635),
          answerDisplay: "74,635",
        },
        {
          id: "s3",
          type: "number",
          label: "Negative result",
          prompt: "Solve: 25,410 − 56,420 = ?",
          hint: "The second number is larger, so the answer is less than zero.",
          explain: "56,420 − 25,410 = 31,010, so 25,410 − 56,420 = −31,010.",
          check: (v) => isNeg(v, -31010),
          answerDisplay: "−31,010",
        },
        {
          id: "s4",
          type: "number",
          label: "Chain subtract",
          prompt: "Solve: 599 − 32 − 101 = ?",
          hint: "Subtract 32 first, then subtract 101 from that result.",
          explain: "599 − 32 = 567, then 567 − 101 = 466.",
          check: (v) => numbersEqual(v, 466),
          answerDisplay: "466",
        },
        {
          id: "s5",
          type: "number",
          label: "Mixed ops",
          prompt: "Solve: 1,250 + 375 − 420 = ?",
          hint: "Add first, then subtract.",
          explain: "1,250 + 375 = 1,625; 1,625 − 420 = 1,205.",
          check: (v) => numbersEqual(v, 1205),
          answerDisplay: "1,205",
        },
        {
          id: "s6",
          type: "number",
          label: "Difference",
          prompt: "Find the difference: 80,000 − 45,678 = ?",
          hint: "Borrow carefully from the left.",
          explain: "80,000 − 45,678 = 34,322.",
          check: (v) => numbersEqual(v, 34322),
          answerDisplay: "34,322",
        },
        {
          id: "s7",
          type: "number",
          label: "Missing addend",
          prompt: "What must be added to 28,456 to get 50,000?",
          hint: "50,000 − 28,456 = ?",
          explain: "50,000 − 28,456 = 21,544.",
          check: (v) => numbersEqual(v, 21544),
          answerDisplay: "21,544",
        },
        {
          id: "s8",
          type: "number",
          label: "Triple chain",
          prompt: "Solve: 900 − 125 − 75 − 50 = ?",
          hint: "Subtract one by one from left to right.",
          explain: "900 − 125 = 775; 775 − 75 = 700; 700 − 50 = 650.",
          check: (v) => numbersEqual(v, 650),
          answerDisplay: "650",
        },
        {
          id: "s9",
          type: "number",
          label: "Large sum",
          prompt: "Solve: 36,208 + 15,792 = ?",
          hint: "Add place by place. Watch for carries.",
          explain: "36,208 + 15,792 = 52,000.",
          check: (v) => numbersEqual(v, 52000),
          answerDisplay: "52,000",
        },
        {
          id: "s10",
          type: "number",
          label: "How much less",
          prompt: "How much less is 19,850 than 25,000?",
          hint: "This means 25,000 − 19,850.",
          explain: "25,000 − 19,850 = 5,150. So 19,850 is 5,150 less than 25,000.",
          check: (v) => numbersEqual(v, 5150),
          answerDisplay: "5,150",
        },
      ],
    },
    {
      id: "numbers",
      title: "Number Builders",
      emoji: "🔢",
      theme: "theme-sky",
      blurb: "Greatest, smallest, expanded form & ordering",
      questions: [
        {
          id: "n1",
          type: "multi-blank",
          label: "Greatest & smallest",
          prompt: "Write the greatest and smallest 6-digit numbers using digits from 9, 4, 1, 0, 5, 8, 3.",
          hint: "Greatest: use the 6 largest digits, biggest first. Smallest 6-digit: cannot start with 0.",
          explain:
            "Greatest 6-digit: 9,85,431 (digits 9,8,5,4,3,1). Smallest 6-digit: 1,03,458 (smallest non-zero first, then zeros and remaining ascending).",
          fields: [
            { key: "greatest", label: "Greatest 6-digit number" },
            { key: "smallest", label: "Smallest 6-digit number" },
          ],
          check: (vals) =>
            numbersEqual(vals.greatest, 985431) && numbersEqual(vals.smallest, 103458),
          answerDisplay: "Greatest: 9,85,431 · Smallest: 1,03,458",
        },
        {
          id: "n2",
          type: "blank",
          label: "Expanded form",
          prompt: "Write the expanded form of 5,46,009 (Indian place value).",
          hint: "Break into lakhs, ten thousands, thousands, and ones. Zeros can be skipped or shown as + 0.",
          explain:
            "5,46,009 = 5,00,000 + 40,000 + 6,000 + 9 (or 5 × 1,00,000 + 4 × 10,000 + 6 × 1,000 + 9 × 1).",
          check: (v) => expandedHas(v, [500000, 40000, 6000, 9]) || expandedHas(v, ["5,00,000", "40,000", "6,000", "9"]),
          answerDisplay: "5,00,000 + 40,000 + 6,000 + 9",
          placeholder: "e.g. 5,00,000 + 40,000 + 6,000 + 9",
        },
        {
          id: "n3",
          type: "order",
          label: "Descending order",
          prompt: "Arrange these numbers in descending order (largest to smallest).",
          hint: "Compare left digits first. Largest goes first.",
          explain: "Descending: 31,110 > 31,014 > 31,012 > 12,110.",
          items: ["31,110", "31,012", "31,014", "12,110"],
          correctOrder: ["31,110", "31,014", "31,012", "12,110"],
          answerDisplay: "31,110 ; 31,014 ; 31,012 ; 12,110",
        },
        {
          id: "n4",
          type: "multi-pick",
          label: "All 3-digit numbers",
          prompt: "Select ALL possible 3-digit numbers using digits 9, 4, and 2 (each digit once).",
          hint: "With 3 different digits and no repeat, there are 3 × 2 × 1 = 6 numbers.",
          explain: "All permutations: 942, 924, 492, 429, 294, 249.",
          options: ["942", "924", "492", "429", "294", "249", "994", "422", "244"],
          correct: ["942", "924", "492", "429", "294", "249"],
          answerDisplay: "942, 924, 492, 429, 294, 249",
        },
        {
          id: "n5",
          type: "order",
          label: "Ascending order",
          prompt: "Arrange these numbers in ascending order (smallest to largest).",
          hint: "Smallest first. Compare from the left.",
          explain: "Ascending: 8,905 < 9,085 < 9,508 < 9,850.",
          items: ["9,850", "8,905", "9,508", "9,085"],
          correctOrder: ["8,905", "9,085", "9,508", "9,850"],
          answerDisplay: "8,905 ; 9,085 ; 9,508 ; 9,850",
        },
        {
          id: "n6",
          type: "multi-blank",
          label: "4-digit extremes",
          prompt: "Using digits 7, 0, 3, 5 (each once), write the greatest and smallest 4-digit numbers.",
          hint: "Greatest: largest digits first. Smallest: cannot start with 0.",
          explain: "Greatest: 7,530. Smallest: 3,057 (0 cannot lead).",
          fields: [
            { key: "greatest", label: "Greatest 4-digit" },
            { key: "smallest", label: "Smallest 4-digit" },
          ],
          check: (vals) =>
            numbersEqual(vals.greatest, 7530) && numbersEqual(vals.smallest, 3057),
          answerDisplay: "Greatest: 7,530 · Smallest: 3,057",
        },
        {
          id: "n7",
          type: "blank",
          label: "Expanded form",
          prompt: "Write the expanded form of 70,406.",
          hint: "7 ten thousands + 4 hundreds + 6 ones.",
          explain: "70,406 = 70,000 + 400 + 6.",
          check: (v) => expandedHas(v, [70000, 400, 6]),
          answerDisplay: "70,000 + 400 + 6",
          placeholder: "e.g. 70,000 + 400 + 6",
        },
        {
          id: "n8",
          type: "multi-pick",
          label: "Even numbers only",
          prompt: "Select ALL even numbers from the list.",
          hint: "Even numbers end with 0, 2, 4, 6, or 8.",
          explain: "Even: 4,582 · 9,670 · 12,008. Odd ones end with 1, 3, 5, 7, 9.",
          options: ["4,582", "3,917", "9,670", "8,443", "12,008", "55"],
          correct: ["4,582", "9,670", "12,008"],
          answerDisplay: "4,582 ; 9,670 ; 12,008",
        },
        {
          id: "n9",
          type: "blank",
          label: "Place vs face",
          prompt: "In 58,329, the place value of 8 is how many times its face value?",
          hint: "Place value of 8 = 8,000. Face value = 8. Divide place by face.",
          explain: "Place value 8,000 ÷ face value 8 = 1,000 times.",
          check: (v) => numbersEqual(v, 1000) || textMatch(v, ["1000", "1,000", "one thousand", "thousand"]),
          answerDisplay: "1,000 times",
        },
        {
          id: "n10",
          type: "blank",
          label: "Standard form",
          prompt: "Write in standard form: 40,000 + 3,000 + 50 + 2",
          hint: "Put each part into its place and fill empty places with 0.",
          explain: "40,000 + 3,000 + 50 + 2 = 43,052.",
          check: (v) => numbersEqual(v, 43052),
          answerDisplay: "43,052",
        },
      ],
    },
    {
      id: "puzzle",
      title: "Box Puzzle",
      emoji: "🧩",
      theme: "theme-grape",
      blurb: "Fill the mystery digits in additions",
      questions: [
        {
          id: "p1",
          type: "box-add",
          label: "Digit puzzle",
          prompt: "Fill in the boxes so the addition is correct.",
          hint: "Start from the ones place. 4 + □ must end in 2 (with a carry).",
          explain:
            "Ones: 4 + 8 = 12 → write 2, carry 1. Hundreds: 2 + 6 + 1 = 9. Tens digits must add to 9. Example: 254 + 648 = 902.",
          top: [2, "a", 4],
          bottom: [6, "b", "c"],
          sum: [9, 0, 2],
          check: (vals) => {
            const a = Number(vals.a), b = Number(vals.b), c = Number(vals.c);
            if (![a, b, c].every((n) => Number.isInteger(n) && n >= 0 && n <= 9)) return false;
            return c === 8 && a + b === 9 && 200 + a * 10 + 4 + 600 + b * 10 + c === 902;
          },
          answerDisplay: "Ones = 8; tens digits add to 9 (e.g. 254 + 648)",
        },
        {
          id: "p2",
          type: "box-add",
          label: "Find the digits",
          prompt: "Fill the empty boxes: 3□5 + □2□ = 800",
          hint: "Ones: 5 + □ ends in 0. Hundreds: 3 + □ (+ carry) = 8.",
          explain: "One solution: 355 + 445 = 800 (ones 5+5=10, tens 5+4+1=10, hundreds 3+4+1=8).",
          top: [3, "a", 5],
          bottom: ["b", 2, "c"],
          sum: [8, 0, 0],
          check: (vals) => {
            const a = Number(vals.a), b = Number(vals.b), c = Number(vals.c);
            if (![a, b, c].every((n) => Number.isInteger(n) && n >= 0 && n <= 9)) return false;
            return 300 + a * 10 + 5 + b * 100 + 20 + c === 800;
          },
          answerDisplay: "Any digits that make 3a5 + b2c = 800 (e.g. 355 + 445)",
        },
        {
          id: "p3",
          type: "box-add",
          label: "Subtraction boxes",
          prompt: "Fill the boxes: 9□0 − 4□5 = 425",
          hint: "Check: top − bottom = 425, so top = 425 + bottom.",
          explain: "9a0 − 4b5 = 425 ⇒ 9a0 = 425 + 4b5. Example: 960 − 535 = 425.",
          top: [9, "a", 0],
          bottom: [4, "b", 5],
          sum: [4, 2, 5],
          op: "−",
          check: (vals) => {
            const a = Number(vals.a), b = Number(vals.b);
            if (![a, b].every((n) => Number.isInteger(n) && n >= 0 && n <= 9)) return false;
            return 900 + a * 10 - (400 + b * 10 + 5) === 425;
          },
          answerDisplay: "e.g. 960 − 535 = 425 (a=6, b=3)",
        },
        {
          id: "p4",
          type: "box-add",
          label: "Make 1,000",
          prompt: "Fill the boxes: □□□ + □□□ = 1,000 (use digits shown pattern 4□6 + 5□4)",
          hint: "4a6 + 5b4 = 1000. Add carefully with carries.",
          explain: "4a6 + 5b4 = 1000. Example: 456 + 544 = 1,000 (a=5, b=4).",
          top: [null, 4, "a", 6],
          bottom: [null, 5, "b", 4],
          sum: [1, 0, 0, 0],
          check: (vals) => {
            const a = Number(vals.a), b = Number(vals.b);
            if (![a, b].every((n) => Number.isInteger(n) && n >= 0 && n <= 9)) return false;
            return 400 + a * 10 + 6 + 500 + b * 10 + 4 === 1000;
          },
          answerDisplay: "e.g. 456 + 544 = 1,000",
        },
      ],
    },
    {
      id: "abacus",
      title: "Abacus Lab",
      emoji: "🧮",
      theme: "theme-mint",
      blurb: "Read the abacus, name the number, expand it",
      questions: [
        {
          id: "a1",
          type: "abacus",
          label: "Read the beads",
          prompt: "Write the number shown on the abacus.",
          hint: "On each rod: heaven bead near the beam = 5. Each earth bead near the beam = 1. Read left → right (highest place first).",
          explain: "T.Th=3, Th=4, H=5, T=2, O=7 → 34,527. (Example: 3 = three earth beads near the beam.)",
          places: [
            { name: "Ten Thousands", value: 3 },
            { name: "Thousands", value: 4 },
            { name: "Hundreds", value: 5 },
            { name: "Tens", value: 2 },
            { name: "Ones", value: 7 },
          ],
          mask: "??,???",
          check: (v) => numbersEqual(v, 34527),
          answerDisplay: "34,527",
        },
        {
          id: "a2",
          type: "blank",
          label: "Number name",
          prompt: "Write the number name of 34,527 using the Indian place value chart.",
          hint: "34,527 → thirty-four thousand five hundred twenty-seven.",
          explain: "34,527 is read as: thirty-four thousand five hundred twenty-seven.",
          check: (v) => nameCheck(v, ["thirty four thousand", "five hundred", "twenty seven"]),
          answerDisplay: "Thirty-four thousand five hundred twenty-seven",
          placeholder: "Type the number name in words",
          relatedAbacus: true,
        },
        {
          id: "a3",
          type: "blank",
          label: "Expanded form",
          prompt: "Write the expanded form of 34,527.",
          hint: "3 ten thousands + 4 thousands + 5 hundreds + 2 tens + 7 ones.",
          explain: "34,527 = 30,000 + 4,000 + 500 + 20 + 7.",
          check: (v) => expandedHas(v, [30000, 4000, 500, 20, 7]),
          answerDisplay: "30,000 + 4,000 + 500 + 20 + 7",
          placeholder: "e.g. 30,000 + 4,000 + 500 + 20 + 7",
        },
        {
          id: "a4",
          type: "abacus",
          label: "Read again",
          prompt: "What number is shown on this abacus?",
          hint: "Watch for empty rods (digit 0 = no beads near the beam). Heaven near beam = 5.",
          explain: "T.Th=5 (heaven only), Th=0, H=8 (heaven+3 earth), T=1, O=6 (heaven+1 earth) → 50,816.",
          places: [
            { name: "Ten Thousands", value: 5 },
            { name: "Thousands", value: 0 },
            { name: "Hundreds", value: 8 },
            { name: "Tens", value: 1 },
            { name: "Ones", value: 6 },
          ],
          mask: "??,???",
          check: (v) => numbersEqual(v, 50816),
          answerDisplay: "50,816",
        },
        {
          id: "a5",
          type: "blank",
          label: "Number name",
          prompt: "Write the number name of 50,816.",
          hint: "Fifty thousand eight hundred sixteen.",
          explain: "50,816 = fifty thousand eight hundred sixteen.",
          check: (v) => nameCheck(v, ["fifty thousand", "eight hundred", "sixteen"]),
          answerDisplay: "Fifty thousand eight hundred sixteen",
          placeholder: "Type the number name",
        },
        {
          id: "a6",
          type: "abacus",
          label: "Lakh abacus",
          prompt: "Write the number shown (includes lakhs).",
          hint: "Leftmost rod is Lakhs. Read each rod: (heaven×5) + (earth beads near beam).",
          explain: "L=2, T.Th=1, Th=4, H=0, T=9 (heaven+4 earth), O=3 → 2,14,093.",
          places: [
            { name: "Lakhs", value: 2 },
            { name: "Ten Thousands", value: 1 },
            { name: "Thousands", value: 4 },
            { name: "Hundreds", value: 0 },
            { name: "Tens", value: 9 },
            { name: "Ones", value: 3 },
          ],
          mask: "?,??,???",
          check: (v) => numbersEqual(v, 214093),
          answerDisplay: "2,14,093",
        },
        {
          id: "a7",
          type: "blank",
          label: "Expanded form",
          prompt: "Write the expanded form of 2,14,093.",
          hint: "2 lakhs + 1 ten thousand + 4 thousands + 9 tens + 3 ones.",
          explain: "2,14,093 = 2,00,000 + 10,000 + 4,000 + 90 + 3.",
          check: (v) => expandedHas(v, [200000, 10000, 4000, 90, 3]),
          answerDisplay: "2,00,000 + 10,000 + 4,000 + 90 + 3",
          placeholder: "e.g. 2,00,000 + 10,000 + 4,000 + 90 + 3",
        },
      ],
    },
    {
      id: "story",
      title: "Story Arena",
      emoji: "🏟️",
      theme: "theme-pink",
      blurb: "Real-life word problems",
      questions: [
        {
          id: "w1",
          type: "story",
          label: "Stadium seats",
          prompt: "How many seats are still empty?",
          story:
            "A stadium has 25,000 seats. During a match, 1,275 seats were occupied. Later, 2,350 more people entered. How many seats are still empty?",
          steps: [
            "First occupied: 1,275",
            "More people: + 2,350 → total occupied",
            "Empty = total seats − occupied",
          ],
          hint: "Occupied total = 1,275 + 2,350. Empty = 25,000 − that total.",
          explain: "Occupied = 1,275 + 2,350 = 3,625. Empty = 25,000 − 3,625 = 21,375 seats.",
          check: (v) => numbersEqual(v, 21375),
          answerDisplay: "21,375 seats",
        },
        {
          id: "w2",
          type: "story",
          label: "Library books",
          prompt: "How many books are left on the shelves?",
          story:
            "A school library has 8,450 books. Students borrowed 1,280 books in the morning and 965 books in the afternoon. How many books are still on the shelves?",
          steps: [
            "Total books: 8,450",
            "Borrowed = 1,280 + 965",
            "Left = total − borrowed",
          ],
          hint: "First find total borrowed, then subtract from 8,450.",
          explain: "Borrowed = 1,280 + 965 = 2,245. Left = 8,450 − 2,245 = 6,205 books.",
          check: (v) => numbersEqual(v, 6205),
          answerDisplay: "6,205 books",
        },
        {
          id: "w3",
          type: "story",
          label: "Fruit market",
          prompt: "How many fruits were sold in total?",
          story:
            "A fruit seller had 3,600 mangoes. He sold 1,250 on Monday and 980 on Tuesday. On Wednesday he got 400 more mangoes from the farm. How many mangoes does he have now?",
          steps: [
            "Start: 3,600",
            "Sold: 1,250 + 980",
            "Then add 400 new mangoes",
          ],
          hint: "Remaining after sales, then add the new stock.",
          explain: "Sold = 2,230. Left after sales = 3,600 − 2,230 = 1,370. After restock: 1,370 + 400 = 1,770.",
          check: (v) => numbersEqual(v, 1770),
          answerDisplay: "1,770 mangoes",
        },
        {
          id: "w4",
          type: "story",
          label: "Train tickets",
          prompt: "How many tickets are still available?",
          story:
            "A train has 1,200 seats. 485 tickets were sold online and 312 at the counter. How many tickets are still available?",
          steps: [
            "Total seats: 1,200",
            "Sold = 485 + 312",
            "Available = total − sold",
          ],
          hint: "Add both sales, then subtract from 1,200.",
          explain: "Sold = 485 + 312 = 797. Available = 1,200 − 797 = 403 tickets.",
          check: (v) => numbersEqual(v, 403),
          answerDisplay: "403 tickets",
        },
        {
          id: "w5",
          type: "story",
          label: "School trip",
          prompt: "How much money is left?",
          story:
            "A class collected ₹15,000 for a trip. They spent ₹6,750 on the bus and ₹4,200 on food. How much money is left?",
          steps: [
            "Collected: 15,000",
            "Spent = 6,750 + 4,200",
            "Left = collected − spent",
          ],
          hint: "Total spent first, then subtract from 15,000.",
          explain: "Spent = 6,750 + 4,200 = 10,950. Left = 15,000 − 10,950 = 4,050.",
          check: (v) => numbersEqual(v, 4050),
          answerDisplay: "₹4,050",
        },
      ],
    },
  ];

  // Flatten for review
  function allQuestions() {
    return islands.flatMap((isl) =>
      isl.questions.map((q) => ({ ...q, islandTitle: isl.title, islandId: isl.id }))
    );
  }

  // ─── Screens ─────────────────────────────────────────────
  function showScreen(id) {
    $$(".screen").forEach((s) => s.classList.remove("active"));
    const el = $(`#screen-${id}`);
    if (el) {
      el.classList.add("active");
      bounceEl(el.querySelector(".welcome-card, .question-card, .results-card, .map-header"));
    }
  }

  function updateHUD() {
    const total = allQuestions().length;
    const done = Object.keys(state.completed).length;
    $("#star-count").textContent = state.stars;
    $("#star-count-q").textContent = state.stars;
    $("#score-count").textContent = state.score;
    $("#progress-count").textContent = `${done}/${total}`;
    $("#display-name").textContent = state.name;
    $("#avatar-letter").textContent = (state.name[0] || "E").toUpperCase();

    const allDone = done >= total;
    const btnResults = $("#btn-results");
    if (btnResults) {
      btnResults.disabled = !allDone;
      if (allDone) btnResults.classList.add("pulse");
    }
  }

  function toast(msg) {
    const t = $("#toast");
    t.textContent = msg;
    t.hidden = false;
    t.classList.add("show");
    setTimeout(() => {
      t.classList.remove("show");
      setTimeout(() => (t.hidden = true), 300);
    }, 2200);
  }

  // ─── Map ─────────────────────────────────────────────────
  function islandProgress(island) {
    const done = island.questions.filter((q) => state.completed[q.id]).length;
    return { done, total: island.questions.length, pct: Math.round((done / island.questions.length) * 100) };
  }

  function renderMap() {
    const grid = $("#island-grid");
    grid.innerHTML = "";
    islands.forEach((isl, i) => {
      const { done, total, pct } = islandProgress(isl);
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `island-card ${isl.theme}${done === total ? " done" : ""}`;
      btn.innerHTML = `
        ${done === total ? `<span class="island-done-badge">Complete ★</span>` : ""}
        <span class="island-emoji">${isl.emoji}</span>
        <h3>${isl.title}</h3>
        <p>${isl.blurb}</p>
        <div class="island-progress"><i style="width:${pct}%"></i></div>
        <div class="island-count">${done} / ${total} challenges</div>
      `;
      btn.addEventListener("click", () => {
        sfxClick();
        openIsland(isl.id);
      });
      grid.appendChild(btn);
      if (typeof gsap !== "undefined") {
        gsap.from(btn, { y: 30, opacity: 0, duration: 0.4, delay: i * 0.06, ease: "back.out(1.4)" });
      }
    });
    updateHUD();
  }

  function openIsland(islandId) {
    const isl = islands.find((x) => x.id === islandId);
    if (!isl) return;
    state.currentIsland = isl;
    // Resume at first incomplete, or 0
    let idx = isl.questions.findIndex((q) => !state.completed[q.id]);
    if (idx < 0) idx = 0;
    state.currentIndex = idx;
    showQuestion();
  }

  // ─── Question rendering ──────────────────────────────────
  function showQuestion() {
    const isl = state.currentIsland;
    const q = isl.questions[state.currentIndex];
    state.currentQ = q;
    state.lives = 3;
    state.hintsUsed = 0;

    showScreen("question");
    $("#feedback").hidden = true;
    $("#feedback").classList.remove("ok", "bad", "partial");
    $("#question-card").style.display = "";
    $("#q-hint-text").hidden = true;
    $("#q-hint-text").textContent = "";

    $("#q-island").textContent = isl.title;
    $("#q-num").textContent = `${state.currentIndex + 1} / ${isl.questions.length}`;
    $("#q-type").textContent = q.label;
    $("#q-prompt").textContent = q.prompt;

    renderLives();
    const body = $("#q-body");
    body.innerHTML = "";
    body.dataset.type = q.type;

    switch (q.type) {
      case "blank":
      case "number":
        renderBlank(body, q);
        break;
      case "multi-blank":
        renderMultiBlank(body, q);
        break;
      case "order":
        renderOrder(body, q);
        break;
      case "multi-pick":
        renderMultiPick(body, q);
        break;
      case "box-add":
        renderBoxAdd(body, q);
        break;
      case "abacus":
        renderAbacus(body, q);
        break;
      case "story":
        renderStory(body, q);
        break;
      default:
        renderBlank(body, q);
    }

    bounceEl($("#question-card"));
    updateHUD();
  }

  function renderLives() {
    const el = $("#lives");
    el.innerHTML = "";
    for (let i = 0; i < 3; i++) {
      const d = document.createElement("div");
      d.className = "life" + (i < state.lives ? " on" : "");
      el.appendChild(d);
    }
  }

  function renderBlank(body, q) {
    const input = document.createElement("input");
    input.type = "text";
    input.className = "answer-input";
    input.id = "main-answer";
    input.placeholder = q.placeholder || "Type your answer";
    input.autocomplete = "off";
    input.spellcheck = false;
    body.appendChild(input);
    if (q.relatedAbacus) {
      body.insertAdjacentHTML(
        "afterbegin",
        `<div class="help-note">Use the same number from the abacus: 34,527</div>`
      );
    }
    input.focus();
    input.addEventListener("keydown", (e) => {
      if (e.key === "Enter") $("#btn-check").click();
    });
  }

  function renderMultiBlank(body, q) {
    const wrap = document.createElement("div");
    wrap.className = "multi-fields two-col-inputs";
    q.fields.forEach((f) => {
      const g = document.createElement("div");
      g.className = "field-group";
      g.innerHTML = `<label for="f-${f.key}">${f.label}</label>`;
      const input = document.createElement("input");
      input.type = "text";
      input.className = "answer-input";
      input.id = `f-${f.key}`;
      input.dataset.key = f.key;
      input.placeholder = "Enter number";
      input.autocomplete = "off";
      g.appendChild(input);
      wrap.appendChild(g);
    });
    body.appendChild(wrap);
  }

  function renderOrder(body, q) {
    const zone = document.createElement("div");
    zone.className = "order-zone";
    zone.innerHTML = `
      <div>
        <div class="zone-label">Tap numbers in order — largest first (or drag)</div>
        <div class="order-pool" id="order-pool"></div>
      </div>
      <div>
        <div class="zone-label">Your descending order</div>
        <div class="order-drop" id="order-drop"></div>
      </div>
      <button type="button" class="btn btn-ghost" id="btn-clear-order">Clear order</button>
    `;
    body.appendChild(zone);

    const pool = $("#order-pool");
    const drop = $("#order-drop");
    const shuffled = [...q.items].sort(() => Math.random() - 0.5);

    function makeChip(text) {
      const c = document.createElement("button");
      c.type = "button";
      c.className = "chip";
      c.textContent = text;
      c.draggable = true;
      c.dataset.value = text;
      c.addEventListener("click", () => {
        sfxClick();
        if (c.parentElement === pool) {
          drop.appendChild(c);
          c.classList.add("placed");
        } else {
          pool.appendChild(c);
          c.classList.remove("placed");
        }
      });
      c.addEventListener("dragstart", (e) => {
        e.dataTransfer.setData("text/plain", text);
        e.dataTransfer.effectAllowed = "move";
        c.classList.add("dragging");
      });
      c.addEventListener("dragend", () => c.classList.remove("dragging"));
      return c;
    }

    shuffled.forEach((t) => pool.appendChild(makeChip(t)));

    [pool, drop].forEach((zoneEl) => {
      zoneEl.addEventListener("dragover", (e) => e.preventDefault());
      zoneEl.addEventListener("drop", (e) => {
        e.preventDefault();
        const val = e.dataTransfer.getData("text/plain");
        const chip = $$(`.chip`).find((c) => c.dataset.value === val);
        if (chip) {
          zoneEl.appendChild(chip);
          chip.classList.toggle("placed", zoneEl === drop);
        }
      });
    });

    $("#btn-clear-order").addEventListener("click", () => {
      $$("#order-drop .chip").forEach((c) => {
        c.classList.remove("placed");
        pool.appendChild(c);
      });
    });
  }

  function renderMultiPick(body, q) {
    body.insertAdjacentHTML("beforeend", `<p class="help-note">Tap every correct number. Wrong extras will count as incorrect.</p>`);
    const grid = document.createElement("div");
    grid.className = "pill-grid";
    grid.id = "pick-grid";
    q.options.forEach((opt) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "pick-pill";
      b.textContent = opt;
      b.dataset.value = opt;
      b.addEventListener("click", () => {
        sfxClick();
        b.classList.toggle("selected");
      });
      grid.appendChild(b);
    });
    body.appendChild(grid);
  }

  function cellHtml(val) {
    if (val === null || val === "") {
      return `<div class="box-cell fixed" style="visibility:hidden" aria-hidden="true">·</div>`;
    }
    if (typeof val === "string") {
      return `<div class="box-cell"><input maxlength="1" inputmode="numeric" data-k="${val}" aria-label="Missing digit ${val}" /></div>`;
    }
    return `<div class="box-cell fixed">${val}</div>`;
  }

  function renderBoxAdd(body, q) {
    const top = q.top || [2, "a", 4];
    const bottom = q.bottom || [6, "b", "c"];
    const sum = q.sum || [9, 0, 2];
    const op = q.op || "+";

    const row = (cells, opChar) =>
      `<div class="box-row">
        <span class="box-op">${opChar || ""}</span>
        ${cells.map((c) => cellHtml(c)).join("")}
      </div>`;

    body.insertAdjacentHTML(
      "beforeend",
      `
      <div class="box-math" aria-label="Digit puzzle">
        ${row(top, "")}
        ${row(bottom, op)}
        <div class="box-line"></div>
        ${row(sum, "")}
      </div>
      <p class="help-note">Only type one digit (0–9) in each empty box. Start from the ones place.</p>
    `
    );

    const keys = [];
    [...top, ...bottom, ...sum].forEach((c) => {
      if (typeof c === "string") keys.push(c);
    });

    $$(".box-cell input").forEach((inp) => {
      inp.addEventListener("input", () => {
        inp.value = inp.value.replace(/\D/g, "").slice(0, 1);
        if (!inp.value) return;
        const i = keys.indexOf(inp.dataset.k);
        if (i >= 0 && i < keys.length - 1) {
          const n = document.querySelector(`input[data-k="${keys[i + 1]}"]`);
          if (n) n.focus();
        }
      });
    });
  }

  /** Short labels for abacus columns */
  function shortPlace(name) {
    const map = {
      Lakhs: "Lakhs",
      "Ten Thousands": "T. Th",
      Thousands: "Th",
      Hundreds: "H",
      Tens: "T",
      Ones: "O",
      "Ten thousands": "T. Th",
    };
    return map[name] || name;
  }

  /**
   * Real soroban-style abacus:
   * - 1 heaven bead = 5 when slid down to the beam
   * - 4 earth beads = 1 each when slid up to the beam
   * Digit d (0–9): heaven active if d >= 5; earth count = d % 5
   */
  function renderAbacus(body, q) {
    const wrap = document.createElement("div");
    wrap.className = "abacus-wrap";

    const interactive = !!q.interactive;
    const shell = document.createElement("div");
    shell.className = "real-abacus" + (interactive ? " interactive" : "");
    shell.setAttribute("role", "img");
    shell.setAttribute(
      "aria-label",
      "Abacus showing place-value beads. Heaven bead equals 5, each earth bead equals 1."
    );

    const title = document.createElement("div");
    title.className = "abacus-title";
    title.textContent = interactive
      ? "Tap beads to set digits (heaven = 5, earth = 1 each)"
      : "Read this abacus — beads against the beam count";

    const deck = document.createElement("div");
    deck.className = "abacus-deck";

    const topRail = document.createElement("div");
    topRail.className = "abacus-rail top";
    const bottomRail = document.createElement("div");
    bottomRail.className = "abacus-rail bottom";

    const columns = document.createElement("div");
    columns.className = "abacus-columns";

    const colEls = [];

    q.places.forEach((p, idx) => {
      const digit = Math.max(0, Math.min(9, Number(p.value) || 0));
      const col = document.createElement("div");
      col.className = "abacus-col";
      col.dataset.digit = String(digit);
      col.dataset.place = p.name;

      const label = document.createElement("div");
      label.className = "col-label";
      label.textContent = shortPlace(p.name);
      label.title = p.name;

      const rod = document.createElement("div");
      rod.className = "rod-area";

      const wire = document.createElement("div");
      wire.className = "rod-wire";
      wire.setAttribute("aria-hidden", "true");

      const makeBead = (kind, aria) => {
        const el = document.createElement(interactive ? "button" : "span");
        if (interactive) el.type = "button";
        el.className = `ab-bead ${kind}`;
        el.setAttribute("aria-label", aria);
        if (interactive) el.tabIndex = 0;
        return el;
      };

      // Heaven (1 bead × 5)
      const heaven = document.createElement("div");
      heaven.className = "heaven-zone";
      const hBead = makeBead("heaven", `${p.name} heaven bead (worth 5)`);
      heaven.appendChild(hBead);

      const beam = document.createElement("div");
      beam.className = "abacus-beam";
      beam.setAttribute("aria-hidden", "true");

      // Earth (4 beads × 1)
      const earth = document.createElement("div");
      earth.className = "earth-zone";
      earth.dataset.active = "0";
      const spacer = document.createElement("div");
      spacer.className = "earth-spacer";
      earth.appendChild(spacer);

      const eBeads = [];
      for (let i = 0; i < 4; i++) {
        const b = makeBead("earth", `${p.name} earth bead ${i + 1} (worth 1)`);
        b.dataset.index = String(i);
        earth.appendChild(b);
        eBeads.push(b);
      }

      function applyDigit(d) {
        d = Math.max(0, Math.min(9, d | 0));
        col.dataset.digit = String(d);
        const heavenOn = d >= 5;
        const earthN = d % 5;
        hBead.classList.toggle("active", heavenOn);
        eBeads.forEach((b, i) => b.classList.toggle("active", i < earthN));
        earth.dataset.active = String(earthN);
      }

      if (interactive) {
        hBead.addEventListener("click", () => {
          sfxClick();
          const cur = Number(col.dataset.digit) || 0;
          const earthPart = cur % 5;
          applyDigit(cur >= 5 ? earthPart : 5 + earthPart);
        });
        eBeads.forEach((b, i) => {
          b.addEventListener("click", () => {
            sfxClick();
            const cur = Number(col.dataset.digit) || 0;
            const heavenPart = cur >= 5 ? 5 : 0;
            const earthPart = cur % 5;
            const nextEarth = earthPart === i + 1 ? i : i + 1;
            applyDigit(heavenPart + nextEarth);
          });
        });
      }

      // Reset then slide beads into the target digit
      applyDigit(0);
      rod.appendChild(wire);
      rod.appendChild(heaven);
      rod.appendChild(beam);
      rod.appendChild(earth);
      col.appendChild(label);
      col.appendChild(rod);
      columns.appendChild(col);
      colEls.push({ applyDigit, digit, idx });

      setTimeout(() => applyDigit(digit), 100 + idx * 100);
    });

    deck.appendChild(topRail);
    deck.appendChild(columns);
    deck.appendChild(bottomRail);
    shell.appendChild(deck);

    const legend = document.createElement("div");
    legend.className = "abacus-legend";
    legend.innerHTML = `
      <span><strong>Beam</strong> = counting bar</span>
      <span><strong>Heaven</strong> bead near beam = 5</span>
      <span><strong>Earth</strong> beads near beam = 1 each</span>
    `;
    shell.appendChild(legend);

    const disp = document.createElement("div");
    disp.className = "abacus-number-display";
    disp.textContent = q.mask || "?,???";
    shell.appendChild(disp);

    const tip = document.createElement("div");
    tip.className = "abacus-tip";
    tip.textContent = interactive
      ? "Build the number with beads, then type it below."
      : "Beads touching the golden beam count. Add 5 (heaven) + earth ones on each rod.";
    shell.appendChild(tip);

    wrap.appendChild(title);
    wrap.appendChild(shell);
    body.appendChild(wrap);

    if (typeof gsap !== "undefined") {
      gsap.from(shell, { y: 16, opacity: 0, duration: 0.45, ease: "power2.out" });
    }

    const input = document.createElement("input");
    input.type = "text";
    input.className = "answer-input";
    input.id = "main-answer";
    input.placeholder = "Type the number you see";
    input.autocomplete = "off";
    body.appendChild(input);
    input.focus();
  }

  function renderStory(body, q) {
    body.insertAdjacentHTML(
      "beforeend",
      `
      <div class="story-box">${q.story}</div>
      <div class="story-steps">
        ${q.steps.map((s, i) => `<div class="story-step"><span class="n">${i + 1}</span><span>${s}</span></div>`).join("")}
      </div>
    `
    );
    const input = document.createElement("input");
    input.type = "text";
    input.className = "answer-input";
    input.id = "main-answer";
    input.placeholder = q.placeholder || "Type your answer";
    input.autocomplete = "off";
    body.appendChild(input);
    input.focus();
  }

  // ─── Collect & check ─────────────────────────────────────
  function collectAnswer(q) {
    switch (q.type) {
      case "blank":
      case "number":
      case "abacus":
      case "story":
        return $("#main-answer")?.value ?? "";
      case "multi-blank": {
        const vals = {};
        q.fields.forEach((f) => {
          vals[f.key] = $(`#f-${f.key}`)?.value ?? "";
        });
        return vals;
      }
      case "order":
        return $$("#order-drop .chip").map((c) => c.dataset.value);
      case "multi-pick":
        return $$(".pick-pill.selected").map((c) => c.dataset.value);
      case "box-add": {
        const vals = {};
        $$(".box-cell input[data-k]").forEach((inp) => {
          vals[inp.dataset.k] = inp.value ?? "";
        });
        return vals;
      }
      default:
        return "";
    }
  }

  function isEmptyAnswer(q, ans) {
    if (q.type === "multi-blank") return Object.values(ans).some((v) => !String(v).trim());
    if (q.type === "order") return ans.length === 0;
    if (q.type === "multi-pick") return ans.length === 0;
    if (q.type === "box-add") return Object.values(ans).some((v) => !String(v).trim());
    return !String(ans).trim();
  }

  function checkCurrent() {
    const q = state.currentQ;
    if (!q) return;
    const ans = collectAnswer(q);

    if (isEmptyAnswer(q, ans)) {
      toast("Type or pick an answer first!");
      return;
    }

    let ok = false;
    if (q.type === "order") {
      ok =
        ans.length === q.correctOrder.length &&
        ans.every((v, i) => v === q.correctOrder[i]);
    } else if (q.type === "multi-pick") {
      const setA = new Set(ans);
      const setB = new Set(q.correct);
      ok = setA.size === setB.size && [...setB].every((x) => setA.has(x));
    } else {
      ok = q.check(ans);
    }

    if (ok) {
      onCorrect(q);
    } else {
      onWrong(q);
    }
  }

  function onCorrect(q) {
    sfxCorrect();
    const already = state.completed[q.id];
    if (!already) {
      state.completed[q.id] = true;
      state.correct += 1;
      // Stars: 3 if first try & no hint, 2 if hint, 1 if after mistakes
      const attempts = state.attempts[q.id] || 0;
      let stars = 3;
      if (state.hintsUsed > 0) stars = 2;
      if (attempts > 0) stars = Math.max(1, stars - attempts);
      state.stars += stars;
      state.score += 50 + stars * 20;
      celebrate(false);
      showFeedback(true, stars > 1 ? `Awesome! +${stars} stars` : "Correct!", q.explain, stars);
    } else {
      celebrate(false);
      showFeedback(true, "Still correct!", "You already earned stars for this one. Great practice!", 0);
    }
    updateHUD();
  }

  function onWrong(q) {
    sfxWrong();
    state.attempts[q.id] = (state.attempts[q.id] || 0) + 1;
    state.lives -= 1;
    renderLives();

    const input = $("#main-answer");
    if (input) {
      input.classList.add("wrong");
      setTimeout(() => input.classList.remove("wrong"), 500);
    }

    if (state.lives <= 0) {
      // Reveal answer after 3 tries
      showFeedback(false, "Let's learn this one", q.explain + ` Correct answer: ${q.answerDisplay}`, 0, true);
      // Mark as seen but not completed unless they got it — still allow retry by not completing
      // Actually for kids education, show answer and let them continue; mark complete with 0 stars optional
      if (!state.completed[q.id]) {
        state.completed[q.id] = true; // so they can progress
        state.score += 10; // participation
      }
    } else {
      toast(`Not quite — ${state.lives} try${state.lives === 1 ? "" : "ies"} left!`);
      if (typeof gsap !== "undefined") {
        gsap.fromTo("#question-card", { x: -8 }, { x: 0, duration: 0.4, ease: "elastic.out(1,0.4)" });
      }
    }
    updateHUD();
  }

  function showFeedback(ok, title, explain, starsEarned = 0, forced = false, skipped = false) {
    const fb = $("#feedback");
    $("#question-card").style.opacity = "0.35";
    fb.hidden = false;
    fb.classList.remove("ok", "bad", "partial", "skip");
    if (skipped) fb.classList.add("skip");
    else fb.classList.add(ok ? "ok" : forced ? "partial" : "bad");
    $("#feedback-icon").textContent = skipped ? "⏭" : ok ? "★" : forced ? "📚" : "✕";
    $("#feedback-title").textContent = title;
    $("#feedback-msg").textContent = skipped
      ? "No worries — here is the answer so you can learn it later."
      : ok
        ? starsEarned
          ? `You earned ${starsEarned} star${starsEarned > 1 ? "s" : ""}!`
          : "Nice work, explorer!"
        : "Keep going — every mistake is practice.";
    $("#feedback-explain").textContent = explain;
    $("#btn-next").textContent = "Next challenge";
    bounceEl(fb);
  }

  function skipQuestion() {
    const q = state.currentQ;
    if (!q) return;
    sfxClick();
    state.skipped[q.id] = true;
    if (!state.completed[q.id]) {
      state.completed[q.id] = true;
    }
    updateHUD();
    showFeedback(
      false,
      "Skipped",
      `Answer: ${q.answerDisplay}. ${q.explain}`,
      0,
      true,
      true
    );
  }

  function nextQuestion() {
    $("#question-card").style.opacity = "1";
    $("#feedback").hidden = true;
    const isl = state.currentIsland;
    if (state.currentIndex < isl.questions.length - 1) {
      state.currentIndex += 1;
      showQuestion();
    } else {
      // Island complete?
      const { done, total } = islandProgress(isl);
      if (done >= total) {
        celebrate(true);
        toast(`${isl.title} complete!`);
      }
      showScreen("map");
      renderMap();
      maybeUnlockResults();
    }
  }

  function maybeUnlockResults() {
    const total = allQuestions().length;
    const done = Object.keys(state.completed).length;
    if (done >= total) {
      $("#btn-results").disabled = false;
      toast("All challenges done! Open your final score.");
    }
  }

  // ─── Hint ────────────────────────────────────────────────
  function showHint() {
    const q = state.currentQ;
    if (!q) return;
    state.hintsUsed += 1;
    const h = $("#q-hint-text");
    h.hidden = false;
    h.textContent = "💡 " + q.hint;
    sfxClick();
    if (typeof gsap !== "undefined") {
      gsap.from(h, { height: 0, opacity: 0, duration: 0.3 });
    }
  }

  // ─── Review ──────────────────────────────────────────────
  function renderReview() {
    const list = $("#review-list");
    list.innerHTML = "";
    allQuestions().forEach((q, i) => {
      const done = !!state.completed[q.id];
      const skipped = !!state.skipped[q.id];
      let statusClass = "todo";
      let statusLabel = "To try";
      if (skipped) {
        statusClass = "skipped";
        statusLabel = "Skipped";
      } else if (done) {
        statusClass = "done";
        statusLabel = "Done";
      }
      const item = document.createElement("article");
      item.className = "review-item";
      item.innerHTML = `
        <span class="review-status ${statusClass}">${statusLabel}</span>
        <h4>${i + 1}. ${q.islandTitle} — ${q.label}</h4>
        <div class="q">${q.prompt}${q.story ? " (" + q.story.slice(0, 80) + "…)" : ""}</div>
        <div class="a">Answer: ${q.answerDisplay}</div>
        <div class="tip">${q.explain}</div>
      `;
      list.appendChild(item);
    });
  }

  // ─── Results ─────────────────────────────────────────────
  function showResults() {
    const total = allQuestions().length;
    const pct = Math.round((state.correct / total) * 100);
    $("#r-stars").textContent = state.stars;
    $("#r-score").textContent = state.score;
    $("#r-correct").textContent = `${state.correct}/${total}`;

    let badge = "Number Novice";
    let title = `Great try, ${state.name}!`;
    if (state.stars >= total * 2.5) {
      badge = "Math Island Champion";
      title = `Legendary, ${state.name}!`;
    } else if (state.stars >= total * 1.5) {
      badge = "Star Solver";
      title = `Awesome work, ${state.name}!`;
    } else if (state.correct >= total * 0.7) {
      badge = "Brave Explorer";
    }

    $("#results-title").textContent = title;
    $("#results-sub").textContent = `You scored about ${pct}% correct on first solid finishes. Practice the review key anytime!`;
    $("#results-badge").textContent = badge;
    showScreen("results");
    celebrate(true);
    sfxCorrect();
  }

  function resetGame() {
    state.stars = 0;
    state.score = 0;
    state.correct = 0;
    state.attempts = {};
    state.completed = {};
    state.skipped = {};
    state.currentIsland = null;
    state.currentIndex = 0;
    updateHUD();
    showScreen("map");
    renderMap();
  }

  // ─── Stars decor ─────────────────────────────────────────
  function spawnStars() {
    const box = $("#stars");
    if (!box) return;
    for (let i = 0; i < 28; i++) {
      const s = document.createElement("span");
      s.className = "star-dot";
      s.style.left = Math.random() * 100 + "%";
      s.style.top = Math.random() * 100 + "%";
      s.style.animationDelay = Math.random() * 2 + "s";
      box.appendChild(s);
    }
  }

  // ─── Events ──────────────────────────────────────────────
  function bindEvents() {
    $("#btn-start").addEventListener("click", () => {
      ensureAudio();
      const name = $("#player-name").value.trim();
      state.name = name || "Explorer";
      sfxClick();
      showScreen("map");
      renderMap();
      toast(`Welcome, ${state.name}! Pick an island.`);
    });

    $("#player-name").addEventListener("keydown", (e) => {
      if (e.key === "Enter") $("#btn-start").click();
    });

    $("#btn-back-map").addEventListener("click", () => {
      sfxClick();
      showScreen("map");
      renderMap();
    });
    $("#btn-back-map-2").addEventListener("click", () => {
      sfxClick();
      showScreen("map");
      renderMap();
    });

    $("#btn-check").addEventListener("click", () => {
      ensureAudio();
      checkCurrent();
    });
    $("#btn-skip").addEventListener("click", () => {
      ensureAudio();
      skipQuestion();
    });
    $("#btn-hint").addEventListener("click", showHint);
    $("#btn-next").addEventListener("click", () => {
      sfxClick();
      nextQuestion();
    });

    $("#btn-review").addEventListener("click", () => {
      sfxClick();
      renderReview();
      showScreen("review");
    });
    $("#btn-review-end").addEventListener("click", () => {
      renderReview();
      showScreen("review");
    });
    $("#btn-results").addEventListener("click", showResults);
    $("#btn-replay").addEventListener("click", () => {
      sfxClick();
      resetGame();
    });
  }

  // ─── Init ────────────────────────────────────────────────
  function init() {
    spawnStars();
    bindEvents();
    updateHUD();
    // gentle mascot intro
    if (typeof gsap !== "undefined") {
      gsap.from(".welcome-card", { y: 40, opacity: 0, duration: 0.7, ease: "power3.out" });
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
