/**
 * The core server that runs on a Cloudflare worker.
 */

import { AutoRouter } from 'itty-router';
import {
  InteractionResponseType,
  InteractionType,
  verifyKey,
} from 'discord-interactions';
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
  ROLL_COMMAND,
} from './commands.js';
import { getCuteUrl } from './reddit.js';
import { InteractionResponseFlags } from 'discord-interactions';
import { 
  evaluateMonster,
  evaluateEncounter,
  rollExpression,
 } from './evaluate.js';

class JsonResponse extends Response {
  constructor(body, init) {
    const jsonBody = JSON.stringify(body);
    init = init || {
      headers: {
        'content-type': 'application/json;charset=UTF-8',
      },
    };
    super(jsonBody, init);
  }
}

const router = AutoRouter();

/**
 * A simple :wave: hello page to verify the worker is working.
 */
router.get('/', (request, env) => {
  return new Response(`👋 ${env.DISCORD_APPLICATION_ID}`);
});

/**
 * Main route for all requests sent from Discord.  All incoming messages will
 * include a JSON payload described here:
 * https://discord.com/developers/docs/interactions/receiving-and-responding#interaction-object
 */
router.post('/', async (request, env) => {
  const { isValid, interaction } = await server.verifyDiscordRequest(
    request,
    env,
  );
  if (!isValid || !interaction) {
    return new Response('Bad request signature.', { status: 401 });
  }

  if (interaction.type === InteractionType.APPLICATION_COMMAND) {
    switch (interaction.data.name.toLowerCase()) {

      case MEME_COMMAND.name.toLowerCase(): {
        const cuteUrl = await getCuteUrl();
        return new JsonResponse({
          type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
          data: {
            content: cuteUrl,
          },
        });
      }

      case INVITE_COMMAND.name.toLowerCase(): {
        const applicationId = env.DISCORD_APPLICATION_ID;
        const INVITE_URL = `https://discord.com/oauth2/authorize?client_id=${applicationId}&scope=applications.commands`;
        return new JsonResponse({
          type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
          data: {
            content: INVITE_URL,
          },
        });
      }

      case REGISTER_COMMAND.name.toLowerCase(): {
        const userId = interaction.member?.user.id || interaction.user?.id;
        const name = interaction.data?.options?.find(opt => opt.name === 'name')?.value;

        if (!userId || !name) {
          return new JsonResponse({
            type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
            data: {
              content: "Missing user ID or name parameter.",
            },
          });
        }

        const key = `${userId}.txt`;
        const existing = await env.USER_DATA.get(key);

        if (existing) {
          const lines = existing.split('\n');
          lines[0] = name;
          await env.USER_DATA.put(key, lines.join('\n'));
        } else {
          await env.USER_DATA.put(key, name);
        }

        return new JsonResponse({
          type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
          data: {
            content: `✅ Registered as **${name}**.`,
          },
        });
      }

      case PROFILE_COMMAND.name.toLowerCase(): {
        const targetUser = interaction.data?.options?.find(o => o.name === 'user')?.value;
        const userId = targetUser || interaction.member?.user.id || interaction.user?.id;
        const key = `${userId}.txt`;

        try {
          const value = await env.USER_DATA.get(key);

          const content = value
            ? `🪪 **Profile for <@${userId}>:**\n\`\`\`\n${value}\n\`\`\``
            : `❌ No profile found for that user.`;

          return new JsonResponse({
            type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
            data: {
              content,
              allowed_mentions: { parse: [] }, // prevent pings
            },
          });
        } catch (err) {
          console.error('KV read error in /profile:', err);
          return new JsonResponse({
            type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
            data: {
              content: `⚠️ Internal error while retrieving the profile.`,
            },
          });
        }
      }

      case DEPOSIT_COMMAND.name.toLowerCase(): {
        const userId = interaction.member?.user.id || interaction.user?.id;
        const amount = interaction.data.options.find(o => o.name === 'amount')?.value;
        const key = `${userId}.txt`;

        if (amount <= 0) {
          return new JsonResponse({
            type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
            data: {
              content: `❌ You must deposit a positive amount.`,
            },
          });
        }

        const value = await env.USER_DATA.get(key) || '';
        const lines = value.split('\n');
        const name = lines[0] || 'Unnamed';
        const balance = parseInt(lines[1] || '0', 10);
        const newBalance = balance + amount;

        lines[0] = name;
        lines[1] = `${newBalance}`;
        await env.USER_DATA.put(key, lines.join('\n'));

        return new JsonResponse({
          type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
          data: {
            content: `💰 Deposited ${amount} credits. New balance: ${newBalance}.`,
          },
        });
      }

      case WITHDRAW_COMMAND.name.toLowerCase(): {
        const userId = interaction.member?.user.id || interaction.user?.id;
        const amount = interaction.data.options.find(o => o.name === 'amount')?.value;
        const key = `${userId}.txt`;

        if (amount <= 0) {
          return new JsonResponse({
            type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
            data: {
              content: `❌ You must withdraw a positive amount.`,
            },
          });
        }

        const value = await env.USER_DATA.get(key) || '';
        const lines = value.split('\n');
        const name = lines[0] || 'Unnamed';
        const balance = parseInt(lines[1] || '0', 10);

        if (balance < amount) {
          return new JsonResponse({
            type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
            data: {
              content: `❌ Insufficient funds. Your balance is ${balance}.`,
            },
          });
        }

        const newBalance = balance - amount;
        lines[0] = name;
        lines[1] = `${newBalance}`;
        await env.USER_DATA.put(key, lines.join('\n'));

        return new JsonResponse({
          type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
          data: {
            content: `💸 Withdrew ${amount} credits. New balance: ${newBalance}.`,
          },
        });
      }

      case MOONMATCH_COMMAND.name.toLowerCase(): {
        const userId = interaction.member?.user.id || interaction.user?.id;
        const key = `${userId}.txt`;

        try {
          const value = await env.USER_DATA.get(key);

          if (!value) {
            return new JsonResponse({
              type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
              data: {
                content: `❌ You are not registered yet. Use /register first.`,
              },
            });
          }

          const lines = value.split('\n');
          const name = lines[0] || 'Unnamed';
          const balance = parseInt(lines[1] || '0', 10);

          const options = interaction.data?.options || [];
          const amount = options.find(o => o.name === 'amount')?.value;

          if (amount == null || amount <= 0) {
            return new JsonResponse({
              type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
              data: {
                content: `❌ You must enter a positive amount to bet.`,
              },
            });
          }

          if (amount > balance) {
            return new JsonResponse({
              type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
              data: {
                content: `❌ You cannot bet more credits than you have. Current balance: ${balance}.`,
              },
            });
          }

          // 🎲 Roll and count moons
          const rolls = [1, 2, 3].map(() => Math.floor(Math.random() * 6) + 1);
          const moons = rolls.filter(r => r === 1).length;

          // 💰 Compute reward/loss
          let reward = 0;
          switch (moons) {
            case 1: reward = amount; break;
            case 2: reward = amount * 2; break;
            case 3: reward = amount * 3; break;
            default: reward = -amount; break;
          }

          const newBalance = balance + reward;
          lines[1] = `${newBalance}`;
          await env.USER_DATA.put(key, lines.join('\n'));

          const resultLine = moons === 0
            ? `🌑 No moons! You lost ${amount} credits.`
            : `🌙 You rolled ${moons} moon${moons > 1 ? 's' : ''} and won ${reward} credits!`;

          return new JsonResponse({
            type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
            data: {
              content: `🎲 You rolled: [${rolls.join(', ')}]\n${resultLine}\n💼 Your new balance is ${newBalance} credits.`,
            },
          });
        } catch (err) {
          console.error('KV error in /moonmatch:', err);
          return new JsonResponse({
            type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
            data: {
              content: `⚠️ Internal error while processing your gamble.`,
            },
          });
        }
      }

      case ROULETTE_COMMAND.name.toLowerCase(): {
        const userId = interaction.member?.user.id || interaction.user?.id;
        const key = `${userId}.txt`;

        try {
          const value = await env.USER_DATA.get(key);

          if (!value) {
            return new JsonResponse({
              type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
              data: {
                content: `❌ You are not registered yet. Use /register first.`,
              },
            });
          }

          const lines = value.split('\n');
          const name = lines[0] || 'Unnamed';
          const balance = parseInt(lines[1] || '0', 10);

          const options = interaction.data?.options || [];
          const amount = options.find(o => o.name === 'amount')?.value;
          const colorChoice = options.find(o => o.name === 'color')?.value?.toLowerCase();

          if (amount == null || amount <= 0) {
            return new JsonResponse({
              type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
              data: {
                content: `❌ You must bet a positive amount.`,
              },
            });
          }

          if (amount > balance) {
            return new JsonResponse({
              type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
              data: {
                content: `❌ You cannot bet more credits than you have. Your current balance is ${balance}.`,
              },
            });
          }

          if (!['red', 'black'].includes(colorChoice)) {
            return new JsonResponse({
              type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
              data: {
                content: `❌ Invalid color choice. Please pick either "red" or "black".`,
              },
            });
          }

          // 🎲 Roll between 1 and 38
          const roll = Math.floor(Math.random() * 38) + 1;

          // 🎨 Determine rolled color
          let rolledColor = '';
          if (roll >= 37) {
            rolledColor = 'green';
          } else if (roll % 2 === 0) {
            rolledColor = 'red';
          } else {
            rolledColor = 'black';
          }

          // ✅ Determine win/loss
          const win = colorChoice === rolledColor;
          const reward = win ? amount : -amount;
          const newBalance = balance + reward;

          // 💾 Update balance
          lines[1] = `${newBalance}`;
          await env.USER_DATA.put(key, lines.join('\n'));

          // 📢 Result message
          const resultMsg = win
            ? `✅ You guessed correctly and won ${amount} credits!`
            : `❌ You guessed ${colorChoice}, but it was ${rolledColor}. You lost ${amount} credits.`;

          return new JsonResponse({
            type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
            data: {
              content:
                `🎯 The wheel landed on **${roll} (${rolledColor})**.\n` +
                `${resultMsg}\n` +
                `💼 Your new balance is ${newBalance} credits.`,
            },
          });
        } catch (err) {
          console.error('KV read error in /roulette:', err);
          return new JsonResponse({
            type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
            data: {
              content: `⚠️ Internal error while processing your roulette spin.`,
            },
          });
        }
      }

      case EVALUATE_COMMAND.name.toLowerCase(): {
        const opts = Object.fromEntries(interaction.data.options.map(o => [o.name, o.value]));
        const { ac, hp, atk, dpr, save, caster } = opts;

        const result = evaluateMonster(ac, hp, atk, dpr, save, caster);

        return new JsonResponse({
          type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
          data: {
            content: [
              `📊 **Combat Evaluation**`,
              `Defensive CR: ${result.defCR}`,
              `Offensive CR: ${result.offCR}`,
              `🎯 Final CR: **${result.finalCR}**`,
              `🎖 Proficiency Bonus: +${result.profBonus}`,
            ].join('\n'),
          },
        });
      }

      case SMR_COMMAND.name.toLowerCase(): {
        const crs = interaction.data.options.find(o => o.name === 'crs')?.value;

        try {
          const result = evaluateEncounter(crs);

          return new JsonResponse({
            type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
            data: {
              content: [
                `📊 **Suggested Mission Rating**`,
                `🧟 Monster Count: ${result.monsterCount}`,
                `💥 Total Base XP: ${result.totalXP}`,
                `🔁 Multiplier: ×${result.multiplier}`,
                `⚖️ Adjusted XP: ${result.adjustedXP}`,
                `🧠 Suggested Party Level: **Level ${result.closestPartyLevel}** (budget: ${result.partyXPBudget})`,
              ].join('\n'),
            },
          });
        } catch (err) {
          console.error('SMR error:', err);
          return new JsonResponse({
            type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
            data: {
              content: `⚠️ Error: ${err.message || 'Invalid input.'}`,
            },
          });
        }
      }

      case ROLL_COMMAND.name.toLowerCase(): {
        const opts = Object.fromEntries(interaction.data.options.map(o => [o.name, o.value]));
        const { expression, threshold, repeats = 1 } = opts;

        try {
          const results = [];
          let successCount = 0;

          for (let i = 0; i < repeats; i++) {
            const { total, breakdown } = rollExpression(expression);
            const passed = threshold !== undefined && total >= threshold;
            if (passed) successCount++;
            results.push(`🎲 **Roll ${i + 1}** → ${total} (${breakdown.join(' + ')})${threshold !== undefined ? passed ? ' ✅' : ' ❌' : ''}`);
          }

          const summary = threshold !== undefined
            ? `\n🎯 **Passed ${successCount} out of ${repeats} threshold checks (${threshold})**`
            : '';

          return new JsonResponse({
            type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
            data: {
              content: results.join('\n') + summary,
            },
          });
        } catch (err) {
          console.error('Roll error:', err);
          return new JsonResponse({
            type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
            data: {
              content: `⚠️ Error: ${err.message || 'Invalid roll expression.'}`,
            },
          });
        }
      }

      // case MEME_COMMAND.name.toLowerCase(): {
      //   const cuteUrl = await getCuteUrl();
      //   return new JsonResponse({
      //     type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
      //     data: {
      //       content: cuteUrl,
      //     },
      //   });
      // }

      default:
        return new JsonResponse({ error: 'Unknown command' }, { status: 400 });
    }
  }

  console.error('Unknown Type');
  return new JsonResponse({ error: 'Unknown Type' }, { status: 400 });
});
router.all('*', () => new Response('Not Found.', { status: 404 }));

async function verifyDiscordRequest(request, env) {
  const signature = request.headers.get('x-signature-ed25519');
  const timestamp = request.headers.get('x-signature-timestamp');
  const body = await request.text();
  const isValidRequest =
    signature &&
    timestamp &&
    (await verifyKey(body, signature, timestamp, env.DISCORD_PUBLIC_KEY));
  if (!isValidRequest) {
    return { isValid: false };
  }

  return { interaction: JSON.parse(body), isValid: true };
}

const server = {
  verifyDiscordRequest,
  fetch: router.fetch,
};

export default server;
