const { readData } = require('../utils/storage');

module.exports = {
  name: 'messageReactionAdd',
  once: false,

  async execute(reaction, user, client) {
    if (user.bot) return;

    // Handle partial reactions
    if (reaction.partial) {
      try { await reaction.fetch(); } catch { return; }
    }
    if (reaction.message.partial) {
      try { await reaction.message.fetch(); } catch { return; }
    }

    const rrData = readData('reactionroles.json');
    const config  = rrData[reaction.message.id];
    if (!config) return;

    const emoji = reaction.emoji.toString();
    const pair  = config.pairs.find(p => p.emoji === emoji);
    if (!pair) return;

    try {
      const guild  = reaction.message.guild;
      const member = await guild.members.fetch(user.id);
      await member.roles.add(pair.roleId);
    } catch (err) {
      console.error('ReactionRole add error:', err.message);
    }
  },
};
