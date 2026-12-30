/**
 * Bakes the opening's falling cards: a rigid body simulation, four poses a frame, written to `src/data/heap.json`.
 *
 *     node capture/heap.mjs                 bakes LAYOUT
 *     node capture/heap.mjs search 1 40     tries 40 random layouts from seed 1 and prints the best
 */
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import Matter from "matter-js";

const { Engine, Bodies, Body, Composite, Events } = Matter;
const FPS = 30;
const PER_FRAME = 4;
const STEPS = 8;
const HZ = FPS * PER_FRAME * STEPS;
const [W, H] = [1080, 1350];
const EXIT = 126;
const TOTAL = 160;
const GRAVITY = 15500e-6;
/** The heap has to stay under the words. */
const CEILING = 355;

const pile = JSON.parse(readFileSync(join(import.meta.dirname, "../src/data/pile.json"), "utf8"));
/** `drop` is the frame the card enters the picture, `keep` whether it has a row on the list page. */
const CARDS = [
  { drop: 0, y: 925 },
  { drop: 14 },
  { drop: 30 },
  { drop: 43 },
  { drop: 53 },
  { drop: 61 },
  { drop: 81, w: 590, h: 236, heavy: true },
].map((card, i) => ({ w: 478, h: 184, id: pile[i].price, keep: pile[i].lands, ...card }));

/** Where each card is let go and how far it leans, in radians. Picked with `search`. */
const LAYOUT = [
  [302, 0.13],
  [769, 0.04],
  [461, -0.06],
  [790, 0.06],
  [299, -0.05],
  [826, 0.08],
  [570, 0.14],
];

function simulate(layout) {
  const engine = Engine.create({ positionIterations: 16, velocityIterations: 12 });
  engine.gravity.scale = 0;
  const still = { isStatic: true, friction: 0.9, frictionStatic: 3 };
  const floor = Bodies.rectangle(W / 2, H + 174, 4000, 400, still);
  const ground = [
    floor,
    Bodies.rectangle(-178, 0, 400, 6000, still),
    Bodies.rectangle(W + 178, 0, 400, 6000, still),
  ];
  Composite.add(engine.world, ground);
  const bodies = CARDS.map(({ w, h, heavy }, i) => {
    const body = Bodies.rectangle(layout[i][0], CARDS[i].y ?? -h, w, h, {
      chamfer: { radius: 14 },
      restitution: 0,
      slop: 0.5,
      friction: 0.9,
      frictionStatic: 3,
      frictionAir: 0.0008,
      density: heavy ? 0.006 : 0.001,
      angle: layout[i][1],
    });
    Body.setInertia(body, body.inertia * 6);
    return body;
  });
  const green = bodies.at(-1);
  const others = bodies.slice(0, -1);
  let struck = 0;
  let frame = 0;
  Events.on(engine, "collisionStart", ({ pairs }) => {
    if (struck || !pairs.some((p) => p.bodyA === green || p.bodyB === green)) return;
    struck = frame;
    // The ground jumps: what a heavy landing does to everything resting beside it.
    for (const body of others) {
      const side = Math.sign(body.position.x - green.position.x);
      Body.setVelocity(body, { x: body.velocity.x + side * 1.6, y: body.velocity.y - 6.5 });
      Body.setAngularVelocity(body, body.angularVelocity + side * 0.012);
    }
  });
  const track = CARDS.map(() => []);
  const live = new Set();
  for (let step = 0; step < TOTAL * PER_FRAME * STEPS; step++) {
    frame = (step / HZ) * FPS;
    CARDS.forEach((card, i) => {
      if (live.has(i) || frame < card.drop) return;
      live.add(i);
      Composite.add(engine.world, bodies[i]);
      Body.setVelocity(bodies[i], { x: 0, y: 25 });
    });
    if (step === EXIT * PER_FRAME * STEPS) {
      Composite.remove(engine.world, ground);
      for (const body of bodies) body.friction = body.frictionStatic = 0;
      bodies.forEach((body, i) => {
        if (CARDS[i].keep) Composite.remove(engine.world, body);
      });
    }
    for (const { bodyA, bodyB, isActive } of engine.pairs.list) {
      if (isActive)
        for (const body of [bodyA, bodyB])
          if (!body.isStatic) Body.setAngularVelocity(body, body.angularVelocity * 0.985);
    }
    for (const body of bodies) {
      Body.setAngularVelocity(body, body.angularVelocity * 0.9985 - body.angle * 0.0001);
      body.force.y += body.mass * GRAVITY;
    }
    if (step % STEPS === 0)
      bodies.forEach((b, i) =>
        track[i].push([+b.position.x.toFixed(2), +b.position.y.toFixed(2), +b.angle.toFixed(5)]),
      );
    Engine.update(engine, 1000 / HZ);
  }
  return { track, struck };
}

/** Low is good: level enough to read, off the words, the green card high and in full view, and at rest before the exit. */
function score({ track }) {
  const at = (i, f) => track[i][f * PER_FRAME];
  let bad = 0;
  CARDS.forEach(({ w, h }, i) => {
    const [x, y, a] = at(i, EXIT - 1);
    const lean = Math.abs((a * 180) / Math.PI);
    bad += Math.max(0, lean - 13) * 6;
    bad += Math.max(0, CEILING - (y - h / 2 - Math.abs(Math.sin(a)) * (w / 2))) * 2;
    const [px, py] = at(i, EXIT - 14);
    bad += Math.hypot(x - px, y - py) * 1.5;
    for (let f = 10; f < EXIT; f += 2)
      bad += Math.max(0, Math.abs((at(i, f)[2] * 180) / Math.PI) - 24) * 0.6;
  });
  // A heap leans while it builds too, or the last card seems to break a table.
  const early = CARDS.slice(0, 6).map((_, i) => Math.abs((at(i, 79)[2] * 180) / Math.PI));
  bad +=
    Math.max(0, 42 - early.reduce((a, b) => a + b)) * 5 +
    early.reduce((sum, lean) => sum + Math.max(0, lean - 17) * 5, 0);
  const leans = CARDS.map((_, i) => Math.abs((at(i, EXIT - 1)[2] * 180) / Math.PI));
  bad += Math.max(0, 46 - leans.reduce((a, b) => a + b)) * 6;
  bad +=
    Math.max(
      0,
      at(6, EXIT - 1)[1] - Math.min(...CARDS.slice(0, 6).map((_, i) => at(i, EXIT - 1)[1])),
    ) * 2;
  return bad;
}

const [mode, seedText, countText] = process.argv.slice(2);
if (mode === "search") {
  let seed = Number(seedText) * 7919;
  const random = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
  const tries = Array.from({ length: Number(countText) }, () => {
    const layout = CARDS.map((_, i) => [
      Math.round(i === 6 ? 440 + random() * 200 : (i % 2 ? 560 : 250) + random() * 270),
      +((random() - 0.5) * 0.3).toFixed(2),
    ]);
    return { layout, bad: score(simulate(layout)) };
  }).sort((a, b) => a.bad - b.bad);
  for (const { layout, bad } of tries.slice(0, 2))
    console.log(bad.toFixed(0), JSON.stringify(layout));
} else {
  const layout = mode ? JSON.parse(mode) : LAYOUT;
  const { track, struck } = simulate(layout);
  if (seedText) {
    const pane = (f, k) =>
      `<g transform="translate(${k * 1100} 0)"><rect width="1080" height="1350" fill="#0b5cff"/>${CARDS.map(
        ({ id, w, h, heavy }, i) => {
          const [x, y, a] = track[i][f * PER_FRAME];
          return `<g transform="translate(${x} ${y}) rotate(${(a * 180) / Math.PI})"><rect x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" rx="14" fill="${heavy ? "#4ade80" : "#fff"}"/><text font-size="110" font-family="Arial" font-weight="700" text-anchor="middle" y="40">${id}</text></g>`;
        },
      ).join("")}<rect width="1080" height="300" fill="none" stroke="#fff"/></g>`;
    writeFileSync(
      seedText,
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 8800 1350">${[14, 32, 47, 57, 67, 84, 98, 121].map(pane).join("")}</svg>`,
    );
  } else {
    writeFileSync(
      join(import.meta.dirname, "../src/data/heap.json"),
      JSON.stringify({
        perFrame: PER_FRAME,
        exit: EXIT,
        struck,
        cards: CARDS.map(({ w, h }, i) => ({ w, h, track: track[i] })),
      }),
    );
    console.log("green lands at frame", struck, "score", score({ track }).toFixed(0));
  }
}
