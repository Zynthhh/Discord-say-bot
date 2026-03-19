const {
  SlashCommandBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  ChannelSelectMenuBuilder,
  RoleSelectMenuBuilder,
  EmbedBuilder,
  PermissionFlagsBits,
  ChannelType,
} = require('discord.js');

const { COLOR_MAP, noPermissionEmbed, errorEmbed } = require('../utils/embedBuilder');
const { hasPermission } = require('../utils/permissionCheck');
const { t } = require('../utils/i18n');

const pending = new Map();

module.exports = {
  data: new SlashCommandBuilder()
    .setName('say')
    .setDescription('Vytvoří a odešle oznámení / Create and send an announcement')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages),

  async execute(interaction) {
    if (!hasPermission(interaction.member, 'say')) {
      return interaction.reply({ embeds: [noPermissionEmbed()], ephemeral: true });
    }

    const gid = interaction.guild.id;
    const colorButtons = Object.keys(COLOR_MAP).map(name =>
      new ButtonBuilder()
        .setCustomId(`say_color_${name}`)
        .setLabel(name.charAt(0).toUpperCase() + name.slice(1))
        .setStyle(getButtonStyle(name)),
    );

    const rows = [];
    for (let i = 0; i < colorButtons.length; i += 5) {
      rows.push(new ActionRowBuilder().addComponents(colorButtons.slice(i, i + 5)));
    }

    const embed = new EmbedBuilder()
      .setColor(0x5865F2)
      .setTitle(t(gid, 'say_step1_title'))
      .setDescription(t(gid, 'say_step1_desc'))
      .setTimestamp();

    await interaction.reply({ embeds: [embed], components: rows, ephemeral: true });
  },

  async handleButton(interaction) {
    const id  = interaction.customId;
    const gid = interaction.guild.id;

    if (id.startsWith('say_color_')) {
      const color = id.replace('say_color_', '');
      pending.set(interaction.user.id, { color, gid });

      const modal = new ModalBuilder()
        .setCustomId('say_modal')
        .setTitle(t(gid, 'say_modal_title'));

      modal.addComponents(
        new ActionRowBuilder().addComponents(
          new TextInputBuilder().setCustomId('say_title').setLabel(t(gid, 'say_modal_msgtitle')).setStyle(TextInputStyle.Short).setRequired(true).setMaxLength(256),
        ),
        new ActionRowBuilder().addComponents(
          new TextInputBuilder().setCustomId('say_content').setLabel(t(gid, 'say_modal_content')).setStyle(TextInputStyle.Paragraph).setRequired(true).setMaxLength(4000),
        ),
      );

      return interaction.showModal(modal);
    }

    if (id.startsWith('say_ping_')) {
      const state = pending.get(interaction.user.id);
      if (!state) return interaction.reply({ embeds: [errorEmbed(t(gid, 'expired'), t(gid, 'expired_desc'))], ephemeral: true });

      const pingChoice = id.replace('say_ping_', '');
      state.pingChoice = pingChoice;
      pending.set(interaction.user.id, state);

      if (pingChoice === 'role') {
        const row = new ActionRowBuilder().addComponents(
          new RoleSelectMenuBuilder().setCustomId('say_roleselect').setPlaceholder(t(gid, 'say_step4_desc')),
        );
        const embed = new EmbedBuilder().setColor(0x5865F2).setTitle(t(gid, 'say_step4_title')).setDescription(t(gid, 'say_step4_desc')).setTimestamp();
        return interaction.update({ embeds: [embed], components: [row] });
      }

      const pingText = pingChoice === 'everyone' ? '@everyone' : pingChoice === 'here' ? '@here' : '';
      return sendAnnouncement(interaction, state, pingText);
    }
  },

  async handleModal(interaction) {
    if (interaction.customId !== 'say_modal') return;

    const state = pending.get(interaction.user.id);
    const gid   = interaction.guild.id;
    if (!state) return interaction.reply({ embeds: [errorEmbed(t(gid, 'expired'), t(gid, 'expired_desc'))], ephemeral: true });

    state.title   = interaction.fields.getTextInputValue('say_title');
    state.content = interaction.fields.getTextInputValue('say_content');
    pending.set(interaction.user.id, state);

    const row = new ActionRowBuilder().addComponents(
      new ChannelSelectMenuBuilder().setCustomId('say_channelselect').setPlaceholder(t(gid, 'say_step2_desc')).addChannelTypes(ChannelType.GuildText),
    );

    const embed = new EmbedBuilder().setColor(COLOR_MAP[state.color] ?? 0x5865F2).setTitle(t(gid, 'say_step2_title')).setDescription(t(gid, 'say_step2_desc')).setTimestamp();
    return interaction.reply({ embeds: [embed], components: [row], ephemeral: true });
  },

  async handleSelect(interaction) {
    const id  = interaction.customId;
    const gid = interaction.guild.id;

    if (id === 'say_channelselect') {
      const state = pending.get(interaction.user.id);
      if (!state) return interaction.reply({ embeds: [errorEmbed(t(gid, 'expired'), t(gid, 'expired_desc'))], ephemeral: true });

      state.channelId = interaction.values[0];
      pending.set(interaction.user.id, state);

      const pingRow = new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId('say_ping_everyone').setLabel(t(gid, 'say_ping_everyone')).setStyle(ButtonStyle.Danger),
        new ButtonBuilder().setCustomId('say_ping_here').setLabel(t(gid, 'say_ping_here')).setStyle(ButtonStyle.Primary),
        new ButtonBuilder().setCustomId('say_ping_role').setLabel(t(gid, 'say_ping_role')).setStyle(ButtonStyle.Secondary),
        new ButtonBuilder().setCustomId('say_ping_none').setLabel(t(gid, 'say_ping_none')).setStyle(ButtonStyle.Secondary),
      );

      const embed = new EmbedBuilder().setColor(0x5865F2).setTitle(t(gid, 'say_step3_title')).setDescription(t(gid, 'say_step3_desc')).setTimestamp();
      return interaction.update({ embeds: [embed], components: [pingRow] });
    }

    if (id === 'say_roleselect') {
      const state = pending.get(interaction.user.id);
      if (!state) return;
      return sendAnnouncement(interaction, state, `<@&${interaction.values[0]}>`);
    }
  },
};

async function sendAnnouncement(interaction, state, content) {
  const gid     = interaction.guild.id;
  const channel = interaction.guild.channels.cache.get(state.channelId);
  if (!channel) return interaction.update({ embeds: [errorEmbed(t(gid, 'not_found'), t(gid, 'say_ch_not_found'))], components: [] });

  const embed = new EmbedBuilder()
    .setColor(COLOR_MAP[state.color] ?? 0x5865F2)
    .setTitle(state.title)
    .setDescription(state.content)
    .setFooter({ text: `${t(gid, 'say_footer')} ${interaction.user.tag}` })
    .setTimestamp();

  await channel.send({ content: content || undefined, embeds: [embed] });
  pending.delete(interaction.user.id);

  const success = new EmbedBuilder().setColor(0x57F287).setTitle(t(gid, 'say_sent')).setDescription(`${t(gid, 'say_sent_desc')} <#${state.channelId}>.`).setTimestamp();
  return interaction.update({ embeds: [success], components: [] });
}

function getButtonStyle(color) {
  return { blue: ButtonStyle.Primary, green: ButtonStyle.Success, red: ButtonStyle.Danger }[color] ?? ButtonStyle.Secondary;
}
