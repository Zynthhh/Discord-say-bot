const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const { THEME_COLOR, noPermissionEmbed } = require('../utils/embedBuilder');
const { hasPermission } = require('../utils/permissionCheck');
const { t, getLang } = require('../utils/i18n');
const { readData } = require('../utils/storage');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('help')
    .setDescription('Zobrazí všechny příkazy / Show all commands'),

  async execute(interaction) {
    if (!hasPermission(interaction.member, 'help')) {
      return interaction.reply({ embeds: [noPermissionEmbed()], ephemeral: true });
    }

    const guildId = interaction.guild.id;

    // Check if setup was done
    const settings  = readData('settings.json');
    const setupDone = !!settings[guildId]?.language;

    const embed = new EmbedBuilder()
      .setColor(THEME_COLOR)
      .setTitle(t(guildId, 'help_title'))
      .setDescription(t(guildId, 'help_desc'))
      .setThumbnail(interaction.client.user.displayAvatarURL())
      .addFields(
        // ⚠️ Setup warning if not configured yet
        ...(!setupDone ? [{
          name: '━━━━━━━━━━━━━━━━━━━━━━',
          value: t(guildId, 'help_setup_warning'),
        }] : []),
        { name: t(guildId, 'help_cat_setup'),      value: t(guildId, 'help_setup_val') },
        { name: t(guildId, 'help_cat_messaging'),   value: t(guildId, 'help_messaging_val') },
        { name: t(guildId, 'help_cat_moderation'),  value: t(guildId, 'help_moderation_val') },
        { name: t(guildId, 'help_cat_automation'),  value: t(guildId, 'help_automation_val') },
        { name: t(guildId, 'help_cat_perms'),       value: t(guildId, 'help_perms_val') },
      )
      .setFooter({ text: t(guildId, 'help_footer') })
      .setTimestamp();

    await interaction.reply({ embeds: [embed], ephemeral: true });
  },
};
