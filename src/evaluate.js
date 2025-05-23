import { 
    CR_TABLE,
    XP_BY_CR,
    ENCOUNTER_MULTIPLIER_TABLE,
    DAILY_XP_BUDGET_PER_PARTY,
 } from './table.js';

function findCRByRange(value, field) {
  for (const row of CR_TABLE) {
    const [min, max] = row[field];
    if (value >= min && value <= max) return row;
  }
  return CR_TABLE[CR_TABLE.length - 1]; // fallback to CR 30
}

function adjustCR(baseCR, actual, expected) {
  const diff = actual - expected;
  const steps = Math.floor(diff / 2);
  const index = CR_TABLE.findIndex(row => row.cr === baseCR.cr);
  const adjustedIndex = Math.max(0, Math.min(CR_TABLE.length - 1, index + steps));
  return CR_TABLE[adjustedIndex];
}

export function evaluateMonster(ac, hp, atk, dpr, save, isCaster) {
  const baseDef = findCRByRange(hp, 'hp');
  const defCR = adjustCR(baseDef, ac, baseDef.ac);

  const baseOff = findCRByRange(dpr, 'dmg');
  const offStat = isCaster ? save : atk;
  const expected = isCaster ? baseOff.save : baseOff.atk;
  const offCR = adjustCR(baseOff, offStat, expected);

  // Average CR
  const avgCR = Math.round((defCR.cr + offCR.cr) / 2 * 1000) / 1000;
  const final = CR_TABLE.reduce((closest, row) =>
    Math.abs(row.cr - avgCR) < Math.abs(closest.cr - avgCR) ? row : closest
  );

  return {
    defCR: defCR.cr,
    offCR: offCR.cr,
    finalCR: final.cr,
    profBonus: final.prof,
  };
}

export function evaluateEncounter(crString) {
  const cleaned = crString
    .split(',')
    .map(s => s.trim().replace(/\s+/g, '')) // remove spaces
    .map(s => {
      if (s === '1/8') return 0.125;
      if (s === '1/4') return 0.25;
      if (s === '1/2') return 0.5;
      return parseFloat(s);
    });

  const xpTotal = cleaned.reduce((sum, cr) => {
    const entry = XP_BY_CR.find(e => e.cr === cr);
    if (!entry) throw new Error(`Invalid CR: ${cr}`);
    return sum + entry.xp;
  }, 0);

  const monsterCount = cleaned.length;
  const multiplier = ENCOUNTER_MULTIPLIER_TABLE.find(row =>
    monsterCount >= row.min && monsterCount <= row.max
  )?.multiplier || 1;

  const adjustedXP = Math.round(xpTotal * multiplier);

  const closestParty = DAILY_XP_BUDGET_PER_PARTY.find(row => row.xp >= adjustedXP)
    || DAILY_XP_BUDGET_PER_PARTY[DAILY_XP_BUDGET_PER_PARTY.length - 1];

  return {
    monsterCount,
    totalXP: xpTotal,
    adjustedXP,
    multiplier,
    closestPartyLevel: closestParty.level,
    partyXPBudget: closestParty.xp,
  };
}

