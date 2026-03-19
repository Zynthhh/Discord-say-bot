const { readData } = require('../utils/storage');
const { EmbedBuilder } = require('discord.js');
const { ERROR_COLOR } = require('../utils/embedBuilder');
const { t } = require('../utils/i18n');

module.exports = {
  name: 'messageCreate',
  once: false,

  async execute(message, client) {
    if (message.author?.bot) return;
    if (!message.guild) return;

    const locks = readData('locks.json');
    if (!locks[message.channel.id]) return;

    try {
      await message.delete();
      const gid  = message.guild.id;
      const warn = await message.channel.send({
        content: `<@${message.author.id}>`,
        embeds: [new EmbedBuilder().setColor(ERROR_COLOR).setTitle(t(gid, 'lock_warn_title')).setDescription(t(gid, 'lock_warn_desc')).setTimestamp()],
      });
      setTimeout(() => warn.delete().catch(() => {}), 5000);
    } catch (err) {
      console.error('Lock delete error:', err.message);
    }
  },
};
