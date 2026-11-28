function rollDice(expression = "1d20") {
  const clean = expression.trim().toLowerCase().replace(/\s+/g, "");
  const match = clean.match(/^(\d*)d(\d+)([+-]\d+)?$/);
  if (!match) return null;

  const count = match[1] ? parseInt(match[1], 10) : 1;
  const sides = parseInt(match[2], 10);
  const modifier = match[3] ? parseInt(match[3], 10) : 0;

  if (count < 1 || count > 20 || sides < 2 || sides > 1000) {
    return null;
  }

  const rolls = [];
  for (let i = 0; i < count; i++) {
    rolls.push(Math.floor(Math.random() * sides) + 1);
  }

  const sum = rolls.reduce((a, b) => a + b, 0);
  const total = sum + modifier;

  return {
    formula: `${count}d${sides}${modifier > 0 ? `+${modifier}` : modifier < 0 ? modifier : ""}`,
    count,
    sides,
    modifier,
    rolls,
    total,
    isCrit20: count === 1 && sides === 20 && rolls[0] === 20,
    isCritFail1: count === 1 && sides === 20 && rolls[0] === 1,
  };
}

module.exports = { rollDice };

