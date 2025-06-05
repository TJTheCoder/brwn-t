const suits = ['♠', '♥', '♦', '♣'];
const values = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'];

function drawCard() {
  const value = values[Math.floor(Math.random() * values.length)];
  const suit = suits[Math.floor(Math.random() * suits.length)];
  return { value, suit };
}

function cardToString(card) {
  return `${card.value}${card.suit}`;
}

function calculateTotal(cards) {
  let total = 0;
  let aces = 0;
  for (const c of cards) {
    if (['J', 'Q', 'K'].includes(c.value)) total += 10;
    else if (c.value === 'A') {
      total += 11;
      aces += 1;
    } else total += parseInt(c.value);
  }
  while (total > 21 && aces > 0) {
    total -= 10;
    aces -= 1;
  }
  return total;
}

export { drawCard, cardToString, calculateTotal };
