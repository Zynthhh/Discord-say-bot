const {
  SlashCommandBuilder,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  ActionRowBuilder,
  StringSelectMenuBuilder,
  ChannelSelectMenuBuilder,
  EmbedBuilder,
  PermissionFlagsBits,
  ChannelType,
} = require('discord.js');

const { noPermissionEmbed, errorEmbed, THEME_COLOR } = require('../utils/embedBuilder');
const { hasPermission } = require('../utils/permissionCheck');
const { t } = require('../utils/i18n');

const pending = new Map();

module.exports = {
  data: new SlashCommandBuilder()
    .setName('timermsg')
    .setDescription('Naplánuje zprávu / Schedule a delayed message')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages),

  async execute(interaction) {
    if (!hasPermission(interaction.member, 'timermsg')) {
      return interaction.reply({ embeds: [noPermissionEmbed()], ephemeral: true });
    }

    const gid = interaction.guild.id;
    pending.set(interaction.user.id, { gid });

    const modal = new ModalBuilder().setCustomId('timermsg_modal').setTitle(t(gid, 'tm_modal_title'));
    modal.addComponents(
      new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('timermsg_title').setLabel(t(gid, 'tm_modal_msgtitle')).setStyle(TextInputStyle.Short).setRequired(false).setMaxLength(256)),
      new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('timermsg_content').setLabel(t(gid, 'tm_modal_content')).setStyle(TextInputStyle.Paragraph).setRequired(true).setMaxLength(4000)),
    );
    await interaction.showModal(modal);
  },

  async handleModal(interaction) {
    if (interaction.customId !== 'timermsg_modal') return;

    const state = pending.get(interaction.user.id);
    const gid   = state?.gid ?? interaction.guild.id;
    if (!state) return interaction.reply({ embeds: [errorEmbed(t(gid, 'expired'), t(gid, 'expired_desc'))], ephemeral: true });

    state.title   = interaction.fields.getTextInputValue('timermsg_title') || null;
    state.content = interaction.fields.getTextInputValue('timermsg_content');
    pending.set(interaction.user.id, state);

    const row = new ActionRowBuilder().addComponents(
      new ChannelSelectMenuBuilder().setCustomId('timermsg_channelselect').setPlaceholder(t(gid, 'tm_ch_title')).addChannelTypes(ChannelType.GuildText),
    );
    const embed = new EmbedBuilder().setColor(THEME_COLOR).setTitle(t(gid, 'tm_ch_title')).setTimestamp();
    return interaction.reply({ embeds: [embed], components: [row], ephemeral: true });
  },

  async handleSelect(interaction) {
    const id    = interaction.customId;
    const state = pending.get(interaction.user.id);
    const gid   = state?.gid ?? interaction.guild.id;

    if (id === 'timermsg_channelselect') {
      if (!state) return;
      state.channelId = interaction.values[0];
      pending.set(interaction.user.id, state);

      const delayRow = new ActionRowBuilder().addComponents(
        new StringSelectMenuBuilder().setCustomId('timermsg_delayselect').setPlaceholder(t(gid, 'tm_delay_title')).addOptions([
          { label: '1 min',   value: '1' },
          { label: '5 min',   value: '5' },
          { label: '10 min',  value: '10' },
          { label: '15 min',  value: '15' },
          { label: '30 min',  value: '30' },
          { label: '1 h',     value: '60' },
          { label: '2 h',     value: '120' },
          { label: '6 h',     value: '360' },
          { label: '12 h',    value: '720' },
          { label: '24 h',    value: '1440' },
        ]),
      );
      const embed = new EmbedBuilder().setColor(THEME_COLOR).setTitle(t(gid, 'tm_delay_title')).setDescription(`<#${state.channelId}>`).setTimestamp();
      return interaction.update({ embeds: [embed], components: [delayRow] });
    }

    if (id === 'timermsg_delayselect') {
      if (!state) return;
      const delayMin = parseInt(interaction.values[0], 10);
      const sendTime = Date.now() + delayMin * 60_000;
      pending.delete(interaction.user.id);

      const embed = new EmbedBuilder().setColor(0x57F287).setTitle(t(gid, 'tm_scheduled'))
        .addFields(
          { name: t(gid, 'tm_field_channel'), value: `<#${state.channelId}>`, inline: true },
          { name: t(gid, 'tm_field_delay'),   value: `${delayMin} ${delayMin === 1 ? t(gid, 'tm_minute') : t(gid, 'tm_minutes')}`, inline: true },
          { name: t(gid, 'tm_field_sends'),   value: `<t:${Math.floor(sendTime / 1000)}:F>`, inline: true },
          { name: t(gid, 'tm_field_preview'), value: `\`\`\`${(state.content ?? '').substring(0, 200)}\`\`\`` },
        ).setTimestamp();

      await interaction.update({ embeds: [embed], components: [] });

      setTimeout(async () => {
        try {
          const ch = interaction.guild.channels.cache.get(state.channelId);
          if (!ch) return;
          const msgEmbed = new EmbedBuilder().setColor(THEME_COLOR).setDescription(state.content).setFooter({ text: `${t(gid, 'tm_footer')} ${interaction.user.tag}` }).setTimestamp();
          if (state.title) msgEmbed.setTitle(state.title);
          await ch.send({ embeds: [msgEmbed] });
        } catch (err) { console.error('timermsg:', err); }
      }, delayMin * 60_000);
    }
  },
};
