// Our own lettering: thin even lines with cut corners, drawn from points on a grid 4 wide and 6 high. Matches the y in the ring.
export const LINES = {
  A: "0,6 0,1.4 1.4,0 2.6,0 4,1.4 4,6|0,3.9 4,3.9", B: "0,2.9 3,2.9 3.8,2.1 3.8,.8 3,0 0,0 0,6 3,6 4,5 4,3.9 3,2.9",
  C: "4,1.1 2.9,0 1.1,0 0,1.1 0,4.9 1.1,6 2.9,6 4,4.9", D: "0,0 2.7,0 4,1.3 4,4.7 2.7,6 0,6 0,0|", E: "4,0 0,0 0,6 4,6|0,2.9 3.4,2.9",
  F: "4,0 0,0 0,6|0,2.9 3.4,2.9", G: "4,1.1 2.9,0 1.1,0 0,1.1 0,4.9 1.1,6 2.9,6 4,4.9 4,3.1 2.2,3.1", H: "0,0 0,6|4,0 4,6|0,2.9 4,2.9",
  I: ".7,0 3.3,0|2,0 2,6|.7,6 3.3,6", J: "4,0 4,4.9 2.9,6 1.1,6 0,4.9 0,4.2", K: "0,0 0,6|4,0 1.1,2.9 4,6|0,2.9 1.1,2.9", L: "0,0 0,6 4,6",
  M: "0,6 0,0 2,2.6 4,0 4,6", N: "0,6 0,0 4,6 4,0", O: "1.1,0 2.9,0 4,1.1 4,4.9 2.9,6 1.1,6 0,4.9 0,1.1 1.1,0|", P: "0,6 0,0 2.9,0 4,1.1 4,2.2 2.9,3.3 0,3.3",
  Q: "1.1,0 2.9,0 4,1.1 4,4.9 2.9,6 1.1,6 0,4.9 0,1.1 1.1,0|2.5,4.5 4,6", R: "0,6 0,0 2.9,0 4,1.1 4,2.2 2.9,3.3 0,3.3|2.1,3.3 4,6",
  S: "4,1.1 2.9,0 1.1,0 0,1.1 0,2 .9,2.9 3.1,2.9 4,3.8 4,4.9 2.9,6 1.1,6 0,4.9", T: "0,0 4,0|2,0 2,6", U: "0,0 0,4.9 1.1,6 2.9,6 4,4.9 4,0",
  V: "0,0 2,6 4,0", W: "0,0 .8,6 2,3.2 3.2,6 4,0", X: "0,0 4,6|4,0 0,6", Y: "0,0 2,2.9 4,0|2,2.9 2,6", Z: "0,0 4,0 0,6 4,6",
};
export const NEXT = 5.35, WIDE = 0.9;                                             // from one letter to the next; letters are a little narrow

export const lettersWide = (word, tall) => ((word.length - 1) * NEXT + 4) * WIDE * tall / 6;

export function drawLetters(pen, word, x, y, tall, weight = 0.105) {       // x, y: top left corner
  const k = tall / 6;
  pen.lineWidth = tall * weight; pen.lineJoin = "miter"; pen.lineCap = "butt";
  pen.beginPath();
  [...word].forEach((letter, i) => {
    for (const line of (LINES[letter] ?? "").split("|").filter(Boolean)) {
      const at = line.split(" ").map((p) => p.split(",").map(Number)), closed = at.length > 2 && at[0].join() === at.at(-1).join();
      (closed ? at.slice(0, -1) : at).forEach(([px, py], n) => pen[n ? "lineTo" : "moveTo"](x + (i * NEXT + px) * k * WIDE, y + py * k));
      if (closed) pen.closePath();
    }
  });
  pen.stroke();
}
