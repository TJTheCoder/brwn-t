import {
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
  AUTOBATTLE_COMMAND,
} from './commands.js';
import dotenv from 'dotenv';
import process from 'node:process';
import { REST } from '@discordjs/rest';
import { Routes } from 'discord-api-types/v10';

/**
 * This file is meant to be run from the command line, and is not used by the
 * application server.  It's allowed to use node.js primitives, and only needs
 * to be run once.
 */

dotenv.config({ path: '.dev.vars' });

const token = process.env.DISCORD_TOKEN;
const applicationId = process.env.DISCORD_APPLICATION_ID;

if (!token) {
  throw new Error('The DISCORD_TOKEN environment variable is required.');
}
if (!applicationId) {
  throw new Error(
    'The DISCORD_APPLICATION_ID environment variable is required.',
  );
}

// Delete all global commands before registering per-guild ones
const rest = new REST({ version: '10' }).setToken(token);

try {
  await rest.put(Routes.applicationCommands(applicationId), { body: [] });
  console.log('✅ Successfully deleted all global commands.');
} catch (err) {
  console.error('❌ Failed to delete global commands:', err);
}

/**
 * Register all commands globally.  This can take o(minutes), so wait until
 * you're sure these are the commands you want.
 */
// const url = `https://discord.com/api/v10/applications/${applicationId}/commands`;
const guildId = process.env.DISCORD_GUILD_ID; // Add this to .dev.vars
const url = `https://discord.com/api/v10/applications/${applicationId}/guilds/${guildId}/commands`;

const response = await fetch(url, {
  headers: {
    'Content-Type': 'application/json',
    Authorization: `Bot ${token}`,
  },
  method: 'PUT',
  body: JSON.stringify([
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
    AUTOBATTLE_COMMAND,
  ]),
});

if (response.ok) {
  console.log('Registered all commands');
  const data = await response.json();
  console.log(JSON.stringify(data, null, 2));
} else {
  console.error('Error registering commands');
  let errorText = `Error registering commands \n ${response.url}: ${response.status} ${response.statusText}`;
  try {
    const error = await response.text();
    if (error) {
      errorText = `${errorText} \n\n ${error}`;
    }
  } catch (err) {
    console.error('Error reading body from request:', err);
  }
  console.error(errorText);
}
