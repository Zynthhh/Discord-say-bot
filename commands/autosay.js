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

const { readData, writeData } = require('../utils/storage');
const { noPermissionEmbed, errorEmbed, successEmbed, THEME_COLOR } = require('../utils/embedBuilder');
const { hasPermission } = require('../utils/permissionCheck');
const { t } = require('../utils/i18n');

const pending   = new Map();
const intervals = new Map();

module.exports = {
  data: new SlashCommandBuilder()
    .setName('autosay')
    .setDescription('Automatické opakující se zprávy / Repeating automatic messages')
    .addSubcommand(sub => sub.setName('create').setDescription('Vytvořit / Create'))
    .addSubcommand(sub => sub.setName('list').setDescription('Zobrazit / List'))
    .addSubcommand(sub =>
      sub.setName('stop').setDescription('Zastavit / Stop')
         .addStringOption(opt => opt.setName('id').setDescription('Autosay ID').setRequired(true)),
    )
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages),

  async execute(interaction) {
    if (!hasPermission(interaction.member, 'autosay')) {
      return interaction.reply({ embeds: [noPermissionEmbed()], ephemeral: true });
    }

    const sub = interaction.options.getSubcommand();
    const gid = interaction.guild.id;

    if (sub === 'create') {
      pending.set(interaction.user.id, { gid });
      const modal = new ModalBuilder().setCustomId('autosay_modal').setTitle(t(gid, 'as_modal_title'));
      modal.addComponents(
        new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('autosay_title').setLabel(t(gid, 'as_modal_msgtitle')).setStyle(TextInputStyle.Short).setRequired(false).setMaxLength(256)),
        new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('autosay_content').setLabel(t(gid, 'as_modal_content')).setStyle(TextInputStyle.Paragraph).setRequired(true).setMaxLength(4000)),
      );
      return interaction.showModal(modal);
    }

    if (sub === 'list') {
      const data    = readData('autosay.json');
      const entries = Object.entries(data).filter(([, v]) => v.guildId === gid);
      if (!entries.length) return interaction.reply({ embeds: [successEmbed(t(gid, 'success'), t(gid, 'as_no_active'))], ephemeral: true });

      const lines = entries.map(([id, v]) => `**ID:** \`${id}\`\n📌 <#${v.channelId}> — ${t(gid, 'as_every')} **${v.intervalMin}m**\n📝 ${v.content.substring(0, 60)}...`).join('\n\n');
      return interaction.reply({ embeds: [new EmbedBuilder().setColor(THEME_COLOR).setTitle(t(gid, 'as_list_title')).setDescription(lines).setTimestamp()], ephemeral: true });
    }

    if (sub === 'stop') {
      const id   = interaction.options.getString('id');
      const data = readData('autosay.json');
      if (!data[id] || data[id].guildId !== gid) return interaction.reply({ embeds: [errorEmbed(t(gid, 'not_found'), t(gid, 'as_not_found'))], ephemeral: true });

      if (intervals.has(id)) { clearInterval(intervals.get(id)); intervals.delete(id); }
      delete data[id];
      writeData('autosay.json', data);
      return interaction.reply({ embeds: [successEmbed(t(gid, 'as_stopped'), t(gid, 'as_stopped_desc'))], ephemeral: true });
    }
  },

  async handleModal(interaction) {
    if (interaction.customId !== 'autosay_modal') return;

    const state = pending.get(interaction.user.id);
    const gid   = state?.gid ?? interaction.guild.id;
    if (!state) return interaction.reply({ embeds: [errorEmbed(t(gid, 'expired'), t(gid, 'expired_desc'))], ephemeral: true });

    state.title   = interaction.fields.getTextInputValue('autosay_title') || null;
    state.content = interaction.fields.getTextInputValue('autosay_content');
    pending.set(interaction.user.id, state);

    const row = new ActionRowBuilder().addComponents(
      new ChannelSelectMenuBuilder().setCustomId('autosay_channelselect').setPlaceholder(t(gid, 'as_ch_title')).addChannelTypes(ChannelType.GuildText),
    );
    return interaction.reply({ embeds: [new EmbedBuilder().setColor(THEME_COLOR).setTitle(t(gid, 'as_ch_title')).setTimestamp()], components: [row], ephemeral: true });
  },

  async handleSelect(interaction) {
    const id    = interaction.customId;
    const state = pending.get(interaction.user.id);
    const gid   = state?.gid ?? interaction.guild.id;

    if (id === 'autosay_channelselect') {
      if (!state) return;
      state.channelId = interaction.values[0];
      pending.set(interaction.user.id, state);

      const row = new ActionRowBuilder().addComponents(
        new StringSelectMenuBuilder().setCustomId('autosay_intervalselect').setPlaceholder(t(gid, 'as_interval_title')).addOptions([
          { label: '5 min',  value: '5' },
          { label: '10 min', value: '10' },
          { label: '15 min', value: '15' },
          { label: '30 min', value: '30' },
          { label: '1 h',    value: '60' },
          { label: '2 h',    value: '120' },
          { label: '6 h',    value: '360' },
          { label: '12 h',   value: '720' },
          { label: '24 h',   value: '1440' },
        ]),
      );
      return interaction.update({ embeds: [new EmbedBuilder().setColor(THEME_COLOR).setTitle(t(gid, 'as_interval_title')).setDescription(`<#${state.channelId}>`).setTimestamp()], components: [row] });
    }

    if (id === 'autosay_intervalselect') {
      if (!state) return;
      const intervalMin = parseInt(interaction.values[0], 10);
      const asId        = `as_${Date.now()}`;
      const data        = readData('autosay.json');

      data[asId] = { guildId: gid, channelId: state.channelId, content: state.content, title: state.title, intervalMin, createdBy: interaction.user.id, createdAt: Date.now() };
      writeData('autosay.json', data);
      pending.delete(interaction.user.id);

      startAutosay(interaction.client, asId, data[asId]);

      const embed = new EmbedBuilder().setColor(0x57F287).setTitle(t(gid, 'as_created'))
        .addFields(
          { name: t(gid, 'as_field_id'),       value: `\`${asId}\``, inline: true },
          { name: t(gid, 'as_field_channel'),   value: `<#${state.channelId}>`, inline: true },
          { name: t(gid, 'as_field_interval'),  value: `${t(gid, 'as_every')} ${intervalMin}m`, inline: true },
          { name: t(gid, 'as_field_stop'),      value: `/autosay stop id:${asId}` },
        ).setTimestamp();

      return interaction.update({ embeds: [embed], components: [] });
    }
  },

  restoreAutosays(client) {
    const data = readData('autosay.json');
    for (const [id, cfg] of Object.entries(data)) startAutosay(client, id, cfg);
    if (Object.keys(data).length > 0) console.log(`🔄 Restored ${Object.keys(data).length} autosay(s).`);
  },

  intervals,
};

function startAutosay(client, id, cfg) {
  if (intervals.has(id)) return;
  const timer = setInterval(async () => {
    try {
      const guild   = client.guilds.cache.get(cfg.guildId);
      const channel = guild?.channels.cache.get(cfg.channelId);
      if (!channel) return;
      const embed = new EmbedBuilder().setColor(THEME_COLOR).setDescription(cfg.content).setTimestamp();
      if (cfg.title) embed.setTitle(cfg.title);
      await channel.send({ embeds: [embed] });
    } catch (err) { console.error(`autosay (${id}):`, err); }
  }, cfg.intervalMin * 60_000);
  intervals.set(id, timer);
}
