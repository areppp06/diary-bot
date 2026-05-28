const { Client, GatewayIntentBits, Routes, REST } = require('discord.js');
const { token, clientId, guildId, notifyUserIds, baseUrl } = require('./config');
const db = require('../server/db');

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.DirectMessages
  ]
});

// Load commands
const postDiaryCommand = require('./commands/postdiary');
const manageDiaryCommand = require('./commands/managediary');

client.once('ready', () => {
  console.log(`Logged in as ${client.user.tag}`);
  
  // Register commands
  const commands = [
    postDiaryCommand.data,
    manageDiaryCommand.data
  ];
  
  const rest = new REST({ version: '10' }).setToken(token);
  
  (async () => {
    try {
      console.log('Started refreshing application (/) commands.');
      
      await rest.put(
        Routes.applicationGuildCommands(clientId, guildId),
        { body: commands }
      );
      
      console.log('Successfully reloaded application (/) commands.');
      
    } catch (error) {
      console.error(error);
    }
  })();
});

// Handle interactions
client.on('interactionCreate', async (interaction) => {
  const { handleInteraction } = require('./commands/managediary');
  
  if (
    interaction.isStringSelectMenu() ||
    interaction.isButton() ||
    interaction.isModalSubmit()
  ) {
    return handleInteraction(interaction, client);
  }

  if (interaction.isChatInputCommand()) {
    const { commandName } = interaction;

    if (commandName === 'postdiary') {
      await postDiaryCommand.execute(interaction, db, baseUrl, client);
    } else if (commandName === 'managediary') {
      await manageDiaryCommand.execute(interaction, db);
    }
  }
});

client.login(token).catch(console.error);
