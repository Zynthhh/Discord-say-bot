const {
  SlashCommandBuilder,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ChannelSelectMenuBuilder,
  RoleSelectMenuBuilder,
  EmbedBuilder,
  PermissionFlagsBits,
  ChannelType,
} = require('discord.js');

const { readData, writeData } = require('../utils/storage');
const { noPermissionEmbed, errorEmbed, successEmbed, THEME_COLOR } = require('../utils/embedBuilder');
const { hasPermission } = require('../utils/permissionCheck');
const { t } = require('../utils/i18n');

const pending = new Map();

module.exports = {
  data: new SlashCommandBuilder()
    .setName('reactionrole')
    .setDescription('Vytvoří zprávu s tlačítky pro role / Create a role button message')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageChannels),

  async execute(interaction) {
    if (!hasPermission(interaction.member, 'reactionrole')) {
      return interaction.reply({ embeds: [noPermissionEmbed()], ephemeral: true });
    }

    const gid = interaction.guild.id;
    pending.set(interaction.user.id, { roles: [], gid });

    const row = new ActionRowBuilder().addComponents(
      new ChannelSelectMenuBuilder().setCustomId('rr_channelselect').setPlaceholder(t(gid, 'rr_step1_desc')).addChannelTypes(ChannelType.GuildText),
    );

    const embed = new EmbedBuilder().setColor(THEME_COLOR).setTitle(t(gid, 'rr_step1_title')).setDescription(t(gid, 'rr_step1_desc')).setTimestamp();
    await interaction.reply({ embeds: [embed], components: [row], ephemeral: true });
  },

  async handleSelect(interaction) {
    const id    = interaction.customId;
    const state = pending.get(interaction.user.id);
    const gid   = state?.gid ?? interaction.guild.id;

    if (id === 'rr_channelselect') {
      if (!state) return interaction.reply({ embeds: [errorEmbed(t(gid, 'expired'), t(gid, 'expired_desc'))], ephemeral: true });
      state.channelId = interaction.values[0];
      pending.set(interaction.user.id, state);

      const modal = new ModalBuilder().setCustomId('rr_embed_modal').setTitle(t(gid, 'rr_modal_title'));
      modal.addComponents(
        new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('rr_title').setLabel(t(gid, 'rr_modal_msgtitle')).setStyle(TextInputStyle.Short).setRequired(true)),
        new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('rr_description').setLabel(t(gid, 'rr_modal_desc')).setStyle(TextInputStyle.Paragraph).setRequired(true)),
      );
      return interaction.showModal(modal);
    }

    if (id === 'rr_roleselect') {
      if (!state) return interaction.reply({ embeds: [errorEmbed(t(gid, 'expired'), t(gid, 'expired_desc'))], ephemeral: true });
      for (const roleId of interaction.values) {
        if (!state.roles.find(r => r.roleId === roleId)) {
          const role = interaction.guild.roles.cache.get(roleId);
          state.roles.push({ roleId, label: role?.name ?? roleId });
        }
      }
      pending.set(interaction.user.id, state);
      return showBuilder(interaction, state, true);
    }
  },

  async handleModal(interaction) {
    if (interaction.customId !== 'rr_embed_modal') return;

    const state = pending.get(interaction.user.id);
    const gid   = state?.gid ?? interaction.guild.id;
    if (!state) return interaction.reply({ embeds: [errorEmbed(t(gid, 'expired'), t(gid, 'expired_desc'))], ephemeral: true });

    state.title       = interaction.fields.getTextInputValue('rr_title');
    state.description = interaction.fields.getTextInputValue('rr_description');
    pending.set(interaction.user.id, state);

    return showBuilder(interaction, state, false);
  },

  async handleButton(interaction) {
    const id    = interaction.customId;
    const state = pending.get(interaction.user.id);
    const gid   = interaction.guild.id;

    if (id === 'rr_add_role') {
      const row = new ActionRowBuilder().addComponents(
        new RoleSelectMenuBuilder().setCustomId('rr_roleselect').setPlaceholder(t(gid, 'rr_add_desc')).setMinValues(1).setMaxValues(5),
      );
      const embed = new EmbedBuilder().setColor(THEME_COLOR).setTitle(t(gid, 'rr_add_title')).setDescription(t(gid, 'rr_add_desc')).setTimestamp();
      return interaction.update({ embeds: [embed], components: [row] });
    }

    if (id === 'rr_publish') {
      if (!state?.roles?.length) {
        return interaction.update({ embeds: [errorEmbed(t(gid, 'error_title'), t(gid, 'rr_no_roles_err'))], components: [] });
      }

      const channel = interaction.guild.channels.cache.get(state.channelId);
      if (!channel) return interaction.update({ embeds: [errorEmbed(t(gid, 'not_found'), t(gid, 'rr_ch_not_found'))], components: [] });

      const roleRows = buildRoleButtons(state.roles);

      const embed = new EmbedBuilder()
        .setColor(THEME_COLOR)
        .setTitle(state.title)
        .setDescription(`${state.description}\n\n**${t(gid, 'rr_click_desc')}**`)
        .setFooter({ text: t(gid, 'rr_footer') })
        .setTimestamp();

      const msg = await channel.send({ embeds: [embed], components: roleRows });

      const rrData = readData('reactionroles.json');
      rrData[msg.id] = { guildId: gid, channelId: state.channelId, roles: state.roles };
      writeData('reactionroles.json', rrData);
      pending.delete(interaction.user.id);

      return interaction.update({
        embeds: [successEmbed(t(gid, 'rr_published'), `${t(gid, 'rr_published_desc')} <#${state.channelId}>.`)],
        components: [],
      });
    }

    if (id.startsWith('rr_role_')) {
      const roleId = id.replace('rr_role_', '');
      const member = interaction.member;

      try {
        if (member.roles.cache.has(roleId)) {
          await member.roles.remove(roleId);
          return interaction.reply({
            embeds: [new EmbedBuilder().setColor(0xED4245).setDescription(`❌ ${t(gid, 'rr_role_removed')} <@&${roleId}>.`).setTimestamp()],
            ephemeral: true,
          });
        } else {
          await member.roles.add(roleId);
          return interaction.reply({
            embeds: [new EmbedBuilder().setColor(0x57F287).setDescription(`✅ ${t(gid, 'rr_role_added')} <@&${roleId}>.`).setTimestamp()],
            ephemeral: true,
          });
        }
      } catch {
        return interaction.reply({ embeds: [errorEmbed(t(gid, 'error_title'), t(gid, 'rr_role_err'))], ephemeral: true });
      }
    }
  },
};

function buildRoleButtons(roles) {
  const rows = [];
  for (let i = 0; i < roles.length; i += 5) {
    const chunk = roles.slice(i, i + 5);
    rows.push(new ActionRowBuilder().addComponents(
      chunk.map(r => new ButtonBuilder().setCustomId(`rr_role_${r.roleId}`).setLabel(r.label.substring(0, 80)).setStyle(ButtonStyle.Primary)),
    ));
  }
  return rows;
}

async function showBuilder(interaction, state, isUpdate) {
  const gid      = state.gid;
  const roleList = state.roles.length
    ? state.roles.map((r, i) => `\`${i + 1}.\` <@&${r.roleId}>`).join('\n')
    : t(gid, 'rr_no_roles');

  const embed = new EmbedBuilder()
    .setColor(THEME_COLOR)
    .setTitle(t(gid, 'rr_builder_title'))
    .addFields(
      { name: t(gid, 'rr_field_title'),   value: state.title ?? '—', inline: true },
      { name: t(gid, 'rr_field_channel'), value: `<#${state.channelId}>`, inline: true },
      { name: `${t(gid, 'rr_field_roles')} (${state.roles.length}/25)`, value: roleList },
    )
    .setTimestamp();

  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId('rr_add_role').setLabel(t(gid, 'rr_add_btn')).setStyle(ButtonStyle.Primary).setDisabled(state.roles.length >= 25),
    new ButtonBuilder().setCustomId('rr_publish').setLabel(t(gid, 'rr_publish_btn')).setStyle(ButtonStyle.Success).setDisabled(state.roles.length === 0),
  );

  if (isUpdate) return interaction.update({ embeds: [embed], components: [row] });
  return interaction.reply({ embeds: [embed], components: [row], ephemeral: true });
}
