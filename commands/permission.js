const {
  SlashCommandBuilder,
  EmbedBuilder,
  UserSelectMenuBuilder,
  RoleSelectMenuBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  PermissionFlagsBits,
} = require('discord.js');

const { readData, writeData } = require('../utils/storage');
const { noPermissionEmbed, THEME_COLOR, SUCCESS_COLOR, ERROR_COLOR } = require('../utils/embedBuilder');
const { t } = require('../utils/i18n');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('permission')
    .setDescription('Správa přístupu k botovi / Manage bot access')
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
    .addSubcommand(sub => sub.setName('add').setDescription('Přidat přístup / Add access'))
    .addSubcommand(sub => sub.setName('remove').setDescription('Odebrat přístup / Remove access'))
    .addSubcommand(sub => sub.setName('view').setDescription('Zobrazit přístupy / View access')),

  async execute(interaction) {
    if (!interaction.member.permissions.has(PermissionFlagsBits.Administrator)) {
      return interaction.reply({ embeds: [noPermissionEmbed()], ephemeral: true });
    }

    const sub = interaction.options.getSubcommand();
    const gid = interaction.guild.id;

    if (sub === 'add') {
      const row = new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId('perm_add_user').setLabel(t(gid, 'perm_user_btn')).setStyle(ButtonStyle.Primary),
        new ButtonBuilder().setCustomId('perm_add_role').setLabel(t(gid, 'perm_role_btn')).setStyle(ButtonStyle.Secondary),
      );
      return interaction.reply({ embeds: [new EmbedBuilder().setColor(THEME_COLOR).setTitle(t(gid, 'perm_add_title')).setDescription(t(gid, 'perm_add_desc')).setTimestamp()], components: [row], ephemeral: true });
    }

    if (sub === 'remove') {
      const row = new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId('perm_remove_user').setLabel(t(gid, 'perm_user_btn')).setStyle(ButtonStyle.Primary),
        new ButtonBuilder().setCustomId('perm_remove_role').setLabel(t(gid, 'perm_role_btn')).setStyle(ButtonStyle.Secondary),
      );
      return interaction.reply({ embeds: [new EmbedBuilder().setColor(THEME_COLOR).setTitle(t(gid, 'perm_remove_title')).setDescription(t(gid, 'perm_remove_desc')).setTimestamp()], components: [row], ephemeral: true });
    }

    if (sub === 'view') {
      const data      = readData('permissions.json');
      const guildData = data[gid];
      const users     = guildData?.users ?? [];
      const roles     = guildData?.roles ?? [];

      if (!users.length && !roles.length) {
        return interaction.reply({ embeds: [new EmbedBuilder().setColor(THEME_COLOR).setTitle(t(gid, 'perm_view_title')).setDescription(t(gid, 'perm_none')).setTimestamp()], ephemeral: true });
      }

      const embed = new EmbedBuilder().setColor(THEME_COLOR).setTitle(t(gid, 'perm_view_title')).setTimestamp();
      if (users.length) embed.addFields({ name: `${t(gid, 'perm_users_field')} (${users.length})`, value: users.map(id => `<@${id}>`).join('\n') });
      if (roles.length) embed.addFields({ name: `${t(gid, 'perm_roles_field')} (${roles.length})`, value: roles.map(id => `<@&${id}>`).join('\n') });
      embed.addFields({ name: t(gid, 'perm_info_field'), value: t(gid, 'perm_info_val') });
      return interaction.reply({ embeds: [embed], ephemeral: true });
    }
  },

  async handleButton(interaction) {
    const id  = interaction.customId;
    const gid = interaction.guild.id;

    if (id === 'perm_add_user') {
      const row = new ActionRowBuilder().addComponents(new UserSelectMenuBuilder().setCustomId('perm_addselect_user').setPlaceholder(t(gid, 'perm_select_user')).setMinValues(1).setMaxValues(10));
      return interaction.update({ embeds: [new EmbedBuilder().setColor(THEME_COLOR).setTitle(t(gid, 'perm_add_user_title')).setDescription(t(gid, 'perm_add_user_desc')).setTimestamp()], components: [row] });
    }
    if (id === 'perm_add_role') {
      const row = new ActionRowBuilder().addComponents(new RoleSelectMenuBuilder().setCustomId('perm_addselect_role').setPlaceholder(t(gid, 'perm_select_role')).setMinValues(1).setMaxValues(10));
      return interaction.update({ embeds: [new EmbedBuilder().setColor(THEME_COLOR).setTitle(t(gid, 'perm_add_role_title')).setDescription(t(gid, 'perm_add_role_desc')).setTimestamp()], components: [row] });
    }
    if (id === 'perm_remove_user') {
      const row = new ActionRowBuilder().addComponents(new UserSelectMenuBuilder().setCustomId('perm_removeselect_user').setPlaceholder(t(gid, 'perm_select_user')).setMinValues(1).setMaxValues(10));
      return interaction.update({ embeds: [new EmbedBuilder().setColor(THEME_COLOR).setTitle(t(gid, 'perm_rem_user_title')).setTimestamp()], components: [row] });
    }
    if (id === 'perm_remove_role') {
      const row = new ActionRowBuilder().addComponents(new RoleSelectMenuBuilder().setCustomId('perm_removeselect_role').setPlaceholder(t(gid, 'perm_select_role')).setMinValues(1).setMaxValues(10));
      return interaction.update({ embeds: [new EmbedBuilder().setColor(THEME_COLOR).setTitle(t(gid, 'perm_rem_role_title')).setTimestamp()], components: [row] });
    }
  },

  async handleSelect(interaction) {
    const id   = interaction.customId;
    const gid  = interaction.guild.id;
    const data = readData('permissions.json');
    if (!data[gid]) data[gid] = { users: [], roles: [] };

    if (id === 'perm_addselect_user') {
      data[gid].users = [...new Set([...data[gid].users, ...interaction.values])];
      writeData('permissions.json', data);
      return interaction.update({ embeds: [new EmbedBuilder().setColor(SUCCESS_COLOR).setTitle(t(gid, 'perm_granted')).setDescription(`${t(gid, 'perm_user_access')}\n${interaction.values.map(i => `<@${i}>`).join('\n')}`).setTimestamp()], components: [] });
    }
    if (id === 'perm_addselect_role') {
      data[gid].roles = [...new Set([...data[gid].roles, ...interaction.values])];
      writeData('permissions.json', data);
      return interaction.update({ embeds: [new EmbedBuilder().setColor(SUCCESS_COLOR).setTitle(t(gid, 'perm_granted')).setDescription(`${t(gid, 'perm_role_access')}\n${interaction.values.map(i => `<@&${i}>`).join('\n')}`).setTimestamp()], components: [] });
    }
    if (id === 'perm_removeselect_user') {
      const removed = interaction.values.filter(i => data[gid].users.includes(i));
      data[gid].users = data[gid].users.filter(i => !interaction.values.includes(i));
      writeData('permissions.json', data);
      return interaction.update({ embeds: [new EmbedBuilder().setColor(ERROR_COLOR).setTitle(t(gid, 'perm_revoked')).setDescription(removed.length ? removed.map(i => `<@${i}>`).join('\n') : t(gid, 'perm_not_found')).setTimestamp()], components: [] });
    }
    if (id === 'perm_removeselect_role') {
      const removed = interaction.values.filter(i => data[gid].roles.includes(i));
      data[gid].roles = data[gid].roles.filter(i => !interaction.values.includes(i));
      writeData('permissions.json', data);
      return interaction.update({ embeds: [new EmbedBuilder().setColor(ERROR_COLOR).setTitle(t(gid, 'perm_revoked')).setDescription(removed.length ? removed.map(i => `<@&${i}>`).join('\n') : t(gid, 'perm_not_found')).setTimestamp()], components: [] });
    }
  },
};
