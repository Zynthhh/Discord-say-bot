const {
  SlashCommandBuilder,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ChannelSelectMenuBuilder,
  StringSelectMenuBuilder,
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
    .setName('buttonsay')
    .setDescription('Zpráva s interaktivními tlačítky / Message with interactive buttons')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages),

  async execute(interaction) {
    if (!hasPermission(interaction.member, 'buttonsay')) {
      return interaction.reply({ embeds: [noPermissionEmbed()], ephemeral: true });
    }

    const gid = interaction.guild.id;
    pending.set(interaction.user.id, { buttons: [], gid });

    const modal = new ModalBuilder().setCustomId('buttonsay_text_modal').setTitle(t(gid, 'bs_step1_title'));
    modal.addComponents(
      new ActionRowBuilder().addComponents(
        new TextInputBuilder().setCustomId('buttonsay_text').setLabel(t(gid, 'bs_msg_text')).setStyle(TextInputStyle.Paragraph).setRequired(true).setMaxLength(2000),
      ),
    );
    await interaction.showModal(modal);
  },

  async handleModal(interaction) {
    const id    = interaction.customId;
    const state = pending.get(interaction.user.id);
    const gid   = state?.gid ?? interaction.guild.id;

    if (id === 'buttonsay_text_modal') {
      if (!state) return interaction.reply({ embeds: [errorEmbed(t(gid, 'expired'), t(gid, 'bs_expired'))], ephemeral: true });
      state.text = interaction.fields.getTextInputValue('buttonsay_text');
      pending.set(interaction.user.id, state);
      return showButtonManager(interaction, state);
    }

    if (id === 'buttonsay_add_modal') {
      if (!state) return interaction.reply({ embeds: [errorEmbed(t(gid, 'expired'), t(gid, 'bs_expired'))], ephemeral: true });
      state.buttons.push({
        label: interaction.fields.getTextInputValue('btn_label'),
        value: interaction.fields.getTextInputValue('btn_value'),
        style: state.pendingStyle,
        type:  state.pendingType,
      });
      delete state.pendingStyle;
      delete state.pendingType;
      pending.set(interaction.user.id, state);
      return showButtonManager(interaction, state, true);
    }
  },

  async handleButton(interaction) {
    const id    = interaction.customId;
    const state = pending.get(interaction.user.id);
    const gid   = state?.gid ?? interaction.guild.id;

    if (id === 'buttonsay_add') {
      if (!state) return interaction.reply({ embeds: [errorEmbed(t(gid, 'expired'), t(gid, 'bs_expired'))], ephemeral: true });

      const styleRow = new ActionRowBuilder().addComponents(
        new StringSelectMenuBuilder().setCustomId('buttonsay_styleselect').setPlaceholder(t(gid, 'bs_style_select')).addOptions([
          { label: t(gid, 'bs_primary'),   value: 'primary' },
          { label: t(gid, 'bs_secondary'), value: 'secondary' },
          { label: t(gid, 'bs_success'),   value: 'success' },
          { label: t(gid, 'bs_danger'),    value: 'danger' },
        ]),
      );
      const typeRow = new ActionRowBuilder().addComponents(
        new StringSelectMenuBuilder().setCustomId('buttonsay_typeselect').setPlaceholder(t(gid, 'bs_type_select')).addOptions([
          { label: t(gid, 'bs_link_type'),   value: 'link' },
          { label: t(gid, 'bs_action_type'), value: 'interaction' },
        ]),
      );

      const embed = new EmbedBuilder().setColor(THEME_COLOR).setTitle(t(gid, 'bs_add_title')).setTimestamp();
      return interaction.update({ embeds: [embed], components: [styleRow, typeRow] });
    }

    if (id === 'buttonsay_send') {
      if (!state) return;
      const row = new ActionRowBuilder().addComponents(
        new ChannelSelectMenuBuilder().setCustomId('buttonsay_channelselect').setPlaceholder(t(gid, 'bs_channel_desc')).addChannelTypes(ChannelType.GuildText),
      );
      const embed = new EmbedBuilder().setColor(THEME_COLOR).setTitle(t(gid, 'bs_channel_title')).setDescription(t(gid, 'bs_channel_desc')).setTimestamp();
      return interaction.update({ embeds: [embed], components: [row] });
    }

    if (id.startsWith('btn_action_')) {
      const gid2 = interaction.guild.id;
      return interaction.reply({ content: `🖱️ ${t(gid2, 'bs_clicked')}: \`${id.replace('btn_action_', '')}\``, ephemeral: true });
    }
  },

  async handleSelect(interaction) {
    const id    = interaction.customId;
    const state = pending.get(interaction.user.id);
    const gid   = state?.gid ?? interaction.guild.id;

    if (id === 'buttonsay_styleselect') {
      if (!state) return;
      state.pendingStyle = interaction.values[0];
      pending.set(interaction.user.id, state);
      if (state.pendingType) return openButtonModal(interaction, state, gid);
      return interaction.update({ embeds: [new EmbedBuilder().setColor(THEME_COLOR).setTitle(t(gid, 'bs_add_title')).setTimestamp()] });
    }

    if (id === 'buttonsay_typeselect') {
      if (!state) return;
      state.pendingType = interaction.values[0];
      pending.set(interaction.user.id, state);
      if (state.pendingStyle) return openButtonModal(interaction, state, gid);
      return interaction.update({ embeds: [new EmbedBuilder().setColor(THEME_COLOR).setTitle(t(gid, 'bs_add_title')).setTimestamp()] });
    }

    if (id === 'buttonsay_channelselect') {
      if (!state) return;
      const channelId = interaction.values[0];
      const channel   = interaction.guild.channels.cache.get(channelId);
      if (!channel) return interaction.update({ embeds: [errorEmbed(t(gid, 'not_found'), '')], components: [] });

      const embed = new EmbedBuilder().setColor(THEME_COLOR).setDescription(state.text).setTimestamp();
      await channel.send({ embeds: [embed], components: buildButtonRows(state.buttons) });
      pending.delete(interaction.user.id);

      const success = new EmbedBuilder().setColor(0x57F287).setTitle(t(gid, 'bs_sent')).setDescription(`${t(gid, 'bs_sent_desc')} <#${channelId}>.`).setTimestamp();
      return interaction.update({ embeds: [success], components: [] });
    }
  },
};

async function openButtonModal(interaction, state, gid) {
  const modal = new ModalBuilder().setCustomId('buttonsay_add_modal').setTitle(t(gid, 'bs_modal_title'));
  modal.addComponents(
    new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('btn_label').setLabel(t(gid, 'bs_label')).setStyle(TextInputStyle.Short).setRequired(true).setMaxLength(80)),
    new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('btn_value').setLabel(state.pendingType === 'link' ? t(gid, 'bs_value_url') : t(gid, 'bs_value_id')).setStyle(TextInputStyle.Short).setRequired(true).setMaxLength(200)),
  );
  await interaction.showModal(modal);
}

function buildButtonRows(buttons) {
  const rows = [];
  for (let i = 0; i < buttons.length; i += 5) {
    const row = new ActionRowBuilder().addComponents(
      buttons.slice(i, i + 5).map(btn =>
        btn.type === 'link'
          ? new ButtonBuilder().setLabel(btn.label).setStyle(ButtonStyle.Link).setURL(btn.value)
          : new ButtonBuilder().setLabel(btn.label).setStyle(styleFromString(btn.style)).setCustomId(`btn_action_${btn.value}`),
      ),
    );
    rows.push(row);
  }
  return rows;
}

function styleFromString(s) {
  return { primary: ButtonStyle.Primary, secondary: ButtonStyle.Secondary, success: ButtonStyle.Success, danger: ButtonStyle.Danger }[s] ?? ButtonStyle.Secondary;
}

async function showButtonManager(interaction, state, isUpdate = false) {
  const gid     = state.gid;
  const btnList = state.buttons.length
    ? state.buttons.map((b, i) => `\`${i + 1}.\` **${b.label}** — ${b.type === 'link' ? `[link](${b.value})` : `\`${b.value}\``} (${b.style})`).join('\n')
    : t(gid, 'bs_no_buttons');

  const embed = new EmbedBuilder().setColor(THEME_COLOR).setTitle(t(gid, 'bs_step1_title'))
    .addFields(
      { name: t(gid, 'bs_msg_text'), value: `\`\`\`${state.text.substring(0, 200)}\`\`\`` },
      { name: `${t(gid, 'bs_buttons')} (${state.buttons.length}/25)`, value: btnList },
    )
    .setFooter({ text: t(gid, 'bs_footer') }).setTimestamp();

  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId('buttonsay_add').setLabel(t(gid, 'bs_add')).setStyle(ButtonStyle.Primary).setDisabled(state.buttons.length >= 25),
    new ButtonBuilder().setCustomId('buttonsay_send').setLabel(t(gid, 'bs_send')).setStyle(ButtonStyle.Success),
  );

  if (isUpdate) return interaction.update({ embeds: [embed], components: [row] });
  return interaction.reply({ embeds: [embed], components: [row], ephemeral: true });
}
