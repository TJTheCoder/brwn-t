/**
 * Share command metadata from a common spot to be used for both runtime
 * and registration.
 */

export const MEME_COMMAND = {
  name: 'meme',
  description: 'Drop a D&D related meme in this channel.',
};

export const INVITE_COMMAND = {
  name: 'invite',
  description: 'Get an invite link to add the bot to your server.',
};

export const REGISTER_COMMAND = {
  name: 'register',
  description: 'Register your display name.',
  options: [
    {
      type: 3, // STRING
      name: 'name',
      description: 'Your display name.',
      required: true,
    },
  ],
};

export const PROFILE_COMMAND = {
  name: 'profile',
  description: 'View your profile or someone else’s.',
  options: [
    {
      type: 6, // USER
      name: 'user',
      description: 'Whose profile do you want to view?',
      required: false,
    },
  ],
};

export const DEPOSIT_COMMAND = {
  name: 'deposit',
  description: 'Deposit credits into your account.',
  options: [
    {
      type: 4, // INTEGER
      name: 'amount',
      description: 'Amount of credits to deposit.',
      required: true,
    },
  ],
};

export const WITHDRAW_COMMAND = {
  name: 'withdraw',
  description: 'Withdraw credits from your account.',
  options: [
    {
      type: 4, // INTEGER
      name: 'amount',
      description: 'Amount of credits to withdraw.',
      required: true,
    },
  ],
};

export const MOONMATCH_COMMAND = {
  name: 'moonmatch',
  description: 'Gamble credits in a lunar dice game.',
  options: [
    {
      type: 4, // INTEGER
      name: 'amount',
      description: 'Amount of credits to gamble.',
      required: true,
    },
  ],
};

export const ROULETTE_COMMAND = {
  name: 'roulette',
  description: 'Bet on red or black in roulette.',
  options: [
    {
      type: 4, // INTEGER
      name: 'amount',
      description: 'Amount of credits to bet.',
      required: true,
    },
    {
      type: 3, // STRING
      name: 'color',
      description: 'Choose red or black.',
      required: true,
      choices: [
        { name: 'Red', value: 'red' },
        { name: 'Black', value: 'black' },
      ],
    },
  ],
};

export const INVEST_COMMAND = {
  name: 'invest',
  description: 'Invest credits into a NASDAQ stock.',
  options: [
    {
      type: 4, // INTEGER
      name: 'amount',
      description: 'Amount of credits to invest.',
      required: true,
    },
    {
      type: 3, // STRING
      name: 'symbol',
      description: 'NASDAQ stock symbol (e.g., AAPL).',
      required: true,
    },
  ],
};
