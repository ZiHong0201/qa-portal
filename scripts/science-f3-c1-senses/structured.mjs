// Form 3 Science, Chapter 1: structured questions on the skin, the tongue and the nose.
// parts: [label, body, marks, marking scheme]. `from` goes on the first line of the question.
const SCHOOL = "Adapted from SMJK Katholik Petaling Jaya";
const act = (n) => `Based on Activity ${n}, Science Form 3 KSSM textbook`;

export const skin = [
  { stem: "The diagram shows a section of human skin. P and Q are layers of the skin. R, S and T are receptors.", pic: "skin-structure.png", parts: [
    ["(a)", "Name layers P and Q.", 2, "P: Epidermis\nQ: Dermis"],
    ["(b)", "Name receptors R, S and T.", 3, "R: Pain receptor\nS: Touch receptor\nT: Pressure receptor"],
    ["(c)", "Two receptors in the diagram are not labelled. State one stimulus that is detected by one of them.", 1, "Heat / cold (any one)"],
    ["(d)", "A heavy box is placed on a person's palm. Explain why receptor T is stimulated.", 2, "M1: The heavy box presses hard on the skin / exerts pressure on the skin.\nM2: T lies deep in the skin and detects pressure, so it is stimulated by the hard press."],
    ["(e)", "Describe what happens after receptor T is stimulated until the person feels the box.", 2, "M1: Receptor T produces nerve impulses.\nM2: The impulses are sent through the nerves to the brain, and the brain interprets them as pressure."],
  ] },
  { stem: "The diagram shows how Braille is read. Braille is a system of raised dots that is used by people who are blind.", pic: "skin-braille.png",
    from: `${SCHOOL}, Form 3 Science, 2024 Mid-Year Examination, Section C Q6(b)`, parts: [
    ["(a)", "Name the receptor in the skin that detects the raised dots.", 1, "Touch receptor"],
    ["(b)", "Explain why the fingertips, and not the elbow, are used to read Braille.", 3, "M1: The fingertips are very sensitive to touch.\nM2: The fingertips have a large number of touch receptors.\nM3: The epidermis of the fingertips is thin (the elbow has fewer touch receptors and a thicker epidermis)."],
    ["(c)", "The buttons in some lifts have Braille dots. Use your answer in (b) to explain how a blind person can use such a lift to go to the correct floor.", 2, "M1: The dots on the button stimulate the touch receptors in the fingertips when they are touched.\nM2: The person can feel the different dot patterns and press the correct button."],
    ["(d)", "Besides the fingertips, state one other part of the body that is very sensitive to touch.", 1, "Lips / tongue / nose (any one)"],
  ] },
  { stem: "Two toothpicks are fixed to a ruler 0.5 cm apart, as shown in the diagram. A blindfolded student is touched 10 times on each part of the body, and says whether he feels one or two toothpicks. The ruler is tilted when only one toothpick is used. The table shows the results.\n\nPart of the body | Number of correct answers out of 10\nFingertip | 10\nBack of the hand | 8\nArm | 6\nElbow | 5",
    pic: "skin-toothpicks.png", from: act("1.6"), parts: [
    ["(a)(i)", "State the manipulated variable in this activity.", 1, "The part of the body that is touched"],
    ["(a)(ii)", "State the responding variable in this activity.", 1, "The number of correct answers"],
    ["(b)", "State one variable that must be kept the same.", 1, "The distance between the two toothpicks / the number of times each part is touched / the force used / the type of toothpick (any one)"],
    ["(c)", "Why is the student blindfolded?", 1, "So that he cannot see the toothpicks and uses only his sense of touch."],
    ["(d)(i)", "Which part of the body is the most sensitive to touch?", 1, "Fingertip"],
    ["(d)(ii)", "Explain your answer in (d)(i).", 2, "M1: The fingertip has the largest number of touch receptors.\nM2: The epidermis of the fingertip is thin."],
    ["(e)", "State one safety step that must be taken in this activity.", 1, "Do not press the sharp ends of the toothpicks too hard on the skin / hold the toothpicks carefully / throw the used toothpicks into the rubbish bin (any one)"],
  ] },
  { stem: "Farhan puts his left hand into basin P and his right hand into basin R for one minute. Then he puts both hands into basin Q at the same time.", pic: "skin-basins.png", parts: [
    ["(a)(i)", "Which receptors in his left hand are stimulated in basin P?", 1, "Cold receptors"],
    ["(a)(ii)", "Which receptors in his right hand are stimulated in basin R?", 1, "Heat receptors"],
    ["(b)", "Predict how the water in basin Q feels to each hand.", 2, "Left hand: The water feels warm.\nRight hand: The water feels cool / cold."],
    ["(c)", "Farhan says that the skin can measure temperature accurately. Do you agree? Explain your answer.", 2, "M1: No / do not agree.\nM2: The water in basin Q has one temperature, but it feels different to each hand."],
    ["(d)", "Name the instrument that should be used to measure the temperature of the water.", 1, "Thermometer"],
    ["(e)", "Later, Farhan accidentally touches a hot pot and pulls his hand away at once. Explain how the receptors in his skin help to protect him.", 2, "M1: The heat / pain receptors detect the stimulus and produce nerve impulses.\nM2: The impulses are sent to the spinal cord and then to the arm muscles, so the hand is pulled away quickly and a serious burn is avoided."],
  ] },
  { stem: "The sensitivity of the skin is different at different parts of the body. This affects many of our daily activities.", parts: [
    ["(a)", "State two factors that affect the sensitivity of the skin to stimuli.", 2, "M1: The number of receptors\nM2: The thickness of the epidermis"],
    ["(b)", ["Complete the table with the receptor that is stimulated in each situation.", "", "Situation | Receptor", "Holding an ice cube | ", "Stepping on a thorn | ", "Wearing a belt that is too tight | "].join("\n"), 3, "Holding an ice cube: Cold receptor\nStepping on a thorn: Pain receptor\nWearing a belt that is too tight: Pressure receptor"],
    ["(c)", "Puan Lina feels the smoothness of a cloth with her fingertips and not with the back of her hand. Explain why.", 2, "M1: The fingertips have more touch receptors than the back of the hand.\nM2: So the fingertips are more sensitive and can feel small differences on the cloth."],
    ["(d)(i)", "A deep burn destroys part of the dermis on a man's hand. Explain why he cannot feel pain at that part.", 2, "M1: The pain receptors at that part are destroyed.\nM2: So no nerve impulses are produced and sent to the brain."],
    ["(d)(ii)", "Why is it dangerous for a person to be unable to feel pain?", 1, "He does not notice an injury / does not pull away from a harmful object in time."],
  ] },
];

export const tongue = [
  { stem: "The diagram shows the human tongue and the areas that are more sensitive to certain tastes.", pic: "tongue-areas.png",
    from: `${SCHOOL}, Form 2 Science, 2017 First Examination, Q3`, parts: [
    ["(a)", "State the taste that each of the areas Q and R is more sensitive to.", 2, "Q: Sour\nR: Salty"],
    ["(b)", "Give one example of food that stimulates area P the most and one example of food that stimulates area S the most.", 2, "P: Coffee without sugar / dark chocolate / bitter gourd (any one bitter food)\nS: Sugar / honey (any one sweet food)"],
    ["(c)", "Explain briefly how the tongue detects taste.", 3, "M1: The chemical substances in the food dissolve in saliva.\nM2: The dissolved chemicals stimulate the taste receptors (in the taste buds) to produce nerve impulses.\nM3: The impulses are sent to the brain to be interpreted."],
    ["(d)", "A girl who has a cold cannot taste her food very well. Explain why.", 2, "M1: Her nose is blocked by too much mucus, so the smell receptors cannot detect the chemicals from the food.\nM2: Without the sense of smell, the food seems tasteless."],
  ] },
  { stem: "The diagram shows the surface of the tongue and an enlarged taste bud.", pic: "tongue-structure.png", parts: [
    ["(a)", "Name the parts labelled P, Q and R.", 3, "P: Papilla (papillae)\nQ: Pore\nR: Taste receptor"],
    ["(b)", "State the function of R.", 1, "Detects dissolved chemicals in food and produces nerve impulses."],
    ["(c)", "State the importance of Q.", 1, "It lets the dissolved chemical substances diffuse into the taste bud."],
    ["(d)", "Explain the role of saliva in the sense of taste.", 2, "M1: The chemical substances in food dissolve in saliva.\nM2: Only dissolved chemicals can enter the taste bud and stimulate the taste receptors."],
    ["(e)", "State the five basic tastes that can be detected by the tongue.", 2, "Sweet, salty, sour, bitter and umami\n5 correct: 2 marks\n3 or 4 correct: 1 mark"],
  ] },
  { stem: "A drop of each solution is placed on three areas of the tongue of 20 students. The students keep their tongues out and point to the name of the taste on a card. The table shows the number of students who are correct.\n\nArea of the tongue | Sugar solution | Coffee without sugar\nTip | 18 | 7\nSides | 11 | 9\nBack | 6 | 17",
    from: act("1.7"), parts: [
    ["(a)(i)", "Which area is the most sensitive to sweet taste?", 1, "Tip of the tongue"],
    ["(a)(ii)", "Which area is the most sensitive to bitter taste?", 1, "Back of the tongue"],
    ["(b)", "Jia Hui says, “Only the tip of the tongue can detect sweet taste.” Is she correct? Use the data in the table to explain your answer.", 2, "M1: No / she is not correct.\nM2: 11 students taste the sugar solution at the sides and 6 students taste it at the back, so these areas can also detect sweet taste."],
    ["(c)", "Why must the students rinse their mouths with distilled water before each solution is tested?", 1, "To remove the taste of the solution before it, so that it does not affect the next result."],
    ["(d)", "Why must the students keep their tongues out until they have pointed to the taste?", 1, "So that the solution does not spread to other areas of the tongue."],
    ["(e)", "State two variables that must be kept the same in this activity.", 2, "The volume of each drop / the concentration of each solution / the temperature of the solutions / the same students (any two)"],
  ] },
  { stem: "Danish is ill. He drinks a bitter medicine, and he eats cream crackers and soup.", parts: [
    ["(a)", "Which area of the tongue is more sensitive to the taste of the medicine?", 1, "The back of the tongue"],
    ["(b)", "Describe how the brain receives the information about the bitter taste.", 2, "M1: The bitter chemicals stimulate the taste receptors in the taste buds to produce nerve impulses.\nM2: The nerves carry the impulses to the brain."],
    ["(c)", "The cream cracker has little taste at first. It tastes stronger after he chews it for a while. Explain why.", 2, "M1: Chewing breaks the cracker into small pieces and mixes it with saliva.\nM2: More chemical substances dissolve, so more taste receptors are stimulated.\nAlso accept for M2: Saliva changes some of the starch into sugar, so the cracker tastes sweet."],
    ["(d)", "Danish then scalds his tongue with very hot soup. His food tastes bland for a few days. Explain why.", 2, "M1: The hot soup damages some of the taste buds / taste receptors.\nM2: Fewer nerve impulses are produced and sent to the brain."],
  ] },
  { stem: "A chef tastes two dishes, sweet and sour fish and mushroom soup, before they are served.", parts: [
    ["(a)", "Name the basic taste of the mushroom soup that gives it a delicious, meaty taste.", 1, "Umami"],
    ["(b)", "Explain how the chef can taste both sweet and sour in the fish sauce at the same time.", 2, "M1: Sweet and sour tastes are detected by different taste receptors.\nM2: The brain interprets the impulses as a combination of the two tastes."],
    ["(c)(i)", "Besides the tongue, name one sensory organ that helps the chef to detect the flavour of the soup.", 1, "Nose"],
    ["(c)(ii)", "Explain how the organ in (c)(i) helps.", 2, "M1: The smell receptors in the nose detect the chemical substances from the soup in the air.\nM2: The brain combines the smell with the taste, so the flavour is stronger."],
    ["(d)", "The soup seems to have more flavour when it is hot than when it is cold. Explain why.", 2, "M1: Hot soup gives out more chemical substances into the air.\nM2: More of them reach the nose and stimulate the smell receptors."],
  ] },
];

export const nose = [
  { stem: "The diagram shows a section of the human nose.", pic: "nose-pqrs.png", parts: [
    ["(a)", "Name the parts labelled P, Q and R.", 3, "P: Nostril\nQ: Nasal cavity\nR: Smell receptors (sensory cells for smell)"],
    ["(b)", "State the function of S.", 1, "Carries nerve impulses from the smell receptors to the brain."],
    ["(c)(i)", "Part R is covered with a layer of liquid. Name the liquid.", 1, "Mucus"],
    ["(c)(ii)", "State the function of the liquid in (c)(i) in the sense of smell.", 1, "Dissolves the chemical substances in the air."],
    ["(d)", "Describe how a person detects the smell of a flower.", 3, "M1: Chemical substances from the flower enter the nose with the air and dissolve in the mucus.\nM2: The dissolved chemicals stimulate the smell receptors to produce nerve impulses.\nM3: The impulses are sent to the brain and interpreted as the smell of the flower."],
  ] },
  { stem: "Ahmad enjoys his mother's cooking every day. Today he has a bad cold and his nose is blocked with mucus.",
    from: `${SCHOOL}, Form 3 Science, 2024 Mid-Year Examination, Section C Q6(c)`, parts: [
    ["(a)", "Name the sensory organ of taste.", 1, "Tongue"],
    ["(b)", "Can Ahmad enjoy his food as usual today? Explain your answer.", 3, "M1: No.\nM2: The thick layer of mucus in his nasal cavity makes the smell receptors less sensitive / stops the chemicals from reaching the smell receptors.\nM3: He cannot detect the smell of the food, and this affects the taste of the food."],
    ["(c)", "Name the two senses that work together when Ahmad enjoys the flavour of food.", 2, "M1: Sense of taste\nM2: Sense of smell"],
    ["(d)", "Ahmad can smell his food again after he recovers. Explain why.", 2, "M1: The amount of mucus in his nasal cavity is normal again.\nM2: The chemicals in the air can dissolve in the mucus and stimulate the smell receptors."],
  ] },
  { stem: "A bottle of perfume is opened at the front of a closed room with the fan switched off. Four students stand at different distances from the bottle and raise their hands when they smell the perfume. The graph shows the results.", pic: "nose-perfume.png", parts: [
    ["(a)(i)", "State the manipulated variable.", 1, "The distance of the student from the bottle"],
    ["(a)(ii)", "State the responding variable.", 1, "The time taken to smell the perfume"],
    ["(b)", "From the graph, how long does the student who is 3 m away take to smell the perfume?", 1, "30 s"],
    ["(c)", "State the relationship between the distance from the bottle and the time taken to smell the perfume.", 1, "The further the student is from the bottle, the longer the time taken to smell the perfume."],
    ["(d)", "Explain the relationship in (c).", 2, "M1: The perfume gives out chemical substances that spread (diffuse) through the air.\nM2: They take a longer time to reach the nose of a student who is further away."],
    ["(e)", "The activity is repeated with a fan blowing from the bottle towards the students. Predict the change in the time taken and explain your answer.", 2, "M1: The time taken becomes shorter.\nM2: The moving air carries the chemical substances to the students faster."],
  ] },
  { stem: "The sense of smell is important to both humans and animals. The table shows the number of smell receptors of a human and a dog.\n\nLiving thing | Number of smell receptors\nHuman | About 10 million\nDog | More than 100 million", parts: [
    ["(a)", "Which living thing has the more sensitive sense of smell? Explain your answer.", 2, "M1: Dog\nM2: It has more smell receptors."],
    ["(b)", "Explain why the police use dogs to find drugs that are hidden in bags.", 2, "M1: The drugs give out a very small amount of chemical substances into the air.\nM2: The dog's nose is very sensitive, so it can detect the faint smell that humans cannot."],
    ["(c)", "State two ways in which the sense of smell helps to keep people safe at home.", 2, "Detects a gas leak / detects smoke or something burning / detects food that has gone bad (any two)"],
    ["(d)(i)", "State the correct way to smell a gas in the science laboratory.", 1, "Use the hand to fan a little of the gas towards the nose."],
    ["(d)(ii)", "Give a reason for your answer in (d)(i).", 1, "The gas may be harmful, so only a small amount should be breathed in."],
  ] },
  { stem: "Twenty blindfolded students taste four cordial drinks, first with the nose pinched and then with the nose not pinched. They rinse their mouths with distilled water before each drink. The bar chart shows the number of correct answers.", pic: "nose-flavours.png",
    from: act("1.8"), parts: [
    ["(a)", "State the hypothesis of this activity.", 1, "The flavour of a drink is identified more easily when the nose is not pinched / the sense of smell helps the sense of taste."],
    ["(b)", "State one variable that must be kept the same.", 1, "The volume of each drink / the temperature of the drinks / the same students (any one)"],
    ["(c)", "Why are the students blindfolded?", 1, "So that they cannot identify the drinks by their colours."],
    ["(d)", "Calculate the total number of correct answers for the four drinks when the nose is pinched and when it is not pinched.", 2, "Pinched: 5 + 7 + 4 + 6 = 22\nNot pinched: 17 + 19 + 16 + 18 = 70"],
    ["(e)", "Explain why the two totals are different.", 2, "M1: When the nose is pinched, the chemicals from the drink do not reach the smell receptors.\nM2: The students use only the sense of taste, so it is harder to identify the flavour."],
    ["(f)", "A student who has a cold should not take part in this activity. Why?", 1, "The student's smell receptors are covered by thick mucus, so the results are not accurate."],
  ] },
];
