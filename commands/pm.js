const {
  SlashCommandBuilder,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  EmbedBuilder,
  PermissionFlagsBits,
} = require('discord.js');

const { noPermissionEmbed, errorEmbed, THEME_COLOR } = require('../utils/embedBuilder');
const { hasPermission } = require('../utils/permissionCheck');
const { t } = require('../utils/i18n');

const pending = new Map();

module.exports = {
  data: new SlashCommandBuilder()
    .setName('pm')
    .setDescription('Pošle soukromou zprávu uživateli / Send a private DM to a user')
    .addUserOption(opt => opt.setName('user').setDescription('Cílový uživatel / Target user').setRequired(true))
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages),

  async execute(interaction) {
    if (!hasPermission(interaction.member, 'pm')) {
      return interaction.reply({ embeds: [noPermissionEmbed()], ephemeral: true });
    }

    const gid    = interaction.guild.id;
    const target = interaction.options.getUser('user');
    if (target.bot) return interaction.reply({ embeds: [errorEmbed(t(gid, 'error_title'), t(gid, 'pm_not_bot'))], ephemeral: true });

    pending.set(interaction.user.id, { targetId: target.id, gid });

    const modal = new ModalBuilder().setCustomId('pm_modal').setTitle(t(gid, 'pm_modal_title'));
    modal.addComponents(
      new ActionRowBuilder().addComponents(
        new TextInputBuilder().setCustomId('pm_content').setLabel(t(gid, 'pm_modal_label')).setStyle(TextInputStyle.Paragraph).setRequired(true).setMaxLength(2000),
      ),
    );

    await interaction.showModal(modal);
  },

  async handleModal(interaction) {
    if (interaction.customId !== 'pm_modal') return;

    const state = pending.get(interaction.user.id);
    const gid   = state?.gid ?? interaction.guild.id;
    if (!state) return interaction.reply({ embeds: [errorEmbed(t(gid, 'expired'), t(gid, 'expired_desc'))], ephemeral: true });

    state.content = interaction.fields.getTextInputValue('pm_content');
    pending.set(interaction.user.id, state);

    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId('pm_show_name').setLabel(t(gid, 'pm_show_name')).setStyle(ButtonStyle.Primary),
      new ButtonBuilder().setCustomId('pm_anonymous').setLabel(t(gid, 'pm_anonymous')).setStyle(ButtonStyle.Secondary),
    );

    const embed = new EmbedBuilder().setColor(THEME_COLOR).setTitle(t(gid, 'pm_step_identity')).setDescription(t(gid, 'pm_step_identity_d')).setTimestamp();
    return interaction.reply({ embeds: [embed], components: [row], ephemeral: true });
  },

  async handleButton(interaction) {
    const id  = interaction.customId;
    if (!['pm_show_name', 'pm_anonymous'].includes(id)) return;

    const state = pending.get(interaction.user.id);
    const gid   = state?.gid ?? interaction.guild.id;
    if (!state) return interaction.update({ embeds: [errorEmbed(t(gid, 'expired'), t(gid, 'expired_desc'))], components: [] });

    const anonymous = id === 'pm_anonymous';
    const target    = await interaction.client.users.fetch(state.targetId).catch(() => null);
    if (!target) {
      pending.delete(interaction.user.id);
      return interaction.update({ embeds: [errorEmbed(t(gid, 'pm_user_not_found'), '')], components: [] });
    }

    const dmEmbed = new EmbedBuilder()
      .setColor(THEME_COLOR)
      .setTitle(t(gid, 'pm_dm_title'))
      .setDescription(state.content)
      .addFields({ name: t(gid, 'pm_dm_from'), value: anonymous ? t(gid, 'pm_dm_anonymous') : `**${interaction.user.tag}**` })
      .setFooter({ text: `${t(gid, 'pm_dm_server')}: ${interaction.guild.name}` })
      .setTimestamp();

    try {
      await target.send({ embeds: [dmEmbed] });
      pending.delete(interaction.user.id);

      const success = new EmbedBuilder().setColor(0x57F287).setTitle(t(gid, 'pm_sent')).setDescription(`${t(gid, 'pm_sent_desc')} **${target.tag}** ${anonymous ? `(${t(gid, 'pm_anon')})` : ''}.`).setTimestamp();
      return interaction.update({ embeds: [success], components: [] });
    } catch {
      pending.delete(interaction.user.id);
      return interaction.update({ embeds: [errorEmbed(t(gid, 'pm_failed'), t(gid, 'pm_failed_desc'))], components: [] });
    }
  },
};
