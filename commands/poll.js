const {
  SlashCommandBuilder,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ChannelSelectMenuBuilder,
  EmbedBuilder,
  PermissionFlagsBits,
  ChannelType,
} = require('discord.js');

const { noPermissionEmbed, errorEmbed, THEME_COLOR } = require('../utils/embedBuilder');
const { hasPermission } = require('../utils/permissionCheck');
const { t } = require('../utils/i18n');

const pending     = new Map();
const activePolls = new Map();

module.exports = {
  data: new SlashCommandBuilder()
    .setName('poll')
    .setDescription('Vytvoří hlasování / Create a poll')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages),

  async execute(interaction) {
    if (!hasPermission(interaction.member, 'poll')) {
      return interaction.reply({ embeds: [noPermissionEmbed()], ephemeral: true });
    }

    const gid = interaction.guild.id;
    pending.set(interaction.user.id, { gid });

    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId('poll_type_button').setLabel(t(gid, 'poll_btn_type')).setStyle(ButtonStyle.Primary),
      new ButtonBuilder().setCustomId('poll_type_reaction').setLabel(t(gid, 'poll_react_type')).setStyle(ButtonStyle.Secondary),
    );

    const embed = new EmbedBuilder().setColor(THEME_COLOR).setTitle(t(gid, 'poll_choose_type')).setDescription(t(gid, 'poll_type_desc')).setTimestamp();
    await interaction.reply({ embeds: [embed], components: [row], ephemeral: true });
  },

  async handleButton(interaction) {
    const id  = interaction.customId;
    const gid = interaction.guild.id;

    if (id === 'poll_type_button' || id === 'poll_type_reaction') {
      const state = pending.get(interaction.user.id) ?? { gid };
      state.type  = id === 'poll_type_button' ? 'button' : 'reaction';
      pending.set(interaction.user.id, state);

      const modal = new ModalBuilder().setCustomId('poll_modal').setTitle(t(gid, 'poll_modal_title'));
      modal.addComponents(
        new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('poll_question').setLabel(t(gid, 'poll_question_lbl')).setStyle(TextInputStyle.Short).setRequired(true).setMaxLength(256)),
        new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('poll_answers').setLabel(t(gid, 'poll_answers_lbl')).setStyle(TextInputStyle.Paragraph).setRequired(true).setPlaceholder('Option A\nOption B\nOption C')),
      );
      return interaction.showModal(modal);
    }

    if (id === 'poll_send') {
      const state = pending.get(interaction.user.id);
      if (!state) return interaction.reply({ embeds: [errorEmbed(t(gid, 'expired'), t(gid, 'expired_desc'))], ephemeral: true });

      const row = new ActionRowBuilder().addComponents(
        new ChannelSelectMenuBuilder().setCustomId('poll_channelselect').setPlaceholder(t(gid, 'poll_channel_title')).addChannelTypes(ChannelType.GuildText),
      );
      const embed = new EmbedBuilder().setColor(THEME_COLOR).setTitle(t(gid, 'poll_channel_title')).setTimestamp();
      return interaction.update({ embeds: [embed], components: [row] });
    }

    if (id.startsWith('poll_vote_')) {
      const parts  = id.split('_');
      const msgId  = parts[2];
      const ansIdx = parseInt(parts[3], 10);
      const poll   = activePolls.get(msgId);
      if (!poll) return interaction.reply({ content: t(gid, 'poll_expired'), ephemeral: true });

      poll.answers.forEach(a => a.votes.delete(interaction.user.id));
      poll.answers[ansIdx].votes.add(interaction.user.id);

      return interaction.update({ embeds: [buildPollEmbed(poll, gid)], components: buildPollComponents(poll, msgId) });
    }
  },

  async handleModal(interaction) {
    if (interaction.customId !== 'poll_modal') return;

    const state = pending.get(interaction.user.id);
    const gid   = state?.gid ?? interaction.guild.id;
    if (!state) return interaction.reply({ embeds: [errorEmbed(t(gid, 'expired'), t(gid, 'expired_desc'))], ephemeral: true });

    state.question = interaction.fields.getTextInputValue('poll_question');
    state.answers  = interaction.fields.getTextInputValue('poll_answers')
      .split('\n').map(a => a.trim()).filter(Boolean).slice(0, state.type === 'button' ? 5 : 20);

    if (state.answers.length < 2) {
      return interaction.reply({ embeds: [errorEmbed(t(gid, 'poll_few_options'), t(gid, 'poll_few_desc'))], ephemeral: true });
    }
    pending.set(interaction.user.id, state);

    const lines = state.answers.map((a, i) => `${numEmoji(i + 1)} ${a}`).join('\n');
    const embed = new EmbedBuilder().setColor(THEME_COLOR).setTitle(t(gid, 'poll_preview_title')).addFields(
      { name: t(gid, 'poll_question_fld'), value: state.question },
      { name: t(gid, 'poll_options_fld'),  value: lines },
      { name: t(gid, 'poll_type_fld'),     value: state.type === 'button' ? t(gid, 'poll_btn_label') : t(gid, 'poll_react_label') },
    ).setTimestamp();

    const row = new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId('poll_send').setLabel(t(gid, 'poll_send')).setStyle(ButtonStyle.Success));
    return interaction.reply({ embeds: [embed], components: [row], ephemeral: true });
  },

  async handleSelect(interaction) {
    if (interaction.customId !== 'poll_channelselect') return;

    const state = pending.get(interaction.user.id);
    const gid   = state?.gid ?? interaction.guild.id;
    if (!state) return;

    const channelId = interaction.values[0];
    const channel   = interaction.guild.channels.cache.get(channelId);
    if (!channel) return interaction.update({ embeds: [errorEmbed(t(gid, 'not_found'), '')], components: [] });

    if (state.type === 'button') {
      const pollData = { question: state.question, answers: state.answers.map(a => ({ text: a, votes: new Set() })), gid };
      const embed    = buildPollEmbed(pollData, gid);
      const msg      = await channel.send({ embeds: [embed], components: buildPollComponents(pollData, 'temp') });
      pollData.msgId = msg.id;
      activePolls.set(msg.id, pollData);
      await msg.edit({ components: buildPollComponents(pollData, msg.id) });
    } else {
      const lines = state.answers.map((a, i) => `${numEmoji(i + 1)} **${a}**`).join('\n');
      const embed = new EmbedBuilder()
        .setColor(THEME_COLOR).setTitle(`📊 ${state.question}`).setDescription(lines)
        .setFooter({ text: `${t(gid, 'poll_footer')} ${interaction.user.tag}` }).setTimestamp();
      const msg = await channel.send({ embeds: [embed] });
      for (let i = 0; i < state.answers.length; i++) await msg.react(numEmoji(i + 1));
    }

    pending.delete(interaction.user.id);
    const success = new EmbedBuilder().setColor(0x57F287).setTitle(t(gid, 'poll_created')).setDescription(`${t(gid, 'poll_sent_to')} <#${channelId}>.`).setTimestamp();
    return interaction.update({ embeds: [success], components: [] });
  },
};

function buildPollEmbed(poll, gid) {
  const total = poll.answers.reduce((s, a) => s + a.votes.size, 0);
  const lines = poll.answers.map((a, i) => {
    const pct = total > 0 ? Math.round((a.votes.size / total) * 100) : 0;
    const bar = '█'.repeat(Math.round(pct / 10)) + '░'.repeat(10 - Math.round(pct / 10));
    return `${numEmoji(i + 1)} **${a.text}**\n\`${bar}\` ${pct}% (${a.votes.size})`;
  }).join('\n\n');

  return new EmbedBuilder().setColor(THEME_COLOR).setTitle(`📊 ${poll.question}`).setDescription(lines || '—')
    .setFooter({ text: `${t(gid ?? poll.gid, 'poll_total')}: ${total}` }).setTimestamp();
}

function buildPollComponents(poll, msgId) {
  const STYLES = [ButtonStyle.Primary, ButtonStyle.Secondary, ButtonStyle.Success, ButtonStyle.Danger, ButtonStyle.Secondary];
  const rows = [];
  for (let i = 0; i < poll.answers.length; i += 5) {
    const chunk = poll.answers.slice(i, i + 5);
    rows.push(new ActionRowBuilder().addComponents(
      chunk.map((a, j) => new ButtonBuilder()
        .setCustomId(`poll_vote_${msgId}_${i + j}`)
        .setLabel(`${numEmoji(i + j + 1)} ${a.text}`.substring(0, 80))
        .setStyle(STYLES[(i + j) % STYLES.length]),
      ),
    ));
  }
  return rows;
}

function numEmoji(n) {
  return ['1️⃣','2️⃣','3️⃣','4️⃣','5️⃣','6️⃣','7️⃣','8️⃣','9️⃣','🔟'][n - 1] ?? `${n}.`;
}
