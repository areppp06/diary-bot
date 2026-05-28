require('dotenv').config();

module.exports = {
  token: process.env.DISCORD_TOKEN,
  clientId: process.env.CLIENT_ID,
  guildId: process.env.GUILD_ID,
  notifyUserIds: process.env.NOTIFY_USER_IDS ? process.env.NOTIFY_USER_IDS.split(',') : [],
  baseUrl: process.env.BASE_URL || 'https://rayyan.arepp.cloud'
};