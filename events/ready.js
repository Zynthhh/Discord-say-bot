const autosayCmd = require('../commands/autosay');

module.exports = {
  name: 'ready',
  once: true,
  async execute(client) {
    console.log(`✅ Logged in as ${client.user.tag}`);
    client.user.setPresence({
      activities: [{ name: '/help for commands', type: 3 }], // WATCHING
      status: 'online',
    });

    // Restore any autosay intervals that were active before restart
    autosayCmd.restoreAutosays(client);
  },
};
