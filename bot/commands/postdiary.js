const {
  SlashCommandBuilder,
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle
} = require('discord.js');
const {
  sendDiaryNotifications,
  sendAuthorSuccessNotification
} = require('../notifications');

const data = new SlashCommandBuilder()
  .setName('postdiary')
  .setDescription('Post a new diary entry')
  .addStringOption(option =>
    option.setName('title')
      .setDescription('The title of the diary entry')
      .setRequired(true))
  .addStringOption(option =>
    option.setName('content')
      .setDescription('The content of the diary entry')
      .setRequired(true));

async function execute(interaction, db, baseUrl, client) {
  try {
    const title = interaction.options.getString('title');
    const content = interaction.options.getString('content');
    const author = interaction.user.globalName || interaction.user.username;
    const authorId = interaction.user.id;

    db.addDiary(title, content, author, authorId, async (err, result) => {
      if (err) {
        return interaction.reply({ 
          content: 'Error saving diary entry.', 
          ephemeral: true 
        });
      }

      // Send confirmation
      const embed = new EmbedBuilder()
        .setColor('#00ff00')
        .setTitle('Diary Entry Posted!')
        .setDescription(`**${title}**`)
        .setFooter({ 
          text: `Created ${new Date().toLocaleString()} by ${author}`,
          iconURL: interaction.user.displayAvatarURL()
        });

      const row = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setLabel('Click Here To Read')
          .setStyle(ButtonStyle.Link)
          .setURL(baseUrl || 'https://rayyan.arepp.cloud')
      );

      interaction.reply({
        embeds: [embed],
        components: [row]
      });

      await sendDiaryNotifications({
        baseUrl,
        client,
        action: 'posted',
        author,
        excludeUserId: interaction.user.id
      });

      await sendAuthorSuccessNotification({
        title,
        baseUrl: 'https://rayyan.arepp.cloud',
        client,
        userId: interaction.user.id
      });
    });
  } catch (error) {
    console.error('Error in postdiary command:', error);
    interaction.reply({ 
      content: 'An error occurred while posting your diary entry.', 
      ephemeral: true 
    });
  }
}

module.exports = { data, execute };
