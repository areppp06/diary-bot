const {
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle
} = require('discord.js');
const config = require('./config');

async function sendDiaryNotifications({
  baseUrl,
  client,
  action = 'posted',
  author = 'Unknown',
  excludeUserId
}) {
  if (!client) {
    console.error('Client is not defined in sendDiaryNotifications');
    return;
  }

  const notifyUserIds = (config.notifyUserIds || [])
    .map((userId) => userId.trim())
    .filter(Boolean);

  if (notifyUserIds.length === 0) {
    console.log('No user IDs configured for notifications');
    return;
  }

  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setLabel('Read Now')
      .setStyle(ButtonStyle.Link)
      .setURL(baseUrl || config.baseUrl)
  );

  for (const userId of notifyUserIds) {
    if (excludeUserId && userId === excludeUserId) {
      continue;
    }

    try {
      const user = await client.users.fetch(userId, { force: true });
      const recipientName = user.globalName || user.username;
      const embed = new EmbedBuilder()
        .setColor('#ff69b4')
        .setDescription(
          action === 'updated'
            ? `Hey **${recipientName}**, there is an updated diary from ***${author}***. Click Read Now to check.`
            : `Hey **${recipientName}**, there is new diary from ***${author}***. Click Read Now to check.`
        );

      await user.send({
        embeds: [embed],
        components: [row]
      });
      console.log(`Notification sent to ${user.tag}`);
    } catch (error) {
      console.warn(`Failed to send notification to ${userId}:`, error.message);
      if (error.code === 50007) {
        console.warn(`User ${userId} has DMs disabled`);
      }
    }
  }
}

async function sendAuthorSuccessNotification({ title, baseUrl, client, userId }) {
  if (!client || !userId) {
    return;
  }

  try {
    const user = await client.users.fetch(userId, { force: true });
    const embed = new EmbedBuilder()
      .setColor('#00c27a')
      .setDescription(`Your diary **${title}** successfully posted. Click below to see it.`);

    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setLabel('Click Here To See')
        .setStyle(ButtonStyle.Link)
        .setURL(baseUrl || config.baseUrl)
    );

    await user.send({
      embeds: [embed],
      components: [row]
    });
  } catch (error) {
    console.warn(`Failed to send author success notification to ${userId}:`, error.message);
  }
}

async function sendAuthorUpdateSuccessNotification({ title, client, userId }) {
  if (!client || !userId) {
    return;
  }

  try {
    const user = await client.users.fetch(userId, { force: true });
    const embed = new EmbedBuilder()
      .setColor('#00c27a')
      .setDescription(`Your post **${title}** was succesfully updated`);

    await user.send({
      embeds: [embed]
    });
  } catch (error) {
    console.warn(`Failed to send author update notification to ${userId}:`, error.message);
  }
}

module.exports = {
  sendDiaryNotifications,
  sendAuthorSuccessNotification,
  sendAuthorUpdateSuccessNotification
};
