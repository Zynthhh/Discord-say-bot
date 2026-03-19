const {
  SlashCommandBuilder,
  PermissionFlagsBits,
  EmbedBuilder,
  ChannelType,
} = require('discord.js');

const { readData, writeData } = require('../utils/storage');
const { noPermissionEmbed, errorEmbed, successEmbed, ERROR_COLOR } = require('../utils/embedBuilder');
const { hasPermission } = require('../utils/permissionCheck');
const { t } = require('../utils/i18n');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('lock')
    .setDescription('Zamkne/odemkne kanál / Lock or unlock a channel')
    .addSubcommand(sub =>
      sub.setName('add').setDescription('Zamknout kanál / Lock a channel')
         .addChannelOption(opt => opt.setName('channel').setDescription('Kanál').addChannelTypes(ChannelType.GuildText)),
    )
    .addSubcommand(sub =>
      sub.setName('remove').setDescription('Odemknout kanál / Unlock a channel')
         .addChannelOption(opt => opt.setName('channel').setDescription('Kanál').addChannelTypes(ChannelType.GuildText).setRequired(true)),
    )
    .addSubcommand(sub => sub.setName('list').setDescription('Zobrazit zamčené kanály / List locked channels'))
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageChannels),

  async execute(interaction) {
    if (!hasPermission(interaction.member, 'lock')) {
      return interaction.reply({ embeds: [noPermissionEmbed()], ephemeral: true });
    }

    const sub = interaction.options.getSubcommand();
    const gid = interaction.guild.id;

    if (sub === 'add') {
      const channel = interaction.options.getChannel('channel') ?? interaction.channel;
      const locks   = readData('locks.json');

      if (locks[channel.id]) {
        return interaction.reply({ embeds: [errorEmbed(t(gid, 'error_title'), t(gid, 'lock_already'))], ephemeral: true });
      }

      await channel.permissionOverwrites.edit(interaction.guild.roles.everyone, { SendMessages: false });

      locks[channel.id] = { guildId: gid, lockedBy: interaction.user.id, lockedAt: Date.now() };
      writeData('locks.json', locks);

      const embed = new EmbedBuilder()
        .setColor(ERROR_COLOR)
        .setTitle(t(gid, 'lock_done_title'))
        .setDescription(`<#${channel.id}> ${t(gid, 'lock_done_desc')}`)
        .addFields({ name: t(gid, 'lock_by'), value: `<@${interaction.user.id}>` })
        .setTimestamp();

      return interaction.reply({ embeds: [embed] });
    }

    if (sub === 'remove') {
      const channel = interaction.options.getChannel('channel');
      const locks   = readData('locks.json');

      if (!locks[channel.id]) {
        return interaction.reply({ embeds: [errorEmbed(t(gid, 'not_found'), t(gid, 'lock_not_locked'))], ephemeral: true });
      }

      await channel.permissionOverwrites.edit(interaction.guild.roles.everyone, { SendMessages: null });
      delete locks[channel.id];
      writeData('locks.json', locks);

      return interaction.reply({ embeds: [successEmbed(t(gid, 'lock_unlocked'), `<#${channel.id}> ${t(gid, 'lock_unlocked_desc')}`)] });
    }

    if (sub === 'list') {
      const locks      = readData('locks.json');
      const guildLocks = Object.entries(locks).filter(([, v]) => v.guildId === gid);

      if (!guildLocks.length) {
        return interaction.reply({ embeds: [successEmbed(t(gid, 'lock_none'), t(gid, 'lock_none_desc'))], ephemeral: true });
      }

      const lines = guildLocks.map(([cid, v]) => `<#${cid}> — <@${v.lockedBy}> <t:${Math.floor(v.lockedAt / 1000)}:R>`).join('\n');
      const embed = new EmbedBuilder().setColor(ERROR_COLOR).setTitle(t(gid, 'lock_list_title')).setDescription(lines).setTimestamp();
      return interaction.reply({ embeds: [embed], ephemeral: true });
    }
  },
};
