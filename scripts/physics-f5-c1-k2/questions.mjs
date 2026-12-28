// Form 5 Physics Chapter 1 (Force and Motion II), Paper 2: the 13 questions of
// Mr Tan's "F5C1 Force and Motion II - K2 Trial Questions", from the 2026
// state trials, with the marking scheme from his "... - Answers" file.
//
// photo: true marks a part answered by working on paper - a calculation, or a
// derivation with a graph - which the student photographs. The rest is typed.
//
// Changed from the file, where its own text could not be used as it stands:
//  - Kuala Lumpur Q5(d)(i) garbles its numbers. The marking scheme says the
//    weight is increased to 30 N, so the question asks that.
//  - Melaka Q8(c) is three questions of 2 marks each, so it is three parts.
//  - Table 3 of Kelantan Q10 is written out in the file; here it is a table.
//  - Kedah Q8's Diagram 8.1 (a car) is not in the file, so it is not mentioned.
//
// make-migration.mjs turns this into the migration that adds the sets.

const PHOTO = true;
const q = (label, marks, body, scheme, extra = {}) => ({ label, marks, body, scheme, ...extra });
const calc = (label, marks, body, scheme, extra = {}) => q(label, marks, body, scheme, { photo: PHOTO, ...extra });

const TITLE = "Physics Form 5 — Chapter 1: Force and Motion II";

export const SETS = [
  {
    key: "a1",
    title: `${TITLE}, Paper 2 Trial Set 1 (Section A)`,
    paper: "P2A",
    description:
      "5 structured questions from the 2026 state trials (Kedah, Kuala Lumpur, Melaka) on momentum, " +
      "impulsive force, forces in equilibrium and elasticity. Calculations are answered with a photo of the working.",
    questions: [
      {
        source: "Kedah, Question 8",
        intro: "A car with a mass of 1500 kg is moving at a speed of 30 m s⁻¹.",
        parts: [
          q("(a)(i)", 1, "What is the meaning of momentum?", "Momentum is the product of mass and velocity // p = mv"),
          calc("(a)(ii)", 2, "Calculate the momentum of the car.", "m = 1500 kg, v = 30 m s⁻¹\np = mv\np = 1500 × 30\np = 45 000 kg m s⁻¹"),
          q(
            "(b)(i)",
            2,
            "Diagram 8.2 shows a chef using a meat tenderiser to soften the meat before cooking.\n\nSuggest a suitable modification to the mass of the meat tenderiser to soften the meat more effectively. Give your reason.",
            "Mass: larger / heavier meat tenderiser\nReason: larger momentum // larger (impulsive) force on the meat",
            { picture: "kedah-8-2.png" }
          ),
          q(
            "(b)(ii)",
            2,
            "Suggest a suitable modification to the surface of the meat tenderiser to soften the meat more effectively. Give your reason.",
            "Surface: textured / serrated (spiked) surface\nReason: smaller area of contact → higher pressure on the meat",
            { picture: "kedah-8-2.png" }
          ),
          q(
            "(b)(iii)",
            2,
            "Suggest a suitable modification to the material of the cutting board to soften the meat more effectively. Give your reason.",
            "Material: hard, strong material (e.g. thick hardwood / bamboo)\nReason: strong, durable, does not break // hard surface → short impact time → larger force on the meat",
            { picture: "kedah-8-2.png" }
          ),
        ],
      },
      {
        source: "Kuala Lumpur, Question 5",
        intro:
          "Diagram 5.1 and Diagram 5.2 show picture frames hung on a wall with identical strings at different angles. Each string can withstand a maximum force of 22 N.",
        picture: "kl-5.png",
        parts: [
          q("(a)", 1, "State the meaning of forces in equilibrium.", "The forces acting on an object produce a resultant (net) force of zero."),
          q(
            "(b)(i)",
            1,
            "Compare the angle between the string and the picture frame in Diagram 5.1 and Diagram 5.2.",
            "The angle between the string and the frame in Diagram 5.1 (40°) is smaller than in Diagram 5.2 (60°)."
          ),
          q(
            "(b)(ii)",
            1,
            "Compare the weight of the picture frame in Diagram 5.1 and Diagram 5.2.",
            "The weight of the frame in Diagram 5.1 (26.5 N) is greater than in Diagram 5.2 (23.7 N)."
          ),
          q(
            "(b)(iii)",
            1,
            "Compare the tension of the string in Diagram 5.1 and Diagram 5.2.",
            "The tension in the string in Diagram 5.1 (20.6 N) is greater than in Diagram 5.2 (13.66 N)."
          ),
          q(
            "(c)(i)",
            1,
            "Relate the angle between the string and the picture frame, θ, to the tension in the string, T.",
            "As the angle θ between the string and the frame increases, the tension T in the string decreases."
          ),
          q(
            "(c)(ii)",
            1,
            "Relate the weight of the picture frame to the tension in the string.",
            "As the weight of the picture frame increases, the tension in the string increases."
          ),
          calc(
            "(d)(i)",
            2,
            "The weight of the picture frame in Diagram 5.1 is increased to 30 N. Calculate the new tension, T, in the string using the resolution of forces, the sine rule or the cosine rule.",
            "2T sin 40° = W = 30\nT = 30 ÷ (2 × sin 40°) // sine rule: 30/sin 80° = T/sin 50°\nT = 23.34 N"
          ),
          q(
            "(d)(ii)",
            1,
            "Predict what would happen to the string in (d)(i), based on the maximum force the string can withstand (22 N).",
            "The string breaks / snaps, because the new tension (23.34 N) is greater than the maximum tension of 22 N."
          ),
        ],
      },
      {
        source: "Kuala Lumpur, Question 8",
        intro:
          "Diagram 8.1 shows a rocket with its booster rocket, rocket's body and nozzle. The rocket, of mass 78 000 kg, is launched with a velocity of 4600 m s⁻¹.",
        picture: "kl-8.png",
        parts: [
          q("(a)", 1, "What is the meaning of momentum?", "Momentum is the product of mass and velocity."),
          calc(
            "(b)(i)",
            1,
            "Calculate the momentum of the rocket.",
            "p = mv = 78 000 × 4600\np = 3.588 × 10⁸ kg m s⁻¹ (358 800 000 kg m s⁻¹)"
          ),
          q(
            "(b)(ii)",
            1,
            "As the rocket burns fuel, its mass decreases while the thrust force remains constant. State what happens to the acceleration of the rocket.",
            "The acceleration increases (a = F/m: F constant, m decreases)."
          ),
          q(
            "(c)(i)",
            2,
            "Suggest and explain a modification to the number of booster rockets to increase the launching velocity of the rocket.",
            "More booster rockets.\nReason: larger thrust force // larger momentum of exhaust gas → higher launching velocity"
          ),
          q(
            "(c)(ii)",
            2,
            "Suggest and explain a modification to the density of the rocket to increase its launching velocity.",
            "Low density (material).\nReason: smaller mass / lighter → larger acceleration"
          ),
          q(
            "(c)(iii)",
            2,
            "Suggest and explain a modification to the shape of the rocket to increase its launching velocity.",
            "Aerodynamic / streamlined shape.\nReason: reduces air resistance → larger net force"
          ),
        ],
      },
      {
        source: "Melaka, Question 4",
        intro:
          "Diagram 4 shows a spring mattress used at home. When a person sits on the mattress, the spring is compressed by x = 10 cm when a force of 550 N is applied.",
        picture: "melaka-4.png",
        parts: [
          q(
            "(a)",
            1,
            "What is meant by elasticity?",
            "Elasticity is the ability of a material to return to its original shape and size after the force is removed."
          ),
          q(
            "(b)",
            2,
            "State two properties of a spring that are suitable for use in making a mattress.",
            "1. Low spring constant (soft spring) → comfortable\n2. Highly elastic → returns to its original shape (strong, does not lose its elasticity)"
          ),
          q(
            "(c)",
            2,
            "Based on the kinetic theory, why does a spring mattress return to its original shape after the load is removed?",
            "When compressed, the particles are pushed closer together and the repulsive forces between them increase.\nWhen the load is removed, these repulsive (restoring) forces push the particles back to their original positions."
          ),
          calc(
            "(d)",
            3,
            "Calculate the spring constant of the mattress in SI unit.",
            "F = 550 N, x = 10 cm = 0.10 m\nF = kx → k = F / x = 550 / 0.10\nk = 5500 N m⁻¹"
          ),
          q("(e)", 1, "State the physics law related to the calculation in (d).", "Hooke's law"),
        ],
      },
      {
        source: "Melaka, Question 8",
        intro:
          'Diagram 8 shows the sole design of a pair of sports shoes under the "Super Shoes" category used by professional marathon runners. The sole uses a specially composed foam layer combined with an elastic carbon plate inside to reduce the risk of chronic injury or wear and tear on the runner\'s knee joints.',
        picture: "melaka-8.png",
        parts: [
          q("(a)", 1, "Name the force involved.", "Impulsive force"),
          calc(
            "(b)",
            2,
            "A marathon runner with a mass of 60 kg lands their foot on the road with a vertical velocity of 3 m s⁻¹ before coming to a brief stop. The sole of the sports shoe compresses and takes 0.09 s to stop the vertical momentum of the runner's foot.\n\nCalculate the impulsive force acting on the runner's foot.",
            "m = 60 kg, u = 3 m s⁻¹, v = 0, t = 0.09 s\nF = (mv − mu) / t = [60(0) − 60(3)] / 0.09\nF = −2000 N (2000 N, acting upward on the foot)"
          ),
          q(
            "(c)(i)",
            2,
            'Your school athletics team wants to order new long-distance running shoes for the Melaka State Schools Cross Country Championship (MSSNM). State the modifications needed so that ordinary running shoes can function as "Super Shoes".\n\nMaterial properties of the midsole foam layer, with your reason.',
            "Modification: soft, light and highly elastic (high energy return)\nReason: increases the time of impact → reduces the impulsive force on the knees // returns more energy to the runner (better efficiency)"
          ),
          q(
            "(c)(ii)",
            2,
            "Thickness of the midsole foam layer, with your reason.",
            "Modification: thicker\nReason: longer time of impact → smaller impulsive force // absorbs more impact"
          ),
          q(
            "(c)(iii)",
            2,
            "Density of the shoe, with your reason.",
            "Modification: low\nReason: lighter shoe, less energy needed to lift the foot → better running efficiency"
          ),
        ],
      },
    ],
  },
  {
    key: "a2",
    title: `${TITLE}, Paper 2 Trial Set 2 (Section A)`,
    paper: "P2A",
    description:
      "5 structured questions from the 2026 state trials (Negeri Sembilan, Perak, Perlis, Selangor) on elasticity, " +
      "impulsive force and resolution of forces. Calculations are answered with a photo of the working.",
    questions: [
      {
        source: "Negeri Sembilan, Question 6",
        intro: "Diagram 6.1 shows a motocross without a rider. Diagram 6.2 shows the same motocross when ridden by a rider.",
        picture: "nsembilan-6.png",
        parts: [
          q(
            "(a)",
            1,
            "State the meaning of extension of the spring.",
            "The increase in length of a spring when a stretching force is applied // extended length − original length"
          ),
          q(
            "(b)(i)",
            1,
            "Observe Diagram 6.1 and Diagram 6.2. Compare the weight of the load.",
            "Weight of the load in Diagram 6.2 is greater than in Diagram 6.1 // 6.2 > 6.1"
          ),
          q(
            "(b)(ii)",
            1,
            "Observe Diagram 6.1 and Diagram 6.2. Compare the compression of the spring.",
            "Compression of the spring in Diagram 6.2 is greater than in Diagram 6.1 // 6.2 > 6.1"
          ),
          q(
            "(b)(iii)",
            1,
            "Observe Diagram 6.1 and Diagram 6.2. Compare the spring constant.",
            "Spring constant in Diagram 6.2 is the same as in Diagram 6.1 // 6.2 = 6.1"
          ),
          q(
            "(c)",
            1,
            "Relate the weight of the load and the compression distance.",
            "The greater the weight of the load, the greater the compression distance of the spring."
          ),
          q(
            "(d)",
            1,
            "Relate the weight of the load and the spring constant.",
            "As the weight of the load increases, the spring constant is unchanged // weight does not affect k"
          ),
          calc(
            "(e)",
            3,
            "Diagram 6.3 shows the condition of a 'spring rider' before and after being ridden by a boy. (Spring constant, k = 3000 N m⁻¹)\n\nCalculate the weight of the boy.",
            "x = 30 cm − 25 cm = 5 cm = 0.05 m\nW = F = kx\nW = 3000 × 0.05\nW = 150 N",
            { picture: "nsembilan-6-3.png" }
          ),
        ],
      },
      {
        source: "Perak, Question 6",
        intro:
          "Diagram 6.1 and Diagram 6.2 show a comparison of two similar motorcycle springs. Both springs are elastic and are mounted on a motorcycle. The spring in Diagram 6.1 supports a load of 70 kg while the spring in Diagram 6.2 supports a load of 140 kg.",
        picture: "perak-6.png",
        parts: [
          q(
            "(a)",
            1,
            "State the meaning of elasticity.",
            "The property of a material that enables it to return to its original shape and size after the applied force is removed."
          ),
          q(
            "(b)(i)",
            1,
            "Based on Diagram 6.1 and Diagram 6.2, compare the force applied to the spring.",
            "The force applied to the spring in Diagram 6.1 is smaller than in Diagram 6.2 // 6.1 < 6.2"
          ),
          q(
            "(b)(ii)",
            1,
            "Based on Diagram 6.1 and Diagram 6.2, compare the compression distance of the spring.",
            "The compression distance of the spring in Diagram 6.1 is shorter than in Diagram 6.2 // 6.1 < 6.2"
          ),
          q(
            "(b)(iii)",
            1,
            "Based on Diagram 6.1 and Diagram 6.2, compare the spring constant.",
            "The spring constant in Diagram 6.1 is the same as in Diagram 6.2 // 6.1 = 6.2"
          ),
          q(
            "(c)(i)",
            1,
            "Based on your answers in (b), state the relationship between the force applied to the spring and the compression distance of the spring.",
            "The greater the force applied to the spring, the greater the compression distance of the spring."
          ),
          q(
            "(c)(ii)",
            1,
            "Based on your answers in (b), state the relationship between the compression distance of the spring and the elastic potential energy.",
            "The greater the compression distance of the spring, the higher the elastic potential energy."
          ),
          q("(d)", 1, "State the physics law involved in the situations in Diagram 6.1 and Diagram 6.2.", "Hooke's law"),
          q(
            "(e)(i)",
            1,
            "With reference to Diagram 6.2, what will happen to the compression distance of the spring if a larger thickness of spring wire is used?",
            "Decreases"
          ),
          q("(e)(ii)", 1, "State one reason for your answer in (e)(i).", "The spring constant increases (spring becomes stiffer)."),
        ],
      },
      {
        source: "Perlis, Question 3",
        intro: "Diagram 3.1 shows a spring fixed to a wall and placed on a smooth surface (x = 15 cm).",
        picture: "perlis-3-1.jpg",
        parts: [
          q(
            "(a)",
            1,
            "State the meaning of elasticity.",
            "The ability of a material to return to its original shape and size after the applied force is removed."
          ),
          q(
            "(b)",
            1,
            "State one factor that affects elasticity.",
            "Length // diameter of spring // thickness of wire // type of material (any one)"
          ),
          calc(
            "(c)(i)",
            2,
            "Diagram 3.2 shows the same spring when it is compressed by a stone block of mass 2 kg with a force of 150 N. Given the spring constant is 10 N cm⁻¹.\n\nBased on Diagram 3.2, calculate the length of the spring, x.",
            "F = kx → 150 = 10x\nx = 150 ÷ 10\nx = 15 cm",
            { picture: "perlis-3-2.jpg" }
          ),
          q("(c)(ii)", 1, "State the type of force applied in Diagram 3.2.", "Pushing force // compression force", {
            picture: "perlis-3-2.jpg",
          }),
          q("(d)", 1, "Name the physics law involved.", "Hooke's law"),
        ],
      },
      {
        source: "Perlis, Question 8",
        intro:
          "Diagram 8.1 shows a glass bottle filled with chemical substance, placed in an air bubble bag, falling from a height. The bottle did not break.",
        picture: "perlis-8-1.png",
        parts: [
          q(
            "(a)",
            1,
            "State the meaning of impulsive force.",
            "Rate of change of momentum (force acting in a very short time)"
          ),
          q(
            "(b)",
            2,
            "Using appropriate physics concepts, explain how the inflatable air plastic functions to protect the glass bottle from breaking.",
            "M1: The air is compressed, so the time of impact increases (bottle takes longer to stop)\nM2: Hence the impulsive force on the bottle is smaller (F = Δp / t)"
          ),
          q(
            "(c)(i)",
            2,
            "Diagram 8.2 shows a protective air tube bag used to protect electronic components. Suggest a modification so that it can protect more sensitive and expensive electronic equipment when dropped from a height.\n\nStructure of the air tube layers, with your reason.",
            "Multi-layered // double layer // more layers of air tubes\nReason: lengthens the time of impact → smaller impulsive force // smaller shock",
            { picture: "perlis-8-2.png" }
          ),
          q(
            "(c)(ii)",
            2,
            "Number of air tube spaces (multi-layered air columns), with your reason.",
            "Many / more air tube spaces (air columns)\nReason: absorb more shock → reduces the impulsive force exerted",
            { picture: "perlis-8-2.png" }
          ),
          q(
            "(c)(iii)",
            2,
            "Additional safety characteristic, with your reason.",
            "Lined with a sponge sheet // synthetic rubber at the bottom\nReason: absorbs shock → reduces the impulsive force exerted",
            { picture: "perlis-8-2.png" }
          ),
        ],
      },
      {
        source: "Selangor, Question 6",
        intro:
          "Diagram 6.1 and Diagram 6.2 show a man pushing two identical boxes, using a trolley, up two pieces of wooden track of different lengths and different angles of inclination (θ₁, θ₂) into the back of a truck. Both boxes move with uniform velocity throughout the wooden track. Force FR is the force that opposes the motion of the trolley along the wooden track.",
        picture: "selangor-6.jpg",
        parts: [
          q("(a)", 1, "State the force FR.", "Frictional force // friction"),
          q(
            "(b)(i)",
            1,
            "Observe Diagram 6.1 and Diagram 6.2. Compare the length of the wooden track.",
            "Length of wooden track in Diagram 6.1 < Diagram 6.2"
          ),
          q(
            "(b)(ii)",
            1,
            "Compare the angle of inclination of the wooden track, θ.",
            "Angle of inclination, θ, in Diagram 6.1 > Diagram 6.2 (θ₁ > θ₂)"
          ),
          q("(b)(iii)", 1, "Compare the force exerted by the man.", "Force exerted by the man in Diagram 6.1 > Diagram 6.2"),
          q(
            "(c)(i)",
            1,
            "Based on your answers in (b)(i), (b)(ii) and (b)(iii), relate the length of the wooden track and the angle of inclination of the wooden track, θ.",
            "The longer the wooden track, the smaller the angle of inclination, θ."
          ),
          q(
            "(c)(ii)",
            1,
            "Relate the length of the wooden track and the force exerted by the man.",
            "The longer the wooden track, the smaller the force exerted by the man."
          ),
          calc(
            "(d)(i)",
            2,
            "Given: total weight of box and trolley = 400 N, force FR = 50 N, θ₁ = 30°.\n\nCalculate the force exerted by the man in Diagram 6.1.",
            "Uniform velocity → net force = 0: F − 50 − 400 sin 30° = 0\nF = 50 + 400 sin 30° = 50 + 200\nF = 250 N"
          ),
          q(
            "(d)(ii)",
            1,
            "What changes occur to the force in (d)(i) if the box is able to move with uniform acceleration?",
            "Increases (F − 250 N = ma > 0)"
          ),
        ],
      },
    ],
  },
  {
    key: "b1",
    title: `${TITLE}, Paper 2 Trial Set 3 (Section B)`,
    paper: "P2B",
    description:
      "1 essay question from the 2026 Kelantan trial on impulse and follow through, 20 marks. " +
      "Calculations are answered with a photo of the working.",
    questions: [
      {
        source: "Kelantan, Question 10",
        intro:
          "Diagram 10.1 shows a badminton player continuing to swing his racket after the shuttlecock is hit, an action called 'follow through' which can increase the impulse action on the shuttlecock.",
        picture: "kelantan-10-1.png",
        parts: [
          q(
            "(a)",
            1,
            "State the meaning of impulse.",
            "Impulse is the change of momentum // Impulse = force × time of action (Ft = mv − mu)"
          ),
          q(
            "(b)",
            4,
            "Explain how 'follow through' can increase the impulse action on the shuttlecock.",
            "M1: Follow through continues the forward motion of the racket, so the time of action/impact increases.\nM2: Impulse = Ft; with the same force, a longer time of action gives a larger impulse.\nM3: Impulse = change of momentum (Ft = mv − mu), so the change of momentum increases.\nM4: The shuttlecock leaves the racket with a higher velocity."
          ),
          calc(
            "(c)(i)",
            1,
            "A shuttlecock with a mass of 50 g is moving at a velocity of 45 m s⁻¹. A player hits the shuttlecock and it moves in the opposite direction with a velocity of 15 m s⁻¹. The time of impact is 1.5 s.\n\nCalculate the mass of the shuttlecock in SI units.",
            "m = 50 g = 50 ÷ 1000\nm = 0.05 kg"
          ),
          calc(
            "(c)(ii)",
            2,
            "A shuttlecock with a mass of 50 g is moving at a velocity of 45 m s⁻¹. A player hits the shuttlecock and it moves in the opposite direction with a velocity of 15 m s⁻¹. The time of impact is 1.5 s.\n\nCalculate the impulse action on the shuttlecock.",
            "u = 45 m s⁻¹, v = −15 m s⁻¹\nImpulse = mv − mu = 0.05(−15) − 0.05(45) = 0.05(−15 − 45)\nImpulse = −3.0 N s (3.0 N s, opposite to the original direction)"
          ),
          calc(
            "(c)(iii)",
            2,
            "A shuttlecock with a mass of 50 g is moving at a velocity of 45 m s⁻¹. A player hits the shuttlecock and it moves in the opposite direction with a velocity of 15 m s⁻¹. The time of impact is 1.5 s.\n\nCalculate the impulsive force action on the shuttlecock.",
            "F = (mv − mu) / t = 0.05(−15 − 45) / 1.5 = −3.0 / 1.5\nF = −2.0 N (2.0 N, opposite to the original direction)"
          ),
          q(
            "(d)",
            10,
            "Diagram 10.2 shows a badminton racket used in a competition. Table 3 shows the characteristics of badminton rackets K, L, M and N.\n\nRacket | Racket material | Mass (kg) | Rope tension | Handle wrap\nK | Carbon graphite | 0.085 | Low | Plastic\nL | Metal | 0.120 | High | Plastic\nM | Carbon graphite | 0.085 | High | Cloth\nN | Metal | 0.120 | Low | Cloth\n\nYou are required to study the characteristics of badminton rackets that are suitable for use in competitions with better durability. Explain the suitability of each characteristic and determine the most suitable badminton racket, giving reasons.",
            "Racket material: carbon graphite — strong, light, withstands high force/pressure (durable)\nMass of racket: small, 0.085 kg — small inertia, easier and faster to swing\nRope (string) tension: high — shorter time of impact → larger impulsive force, shuttlecock moves faster\nHandle wrap: cloth — absorbs sweat, better grip, does not slip // longer time of impact → smaller impulsive force on the hand\nChoose racket M because it is made of carbon graphite, has a small mass (0.085 kg), high rope tension and a cloth handle wrap.",
            { picture: "kelantan-10-2.png" }
          ),
        ],
      },
    ],
  },
  {
    key: "c1",
    title: `${TITLE}, Paper 2 Trial Set 4 (Section C)`,
    paper: "P2C",
    description:
      "2 essay questions from the 2026 state trials (Kedah, Pahang) on elasticity and Newton's Second Law, 20 marks each. " +
      "The derivation and graph are answered with a photo of the working.",
    questions: [
      {
        source: "Kedah, Question 11",
        intro: "Diagram 11.1 shows a slingshot with its bands being pulled.",
        picture: "kedah-11-1.png",
        parts: [
          q(
            "(a)",
            1,
            "State the meaning of elasticity.",
            "Elasticity is the property of a material that enables it to return to its original shape and size after the applied force is removed."
          ),
          q(
            "(b)",
            4,
            "Explain how the stone in the pouch is accelerated forward.",
            "M1: The bands are stretched when a force is applied (pulled back).\nM2: Elastic potential energy is stored in the stretched rubber bands.\nM3: When released, the bands return to their original length, pushing the stone forward.\nM4: Elastic potential energy is converted into kinetic energy of the stone (½Fx = ½mv²)."
          ),
          q(
            "(c)(i)",
            3,
            "Diagram 11.2 and Diagram 11.3 show two identical slingshots. The identical object in the pouch on Diagram 11.3 is released farther than that of the slingshot on Diagram 11.2.\n\nBased on Diagram 11.2 and Diagram 11.3, compare the elasticity of the slingshot bands, the extension of the slingshot bands, and the force applied to the slingshot bands.",
            "Elasticity of the bands in Diagram 11.3 = Diagram 11.2 (identical bands).\nExtension of the bands in Diagram 11.3 > Diagram 11.2.\nForce applied to the bands in Diagram 11.3 > Diagram 11.2.",
            { picture: "kedah-11-2-3.png" }
          ),
          q(
            "(c)(ii)",
            2,
            "State the relationship between the force applied to the slingshot band and the extension of the slingshot band, and between the extension of the slingshot band and the energy stored in the slingshot band.",
            "The greater the force applied, the greater the extension of the slingshot band.\nThe greater the extension, the greater the (elastic potential) energy stored in the band.",
            { picture: "kedah-11-2-3.png" }
          ),
          q(
            "(d)",
            10,
            "Diagram 11.4 shows an angler using an arrow to catch fish in a river. You are required to suggest modifications to increase the efficiency of this fishing equipment so that the angler can catch fish that are agile and located far from the angler's position.\n\nUsing appropriate physics concepts, state and explain your suggestions based on the following aspects: arrow; slingshot's bands; fishing line; reel.",
            "Arrow: low-density material (e.g. carbon fibre / aluminium) — low mass → high acceleration, high speed\nArrow: streamlined / aerodynamic shape — reduces air (and water) resistance, travels faster and further\nSlingshot's bands: high force constant (stiffer) — stores more elastic potential energy → higher speed\nSlingshot's bands: strong, highly elastic material (e.g. latex) — withstands large force, does not snap\nFishing line: long — arrow can reach fish located far away (large displacement)\nFishing line: strong material (e.g. nylon) — withstands high force / tension, does not snap\nReel: fitted with ball bearings — reduces friction, line is released and wound in smoothly\nReel: strong, low-density material (e.g. aluminium) — light, durable, does not break\n(any 5 modification–reason pairs, 2 marks each = 10 marks)",
            { picture: "kedah-11-4.png" }
          ),
        ],
      },
      {
        source: "Pahang, Question 11",
        intro:
          "Diagram 11.1 and Diagram 11.2 show two similar boats Y and Z which have the same mass. Boat Y is rowed by one man while boat Z is rowed by two men. In 30 minutes, the distance covered by boat Y is 1.5 km and the distance travelled by boat Z is 3.0 km.",
        picture: "pahang-11-1-2.png",
        parts: [
          q(
            "(a)",
            1,
            "State Newton's Second Law of Motion.",
            "The rate of change of momentum is directly proportional to the applied force and acts in the direction of the force."
          ),
          q(
            "(b)",
            5,
            "Observe Diagram 11.1 and Diagram 11.2. Compare the distance travelled, the force applied and the acceleration of the boat. Relate the distance travelled to the force applied. Then deduce the relationship between the force applied and the acceleration of the boat.",
            "M1: Distance travelled in 30 min: boat Z (3.0 km) > boat Y (1.5 km)\nM2: Force applied: boat Z > boat Y (two rowers)\nM3: Acceleration of the boat: boat Z > boat Y\nM4: The greater the force applied, the greater the distance travelled // distance travelled is directly proportional to force applied\nM5: The greater the force applied, the greater the acceleration // acceleration is directly proportional to force applied"
          ),
          calc(
            "(c)",
            4,
            "Based on the definition of Newton's Second Law of Motion, derive the formula F = ma. State the relationship between mass and acceleration and sketch the graph.",
            "M1: F is proportional to (mv − mu)/t = m(v − u)/t\nM2: Since a = (v − u)/t: F = kma; k = 1 (SI) → F = ma\nM3: a is inversely proportional to m (a = F/m), F constant\nM4: Sketch of graph of a against m"
          ),
          q(
            "(d)",
            10,
            "Diagram 11.3 shows a boat used to participate in a Fastest Dragon Boat Competition. You are required to design a boat that moves faster and can carry a rower safely.\n\nState and explain your proposal based on the specification of the boat, rower, paddle and other safety features.",
            "Boat material: low density, e.g. fibreglass / carbon fibre — lighter, smaller mass → higher acceleration\nBoat material: strong — does not break // durable\nBoat shape: streamlined / tapered (hydrodynamic) front — reduces water resistance\nBoat size: long / wide — displaces more water → greater buoyant force to carry the rowers\nRowers: more rowers — produce a greater thrust (forward) force // more energy\nPaddle material: low density and strong — lighter, easier to handle; does not break\nPaddle blade: large / wide — pushes more water backwards → greater forward reaction force\nSafety feature: life jacket // buoy — provides buoyant force to keep the rower afloat\n(any 10 points; reject boat size 'high')",
            { picture: "pahang-11-3.png" }
          ),
        ],
      },
    ],
  },
];
