const {
  SlashCommandBuilder,
  EmbedBuilder,
  ActionRowBuilder,
  StringSelectMenuBuilder,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  ButtonBuilder,
  ButtonStyle
} = require('discord.js');
const db = require('../../server/db');
const {
  sendDiaryNotifications,
  sendAuthorUpdateSuccessNotification
} = require('../notifications');

const data = new SlashCommandBuilder()
  .setName('managediary')
  .setDescription('Manage existing diary entries');

function getAuthorNamesForInteraction(interaction) {
  return Array.from(new Set([
    interaction.user.globalName,
    interaction.user.username
  ].filter(Boolean)));
}

async function execute(interaction, db) {
  try {
    db.getDiariesByOwner(interaction.user.id, getAuthorNamesForInteraction(interaction), (err, diaries) => {
      if (err) {
        return interaction.reply({ 
          content: 'Error fetching diary entries.', 
          ephemeral: true 
        });
      }

      if (diaries.length === 0) {
        return interaction.reply({ 
          content: 'You have no diary entries to manage.', 
          ephemeral: true 
        });
      }

      const options = diaries.map(diary => ({
        label: diary.title.length > 100 ? `${diary.title.substring(0, 97)}...` : diary.title,
        description: `Created ${new Date(diary.created_at).toLocaleDateString()}`,
        value: diary.id.toString()
      }));

      const selectMenu = new StringSelectMenuBuilder()
        .setCustomId('diary-select')
        .setPlaceholder('Select a diary entry to manage')
        .addOptions(options);

      const row = new ActionRowBuilder().addComponents(selectMenu);

      const embed = new EmbedBuilder()
        .setColor('#0099ff')
        .setTitle('Manage Diary Entries')
        .setDescription('Select a diary entry to update or delete');

      return interaction.reply({
        embeds: [embed], 
        components: [row], 
        ephemeral: true 
      });
    });
  } catch (error) {
    console.error('Error in managediary command:', error);
    interaction.reply({ 
      content: 'An error occurred while managing diary entries.', 
      ephemeral: true 
    });
  }
}

async function handleSelectMenu(interaction) {
  const diaryId = interaction.values[0];

  db.getDiary(diaryId, async (err, diary) => {
    if (err || !diary) {
      console.error('Error fetching selected diary:', err);
      return interaction.update({
        content: 'Unable to load that diary entry.',
        embeds: [],
        components: []
      });
    }

    const authorNames = getAuthorNamesForInteraction(interaction);
    const isOwner = diary.author_id === interaction.user.id
      || (!diary.author_id && authorNames.includes(diary.author));

    if (!isOwner) {
      return interaction.update({
        content: 'You can only manage your own diary entries.',
        embeds: [],
        components: []
      });
    }

    const updateButton = new ButtonBuilder()
      .setCustomId(`managediary:update:${diaryId}`)
      .setLabel('Update')
      .setStyle(ButtonStyle.Primary);

    const deleteButton = new ButtonBuilder()
      .setCustomId(`managediary:delete:${diaryId}`)
      .setLabel('Delete')
      .setStyle(ButtonStyle.Danger);

    const row = new ActionRowBuilder().addComponents(updateButton, deleteButton);

    const preview = diary.content.length > 300
      ? `${diary.content.slice(0, 297)}...`
      : diary.content;

    const embed = new EmbedBuilder()
      .setColor('#0099ff')
      .setTitle(diary.title)
      .setDescription(preview || 'No content')
      .setFooter({ text: `Diary ID: ${diary.id}` });

    await interaction.update({
      content: null,
      embeds: [embed],
      components: [row]
    });
  });
}

async function handleButton(interaction, client) {
  const [, action, diaryId] = interaction.customId.split(':');

  if (!diaryId) {
    return interaction.reply({
      content: 'Invalid diary action.',
      ephemeral: true
    });
  }

  if (action === 'update') {
    db.getDiary(diaryId, async (err, diary) => {
      if (err || !diary) {
        console.error('Error fetching diary for update:', err);
        return interaction.reply({
          content: 'Unable to load that diary entry.',
          ephemeral: true
        });
      }

      const authorNames = getAuthorNamesForInteraction(interaction);
      const isOwner = diary.author_id === interaction.user.id
        || (!diary.author_id && authorNames.includes(diary.author));

      if (!isOwner) {
        return interaction.reply({
          content: 'You can only update your own diary entries.',
          ephemeral: true
        });
      }

      const modal = new ModalBuilder()
        .setCustomId(`managediary:update:${diaryId}`)
        .setTitle('Update Diary Entry');

      const contentInput = new TextInputBuilder()
        .setCustomId('content')
        .setLabel('Content')
        .setStyle(TextInputStyle.Paragraph)
        .setPlaceholder('Enter the new content...')
        .setValue(diary.content)
        .setRequired(true);

      const actionRow1 = new ActionRowBuilder().addComponents(contentInput);
      modal.addComponents(actionRow1);

      await interaction.showModal(modal);
    });
    return;
  }

  if (action === 'delete') {
    db.getDiary(diaryId, async (err, diary) => {
      if (err || !diary) {
        console.error('Error fetching diary for delete:', err);
        return interaction.reply({
          content: 'Unable to load that diary entry.',
          ephemeral: true
        });
      }

      const authorNames = getAuthorNamesForInteraction(interaction);
      const isOwner = diary.author_id === interaction.user.id
        || (!diary.author_id && authorNames.includes(diary.author));

      if (!isOwner) {
        return interaction.reply({
          content: 'You can only delete your own diary entries.',
          ephemeral: true
        });
      }

    const modal = new ModalBuilder()
      .setCustomId(`managediary:delete:${diaryId}`)
      .setTitle('Confirm Deletion');

    const confirmInput = new TextInputBuilder()
      .setCustomId('confirm')
      .setLabel('Type "DELETE" to confirm')
      .setStyle(TextInputStyle.Short)
      .setPlaceholder('DELETE')
      .setRequired(true);

    const actionRow1 = new ActionRowBuilder().addComponents(confirmInput);
    modal.addComponents(actionRow1);

      await interaction.showModal(modal);
    });
  }
}

async function handleModal(interaction, client) {
  const [, action, diaryId] = interaction.customId.split(':');

  if (!diaryId) {
    return interaction.reply({
      content: 'Invalid diary form submission.',
      ephemeral: true
    });
  }

  if (action === 'update') {
    const content = interaction.fields.getTextInputValue('content').trim();

    if (!content) {
      return interaction.reply({
        content: 'Diary content cannot be empty.',
        ephemeral: true
      });
    }

    db.getDiary(diaryId, (fetchErr, diary) => {
      if (fetchErr || !diary) {
        console.error('Error fetching diary before update:', fetchErr);
        return interaction.reply({
          content: 'Diary entry not found.',
          ephemeral: true
        });
      }

      db.updateDiaryOwned(
        diaryId,
        interaction.user.id,
        getAuthorNamesForInteraction(interaction),
        content,
        async (err, result) => {
        if (err) {
          console.error('Error updating diary:', err);
          return interaction.reply({
            content: `Error updating diary entry: ${err.message}`,
            ephemeral: true
          });
        }

        if (result.changes === 0) {
          return interaction.reply({
            content: 'Diary entry not found.',
            ephemeral: true
          });
        }

        await interaction.reply({
          content: 'Diary entry updated successfully!',
          ephemeral: true
        });

        await sendDiaryNotifications({
          baseUrl: process.env.BASE_URL,
          client,
          action: 'updated',
          author: diary.author || 'Unknown',
          excludeUserId: interaction.user.id
        });

        await sendAuthorUpdateSuccessNotification({
          title: diary.title,
          client,
          userId: interaction.user.id
        });
      });
    });
    return;
  }

  if (action === 'delete') {
    const confirmText = interaction.fields.getTextInputValue('confirm').trim();

    if (confirmText !== 'DELETE') {
      return interaction.reply({
        content: 'Deletion cancelled. Please type "DELETE" exactly to confirm.',
        ephemeral: true
      });
    }

    db.deleteDiaryOwned(diaryId, interaction.user.id, getAuthorNamesForInteraction(interaction), (err, result) => {
      if (err) {
        console.error('Error deleting diary:', err);
        return interaction.reply({
          content: `Error deleting diary entry: ${err.message}`,
          ephemeral: true
        });
      }

      if (result.changes === 0) {
        return interaction.reply({
          content: 'Diary entry not found.',
          ephemeral: true
        });
      }

      return interaction.reply({
        content: 'Diary entry deleted successfully!',
        ephemeral: true
      });
    });
  }
}

async function handleInteraction(interaction, client) {
  if (interaction.isStringSelectMenu() && interaction.customId === 'diary-select') {
    return handleSelectMenu(interaction);
  }

  if (interaction.isButton() && interaction.customId.startsWith('managediary:')) {
    return handleButton(interaction, client);
  }

  if (interaction.isModalSubmit() && interaction.customId.startsWith('managediary:')) {
    return handleModal(interaction, client);
  }
}

module.exports = { data, execute, handleInteraction };
