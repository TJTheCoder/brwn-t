import { InteractionResponseType } from 'discord-interactions';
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
  MACRO_COMMAND,
  BLACKJACK_COMMAND,
} from './commands.js';
import { getCuteUrl } from './reddit.js';
import { 
  evaluateMonster,
  evaluateEncounter,
  rollExpression,
 } from './evaluate.js';
 import {
  drawCard,
  cardToString,
  calculateTotal
} from './blackjack.js';


class JsonResponse extends Response {
  constructor(body, init = {}) {
    const jsonBody = JSON.stringify(body);
    init.headers = init.headers || {
      'content-type': 'application/json;charset=UTF-8',
    };
    super(jsonBody, init);
  }
}

function parseOptionsFromCommand(_commandName, text) {
  const tokens = text.trim().split(/\s+/);
  const options = [];
  let currentName = null;
  let currentValueParts = [];

  for (const token of tokens) {
    if (token.endsWith(':')) {
      if (currentName) {
        options.push({ name: currentName, value: currentValueParts.join(' ') });
        currentValueParts = [];
      }
      currentName = token.slice(0, -1);
    } else if (currentName) {
      currentValueParts.push(token);
    }
  }

  if (currentName) {
    options.push({ name: currentName, value: currentValueParts.join(' ') });
  }

  // Clean up values (type detection + mention parsing)
  return options.map(({ name, value }) => {
    const mentionMatch = /^<@(\d+)>$/.exec(value);
    if (mentionMatch) return { name, value: mentionMatch[1] };

    if (/^(true|false)$/i.test(value)) {
    return { name, value: value.toLowerCase() === 'true' };
    }

    const numVal = Number(value);
    if (!isNaN(numVal) && /^\d+(\.\d+)?$/.test(value)) {
    return { name, value: numVal };
    }

    return { name, value };
  });
}

export async function simulateMacroExecution(lines, interaction, env) {
  const results = [];
  const rawResults = [];

  for (let i = 0; i < lines.length; i++) {
    let line = lines[i].trim();
    if (!line.startsWith('/')) continue;

    // === Inject $count(...) substitutions ===
    line = line.replace(/\$count\((.+?)\)/g, (_, needle) => {
      const joined = rawResults.join('\n');
      const count = joined.split(needle).length - 1;
      return count.toString();
    });

    const [name, ...args] = line.slice(1).split(/\s+/);
    const fakeOptions = parseOptionsFromCommand(name, args.join(' ')) || [];

    // Build resolved users if needed
    const userOptions = fakeOptions.filter(o => o.name === 'user' && /^\d+$/.test(o.value));
    const resolvedUsers = {};
    for (const opt of userOptions) {
      resolvedUsers[opt.value] = {
        id: opt.value,
        username: `@User${opt.value}`,
        global_name: `@User${opt.value}`,
      };
    }

    const fakeInteraction = {
      ...interaction,
      data: { name, options: fakeOptions },
      resolved: userOptions.length > 0 ? { users: resolvedUsers } : undefined,
    };

    try {
      const response = await handleInteraction(fakeInteraction, env);
      const json = await response.json();
      const content = json?.data?.content || '[no output]';
      results.push(content);
      rawResults.push(content);
    } catch (err) {
      results.push(`⚠️ Error: ${err.message}`);
      rawResults.push('');
    }
  }

  return results;
}

export async function handleInteraction(interaction, env) {
    if (interaction.type === 2) {
        const commandName = interaction.data.name.toLowerCase();

        switch (commandName) {
            case MEME_COMMAND.name.toLowerCase(): {
            try {
            const cuteUrl = await getCuteUrl();
            return new JsonResponse({
                type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
                data: { content: cuteUrl },
            });
            } catch (err) {
            console.error('Meme fetch error:', err);
            return new JsonResponse({
                type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
                data: { content: '⚠️ Failed to fetch meme.' },
            });
            }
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
                ? `🪪 **Profile for <@${userId}>:**\n${value}`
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

            if (typeof amount !== 'number' || isNaN(amount)) {
            return new JsonResponse({
                type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
                data: {
                content: `❌ Invalid or missing amount.`,
                },
            });
            }

            if (amount < 0) {
                return new JsonResponse({
                type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
                data: {
                    content: `❌ You cannot deposit a negative amount.`,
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

            if (typeof amount !== 'number' || isNaN(amount)) {
            return new JsonResponse({
                type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
                data: {
                content: `❌ Invalid or missing amount.`,
                },
            });
            }

            if (amount < 0) {
                return new JsonResponse({
                type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
                data: {
                    content: `❌ You cannot withdraw a negative amount.`,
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
                const moon = options.find(o => o.name === 'moon')?.value ?? 1;

                if (moon < 1 || moon > 6) {
                return new JsonResponse({
                    type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
                    data: { content: `❌ Moon number must be between 1 and 6.` },
                });
                }

                if (amount == null || amount < 0) {
                return new JsonResponse({
                    type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
                    data: {
                    content: `❌ You cannot bet a negative amount.`,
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
                const moons = rolls.filter(r => r === moon).length;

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
                    content: `🎲 You rolled: [${rolls.join(', ')}]\nYour moon number: **${moon}**\n${resultLine}\n💼 Your new balance is ${newBalance} credits.`,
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

                if (amount == null || amount < 0) {
                return new JsonResponse({
                    type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
                    data: {
                    content: `❌ You cannot bet a negative amount.`,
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
            const { expression, threshold, repeats = 1, sum = false } = opts;

            try {
                const results = [];
                let successCount = 0;
                let totalSum = 0;

                for (let i = 0; i < repeats; i++) {
                const { total, breakdown } = rollExpression(expression);
                const passed = threshold !== undefined && total >= threshold;
                if (passed) successCount++;
                totalSum += total;

                results.push(
                    `🎲 **Roll ${i + 1}** → ${total} (${breakdown.join(' + ')})${
                    threshold !== undefined ? (passed ? ' ✅' : ' ❌') : ''
                    }`
                );
                }

                const summary = [];

                if (threshold !== undefined) {
                summary.push(`🎯 Passed ${successCount} out of ${repeats} threshold checks (${threshold})`);
                }

                if (sum === true) {
                summary.push(`🧮 Total Sum: ${totalSum}`);
                }

                return new JsonResponse({
                type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
                data: {
                    content: results.join('\n') + (summary.length ? `\n\n${summary.join('\n')}` : ''),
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

            case MACRO_COMMAND.name.toLowerCase(): {
            const userId = interaction.member?.user.id || interaction.user?.id;
            const options = interaction.data.options || [];

            const name = options.find(o => o.name === 'name')?.value;
            const commands = options.find(o => o.name === 'commands')?.value;
            const mode = options.find(o => o.name === 'mode')?.value;

            const key = `${userId}_macro.txt`;
            const raw = await env.USER_DATA.get(key) || '';

            const macroMap = Object.fromEntries(
                raw.split('\n').filter(Boolean).map(line => {
                const [n, ...rest] = line.split('=');
                return [n.trim(), rest.join('=').trim()];
                })
            );

            // === MODE: list ===
            if (mode === 'list') {
            const entries = Object.entries(macroMap);
            return new JsonResponse({
                type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
                data: {
                content: entries.length
                    ? `📜 **Your Macros:**\n` +
                    entries
                        .map(([key, val]) => `- \`${key}\`: ${val}`)
                        .join('\n')
                    : `📭 You don't have any macros yet.`,
                },
            });
            }

            // === MODE: delete ===
            if (mode === 'delete') {
                if (macroMap[name]) {
                delete macroMap[name];
                const updated = Object.entries(macroMap)
                    .map(([k, v]) => `${k}=${v}`)
                    .join('\n');
                await env.USER_DATA.put(key, updated);

                return new JsonResponse({
                    type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
                    data: { content: `🗑️ Macro \`${name}\` deleted.` },
                });
                } else {
                return new JsonResponse({
                    type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
                    data: { content: `❌ No macro found with the name \`${name}\`.` },
                });
                }
            }

            // === MODE: wipe ===
            if (mode === 'wipe') {
            await env.USER_DATA.delete(key);
            return new JsonResponse({
                type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
                data: { content: `🧼 All macros deleted.` },
            });
            }

            // === CREATE/UPDATE ===
            if (commands !== undefined) {
                macroMap[name] = commands;
                const updated = Object.entries(macroMap)
                .map(([k, v]) => `${k}=${v}`)
                .join('\n');
                await env.USER_DATA.put(key, updated);

                return new JsonResponse({
                type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
                data: {
                    content: `💾 Macro \`${name}\` saved successfully.`,
                },
                });
            }

            // === EXECUTE ===
            const macro = macroMap[name];
            if (!macro) {
            return new JsonResponse({
                type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
                data: {
                content: `❌ No macro found with the name \`${name}\`.`,
                },
            });
            }

            const varsRaw = options.find(o => o.name === 'vars')?.value;

            const varMap = {};
            if (varsRaw) {
            const regex = /(\w+)\s*=\s*([^=]+?)(?=\s+\w+\s*=|$)/g;
            let match;
            while ((match = regex.exec(varsRaw)) !== null) {
                const [, key, value] = match;
                varMap[key] = value.trim();
            }
            }

            // Replace ?x-style placeholders
            const expanded = macro.replace(/\?(\w+)/g, (_, v) =>
            varMap[v] !== undefined ? varMap[v] : `?${v}`
            );

            // Execute each command in order
            const lines = expanded.split(';').map(s => s.trim()).filter(Boolean);
            const outputs = await simulateMacroExecution(lines, interaction, env);

            return new JsonResponse({
            type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
            data: {
                content: `▶️ Executed macro \`${name}\`:\n\n${outputs.join('\n\n')}`,
            },
            });
            }

            case BLACKJACK_COMMAND.name.toLowerCase(): {
            const userId = interaction.member?.user.id || interaction.user?.id;
            const amount = interaction.data.options.find(o => o.name === 'amount')?.value;
            const key = `${userId}.txt`;
            if (amount < 0) {
                return new JsonResponse({ type: 4, data: { content: `❌ Cannot bet a negative amount.` } });
            }

            const data = await env.USER_DATA.get(key);
            if (!data) {
                return new JsonResponse({ type: 4, data: { content: `❌ You are not registered yet.` } });
            }

            const lines = data.split('\n');
            const balance = parseInt(lines[1] || '0', 10);
            if (amount > balance) {
                return new JsonResponse({ type: 4, data: { content: `❌ Insufficient funds.` } });
            }

            const playerHand = [drawCard(), drawCard()];
            const dealerHand = [drawCard(), drawCard()];

            const playerTotal = calculateTotal(playerHand);
            const dealerTotal = calculateTotal([dealerHand[0]]); // only reveal one card

            // Save game state
            const gameKey = `bj_${userId}`;
            await env.USER_DATA.put(gameKey, JSON.stringify({
                bet: amount,
                playerHand,
                dealerHand
            }));

            return new JsonResponse({
                type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
                data: {
                content:
                    `🃏 Blackjack Game Started!\n\n` +
                    `🧍 You: ${playerHand.map(cardToString).join(', ')} (Total: ${playerTotal})\n` +
                    `🎲 Dealer shows: ${cardToString(dealerHand[0])}\n\n` +
                    `What will you do?`,
                components: [{
                    type: 1, // ACTION_ROW
                    components: [
                    {
                        type: 2, // BUTTON
                        style: 1, // PRIMARY
                        custom_id: `bj_hit_${userId}`,
                        label: 'Hit',
                    },
                    {
                        type: 2, // BUTTON
                        style: 2, // SECONDARY
                        custom_id: `bj_stand_${userId}`,
                        label: 'Stand',
                    }
                    ]
                }]
                }
            });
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

    if (interaction.type === 3) {
    const customId = interaction.data.custom_id;

    if (!customId.startsWith('bj_')) {
        return new JsonResponse({ error: 'Unknown button' }, { status: 400 });
    }

    const [, action, uid] = customId.split('_');
    const userId = interaction.member?.user.id || interaction.user?.id;
    if (uid !== userId) {
        return new JsonResponse({
        type: 4,
        data: {
            content: `❌ This isn't your game.`,
            flags: 64, // Ephemeral
        },
        });
    }

    const gameKey = `bj_${userId}`;
    const saved = await env.USER_DATA.get(gameKey);
    if (!saved) {
        return new JsonResponse({
        type: 4,
        data: { content: `⚠️ No active game.` }
        });
    }

    const game = JSON.parse(saved);
    const { playerHand, dealerHand, bet } = game;

    if (action === 'hit') {
        playerHand.push(drawCard());
        const total = calculateTotal(playerHand);

        if (total > 21) {
        // Player busts
        const data = await env.USER_DATA.get(`${userId}.txt`);
        const lines = data.split('\n');
        lines[1] = `${parseInt(lines[1] || '0', 10) - bet}`;
        await env.USER_DATA.put(`${userId}.txt`, lines.join('\n'));
        await env.USER_DATA.delete(gameKey);

        return new JsonResponse({
            type: 4, // Edit original message
            data: {
            content:
                `🧍 You drew ${cardToString(playerHand[playerHand.length - 1])}.\n` +
                `💥 You busted with ${calculateTotal(playerHand)}! Dealer wins.\n\n` +
                `💸 You lost ${bet} credits.`,
            components: [],
            },
        });
        }

        // Save new state
        game.playerHand = playerHand;
        await env.USER_DATA.put(gameKey, JSON.stringify(game));

        return new JsonResponse({
        type: 4,
        data: {
            content:
            `🧍 You drew ${cardToString(playerHand[playerHand.length - 1])}.\n` +
            `Your hand: ${playerHand.map(cardToString).join(', ')} (Total: ${total})\n\n` +
            `🎲 Dealer shows: ${cardToString(dealerHand[0])}`,
            components: [{
            type: 1,
            components: [
                {
                type: 2,
                style: 1,
                custom_id: `bj_hit_${userId}`,
                label: 'Hit',
                },
                {
                type: 2,
                style: 2,
                custom_id: `bj_stand_${userId}`,
                label: 'Stand',
                }
            ]
            }]
        }
        });
    }

    if (action === 'stand') {
        while (true) {
        let total = calculateTotal(dealerHand);
        const soft = dealerHand.some(c => c.value === 'A') && total >= 17 && total <= 21;
        if (total >= 17 || soft) break;
        dealerHand.push(drawCard());
        }

        const playerTotal = calculateTotal(playerHand);
        const dealerTotal = calculateTotal(dealerHand);

        let result = '';
        let delta = 0;

        if (dealerTotal > 21 || playerTotal > dealerTotal) {
        result = `✅ You win! Gained ${bet} credits.`;
        delta = bet;
        } else if (playerTotal < dealerTotal) {
        result = `❌ Dealer wins. Lost ${bet} credits.`;
        delta = -bet;
        } else {
        result = `🤝 It's a tie! No credits lost.`;
        delta = 0;
        }

        const data = await env.USER_DATA.get(`${userId}.txt`);
        const lines = data.split('\n');
        const balance = parseInt(lines[1] || '0', 10);
        lines[1] = `${balance + delta}`;
        await env.USER_DATA.put(`${userId}.txt`, lines.join('\n'));
        await env.USER_DATA.delete(gameKey);

        return new JsonResponse({
        type: 4,
        data: {
            content:
            `🧍 Your hand: ${playerHand.map(cardToString).join(', ')} (Total: ${playerTotal})\n` +
            `🎲 Dealer hand: ${dealerHand.map(cardToString).join(', ')} (Total: ${dealerTotal})\n\n` +
            result,
            components: [],
        }
        });
    }
    }
}