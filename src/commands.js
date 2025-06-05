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
    {
      type: 4, // INTEGER
      name: 'moon',
      description: 'Which number (1–6) you want your moon to be.',
      required: false,
      choices: [1, 2, 3, 4, 5, 6].map(n => ({ name: String(n), value: n })),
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

export const EVALUATE_COMMAND = {
  name: 'evaluate',
  description: 'Evaluate a monster’s estimated challenge rating.',
  options: [
    { type: 4, name: 'ac', description: 'Armor Class', required: true },
    { type: 4, name: 'hp', description: 'Hit Points', required: true },
    { type: 4, name: 'atk', description: 'Attack Bonus', required: true },
    { type: 4, name: 'dpr', description: 'Damage per Round (avg. across 3)', required: true },
    { type: 4, name: 'save', description: 'Save DC (if caster)', required: true },
    { type: 5, name: 'caster', description: 'Is the monster a caster?', required: true },
  ],
};

export const SMR_COMMAND = {
  name: 'smr',
  description: 'Get the suggested mission level for a group of CRs.',
  options: [
    {
      type: 3, // STRING
      name: 'crs',
      description: 'Comma-separated list of CRs (e.g., 1, 1/2, 1/2, 2).',
      required: true,
    },
  ],
};

export const ROLL_COMMAND = {
  name: 'roll',
  description: 'Roll dice using an expression with optional advantage/disadvantage.',
  options: [
    {
      type: 3, // STRING
      name: 'expression',
      description: 'The roll expression (e.g., 1d6+3, a2d20-1).',
      required: true,
    },
    {
      type: 4, // INTEGER
      name: 'threshold',
      description: 'Optional threshold to test success against.',
      required: false,
    },
    {
      type: 4, // INTEGER
      name: 'repeats',
      description: 'How many times to repeat the roll expression.',
      required: false,
    },
    {
      type: 5, // BOOLEAN
      name: 'sum',
      description: 'If true, displays the total sum of all rolls.',
      required: false,
    },
  ],
};

export const MACRO_COMMAND = {
  name: 'macro',
  description: 'Create, update, run, list, or delete a macro.',
  options: [
    {
      type: 3, // STRING
      name: 'name',
      description: 'Name of the macro.',
      required: true,
    },
    {
      type: 3, // STRING
      name: 'commands',
      description: 'The command sequence to save (semicolon-separated).',
      required: false,
    },
    {
      type: 3, // STRING
      name: 'mode',
      description: 'Special edit modes.',
      required: false,
      choices: [
        { name: 'list', value: 'list' },
        { name: 'delete', value: 'delete' },
        { name: 'wipe', value: 'wipe' },
      ],
    },
    {
      type: 3, // STRING
      name: 'vars',
      description: 'Variable substitutions in format x=10 y=name.',
      required: false,
    },
  ],
};

export const BLACKJACK_COMMAND = {
  name: 'blackjack',
  description: 'Play blackjack against the dealer.',
  options: [
    {
      type: 4, // INTEGER
      name: 'amount',
      description: 'Amount of credits to bet.',
      required: true,
    },
  ],
};

export const ALL_COMMANDS = [
  MEME_COMMAND,
  INVITE_COMMAND,
  REGISTER_COMMAND,
  PROFILE_COMMAND,
  DEPOSIT_COMMAND,
  WITHDRAW_COMMAND,
  MOONMATCH_COMMAND,
  ROULETTE_COMMAND,
  EVALUATE_COMMAND,
  SMR_COMMAND,
  ROLL_COMMAND,
  MACRO_COMMAND,
  BLACKJACK_COMMAND,
];
