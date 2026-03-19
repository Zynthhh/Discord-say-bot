const { errorEmbed } = require('../utils/embedBuilder');
const { t } = require('../utils/i18n');

// customId prefix → handler module
const HANDLER_MAP = {
  say_:          require('../commands/say'),
  pm_:           require('../commands/pm'),
  buttonsay_:    require('../commands/buttonsay'),
  btn_action_:   require('../commands/buttonsay'),
  rr_:           require('../commands/reactionrole'),
  poll_:         require('../commands/poll'),
  timermsg_:     require('../commands/timermsg'),
  autosay_:      require('../commands/autosay'),
  perm_:         require('../commands/permission'),
  setup_:        require('../commands/setup'),
};

function findHandler(customId, map) {
  for (const [prefix, handler] of Object.entries(map)) {
    if (customId.startsWith(prefix)) return handler;
  }
  return null;
}

async function safeError(interaction, err) {
  console.error(`[${interaction.customId ?? interaction.commandName}] Error:`, err);
  const gid   = interaction.guild?.id;
  const embed = errorEmbed(t(gid, 'error_title'), t(gid, 'error_generic'));
  try {
    if (interaction.replied || interaction.deferred) {
      await interaction.followUp({ embeds: [embed], ephemeral: true });
    } else {
      await interaction.reply({ embeds: [embed], ephemeral: true });
    }
  } catch {}
}

module.exports = {
  name: 'interactionCreate',
  once: false,

  async execute(interaction, client) {
    // ─── Slash Commands ───────────────────────────────────────────────────────
    if (interaction.isChatInputCommand()) {
      const command = client.commands.get(interaction.commandName);
      if (!command) return;
      try {
        await command.execute(interaction);
      } catch (err) {
        await safeError(interaction, err);
      }
      return;
    }

    // ─── Buttons ──────────────────────────────────────────────────────────────
    if (interaction.isButton()) {
      const handler = findHandler(interaction.customId, HANDLER_MAP);
      if (!handler?.handleButton) return;
      try {
        await handler.handleButton(interaction);
      } catch (err) {
        await safeError(interaction, err);
      }
      return;
    }

    // ─── Modals ───────────────────────────────────────────────────────────────
    if (interaction.isModalSubmit()) {
      const handler = findHandler(interaction.customId, HANDLER_MAP);
      if (!handler?.handleModal) return;
      try {
        await handler.handleModal(interaction);
      } catch (err) {
        await safeError(interaction, err);
      }
      return;
    }

    // ─── Select Menus ─────────────────────────────────────────────────────────
    if (interaction.isStringSelectMenu() || interaction.isChannelSelectMenu() || interaction.isRoleSelectMenu()) {
      const handler = findHandler(interaction.customId, HANDLER_MAP);
      if (!handler?.handleSelect) return;
      try {
        await handler.handleSelect(interaction);
      } catch (err) {
        await safeError(interaction, err);
      }
      return;
    }
  },
};
