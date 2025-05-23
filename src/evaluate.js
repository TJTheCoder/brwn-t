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

function rollDie(sides, adv = 0) {
  if (adv === 0) return Math.floor(Math.random() * sides) + 1;
  const r1 = Math.floor(Math.random() * sides) + 1;
  const r2 = Math.floor(Math.random() * sides) + 1;
  return adv === 1 ? Math.max(r1, r2) : Math.min(r1, r2);
}

export function rollExpression(expr) {
  const tokens = expr
    .replace(/\s+/g, '')
    .match(/([ad]?[\d]*d\d+|[+-]?\d+)/gi);

  if (!tokens) throw new Error('Invalid expression');

  let total = 0;
  let breakdown = [];

  for (let token of tokens) {
    let sign = 1;
    if (token.startsWith('+')) token = token.slice(1);
    if (token.startsWith('-')) {
      sign = -1;
      token = token.slice(1);
    }

    let adv = 0;
    if (token.startsWith('a')) {
      adv = 1;
      token = token.slice(1);
    } else if (token.startsWith('d')) {
      adv = -1;
      token = token.slice(1);
    }

    if (token.includes('d')) {
      const [countStr, sidesStr] = token.split('d');
      const count = parseInt(countStr || '1', 10);
      const sides = parseInt(sidesStr, 10);
      const rolls = [];

      for (let i = 0; i < count; i++) {
        const result = rollDie(sides, adv);
        rolls.push(result);
        total += result * sign;
      }

      breakdown.push(`${sign === -1 ? '-' : ''}${adv === 1 ? 'a' : adv === -1 ? 'd' : ''}${count}d${sides} [${rolls.join(', ')}]`);
    } else {
      const flat = parseInt(token, 10);
      total += flat * sign;
      breakdown.push(`${sign * flat}`);
    }
  }

  return { total, breakdown };
}
