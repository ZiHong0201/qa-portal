// Rewrites tables that were imported squashed into a question's text ("Table
// 1 shows the pH values: W = 8.0, X = 12.0, ...") as real tables, one row
// per line with " | " between cells, which the portal draws as a table (see
// src/lib/table-text.ts). A few questions' options are table rows too; they
// get "Column: value | Column: value". Where a question printed its options'
// table in its text as well, the copy in the text goes.
//
// Every edit names the exact text it replaces, so a question edited since
// is skipped and reported rather than overwritten. The old text is saved to
// scripts/backups/ before anything is written.
//
// Usage:
//   node scripts/fix-table-bodies.mjs --dry-run
//   node scripts/fix-table-bodies.mjs
import "dotenv/config";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { createClient } from "@libsql/client";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const DRY_RUN = process.argv.includes("--dry-run");

// id -> [[old text, new text], ...] within the question body.
// prettier-ignore
const BODY = {
  // ---- Acids and Bases
  "c243eeaf-3500-4ef9-98ca-7ba13d8a0903": [[
    "Table 1 shows the pH values of four alkaline solutions: W = 8.0, X = 12.0, Y = 11.0, Z = 13.0. [Note:",
    "Table 1 shows the pH values of four alkaline solutions.\nSolution | W | X | Y | Z\npH value | 8.0 | 12.0 | 11.0 | 13.0\n[Note:"]],
  "c95da549-f680-48fd-82ab-42b3a2439620": [[
    "with the same concentration: Acid X has pH value 3, Acid Y has pH value 1. What",
    "with the same concentration.\nAcid | pH value\nX | 3\nY | 1\nWhat"]],
  "8b4a1958-3714-4fde-a17b-359e666dc96f": [[
    "Table 1 shows the pH value of lemon juice: Lemon juice, pH value = 2.0. Which",
    "Table 1 shows the pH value of lemon juice.\nSolution | pH value\nLemon juice | 2.0\nWhich"]],
  "803ea5da-0635-4c18-8e2c-0acb4d720c1a": [[
    "\nA: Monoprotic acid = Sulphuric acid, Diprotic acid = Nitric acid\nB: Monoprotic acid = Carbonic acid, Diprotic acid = Sulphuric acid\nC: Monoprotic acid = Nitric acid, Diprotic acid = Ethanoic acid\nD: Monoprotic acid = Ethanoic acid, Diprotic acid = Carbonic acid", ""]],
  "f8100a0a-355c-422c-b2bd-53f3814ef206": [[
    "Solution: I, II, III, IV\npH value: 1, 4, 9, 14", "Solution | I | II | III | IV\npH value | 1 | 4 | 9 | 14"]],
  "d913ec7c-b3bb-4fb1-ab7c-c5c4c87eb328": [[
    "Table 2 shows the data obtained: Titration 1 (initial 0.10 cm3, final 25.40 cm3), Titration 2 (initial 1.10 cm3, final 27.20 cm3), Titration 3 (initial 0.80 cm3, final 26.80 cm3). What",
    "Table 2 shows the data obtained.\nTitration | 1 | 2 | 3\nInitial burette reading (cm3) | 0.10 | 1.10 | 0.80\nFinal burette reading (cm3) | 25.40 | 27.20 | 26.80\nWhat"]],
  "4a643bcf-3acb-41c2-95f8-16dcd5eba3a9": [[
    "Table 2 shows the information of two different solutions: hydrochloric acid, concentration 1.0 mol dm^-3; ethanoic acid, concentration 1.0 mol dm^-3. Which of the following is correct about the two solutions? I.",
    "Table 2 shows the information of two different solutions.\nSolution | Concentration (mol dm^-3)\nHydrochloric acid | 1.0\nEthanoic acid | 1.0\nWhich of the following is correct about the two solutions?\nI."],
    [" II. The degree", "\nII. The degree"], [" III. The concentration", "\nIII. The concentration"], [" IV. Ethanoic acid", "\nIV. Ethanoic acid"]],
  "e367d2c8-793d-45e9-9cc1-7fb22dc22eb1": [[
    "Table 1 shows the information of two different solutions (potassium hydroxide, 1.0 mol dm^-3; ammonia solution, 1.0 mol dm^-3). Which of the following is correct about the two solutions? I.",
    "Table 1 shows the information of two different solutions.\nSolution | Concentration (mol dm^-3)\nPotassium hydroxide | 1.0\nAmmonia solution | 1.0\nWhich of the following is correct about the two solutions?\nI."],
    [" II. The degree", "\nII. The degree"], [" III. The concentration", "\nIII. The concentration"], [" IV. Ammonia solution", "\nIV. Ammonia solution"]],

  // ---- Carbon Compounds
  "0e7426dd-3cea-424c-9f84-d41d7f08d11c": [[
    "to identify compounds Y and Z. Y: Produces a compound with a pineapple-like smell, C3H7COOC2H5, when reacted with Z. Z: Reacts with zinc metal and releases a gas that produces a 'pop' sound when tested with a lighted wooden splinter. What",
    "to identify compounds Y and Z.\nCompound | Observation\nY | Produces a compound with a pineapple-like smell, C3H7COOC2H5, when reacted with Z\nZ | Reacts with zinc metal and releases a gas that produces a 'pop' sound when tested with a lighted wooden splinter\nWhat"]],
  "c1e632b7-69c2-401f-bd0e-9f590a96eb46": [[
    "of compound X and compound Y. Compound X: has two carbon atoms, soluble in water, reacts with magnesium. Compound Y: has three carbon atoms, miscible with water, does not react with magnesium. Compound X",
    "of compound X and compound Y.\nCompound | Number of carbon atoms | Solubility in water | Reaction with magnesium\nX | 2 | Soluble | Reacts\nY | 3 | Miscible | Does not react\nCompound X"]],
  "4caed9b5-a539-4207-99e4-0018abfd2bcf": [[
    "Initial length of rubber (cm): S=10, T=10\nLength of rubber with weight (cm): S=14, T=16\nLength of rubber after weight is removed (cm): S=12, T=10",
    "| Rubber S | Rubber T\nInitial length of rubber (cm) | 10 | 10\nLength of rubber with weight (cm) | 14 | 16\nLength of rubber after weight is removed (cm) | 12 | 10"]],
  // The options' table was in the text as well as in the options.
  "afee0471-d9da-4fd4-84dc-7114a01ca2e5": [[
    "\nHomologous series | General formula | Name of functional group\nA. Alkane | CnH2n-2 (n=2,3,...) | Single bond between carbon atom\nB. Alkene | CnH2n (n=2,3,...) | Double bond between carbon atom\nC. Alcohol | CnH2n+1COOH (n=0,1,2,...) | Carboxyl\nD. Carboxylic acid | CnH2n+1OH (n=1,2,...) | Hydroxyl", ""]],

  // ---- Cell Division
  "24dd8a0a-cc3c-4484-ba37-b8d60f9d181e": [[
    "two types of tumours. Tumour X has a slow cell division rate and does not spread; Tumour Y has a fast cell division rate and can spread. What",
    "two types of tumours.\nTumour | Rate of cell division | Spreads to other parts\nX | Slow | No\nY | Fast | Yes\nWhat"]],

  // ---- Chemical Bonds
  "d7c52832-d695-4e12-a6ac-79718e73555f": [[
    "of substance P and substance Q. P: melting point 714 degC, boiling point 1412 degC, does not conduct electricity as solid but conducts as molten. Q: melting point 78 degC, boiling point 218 degC, does not conduct electricity as solid or molten. Which",
    "of substance P and substance Q.\nSubstance | Melting point (°C) | Boiling point (°C) | Electrical conductivity\nP | 714 | 1412 | Does not conduct as solid, conducts as molten\nQ | 78 | 218 | Does not conduct as solid or molten\nWhich"]],
  "59e56c96-55db-4dd9-aac9-c13cee648fd7": [[
    "substances P, Q and R. P: melting point -101 degC, does not conduct electricity, physical state gas. Q: melting point 801 degC, conducts electricity in the molten state, physical state solid. R: melting point 80 degC, does not conduct electricity, physical state solid. Which",
    "substances P, Q and R.\nSubstance | Melting point (°C) | Electrical conductivity | Physical state\nP | -101 | Does not conduct | Gas\nQ | 801 | Conducts in the molten state | Solid\nR | 80 | Does not conduct | Solid\nWhich"]],

  // ---- Chemicals for Consumers
  "971ebe2e-ff1c-42eb-8e2c-00bd563575d5": [[
    "two alloy and its pure metal. Material X has a dent depth of 0.1 cm; Material Y has a dent depth of 0.5 cm. What",
    "two alloy and its pure metal.\nMaterial | Depth of dent (cm)\nX | 0.1\nY | 0.5\nWhat"]],
  "938597dc-5c06-422e-bc64-f7ac5cfe429b": [[
    "of two detergents: Cleaning agent A, CH3(CH2)10COONa; Cleaning agent B, CH3(CH2)11OSO3Na. Which",
    "of two detergents.\nCleaning agent | Chemical formula\nA | CH3(CH2)10COONa\nB | CH3(CH2)11OSO3Na\nWhich"]],

  // ---- Consumer Mathematics
  "166412e3-99ac-4688-a5d5-c4c6034e9050": [[
    "Net income: RM5 300\nPassive income: RM600\nMonthly fixed expense: RM1 200\nMonthly variable expense: RM4 100",
    "Item | Amount\nNet income | RM5 300\nPassive income | RM600\nMonthly fixed expense | RM1 200\nMonthly variable expense | RM4 100"]],
  "973450dc-b3f6-4b1f-a28c-7252f1fec87e": [[
    "within 5 years period. Table 1: Income = RM9 000; Expenditure (fixed and varied) = RM5 400. Calculate",
    "within 5 years period.\nItem | Amount\nIncome | RM9 000\nExpenditure (fixed and varied) | RM5 400\nCalculate"]],
  "41d95484-c0a1-4b0d-a5da-8fc1462cbc54": [[
    "Table 2 shows Encik Danial's monthly income (Salary RM2 950, Delivery food commission RM800, Rooms rent RM600, Dividend RM120). See image. Calculate",
    "Table 2 shows Encik Danial's monthly income.\nIncome | Amount\nSalary | RM2 950\nDelivery food commission | RM800\nRooms rent | RM600\nDividend | RM120\nCalculate"]],
  "ce3da7e9-8dfd-4188-bb98-c623edb5a89e": [[
    "Engine capacity not exceeding 1 650 cc: Comprehensive policy RM220.00; Third party policy RM75.60\nEngine capacity not exceeding 2 200 cc: Comprehensive policy RM243.90; Third party policy RM85.20",
    "Engine capacity not exceeding | Comprehensive policy | Third party policy\n1 650 cc | RM220.00 | RM75.60\n2 200 cc | RM243.90 | RM85.20"]],
  "a4b54a3a-5be0-43c2-a220-da70978148b1": [[
    "Table 9 shows the tax reliefs claimed by Hasya: Individual = RM 9 000; National Education Savings Scheme (limited to RM 8 000) = RM 6 000; Life insurance and EPF (limited to RM 7 000) = RM 5 500; Life style (limited to RM 2 500) = RM 1 200. Calculate",
    "Table 9 shows the tax reliefs claimed by Hasya.\nTax relief | Amount\nIndividual | RM 9 000\nNational Education Savings Scheme (limited to RM 8 000) | RM 6 000\nLife insurance and EPF (limited to RM 7 000) | RM 5 500\nLife style (limited to RM 2 500) | RM 1 200\nCalculate"]],
  "22baf375-8b2f-419c-80ed-399f39786723": [[
    "Given the medical cost covered by the policy is RM25 400. Deductible provision: RM800. Co-insurance percentage: 80/20. Calculate",
    "Given the medical cost covered by the policy is RM25 400.\nDeductible provision | Co-insurance percentage\nRM800 | 80/20\nCalculate"]],
  "8fc2e000-a41e-44ca-8ee7-a494c4ff195c": [[
    "Table 3 - Plan / Age: 35 years old | 45 years old\n5-year term: RM5.24 | RM7.96\nYearly renewable Term: RM4.03 | RM5.52",
    "Plan / Age | 35 years old | 45 years old\n5-year term | RM5.24 | RM7.96\nYearly renewable term | RM4.03 | RM5.52"]],
  "83b8fea3-e10a-4169-a6d4-42d4ee79191b": [[
    "as shown in Table 1: Housing loan instalment RM2 300, Car instalment RM1 100, Groceries RM700, Utility bills RM440, Petrol and toll RM600, Travel RM500, Insurance RM380. Calculate",
    "as shown in Table 1.\nExpense | Amount\nHousing loan instalment | RM2 300\nCar instalment | RM1 100\nGroceries | RM700\nUtility bills | RM440\nPetrol and toll | RM600\nTravel | RM500\nInsurance | RM380\nCalculate"]],
  "d74abb4b-4a7f-402b-bf89-e60386dd3a21": [[
    "Stamp duty: RM3 000\nAgent's commission: RM4 900\nLegal fees: RM7 500",
    "Expense | Amount\nStamp duty | RM3 000\nAgent's commission | RM4 900\nLegal fees | RM7 500"]],
  "95fbc858-f8a0-453b-b0f4-345652321987": [[
    "between RM35 001 and RM50 000: On the first RM35 000, the tax is RM600 (rate 8%); on the next RM15 000, the cumulative tax is RM1 200 (rate 8%). Calculate",
    "between RM35 001 and RM50 000.\nCalculation | Rate | Tax\nOn the first RM35 000 | 8% | RM600\nOn the next RM15 000 | 8% | RM1 200 (cumulative)\nCalculate"]],
  "306901eb-bc62-407c-9fb1-e7ff4b229825": [[" (Table gives Donation (RM) and Zakat (RM) pairs)", ""]],
  "32b93246-d53a-41c8-9d23-d50cdc3bb35a": [[
    " See table image (House location, Estimated monthly rent, Tax rate): A Subang RM1 200 3.00%; B Shah Alam RM1 000 3.25%; C Petaling Jaya RM1 000 4.00%; D Ampang RM1 100 5.50%.",
    "\nHouse location | Estimated monthly rent | Tax rate\nSubang | RM1 200 | 3.00%\nShah Alam | RM1 000 | 3.25%\nPetaling Jaya | RM1 000 | 4.00%\nAmpang | RM1 100 | 5.50%"]],

  // ---- Biology
  "c07bbf26-869a-47ee-8b81-3f58bff4713e": [[
    "related to the human nervous system: Disease L (damage of myelin sheath), Disease M (deterioration and death of motor neurone), Disease N (shrinkage of the nervous system). What",
    "related to the human nervous system.\nDisease | Information\nL | Damage of myelin sheath\nM | Deterioration and death of motor neurone\nN | Shrinkage of the nervous system\nWhat"]],
  "ba08cb17-f72f-4248-b9a8-9a71f3af9b1d": [[
    "the population size of snails (First capture: 43 marked; Second capture: 7 marked, 25 unmarked). Which",
    "the population size of snails.\nCapture | Marked snails | Unmarked snails\nFirst | 43 | –\nSecond | 7 | 25\nWhich"]],
  "f420fe0a-ce01-463c-a2cf-ffa1d96c3be6": [[
    "each measuring 1m x 1m: Quadrat 1: 11, Quadrat 2: 15, Quadrat 3: 21, Quadrat 4: 18, Quadrat 5: 0. What",
    "each measuring 1m x 1m.\nQuadrat | 1 | 2 | 3 | 4 | 5\nNumber of plant X | 11 | 15 | 21 | 18 | 0\nWhat"]],
  "d31bcbd6-622f-47c7-9291-98172822ebce": [[
    "showing the time taken to decolourise methylene blue solution: Sample X - 10 hours, Sample Y - 6 hours, Sample Z - 2 hours. Which",
    "showing the time taken to decolourise methylene blue solution.\nWater sample | Time taken to decolourise methylene blue solution (hours)\nX | 10\nY | 6\nZ | 2\nWhich"]],
  "a5f6f1b8-716a-43ed-a8e2-b34ea299ac32": [[
    "in vegetable juice (0.1% ascorbic acid solution needs 1.1 ml to decolourise DCPIP; carrot juice needs 5.6 ml). What",
    "in vegetable juice.\nSolution | Volume needed to decolourise DCPIP (ml)\n0.1% ascorbic acid solution | 1.1\nCarrot juice | 5.6\nWhat"]],

  // ---- Data Handling, Matrices, Probability, Statistics
  "0eb33cdc-03c9-4faf-8c3b-096344fd8183": [[
    "Table 2 shows the fee for the related subjects: Mathematics RM4, Additional Mathematics RM6, Science RM3, Physics RM5, Biology RM5, Chemistry RM5. Each",
    "Table 2 shows the fee for the related subjects.\nSubject | Fee\nMathematics | RM4\nAdditional Mathematics | RM6\nScience | RM3\nPhysics | RM5\nBiology | RM5\nChemistry | RM5\nEach"]],
  "6c9177d8-6aa9-4c8d-9aa3-230a51902d53": [[
    "in January and February (January: 4100 tables, 5000 chairs; February: 4750 tables, 4300 chairs). The total",
    "in January and February.\nMonth | Tables | Chairs\nJanuary | 4100 | 5000\nFebruary | 4750 | 4300\nThe total"]],
  "f9a4e8f6-6749-4d2a-8c6c-d8e611303df3": [[
    "tennis team members: Category Under 15 has 8 female members; Category Under 18 has x female members. Two",
    "tennis team members.\nCategory | Female members\nUnder 15 | 8\nUnder 18 | x\nTwo"]],
  "29d52ae0-758c-4c57-8b81-4f38618c2973": [[
    "Male: Laptop 19, Handphone 71\nFemale: Laptop 84, Handphone 4", "Gender | Laptop | Handphone\nMale | 19 | 71\nFemale | 84 | 4"]],
  "e26ab615-9664-4967-a8e5-08a221a072c4": [[
    "Science: Male 22, Female 20\nArt: Male 18, Female 24", "Stream | Male | Female\nScience | 22 | 20\nArt | 18 | 24"]],
  "b8505c62-675d-4613-8950-13f72b0259d5": [[
    "Height (cm): 141-150, frequency 7\nHeight (cm): 151-160, frequency 10\nHeight (cm): 161-170, frequency 5\nHeight (cm): 171-180, frequency 8",
    "Height (cm) | Frequency\n141-150 | 7\n151-160 | 10\n161-170 | 5\n171-180 | 8"]],
  "ae43fe32-a748-44a7-88fb-171879d251aa": [[
    "Marks 1-20: 2 students\nMarks 21-40: 7 students\nMarks 41-60: 5 students\nMarks 61-80: 11 students\nMarks 81-100: 5 students",
    "Marks | Number of students\n1-20 | 2\n21-40 | 7\n41-60 | 5\n61-80 | 11\n81-100 | 5"]],
  "8d962a5c-4901-47bd-bc6c-f1ecb61fc111": [[
    "class 5 Al-Fattah. Weight (kg) / Number of pupils / Midpoint: 45-49 / 5 / 47; 50-54 / 7 / 52; 55-59 / 10 / 57; 60-64 / 8 / 62; 65-69 / 6 / 67. Given",
    "class 5 Al-Fattah.\nWeight (kg) | Number of pupils | Midpoint\n45-49 | 5 | 47\n50-54 | 7 | 52\n55-59 | 10 | 57\n60-64 | 8 | 62\n65-69 | 6 | 67\nGiven"]],
  "a7667bea-53f9-4c3d-ad93-dea8a134e386": [[
    "Score: 0, 1, 2, 3, 4\nFrequency: 5, 6, 3, 2, 4", "Score | 0 | 1 | 2 | 3 | 4\nFrequency | 5 | 6 | 3 | 2 | 4"]],
  "2ae1b25a-0754-42ff-908a-71f390eb54ec": [[
    "for two groups of pupils: Group P has 19 students with mean x̄ = 50; Group Q has 11 students with mean x̄ = 55. All",
    "for two groups of pupils.\nGroup | Number of students | Mean, x̄\nP | 19 | 50\nQ | 11 | 55\nAll"]],
  "b3cf32d8-ded6-4c49-be01-b19fa54e4c29": [[
    "Kelvin in a game. Score: 0,1,2,3,4,5. Frequency: 3,7,8,7,3,3. Find",
    "Kelvin in a game.\nScore | 0 | 1 | 2 | 3 | 4 | 5\nFrequency | 3 | 7 | 8 | 7 | 3 | 3\nFind"]],
  "b20a64da-9395-4851-b0a7-984a84d39a17": [["Σx = 1485, Σx^2 = 245645", "Σx | Σx^2\n1485 | 245645"]],
  "fa0e30e9-e38c-4162-a570-e27f665a9179": [[
    "between states. Score: 0, 1, 2, 3, 4 with number of teams: 2, 5, 5, 7, 1 respectively. Calculate",
    "between states.\nScore | 0 | 1 | 2 | 3 | 4\nNumber of teams | 2 | 5 | 5 | 7 | 1\nCalculate"]],
  "372f4a22-94dd-4c08-9eb5-c8e120bc315a": [[
    "Table 2 shows the variance for product X and product Y: Variance of X = 1.21, Variance of Y = 1.69. A",
    "Table 2 shows the variance for product X and product Y.\nProduct | Variance\nX | 1.21\nY | 1.69\nA"]],
  "95d5dcfd-218a-4d0f-89cc-2df673a8d2f3": [[
    "Table 4 shows the variance for product P and product Q: Product P variance = 1.44, Product Q variance = 6.25. A",
    "Table 4 shows the variance for product P and product Q.\nProduct | Variance\nP | 1.44\nQ | 6.25\nA"]],
  "3f5acb47-0179-4f35-abbd-9f6e96b02905": [[" (Table gives Mean, Median, and Interquartile range for options A-D.)", ""]],

  // ---- Electrochemistry, Oxidation and Reduction
  "03d208fa-9908-458c-aabf-c42c62839697": [[
    "for some metals: Sn2+ + 2e- <=> Sn, E deg = -0.14 V; Fe2+ + 2e- <=> Fe, E deg = -0.44 V; Zn2+ + 2e- <=> Zn, E deg = -0.76 V; Cu2+ + 2e- <=> Cu, E deg = +0.34 V. The pair",
    "for some metals.\nHalf-cell equation | E deg (V)\nSn2+ + 2e- <=> Sn | -0.14\nFe2+ + 2e- <=> Fe | -0.44\nZn2+ + 2e- <=> Zn | -0.76\nCu2+ + 2e- <=> Cu | +0.34\nThe pair"]],
  "849c9dba-04cc-46f4-8340-8f34a9943919": [[
    "heat of displacement. Set I: M + Copper(II) sulphate solution, initial temperature 28.0 C, highest temperature of mixture 35.0 C. Set II: Q + M sulphate solution, initial temperature 28.0 C, highest temperature of mixture 31.0 C. Which",
    "heat of displacement.\nSet | Reactants | Initial temperature (°C) | Highest temperature of mixture (°C)\nI | M + Copper(II) sulphate solution | 28.0 | 35.0\nII | Q + M sulphate solution | 28.0 | 31.0\nWhich"]],
  "9edce82e-e291-4075-94c8-92ff80128631": [[
    "Electrode: Observation\nAnode: Greenish yellow gas released\nCathode: Brown solid is formed",
    "Electrode | Observation\nAnode | Greenish yellow gas released\nCathode | Brown solid is formed"]],
  "42f0acea-886a-4a8d-8df7-7aab5e437da6": [[
    "Table 4 shows the apparatus set-up and observations for the experiment: Set I (metal X) - many blue spots; Set II (metal Y) - a few blue spots; Set III (metal Z) - many pink spots. Which",
    "Table 4 shows the apparatus set-up and observations for the experiment.\nSet | Metal | Observation\nI | X | Many blue spots\nII | Y | A few blue spots\nIII | Z | Many pink spots\nWhich"]],

  // ---- Periodic Table, Structure of the Atom
  "956d2dcf-9019-4434-923b-2478bfffb6f7": [[
    "Group 1 elements and oxygen: Sodium burns with a yellow flame and produces white solid; Potassium burns with a purple flame and produces white solid. Which",
    "Group 1 elements and oxygen.\nElement | Observation\nSodium | Burns with a yellow flame and produces white solid\nPotassium | Burns with a purple flame and produces white solid\nWhich"]],
  "baacd0b3-2f54-4e6f-9da3-5dd4b718627a": [[
    "Oxide of P: dissolves to form a colourless solution with both acid and alkali.\nOxide of Q: no change with acid; dissolves to form a colourless solution with alkali.\nOxide of R: dissolves to form a colourless solution with acid; no change with alkali.",
    "Oxide of | With acid | With alkali\nP | Dissolves to form a colourless solution | Dissolves to form a colourless solution\nQ | No change | Dissolves to form a colourless solution\nR | Dissolves to form a colourless solution | No change"]],
  "c28cb353-4e0d-41ef-86d1-966f0bb8811d": [[
    "Element: W, X, Y, Z\nProton number: 3, 6, 11, 12", "Element | W | X | Y | Z\nProton number | 3 | 6 | 11 | 12"]],
  "d043f07b-2c8c-43d4-b911-debe8d0faaf6": [[
    "in the same group in the Periodic Table of Elements: X (3 protons, less reactive), Y (11 protons, reactive), Z (19 protons, more reactive). Which",
    "in the same group in the Periodic Table of Elements.\nElement | Number of protons | Reactivity\nX | 3 | Less reactive\nY | 11 | Reactive\nZ | 19 | More reactive\nWhich"]],
  "a9e4cdc0-3c80-48cc-8ee3-cb0901f134b7": [[
    "of elements W, X, Y and Z: W = 2.8.2, X = 2.8.3, Y = 2.8.4, Z = 2.8.5. Arrange",
    "of elements W, X, Y and Z.\nElement | W | X | Y | Z\nElectron arrangement | 2.8.2 | 2.8.3 | 2.8.4 | 2.8.5\nArrange"]],
  "ec8751a2-b13b-4e94-85b2-5922995ae148": [[
    "of element U, V, W and Z: U=8, V=9, W=10, Z=11. Which",
    "of element U, V, W and Z.\nElement | U | V | W | Z\nProton number | 8 | 9 | 10 | 11\nWhich"]],
  "cecf6003-8745-46da-b283-4a393286f0a7": [[
    "\nA: Number of neutrons = 20, Electron arrangement = 2.8.8.1\nB: Number of neutrons = 19, Electron arrangement = 2.8.8.1\nC: Number of neutrons = 20, Electron arrangement = 2.8.8\nD: Number of neutrons = 19, Electron arrangement = 2.8.8", ""]],

  // ---- Rate of Reaction, Thermochemistry, Salts
  "a2049a85-b4dd-4f40-b0d4-b930c183105b": [[
    "as shown in Table 4. Experiment I: 1.2 g magnesium + 100 cm3 sulphuric acid 0.5 mol dm-3, at 30.0 degC, total volume of hydrogen gas = 1200 cm3. Experiment II: 1.2 g magnesium + 200 cm3 sulphuric acid 0.5 mol dm-3, at 60.0 degC, total volume of hydrogen gas = Y. What",
    "as shown in Table 4.\nExperiment | Reactants | Temperature (°C) | Total volume of hydrogen gas (cm3)\nI | 1.2 g magnesium + 100 cm3 sulphuric acid 0.5 mol dm-3 | 30.0 | 1200\nII | 1.2 g magnesium + 200 cm3 sulphuric acid 0.5 mol dm-3 | 60.0 | Y\nWhat"]],
  "fa615849-b73a-48c0-88a6-f32a8faaf226": [[
    "to determine the rate of reaction. Experiment I: Excess marble chips, CaCO3, with 50 cm3 of hydrochloric acid, 1.0 mol dm-3; time to collect 50 cm3 of carbon dioxide gas = 25.0 s. Experiment II: Excess marble chips, CaCO3, with 50 cm3 of hydrochloric acid, 0.5 mol dm-3; time = 50.0 s. Which",
    "to determine the rate of reaction.\nExperiment | Reactants | Time to collect 50 cm3 of carbon dioxide gas (s)\nI | Excess marble chips, CaCO3, with 50 cm3 of 1.0 mol dm-3 hydrochloric acid | 25.0\nII | Excess marble chips, CaCO3, with 50 cm3 of 0.5 mol dm-3 hydrochloric acid | 50.0\nWhich"]],
  "992b8978-dbcb-4795-a021-2ddb15a0186d": [[
    "Set I: Volume of sulphuric acid = 100 cm3, Volume of water = 300 cm3, Presence of catalyst = Yes\nSet II: Volume of sulphuric acid = 400 cm3, Volume of water = 0 cm3, Presence of catalyst = Yes\nSet III: Volume of sulphuric acid = 100 cm3, Volume of water = 300 cm3, Presence of catalyst = No",
    "Set | Volume of sulphuric acid (cm3) | Volume of water (cm3) | Presence of catalyst\nI | 100 | 300 | Yes\nII | 400 | 0 | Yes\nIII | 100 | 300 | No"]],
  "1f5a0e25-8a10-47cf-afc7-7e5e7341eafb": [[
    "for each metal: P = 30 s, Q = 45 s, R = 10 s. Which",
    "for each metal.\nMetal | Time taken (s)\nP | 30\nQ | 45\nR | 10\nWhich"]],
  "e354dbc9-bd38-406e-b470-47dc732dfd4e": [[
    "Size of marble chips: Large | Small\nTime taken (s): 50 | 20", "Size of marble chips | Large | Small\nTime taken (s) | 50 | 20"]],
  "7d3c69ce-024f-46ee-9cf4-76ec4299c1d3": [[
    "Set I: Excess zinc granule and 50 cm3 of 1.0 mol dm^-3 sulphuric acid, 30 °C\nSet II: Excess zinc powder and 50 cm3 of 1.0 mol dm^-3 sulphuric acid, 30 °C",
    "Set | Reactants | Temperature\nI | Excess zinc granule and 50 cm3 of 1.0 mol dm^-3 sulphuric acid | 30 °C\nII | Excess zinc powder and 50 cm3 of 1.0 mol dm^-3 sulphuric acid | 30 °C"]],
  "1ca09669-00aa-425b-b84c-c122a0597006": [[
    "the factors that affect the rate of reaction: Experiment I (zinc powder + 0.1 mol dm-3 hydrochloric acid), Experiment II (zinc powder + 0.1 mol dm-3 sulphuric acid), Experiment III (zinc granule + 0.1 mol dm-3 hydrochloric acid). Which",
    "the factors that affect the rate of reaction.\nExperiment | Reactants\nI | Zinc powder + 0.1 mol dm-3 hydrochloric acid\nII | Zinc powder + 0.1 mol dm-3 sulphuric acid\nIII | Zinc granule + 0.1 mol dm-3 hydrochloric acid\nWhich"]],
  "46d47cbc-ddbc-42a6-b2e5-26241b0597a1": [[
    "at specific time intervals: Time (s): 0, 30, 60, 90, 120, 150; Volume of gas (cm^3): 0.0, 15.0, 25.0, 32.0, 32.0, 32.0. Calculate",
    "at specific time intervals.\nTime (s) | 0 | 30 | 60 | 90 | 120 | 150\nVolume of gas (cm^3) | 0.0 | 15.0 | 25.0 | 32.0 | 32.0 | 32.0\nCalculate"]],
  "042cf6d0-583d-46ab-b2d5-11c36cfbbc3a": [[
    "Methanol: -736 kJ mol^-1\nPropanol: -2026 kJ mol^-1\nPentanol: -3332 kJ mol^-1",
    "Alcohol | Heat of combustion (kJ mol^-1)\nMethanol | -736\nPropanol | -2026\nPentanol | -3332"]],
  "697d6260-a59d-4aa0-a37c-9aa18f3470e1": [[
    "Table 1 shows a list of fuel values: Charcoal = 30 kJ/g, Hydrogen = 143 kJ/g, Methane = 27 kJ/g, Petrol = 34 kJ/g. When",
    "Table 1 shows a list of fuel values.\nFuel | Fuel value (kJ/g)\nCharcoal | 30\nHydrogen | 143\nMethane | 27\nPetrol | 34\nWhen"]],
  "e79bc3d4-3bb9-4a96-9fb7-29a56e4a709c": [[
    "for salts P, Q and R when heated. P: Green before heating, Black after heating. Q: White before heating, Yellow when hot, white when cold after heating. R: White before heating, Brown when hot, yellow when cold and produces a brown gas after heating. Which",
    "for salts P, Q and R when heated.\nSalt | Before heating | After heating\nP | Green | Black\nQ | White | Yellow when hot, white when cold\nR | White | Brown when hot, yellow when cold and produces a brown gas\nWhich"]],

  // ---- Physics
  "cmtvai8rt00yvz0wk0b1uxibq": [[
    "for three different types of springs (X: 2.0 N cm^-1, Y: 5.0 N cm^-1, Z: 10.0 N cm^-1). Which",
    "for three different types of springs.\nSpring | Spring constant (N cm^-1)\nX | 2.0\nY | 5.0\nZ | 10.0\nWhich"]],
  "cmtvaf48f00ajz0wkahbm6lq1": [[" (Table compares 'From G to H' and 'From J to K'.)", ""]],
  "cmtvagfm600lnz0wkt0cdijfo": [[" (Table compares 'Type of line' and 'Type of interference'.)", ""]],
  "cmtvakqfe01evz0wkjvc9yka0": [[" (Table compares 'Component X' and 'When the light bulb lights up'.)", ""]],
  "a748b5d7-aa35-4d28-a770-d1734b95ebef": [[" (Table gives Deceleration (km h⁻²) and Distance travelled in the last 30 minutes (km).)", ""]],

  // ---- Variation, roots, inequalities
  "2847007f-7972-4a33-af78-1cd0149c1d30": [["x = 4, y = 8\nx = 25, y = 20", "x | 4 | 25\ny | 8 | 20"]],
  "3bb61dca-48b7-4ba2-a776-cf12968b740e": [["r: 8, 20\nu: 20, x\nt: 25, 64", "r | 8 | 20\nu | 20 | x\nt | 25 | 64"]],
  "42e0c9b1-4e28-41a1-90f3-7ba67457a48e": [[
    "the cube root of x. Table: x = 1, m; y = 2, 4. Calculate", "the cube root of x.\nx | 1 | m\ny | 2 | 4\nCalculate"]],
  "adb1af30-959d-45c1-93e1-b7b6134ccaaa": [["w: 15, 12\nx: 3, 4\ny: 9, m", "w | 15 | 12\nx | 3 | 4\ny | 9 | m"]],
  "e496f744-30e1-4861-ad05-650f03958b8d": [[
    "of the variables x and y: when x = 4, y = 8; when x = m, y = 27. Given", "of the variables x and y.\nx | 4 | m\ny | 8 | 27\nGiven"]],
  "fce29b74-4416-49d0-94d1-251c73c7aa8d": [[
    "of the variables C and D. C: 52, 86. D: 26, n. It is", "of the variables C and D.\nC | 52 | 86\nD | 26 | n\nIt is"]],
  "d53d58c5-3f9a-4e43-8102-11abd50e39bf": [[
    "inversely as R. Table: P = 18 when Q = 9 and R = 4; P = m when Q = 6 and R = 2. Calculate",
    "inversely as R.\nP | 18 | m\nQ | 9 | 6\nR | 4 | 2\nCalculate"]],
  "a6ef54df-91cc-41ea-8477-49eb2207f35f": [[
    " (Table gives a situation and its inequality representation)\nA: The water temperature, T, is more than 40°C\nB: The volume of water, V, in a pail is more than 2 litres\nC: The price, P, of a grouper fish is at least RM45\nD: The speed limit, v, on the road must not exceed 90 km/h", ""]],

  // ---- Science Form 3
  "4d6a351b-1b99-4928-aa02-987877facd32": [[
    "Animal: Hearing range (Hz)\nHuman: 20 – 20 000\nElephant: 16 – 12 000\nDog: 67 – 45 000\nBat: 2 000 – 110 000",
    "Animal | Hearing range (Hz)\nHuman | 20 – 20 000\nElephant | 16 – 12 000\nDog | 67 – 45 000\nBat | 2 000 – 110 000"]],

  // ---- Sejarah
  "455bbab5-c6f0-458c-94d8-5ed162e5e715": [["Tahun: 1992\nPeristiwa: Perjanjian", "Tahun | Peristiwa\n1992 | Perjanjian"]],
  "0b14d186-b74a-4cda-9673-de2c234ca279": [["Tahun: 2007\nPersidangan: Persidangan", "Tahun | Persidangan\n2007 | Persidangan"]],
  "5f401890-fa70-44e4-8e92-06174b0b07e4": [[
    "Cara pelaksanaan kuasa: X\nWilayah pengaruh Kesultanan Melayu Melaka: Lingga, Patani, Kedah",
    "Cara pelaksanaan kuasa | Wilayah pengaruh Kesultanan Melayu Melaka\nX | Lingga, Patani, Kedah"]],
  "702ed1d5-ade5-4836-b869-9bdffa71cb26": [[
    "Ciri Negara Bangsa: Rakyat\nPeranan: Setia kepada raja dan tidak menderhaka",
    "Ciri Negara Bangsa | Peranan\nRakyat | Setia kepada raja dan tidak menderhaka"]],
  "24b1e909-76de-4dff-b760-e7237820c0c5": [[
    "Pemerintah: Raja Mongkut, Raja Chulalongkorn\nTindakan: Menggunakan diplomasi dan permodenan",
    "Pemerintah | Tindakan\nRaja Mongkut, Raja Chulalongkorn | Menggunakan diplomasi dan permodenan"]],
  "f9066087-6b0f-40b2-b39c-2b45f856f0ba": [[
    "Tahun 1688: Revolusi Keagungan di England\nTahun 1789: Revolusi Perancis",
    "Tahun | Peristiwa\n1688 | Revolusi Keagungan di England\n1789 | Revolusi Perancis"]],
  "0c40a63f-a34f-4c27-84a4-f837e42fbc58": [["Tahun: 1688\nPeristiwa: Revolusi Keagungan", "Tahun | Peristiwa\n1688 | Revolusi Keagungan"]],
  "dd4e96ac-59af-46ae-a395-74416b6efb7e": [["Tahun: 1789\nPeristiwa: Maharaja", "Tahun | Peristiwa\n1789 | Maharaja"]],
  "5dffd0a1-87e2-4d0d-87e8-2bb24897579c": [[
    "Tajuk: Melor Kuala Lumpur | Penulis: Harun Aminurrashid\nTajuk: Cerita Awang Putat | Penulis: Abdul Rahim Kajai",
    "Tajuk | Penulis\nMelor Kuala Lumpur | Harun Aminurrashid\nCerita Awang Putat | Abdul Rahim Kajai"]],
  "61f3d30c-823f-46eb-928d-25baf1867561": [[
    "[Raja Mongkut, Raja Chulalongkorn → Birokrasi Barat]", "Pemerintah | Tindakan\nRaja Mongkut, Raja Chulalongkorn | Birokrasi Barat"]],
  "52f98987-bb2f-4378-8839-4e1c5fa1c1ed": [[
    "1910 - Jepun menguasai Korea\n1937 - Jepun menduduki China\n1941 - Jepun menduduki Indochina",
    "Tahun | Kejayaan\n1910 | Jepun menguasai Korea\n1937 | Jepun menduduki China\n1941 | Jepun menduduki Indochina"]],
  "05add5bc-f65f-45b5-804b-df03808ed93d": [[
    "Tahun: 1895 - Kejayaan: Menewaskan China\nTahun: 1905 - Kejayaan: Menewaskan Rusia",
    "Tahun | Kejayaan\n1895 | Menewaskan China\n1905 | Menewaskan Rusia"]],
  "027c715e-865e-4dd7-ab5c-50f55c4cc9f8": [[
    "Tarikh: 1 April 1946 - Peristiwa: Pengisytiharan Malayan Union\nTarikh: 1 Julai 1946 - Peristiwa: Penyerahan Sarawak kepada British",
    "Tarikh | Peristiwa\n1 April 1946 | Pengisytiharan Malayan Union\n1 Julai 1946 | Penyerahan Sarawak kepada British"]],
  // The options' table headings were in the text; they move to the options.
  "86b1f1b7-e886-45ac-a1a9-3c430f3a5439": [["\n\n[Jadual: Kerajaan Persekutuan | Kerajaan Negeri]", ""]],
  "7114b21a-bfcb-4d7f-940a-c92021eb82e0": [["Tahun: 30 September 1965\nPeristiwa: Peralihan", "Tahun | Peristiwa\n30 September 1965 | Peralihan"]],
  "ee8194ee-9d8d-47f2-8137-49fac5eefb6a": [["Tahun: 1 Febuari 1948\nPeristiwa: Persekutuan", "Tahun | Peristiwa\n1 Febuari 1948 | Persekutuan"]],
  "028ad35a-36f4-4ca4-b5c3-8e8c5a6c607d": [["Tarikh: 1 Februari 1948\nPeristiwa: Penubuhan", "Tarikh | Peristiwa\n1 Februari 1948 | Penubuhan"]],
  "51c30f03-c9d7-4963-985e-c5da54df38c4": [["Tahun: 1948\nPeristiwa: Perjanjian", "Tahun | Peristiwa\n1948 | Perjanjian"]],
  "87670fce-011b-4b78-b6a1-987d3e3fea3a": [["Tahun: 1 Februari 1948\nPeristiwa: Penubuhan", "Tahun | Peristiwa\n1 Februari 1948 | Penubuhan"]],
  "b2752864-aeb9-438c-b9f4-4c8c5e106c96": [[
    "Tarikh: 17 Julai 1948 - Peristiwa: Perisytiharan darurat oleh Persuruhjaya Tinggi British\nTarikh: 31 Ogos 1957 - Peristiwa: Perisytiharan kemerdekaan Tanah Melayu oleh Tunku Abdul Rahman\nTarikh: 31 Julai 1960 - Peristiwa: Perisytiharan tamat darurat oleh Yang di-Pertuan Agong",
    "Tarikh | Peristiwa\n17 Julai 1948 | Perisytiharan darurat oleh Persuruhjaya Tinggi British\n31 Ogos 1957 | Perisytiharan kemerdekaan Tanah Melayu oleh Tunku Abdul Rahman\n31 Julai 1960 | Perisytiharan tamat darurat oleh Yang di-Pertuan Agong"]],
  "5597764f-bb0e-4c1f-8314-a60da9d9d99a": [[
    "Kaum: Cina - Orang: 1 200 000\nKaum: India - Orang: 180 000", "Kaum | Orang\nCina | 1 200 000\nIndia | 180 000"]],
  "a0903e7e-9a13-4987-b015-e3e4df835f80": [[
    "Tahun: 20 Januari 1963 — Peristiwa: Melancarkan dasar konfrontasi terhadap Tanah Melayu\nTahun: 16 Januari 1963 – 27 Mac 1963 — Peristiwa: Tentera Indonesia melancarkan serangan gerila di Sarawak\nTahun: Ogos – Disember 1964 — Peristiwa: Peristiwa X",
    "Tahun | Peristiwa\n20 Januari 1963 | Melancarkan dasar konfrontasi terhadap Tanah Melayu\n16 Januari 1963 – 27 Mac 1963 | Tentera Indonesia melancarkan serangan gerila di Sarawak\nOgos – Disember 1964 | Peristiwa X"]],
  "1864a0e1-1a52-4305-9dec-d0532f961618": [[
    "Tahun 1946: Menubuhkan United Malay National Organization (UMNO)\nTahun 1951: Menubuhkan Parti Kemerdekaan Malaya (IMP)",
    "Tahun | Sumbangan\n1946 | Menubuhkan United Malay National Organization (UMNO)\n1951 | Menubuhkan Parti Kemerdekaan Malaya (IMP)"]],
  "c13e0f86-0fcd-40f1-b852-7b79970174e1": [[
    "Tahun: 1938, Pertubuhan: Kesatuan Melayu Muda (KMM)\nTahun: 1945, Pertubuhan: Parti Kebangsaan Melayu Malaya (PKMM)",
    "Tahun | Pertubuhan\n1938 | Kesatuan Melayu Muda (KMM)\n1945 | Parti Kebangsaan Melayu Malaya (PKMM)"]],
  "d69cd1ec-bfff-494f-b722-2775e5d6581c": [[
    "Tahun: 1970 | Kadar Kemiskinan: 49.3 %\nTahun: 1990 | Kadar Kemiskinan: 17.1 %\nTahun: 2000 | Kadar Kemiskinan: 7.2 %",
    "Tahun | Kadar Kemiskinan\n1970 | 49.3 %\n1990 | 17.1 %\n2000 | 7.2 %"]],
  "42377781-2041-43d2-b0d5-9418ed88b1ee": [["Tahun: 1954\nPilihan Raya: Perikatan", "Tahun | Pilihan Raya\n1954 | Perikatan"]],
  "1897d751-9482-458c-bddf-fd66601cb04e": [["Tahun: 1970 | Perjanjian: Perisytiharan Lusaka", "Tahun | Perjanjian\n1970 | Perisytiharan Lusaka"]],
  "c6e88f3a-13e1-4b65-a737-149ea2e102e5": [[
    "Parti: Parti Perikatan | Jumlah Kerusi Dimenangi: 51 kerusi\nParti: Parti Islam Se-Tanah Melayu | Jumlah Kerusi Dimenangi: 1 kerusi",
    "Parti | Jumlah Kerusi Dimenangi\nParti Perikatan | 51 kerusi\nParti Islam Se-Tanah Melayu | 1 kerusi"]],
  "eb881be3-07d8-4d2d-9d10-bfedeb1df269": [[
    "Destinasi: Kuala Lumpur ke Singapura | Jenis Pengangkutan: Kapal Terbang\nDestinasi: Singapura ke Kerachi | Jenis Pengangkutan: Kapal Laut\nDestinasi: Kerachi ke London | Jenis Pengangkutan: Kapal Terbang",
    "Destinasi | Jenis Pengangkutan\nKuala Lumpur ke Singapura | Kapal Terbang\nSingapura ke Kerachi | Kapal Laut\nKerachi ke London | Kapal Terbang"]],
  // The options' table was in the text as well as in the options.
  "13bc523d-95ec-45fd-81e8-75da9acbc056": [[
    "\n\nGerakan Nasionalisme di Thailand | Gerakan Nasionalisme Negara Lain di Asia Tenggara\nA. Menentang kuasa asing | Menentang sistem beraja\nB. Menentang raja berkuasa mutlak | Menentang penjajahan oleh kuasa asing\nC. Mengembalikan kuasa bangsawan | Mengembalikan kuasa golongan agama\nD. Membela nasib kaum imigran | Mengurangkan bilangan kaum imigran", ""]],
};

// id -> the options rewritten, in order: [old text, new text] each.
const thai = "Gerakan Nasionalisme di Thailand";
const asean = "Gerakan Nasionalisme Negara Lain di Asia Tenggara";
// prettier-ignore
const CHOICES = {
  "afee0471-d9da-4fd4-84dc-7114a01ca2e5": [
    ["Alkane, general formula CnH2n-2 (n=2,3,...), functional group: single bond between carbon atom",
     "Homologous series: Alkane | General formula: CnH2n-2 (n=2,3,...) | Name of functional group: Single bond between carbon atom"],
    ["Alkene, general formula CnH2n (n=2,3,...), functional group: double bond between carbon atom",
     "Homologous series: Alkene | General formula: CnH2n (n=2,3,...) | Name of functional group: Double bond between carbon atom"],
    ["Alcohol, general formula CnH2n+1COOH (n=0,1,2,...), functional group: carboxyl",
     "Homologous series: Alcohol | General formula: CnH2n+1COOH (n=0,1,2,...) | Name of functional group: Carboxyl"],
    ["Carboxylic acid, general formula CnH2n+1OH (n=1,2,...), functional group: hydroxyl",
     "Homologous series: Carboxylic acid | General formula: CnH2n+1OH (n=1,2,...) | Name of functional group: Hydroxyl"],
  ],
  "13bc523d-95ec-45fd-81e8-75da9acbc056": [
    ["Menentang kuasa asing – Menentang sistem beraja", `${thai}: Menentang kuasa asing | ${asean}: Menentang sistem beraja`],
    ["Menentang raja berkuasa mutlak – Menentang penjajahan oleh kuasa asing", `${thai}: Menentang raja berkuasa mutlak | ${asean}: Menentang penjajahan oleh kuasa asing`],
    ["Mengembalikan kuasa bangsawan – Mengembalikan kuasa golongan agama", `${thai}: Mengembalikan kuasa bangsawan | ${asean}: Mengembalikan kuasa golongan agama`],
    ["Membela nasib kaum imigran – Mengurangkan bilangan kaum imigran", `${thai}: Membela nasib kaum imigran | ${asean}: Mengurangkan bilangan kaum imigran`],
  ],
  "86b1f1b7-e886-45ac-a1a9-3c430f3a5439": [
    ["Kesihatan (Kerajaan Persekutuan) | Biasiswa (Kerajaan Negeri)", "Kerajaan Persekutuan: Kesihatan | Kerajaan Negeri: Biasiswa"],
    ["Kerajaan Tempatan (Kerajaan Persekutuan) | Kewarganegaraan (Kerajaan Negeri)", "Kerajaan Persekutuan: Kerajaan Tempatan | Kerajaan Negeri: Kewarganegaraan"],
    ["Kewangan (Kerajaan Persekutuan) | Tanah (Kerajaan Negeri)", "Kerajaan Persekutuan: Kewangan | Kerajaan Negeri: Tanah"],
    ["Perhutanan (Kerajaan Persekutuan) | Pertahanan (Kerajaan Negeri)", "Kerajaan Persekutuan: Perhutanan | Kerajaan Negeri: Pertahanan"],
  ],
  "a6ef54df-91cc-41ea-8477-49eb2207f35f": [
    ["T < 40", "Situation: The water temperature, T, is more than 40°C | Inequality: T < 40"],
    ["V ≥ 2", "Situation: The volume of water, V, in a pail is more than 2 litres | Inequality: V ≥ 2"],
    ["P > 45", "Situation: The price, P, of a grouper fish is at least RM45 | Inequality: P > 45"],
    ["v ≤ 90", "Situation: The speed limit, v, on the road must not exceed 90 km/h | Inequality: v ≤ 90"],
  ],
  "306901eb-bc62-407c-9fb1-e7ff4b229825": [
    ["Donation RM50, Zakat RM250", "Donation (RM): 50 | Zakat (RM): 250"],
    ["Donation RM150, Zakat RM150", "Donation (RM): 150 | Zakat (RM): 150"],
    ["Donation RM200, Zakat RM100", "Donation (RM): 200 | Zakat (RM): 100"],
    ["Donation RM250, Zakat RM50", "Donation (RM): 250 | Zakat (RM): 50"],
  ],
  "3f5acb47-0179-4f35-abbd-9f6e96b02905": [
    ["Mean 5.83, Median 6, Interquartile range 4.5", "Mean: 5.83 | Median: 6 | Interquartile range: 4.5"],
    ["Mean 5.83, Median 5, Interquartile range 4.5", "Mean: 5.83 | Median: 5 | Interquartile range: 4.5"],
    ["Mean 6, Median 5, Interquartile range 9", "Mean: 6 | Median: 5 | Interquartile range: 9"],
    ["Mean 6, Median 6, Interquartile range 9", "Mean: 6 | Median: 6 | Interquartile range: 9"],
  ],
  "a748b5d7-aa35-4d28-a770-d1734b95ebef": [
    ["Deceleration 100, Distance 25", "Deceleration (km h⁻²): 100 | Distance travelled in the last 30 minutes (km): 25"],
    ["Deceleration 100, Distance 50", "Deceleration (km h⁻²): 100 | Distance travelled in the last 30 minutes (km): 50"],
    ["Deceleration 200, Distance 25", "Deceleration (km h⁻²): 200 | Distance travelled in the last 30 minutes (km): 25"],
    ["Deceleration 200, Distance 50", "Deceleration (km h⁻²): 200 | Distance travelled in the last 30 minutes (km): 50"],
  ],
  "cmtvaf48f00ajz0wkahbm6lq1": [
    ["From G to H: Shorter distance. From J to K: Longer distance.", "From G to H: Shorter distance | From J to K: Longer distance"],
    ["From G to H: Area of GFH is bigger. From J to K: Area of JFK is smaller.", "From G to H: Area of GFH is bigger | From J to K: Area of JFK is smaller"],
    ["From G to H: Linear speed is higher. From J to K: Linear speed is lower.", "From G to H: Linear speed is higher | From J to K: Linear speed is lower"],
    ["From G to H: Longer time to move. From J to K: Shorter time to move.", "From G to H: Longer time to move | From J to K: Shorter time to move"],
  ],
  "cmtvagfm600lnz0wkt0cdijfo": [
    ["Type of line: Antinodal. Type of interference: Constructive.", "Type of line: Antinodal | Type of interference: Constructive"],
    ["Type of line: Nodal. Type of interference: Constructive.", "Type of line: Nodal | Type of interference: Constructive"],
    ["Type of line: Antinodal. Type of interference: Destructive.", "Type of line: Antinodal | Type of interference: Destructive"],
    ["Type of line: Nodal. Type of interference: Destructive.", "Type of line: Nodal | Type of interference: Destructive"],
  ],
  "cmtvakqfe01evz0wkjvc9yka0": [
    ["Component X: Light Dependent Resistor. When bulb lights up: night", "Component X: Light Dependent Resistor | When the light bulb lights up: Night"],
    ["Component X: Light Dependent Resistor. When bulb lights up: day", "Component X: Light Dependent Resistor | When the light bulb lights up: Day"],
    ["Component X: Thermistor. When bulb lights up: night", "Component X: Thermistor | When the light bulb lights up: Night"],
    ["Component X: Thermistor. When bulb lights up: day", "Component X: Thermistor | When the light bulb lights up: Day"],
  ],
};

const db = createClient({
  url: process.env.TURSO_DATABASE_URL.replace(/^libsql:\/\//, "https://"),
  authToken: process.env.TURSO_AUTH_TOKEN,
});

const statements = [];
const backup = { bodies: [], choices: [] };
const problems = [];

const ids = Object.keys(BODY);
const bodies = new Map();
for (let i = 0; i < ids.length; i += 50) {
  const chunk = ids.slice(i, i + 50);
  const r = await db.execute({
    sql: `SELECT id, body FROM Question WHERE id IN (${chunk.map(() => "?").join(",")})`,
    args: chunk,
  });
  for (const row of r.rows) bodies.set(row.id, row.body);
}

for (const [id, edits] of Object.entries(BODY)) {
  const old = bodies.get(id);
  if (old == null) {
    problems.push(`${id}: question not found`);
    continue;
  }
  // Saved from the admin form, a body may hold "\r\n" breaks.
  let next = old.replace(/\r\n?/g, "\n");
  let ok = true;
  for (const [from, to] of edits) {
    const n = next.split(from).length - 1;
    if (n !== 1) {
      problems.push(`${id}: expected the text once, found it ${n} times: ${JSON.stringify(from.slice(0, 60))}`);
      ok = false;
      break;
    }
    next = next.replace(from, () => to);
  }
  if (!ok) continue;
  console.log(`\n# ${id}\n${next}`);
  backup.bodies.push({ id, body: old });
  statements.push({ sql: "UPDATE Question SET body = ? WHERE id = ?", args: [next, id] });
}

for (const [qid, pairs] of Object.entries(CHOICES)) {
  const r = await db.execute({ sql: `SELECT id, text FROM Choice WHERE questionId = ? ORDER BY "order"`, args: [qid] });
  if (r.rows.length !== pairs.length || r.rows.some((c, i) => c.text !== pairs[i][0])) {
    problems.push(`${qid}: options are not the ones expected - left alone`);
    continue;
  }
  console.log(`\n# ${qid} options\n${pairs.map((p) => `  ${p[1]}`).join("\n")}`);
  for (const [i, c] of r.rows.entries()) {
    backup.choices.push({ id: c.id, text: c.text });
    statements.push({ sql: "UPDATE Choice SET text = ? WHERE id = ?", args: [pairs[i][1], c.id] });
  }
}

console.log(`\n${backup.bodies.length} question texts and ${backup.choices.length} options to rewrite`);
if (problems.length) {
  console.log(`${problems.length} problems:\n  ${problems.join("\n  ")}`);
  process.exit(1);
}
if (DRY_RUN) process.exit(0);

const backupDir = path.join(HERE, "backups");
fs.mkdirSync(backupDir, { recursive: true });
const file = path.join(backupDir, `table-bodies-${new Date().toISOString().replace(/[:.]/g, "-")}.json`);
fs.writeFileSync(file, JSON.stringify(backup, null, 1));
await db.batch(statements, "write");
console.log(`rewrote them; old text saved to ${path.relative(process.cwd(), file)}`);
