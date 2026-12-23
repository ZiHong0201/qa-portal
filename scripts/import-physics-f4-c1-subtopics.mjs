// Adds two Form 4 Physics sets of 20 objective questions each on
// Chapter 1: Measurement, one set per subtopic:
//   Subtopic 1.1 Physical Quantities
//   Subtopic 1.2 Scientific Investigation (graphs)
//
// English only, each question with a worked explanation. Options laid out as
// a table are "Column: value | Column: value"; the portal draws them as
// tables (src/lib/table-text.ts).
//
// The diagrams are drawn by scripts/draw-physics-f4-c1-diagrams.py into
// assets/questions/physics-f4-c1/ (run it first). This script uploads them to
// Vercel Blob, the same store the admin question form uses, so they show on
// the live site straight away without a deploy. Needs BLOB_READ_WRITE_TOKEN.
// The sets go in unreleased; a teacher releases them from the set's page.
//
// Usage:
//   node scripts/import-physics-f4-c1-subtopics.mjs --dry-run
//   node scripts/import-physics-f4-c1-subtopics.mjs
import "dotenv/config";
import fs from "fs";
import path from "path";
import crypto from "crypto";
import { fileURLToPath } from "url";
import { createClient } from "@libsql/client";
import { put, del } from "@vercel/blob";

const DRY_RUN = process.argv.includes("--dry-run");

const SUBJECT = "Physics";
const GRADE = "Form 4";
const POINTS = 1; // every objective (MCQ) question is worth 1 mark
const DIAGRAM_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "assets", "questions", "physics-f4-c1");

const cols = (...names) => (...values) => names.map((n, i) => `${n}: ${values[i]}`).join(" | ");
const qtyUnit = cols("Quantity", "SI unit");
const prefix = cols("Prefix", "Value");
const distDisp = cols("Distance", "Displacement");
const variables = cols("Manipulated", "Responding", "Constant");
const gradient = cols("Quantity", "Value");

// [body, options A-D, answer, explanation, diagram in assets/questions/physics-f4-c1]
// prettier-ignore
const PHYSICAL_QUANTITIES = [
  ["What is a physical quantity?",
    ["A quantity that has both magnitude and direction", "A quantity that can be measured",
     "A quantity that has no unit", "A quantity that can only be obtained by calculation"], "B",
    "A physical quantity is any quantity that can be measured, such as length, mass or time, and it is written as a number with a unit. Having a direction is what makes a quantity a vector, which is only one kind of physical quantity."],
  ["Which of the following is a base quantity?",
    ["Force", "Velocity", "Electric current", "Pressure"], "C",
    "There are seven base quantities: length, mass, time, temperature, electric current, amount of substance and luminous intensity. Force, velocity and pressure are derived quantities, because each is made by combining base quantities."],
  ["Which of the following base quantities is matched with its correct SI unit?",
    [qtyUnit("Mass", "gram"), qtyUnit("Length", "centimetre"), qtyUnit("Time", "minute"), qtyUnit("Temperature", "kelvin")], "D",
    "The SI units of the base quantities are the kilogram for mass, the metre for length, the second for time and the kelvin for temperature. The gram, centimetre and minute are units, but they are not the SI units."],
  ["Which of the following lists contains base quantities only?",
    ["Time, temperature and amount of substance", "Length, mass and force",
     "Mass, density and electric current", "Luminous intensity, speed and time"], "A",
    "Time, temperature and amount of substance are all base quantities. Each of the other lists has one derived quantity in it: force (mass × acceleration), density (mass / volume) and speed (distance / time)."],
  ["What is a derived quantity?",
    ["A physical quantity that cannot be defined in terms of other physical quantities",
     "A physical quantity that has both magnitude and direction",
     "A physical quantity that is a combination of base quantities by multiplication, division or both",
     "A physical quantity that can only be measured with a digital instrument"], "C",
    "A derived quantity is built from base quantities by multiplying, dividing or both. For example, velocity = displacement / time. A quantity that cannot be defined in terms of others is a base quantity, and having a direction makes a quantity a vector."],
  ["Momentum is the product of mass and velocity. What is the unit of momentum in terms of base units?",
    ["kg m s⁻¹", "kg m s⁻²", "kg m² s⁻¹", "kg m⁻¹ s"], "A",
    "Momentum = mass × velocity, so its unit is kg × m s⁻¹ = kg m s⁻¹. The unit kg m s⁻² belongs to force, which is mass × acceleration."],
  ["Force is the product of mass and acceleration. What is the newton, N, in terms of base units?",
    ["kg m s⁻¹", "kg m² s⁻²", "kg m s⁻²", "kg m⁻¹ s⁻²"], "C",
    "Force = mass × acceleration. The unit of acceleration is m s⁻², so 1 N = 1 kg × m s⁻² = 1 kg m s⁻²."],
  ["Pressure is force per unit area. What is the unit of pressure in terms of base units?",
    ["kg m s⁻²", "kg m⁻¹ s⁻²", "kg m⁻² s⁻²", "kg m² s⁻²"], "B",
    "Pressure = force / area. Force is in kg m s⁻² and area is in m², so pressure is in kg m s⁻² / m² = kg m⁻¹ s⁻²."],
  ["Diagram 1 shows a rectangular block.\n\nWhat is the density of the block in kg m⁻³?",
    ["3.0 × 10⁻³ kg m⁻³", "3.0 kg m⁻³", "3.0 × 10² kg m⁻³", "3.0 × 10³ kg m⁻³"], "D",
    "Volume = 5 cm × 4 cm × 2 cm = 40 cm³ = 40 × 10⁻⁶ m³ = 4.0 × 10⁻⁵ m³, and mass = 120 g = 0.120 kg. Density = mass / volume = 0.120 / 4.0 × 10⁻⁵ = 3.0 × 10³ kg m⁻³. (In g cm⁻³ it is 120 / 40 = 3.0 g cm⁻³, and 1 g cm⁻³ = 1000 kg m⁻³.)",
    "s1-q09.png"],
  ["Diagram 2 shows the reading on a milliammeter.\n\nWhat is the reading in amperes, written in standard form?",
    ["2.5 × 10⁻¹ A", "2.5 × 10⁻² A", "2.5 × 10⁻³ A", "2.5 × 10² A"], "A",
    "The pointer is halfway between 200 and 300, so the reading is 250 mA. The prefix milli means 10⁻³, so 250 mA = 250 × 10⁻³ A = 0.25 A = 2.5 × 10⁻¹ A.",
    "s1-q10.png"],
  ["Diagram 3 shows the thickness of a stack of 100 sheets of paper measured with a ruler.\n\nWhat is the thickness of one sheet of paper?",
    ["1.8 × 10⁻⁴ m", "8.0 × 10⁻⁵ m", "8.0 × 10⁻³ m", "8.0 × 10⁻⁴ m"], "B",
    "The stack starts at 1.0 cm and ends at 1.8 cm, so it is 1.8 - 1.0 = 0.8 cm thick. One sheet is 0.8 / 100 = 0.008 cm = 0.008 × 10⁻² m = 8.0 × 10⁻⁵ m. Using 1.8 cm forgets that the stack does not start at the zero mark.",
    "s1-q11.png"],
  ["The wavelength of yellow light is 590 nm. What is this wavelength in metres?",
    ["5.9 × 10⁻⁹ m", "5.9 × 10⁻⁶ m", "5.9 × 10⁻¹¹ m", "5.9 × 10⁻⁷ m"], "D",
    "The prefix nano means 10⁻⁹, so 590 nm = 590 × 10⁻⁹ m. In standard form 590 = 5.9 × 10², so the wavelength is 5.9 × 10² × 10⁻⁹ = 5.9 × 10⁻⁷ m."],
  ["Which of the following prefixes is matched with its correct value?",
    [prefix("kilo (k)", "10²"), prefix("micro (μ)", "10⁻³"), prefix("nano (n)", "10⁻⁶"), prefix("mega (M)", "10⁶")], "D",
    "Mega is 10⁶, so 1 MW = 10⁶ W. The others are wrong: kilo is 10³, micro is 10⁻⁶ and nano is 10⁻⁹. (10⁻³ is milli.)"],
  ["A car moves at a speed of 72 km h⁻¹. What is its speed in m s⁻¹?",
    ["2.0 m s⁻¹", "20 m s⁻¹", "72 m s⁻¹", "259 m s⁻¹"], "B",
    "1 km = 1000 m and 1 h = 3600 s, so 72 km h⁻¹ = 72 × 1000 m / 3600 s = 20 m s⁻¹. A quick check: dividing by 3.6 turns km h⁻¹ into m s⁻¹. Multiplying by 3.6 instead gives 259, which is the wrong way round."],
  ["What is a vector quantity?",
    ["A quantity that has magnitude only", "A quantity that has both magnitude and direction",
     "A quantity that has direction only", "A quantity that has no unit"], "B",
    "A vector quantity has both magnitude and direction, for example displacement, velocity, acceleration and force. A quantity with magnitude only, such as distance, speed, mass or time, is a scalar."],
  ["Diagram 4 shows Ali walking from P to Q and then from Q to R.\n\nWhat are the distance travelled and the displacement of Ali?",
    [distDisp("50 m", "70 m"), distDisp("70 m", "70 m"), distDisp("70 m", "50 m"), distDisp("50 m", "50 m")], "C",
    "Distance is the total length of the path: 30 m + 40 m = 70 m. Displacement is the straight line from the starting point P to the end point R: √(30² + 40²) = √2500 = 50 m, in the direction from P to R. Distance is a scalar; displacement is a vector.",
    "s1-q16.png"],
  ["An athlete runs one complete lap of a 400 m track and stops at the starting point. Which of the following is correct?",
    [distDisp("400 m", "0 m"), distDisp("0 m", "400 m"), distDisp("400 m", "400 m"), distDisp("200 m", "0 m")], "A",
    "The athlete has covered 400 m of path, so the distance is 400 m. But the athlete ends where they started, so the straight-line change in position, the displacement, is 0 m."],
  ["Diagram 5 shows two forces acting on a box.\n\nWhat is the resultant force on the box?",
    ["70 N to the right", "30 N to the left", "70 N to the left", "30 N to the right"], "D",
    "Force is a vector, so its direction counts. The two forces act in opposite directions, so they subtract: 50 N - 20 N = 30 N, in the direction of the larger force, to the right. Adding them to 70 N would treat force as a scalar.",
    "s1-q18.png"],
  ["Hooke's law states that F = kx, where F is the force in N and x is the extension in m. What is the unit of k in terms of base units?",
    ["kg s⁻²", "kg m s⁻²", "kg m² s⁻²", "kg m⁻¹ s⁻²"], "A",
    "k = F / x, so its unit is N / m = N m⁻¹. Writing the newton in base units, kg m s⁻² / m = kg s⁻²."],
  ["Which of the following statements are correct?\n\nI. Weight is a vector quantity\nII. Mass is a scalar quantity\nIII. Speed is a vector quantity\nIV. Energy is a scalar quantity",
    ["I and II only", "II and III only", "I, II and IV only", "I, II, III and IV"], "C",
    "Weight is a force, pulling downwards, so it is a vector (I). Mass and energy have magnitude only, so they are scalars (II, IV). Speed has no direction, so it is a scalar, not a vector - its vector partner is velocity. So statement III is wrong."],
];

// prettier-ignore
const GRAPHS = [
  ["A student investigates how the length, l, of a simple pendulum affects its period of oscillation, T.\n\nWhich variable should be plotted on the horizontal axis (x-axis) of the graph?",
    ["Period, T", "Mass of the pendulum bob", "Length, l", "Number of oscillations"], "C",
    "The manipulated variable, the one the student changes on purpose, goes on the x-axis, and the responding variable goes on the y-axis. Here the student changes the length, l, and measures the period, T, so l goes on the x-axis."],
  ["A student investigates how the length, l, of a simple pendulum affects its period of oscillation, T.\n\nWhich of the following correctly identifies the variables in this experiment?",
    [variables("Period", "Length", "Mass of bob"), variables("Length", "Period", "Mass of bob"),
     variables("Mass of bob", "Period", "Length"), variables("Length", "Mass of bob", "Period")], "B",
    "The length is changed on purpose, so it is the manipulated variable. The period changes as a result and is measured, so it is the responding variable. The mass of the bob is kept the same so it cannot affect the result, so it is a constant (fixed) variable."],
  ["Diagram 1 shows four graphs of y against x.\n\nWhich graph shows that y is directly proportional to x?",
    ["P", "Q", "R", "S"], "C",
    "y is directly proportional to x when the graph is a straight line that passes through the origin, as in R. P is a straight line, but it does not pass through the origin, so y only increases linearly with x. Q is a curve showing an inverse relationship, and S is a curve, so its gradient is not constant.",
    "s2-q03.png"],
  ["Diagram 2 shows a graph of P against 1/Q.\n\nWhat is the relationship between P and Q?",
    ["P is directly proportional to Q", "P is inversely proportional to Q",
     "P increases linearly with Q", "P decreases linearly with Q"], "B",
    "The graph of P against 1/Q is a straight line through the origin, so P is directly proportional to 1/Q. That means P is inversely proportional to Q: when Q doubles, P halves.",
    "s2-q04.png"],
  ["Diagram 3 shows a velocity-time graph of a car.\n\nWhat is the gradient of the graph?",
    ["2.0 m s⁻²", "2.8 m s⁻²", "0.5 m s⁻²", "10 m s⁻²"], "A",
    "Gradient = change in y / change in x = (14 - 4) m s⁻¹ / (5 - 0) s = 10 / 5 = 2.0 m s⁻². 2.8 comes from 14 / 5, which forgets that the line starts at 4 m s⁻¹, not at 0. 10 is only the change in velocity.",
    "s2-q05.png"],
  ["Diagram 4 shows a velocity-time graph of a car.\n\nWhich physical quantity is represented by the gradient of the graph?",
    ["Displacement", "Speed", "Distance", "Acceleration"], "D",
    "The gradient is change in velocity / time taken, which is the definition of acceleration. Its unit confirms it: m s⁻¹ / s = m s⁻². (The area under a velocity-time graph gives the displacement.)",
    "s2-q05.png"],
  ["Diagram 5 shows the velocity-time graph of a cyclist.\n\nWhat is the displacement of the cyclist in the first 10 s?",
    ["100 m", "60 m", "40 m", "80 m"], "D",
    "Displacement is the area under a velocity-time graph. From 0 to 4 s the area is a triangle: ½ × 4 × 10 = 20 m. From 4 s to 10 s it is a rectangle: 6 × 10 = 60 m. Total = 20 + 60 = 80 m. 100 m treats the whole area as a rectangle.",
    "s2-q07.png"],
  ["Diagram 6 shows a graph of the extension, x, of a spring against the force, F, acting on it.\n\nWhat is the extension of the spring when F = 5 N?",
    ["5 cm", "8 cm", "10 cm", "12 cm"], "C",
    "5 N lies inside the range of the data, so read it off the line (interpolation): draw a vertical line up from F = 5 N to the graph, then across to the x-axis. It meets 10 cm. The gradient is 16 / 8 = 2 cm per N, so 5 N gives 5 × 2 = 10 cm.",
    "s2-q08.png"],
  ["Diagram 7 shows a graph of the volume, V, of a fixed mass of gas at constant pressure against its temperature, θ. The straight line has been extended to meet the θ-axis.\n\nWhat is this method of reading the graph called?",
    ["Interpolation", "Extrapolation", "Calculating the gradient", "Finding the area under the graph"], "B",
    "Extending a graph beyond the range of the measured data to find a value is extrapolation. Here the line is extended past the lowest temperature measured until it meets the θ-axis (about -273 °C). Interpolation is reading a value within the range of the data.",
    "s2-q09.png"],
  ["Diagram 8 shows a graph of the length, L, of a spring against the mass, m, of the load hung on it.\n\nWhat is the length of the spring when no load is hung on it?",
    ["10 cm", "14 cm", "20 cm", "12 cm"], "D",
    "No load means m = 0, which is outside the data (100 g to 400 g), so extend the line back to the L-axis (extrapolation). The length rises 2 cm for every 100 g, so going back 100 g from 14 cm gives 12 cm. 14 cm is the length with a 100 g load, not with no load.",
    "s2-q10.png"],
  ["Diagram 9 shows a graph of T² against l for a simple pendulum. The period, T, and the length, l, are related by\n\nT² = (4π² / g) l\n\nwhere g is the gravitational acceleration. What is the value of g?",
    ["4.0 m s⁻²", "0.25 m s⁻²", "39.5 m s⁻²", "9.9 m s⁻²"], "D",
    "Compare T² = (4π²/g) l with y = mx: the gradient m = 4π²/g. From the graph, gradient = 4.0 s² / 1.0 m = 4.0 s² m⁻¹. So g = 4π² / 4.0 = π² = 9.87 ≈ 9.9 m s⁻². 4.0 is the gradient itself, and 39.5 is 4π², which forgets to divide by the gradient.",
    "s2-q11.png"],
  ["Diagram 10 shows a graph of the current, I, against the potential difference, V, for a resistor. The resistance R = V / I.\n\nWhat is the resistance of the resistor?",
    ["0.5 Ω", "2.0 Ω", "3.0 Ω", "6.0 Ω"], "B",
    "The gradient of this graph is I / V = 3.0 A / 6.0 V = 0.5 A V⁻¹. Resistance is V / I, the inverse of the gradient: R = 1 / 0.5 = 2.0 Ω. Check with one point: 6.0 V / 3.0 A = 2.0 Ω. 0.5 Ω is the gradient, not the resistance.",
    "s2-q12.png"],
  ["Diagram 11 shows a graph of y against x.\n\nWhich statement describes the relationship between y and x?",
    ["y is inversely proportional to x", "y is directly proportional to x",
     "y decreases linearly with x", "y increases linearly with x"], "C",
    "The graph is a straight line with a negative gradient, so y decreases by the same amount for every equal step in x: y decreases linearly with x. It is not inverse proportion, which would be a curve that never touches the axes.",
    "s2-q13.png"],
  ["Which of the following are correct when drawing a graph from experimental data?\n\nI. The axes are labelled with the physical quantity and its unit\nII. The scale on each axis is uniform\nIII. The graph covers at least 50% of the graph paper\nIV. Every plotted point must lie on the line",
    ["I and II only", "I and IV only", "II, III and IV only", "I, II and III only"], "D",
    "A good graph has both axes labelled with the quantity and its unit (I), uniform, easy-to-read scales (II), and is big enough to cover at least half the graph paper (III). Statement IV is wrong: because of experimental error, a line of best fit usually does not pass through every point."],
  ["Diagram 12 shows the same set of points plotted on four graphs, P, Q, R and S, each with a line drawn through them.\n\nIn which graph is the line of best fit drawn correctly?",
    ["P", "Q", "R", "S"], "C",
    "A line of best fit is one smooth straight line that passes through as many points as possible, with the other points spread evenly on both sides, as in R. P joins point to point, Q lies above almost every point, and S follows only the first two points.",
    "s2-q15.png"],
  ["Diagram 13 shows the distance-time graphs of two cyclists, X and Y.\n\nWhich statement is correct?",
    ["X moves faster than Y because the gradient of graph X is greater",
     "Y moves faster than X because graph Y is longer",
     "X and Y move at the same speed because both graphs start at the origin",
     "Y moves faster than X because the gradient of graph Y is smaller"], "A",
    "The gradient of a distance-time graph is the speed. X: 240 m / 40 s = 6 m s⁻¹. Y: 150 m / 50 s = 3 m s⁻¹. So X is faster because its graph is steeper. How long a line is drawn says nothing about speed.",
    "s2-q16.png"],
  ["Diagram 14 shows a graph of the mass, m, against the volume, V, of pieces of a metal.\n\nWhat does the gradient of the graph represent, and what is its value?",
    [gradient("Density", "2.7 g cm⁻³"), gradient("Density", "0.37 g cm⁻³"), gradient("Weight", "54 g"), gradient("Volume", "2.7 cm³")], "A",
    "Gradient = change in mass / change in volume = 54 g / 20 cm³ = 2.7 g cm⁻³, and mass / volume is density. 0.37 comes from 20 / 54, which divides the wrong way round.",
    "s2-q17.png"],
  ["A student notices that a longer simple pendulum takes a longer time to complete one oscillation.\n\nWhich of the following is a suitable hypothesis for an experiment?",
    ["The longer the length of the pendulum, the longer its period of oscillation",
     "A pendulum oscillates because of gravity",
     "A heavier pendulum bob is better",
     "The period of every pendulum is 2 s"], "A",
    "A hypothesis is a statement that can be tested, linking the manipulated variable (length) to the responding variable (period). Only the first option does this. The others either do not relate two variables or cannot be tested by changing one variable and measuring another."],
  ["Diagram 15 shows a graph of y against x.\n\nWhich equation represents the graph?",
    ["y = 2x", "y = 2x + 2", "y = 2.5x", "y = 0.5x + 2"], "B",
    "A straight line has the equation y = mx + c. The line meets the y-axis at 2, so c = 2. The gradient m = (10 - 2) / (4 - 0) = 8 / 4 = 2. So y = 2x + 2. y = 2.5x comes from 10 / 4, which ignores the y-intercept.",
    "s2-q19.png"],
  ["Diagram 16 shows a graph of the force, F, against the extension, x, of a spring. The area under the graph is the elastic potential energy stored in the spring.\n\nWhat is the elastic potential energy stored when the extension is 5 cm?",
    ["0.25 J", "0.50 J", "25 J", "50 J"], "A",
    "Area of the triangle = ½ × base × height. Change the extension to metres first: 5 cm = 0.05 m. Energy = ½ × 0.05 m × 10 N = 0.25 J. Using 5 cm without converting gives 25, which is 100 times too big. 0.50 J forgets the ½.",
    "s2-q20.png"],
];

const SETS = [
  {
    title: "Physics Form 4 — Chapter 1: Measurement, Subtopic 1.1: Physical Quantities",
    description:
      "20 objective questions on physical quantities: base and derived quantities, SI units, prefixes and " +
      "standard form, unit conversion, and scalar and vector quantities.",
    questions: PHYSICAL_QUANTITIES,
  },
  {
    title: "Physics Form 4 — Chapter 1: Measurement, Subtopic 1.2: Scientific Investigation (Graphs)",
    description:
      "20 objective questions on graphs in a scientific investigation: variables and axes, types of " +
      "relationship, gradient, interpolation, extrapolation, area under a graph and the line of best fit.",
    questions: GRAPHS,
  },
];

// ---- checks before anything is written --------------------------------------
for (const set of SETS) {
  if (set.questions.length !== 20) throw new Error(`${set.title}: expected 20 questions, have ${set.questions.length}.`);
  const tally = { A: 0, B: 0, C: 0, D: 0 };
  for (const [i, [body, options, answer, explanation, image]] of set.questions.entries()) {
    if (!body || options.length !== 4) throw new Error(`${set.title} Q${i + 1} needs a body and four options.`);
    if (new Set(options).size !== 4) throw new Error(`${set.title} Q${i + 1} has two options the same.`);
    if (answer.length !== 1 || !"ABCD".includes(answer)) throw new Error(`${set.title} Q${i + 1} answer ${answer} is not A-D.`);
    if (!explanation) throw new Error(`${set.title} Q${i + 1} has no explanation.`);
    if (image && !fs.existsSync(path.join(DIAGRAM_DIR, image))) throw new Error(`${set.title} Q${i + 1}: ${image} is not drawn yet.`);
    if (Boolean(image) !== /^Diagram \d+ /.test(body)) throw new Error(`${set.title} Q${i + 1}: diagram and "Diagram n" text disagree.`);
    tally[answer]++;
  }
  console.log(set.title);
  console.log(`  ${set.questions.length} questions, ${set.questions.filter((q) => q[4]).length} with a diagram`);
  console.log(`  answer spread: ${Object.entries(tally).map(([k, v]) => `${k} ${v}`).join(", ")}`);
}

if (DRY_RUN) {
  for (const set of SETS) {
    console.log(`\n==== ${set.title}`);
    for (const [i, [body, options, answer, explanation, image]] of set.questions.entries()) {
      console.log(`\nQ${i + 1}\n${body}${image ? `\n[diagram: ${image}]` : ""}`);
      console.log(`${options.map((t, j) => `  ${"ABCD"[j]}. ${t}`).join("\n")}\nanswer: ${answer}\nwhy: ${explanation}`);
    }
  }
  process.exit(0);
}

// ---- import ---------------------------------------------------------------
if (!process.env.BLOB_READ_WRITE_TOKEN) throw new Error("BLOB_READ_WRITE_TOKEN is not set, so the diagrams cannot be uploaded.");

const db = createClient({
  url: process.env.TURSO_DATABASE_URL.replace(/^libsql:\/\//, "https://"),
  authToken: process.env.TURSO_AUTH_TOKEN,
});
const id = () => crypto.randomUUID();
// Prisma's own text form for DateTime columns.
const iso = (ms) => new Date(ms).toISOString().replace("Z", "+00:00");

for (const set of SETS) {
  const dup = await db.execute({ sql: "SELECT id FROM QuestionSet WHERE title = ?", args: [set.title] });
  if (dup.rows.length) throw new Error(`A set called "${set.title}" already exists - not importing twice.`);
}

const admin = await db.execute("SELECT id FROM User WHERE role = 'ADMIN' ORDER BY createdAt LIMIT 1");
const createdById = admin.rows[0].id;

// Upload each diagram once, under questions/ like the admin form's uploads.
const urls = new Map();
for (const set of SETS) {
  for (const q of set.questions) {
    const image = q[4];
    if (!image || urls.has(image)) continue;
    const blob = await put(`questions/${crypto.randomUUID()}.png`, fs.readFileSync(path.join(DIAGRAM_DIR, image)), {
      access: "public",
      contentType: "image/png",
    });
    urls.set(image, blob.url);
    console.log(`uploaded ${image} -> ${blob.url}`);
  }
}

const writes = [];
const setIds = [];
let clock = Date.now();
for (const set of SETS) {
  const setId = id();
  setIds.push(setId);
  // 1.1 a moment before 1.2, so they list in subtopic order.
  const base = clock;
  clock += 1000;
  writes.push(
    {
      sql: `INSERT INTO QuestionSet (id, title, description, subject, isActive, isReleased, createdAt, updatedAt, createdById, bilingual)
            VALUES (?, ?, ?, ?, 1, 0, ?, ?, ?, 0)`,
      args: [setId, set.title, set.description, SUBJECT, iso(base), iso(base), createdById],
    },
    {
      sql: `INSERT INTO QuestionSetGrade (id, questionSetId, grade, createdAt) VALUES (?, ?, ?, ?)`,
      args: [id(), setId, GRADE, iso(base)],
    }
  );
  for (const [i, [body, options, answer, explanation, image]] of set.questions.entries()) {
    const qid = id();
    // One millisecond apart: students see questions in createdAt order.
    const at = iso(base + 1 + i);
    writes.push({
      sql: `INSERT INTO Question (id, body, explanation, diagramUrl, type, points, isActive, createdAt, updatedAt, questionSetId, createdById)
            VALUES (?, ?, ?, ?, 'MULTIPLE_CHOICE', ?, 1, ?, ?, ?, ?)`,
      args: [qid, body, explanation, image ? urls.get(image) : null, POINTS, at, at, setId, createdById],
    });
    for (const [j, text] of options.entries()) {
      writes.push({
        sql: `INSERT INTO Choice (id, text, isCorrect, "order", questionId) VALUES (?, ?, ?, ?, ?)`,
        args: [id(), text, "ABCD"[j] === answer ? 1 : 0, j, qid],
      });
    }
  }
}

// All or nothing, so a failure part-way cannot leave half a set.
try {
  await db.batch(writes, "write");
} catch (e) {
  // Nothing points at the uploads, so take them down again.
  await Promise.all([...urls.values()].map((u) => del(u).catch(() => {})));
  throw e;
}
for (const [k, set] of SETS.entries()) console.log(`imported ${setIds[k]}: ${set.title}`);
