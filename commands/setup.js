const {
  SlashCommandBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  EmbedBuilder,
  PermissionFlagsBits,
} = require('discord.js');

const { t, setLang } = require('../utils/i18n');
const { hasPermission } = require('../utils/permissionCheck');
const { THEME_COLOR, SUCCESS_COLOR } = require('../utils/embedBuilder');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('setup')
    .setDescription('Nastav jazyk bota / Set the bot language')
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),

  async execute(interaction) {
    if (!interaction.member.permissions.has(PermissionFlagsBits.Administrator)) {
      return interaction.reply({
        embeds: [new EmbedBuilder().setColor(0xED4245).setTitle('❌').setDescription(t(interaction.guild.id, 'no_permission'))],
        ephemeral: true,
      });
    }

    const guildId = interaction.guild.id;

    const embed = new EmbedBuilder()
      .setColor(THEME_COLOR)
      .setTitle(t(guildId, 'setup_title'))
      .setDescription(t(guildId, 'setup_desc'))
      .setTimestamp();

    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId('setup_lang_cs')
        .setLabel('🇨🇿 Čeština')
        .setStyle(ButtonStyle.Primary),
      new ButtonBuilder()
        .setCustomId('setup_lang_en')
        .setLabel('🇬🇧 English')
        .setStyle(ButtonStyle.Secondary),
    );

    await interaction.reply({ embeds: [embed], components: [row], ephemeral: true });
  },

  async handleButton(interaction) {
    const id      = interaction.customId;
    const guildId = interaction.guild.id;

    if (id === 'setup_lang_cs') {
      setLang(guildId, 'cs');
      const embed = new EmbedBuilder()
        .setColor(SUCCESS_COLOR)
        .setTitle('⚙️ Nastavení dokončeno')
        .setDescription(t(guildId, 'setup_done_cs'))
        .setTimestamp();
      return interaction.update({ embeds: [embed], components: [] });
    }

    if (id === 'setup_lang_en') {
      setLang(guildId, 'en');
      const embed = new EmbedBuilder()
        .setColor(SUCCESS_COLOR)
        .setTitle('⚙️ Setup Complete')
        .setDescription(t(guildId, 'setup_done_en'))
        .setTimestamp();
      return interaction.update({ embeds: [embed], components: [] });
    }
  },
};
