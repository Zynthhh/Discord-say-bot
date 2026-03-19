const { readData } = require('./storage');
const { PermissionFlagsBits } = require('discord.js');

/**
 * Check if a member can use bot commands.
 * Admins always bypass. Otherwise checks permissions.json.
 */
function hasPermission(member, commandName) {
  // Administrators always bypass
  if (member.permissions.has(PermissionFlagsBits.Administrator)) return true;

  const data = readData('permissions.json');
  const guildData = data[member.guild.id];
  if (!guildData) return false;

  const users = guildData.users ?? [];
  const roles = guildData.roles ?? [];

  // Check if user is in allowed users
  if (users.includes(member.id)) return true;

  // Check if any of member's roles are in allowed roles
  for (const roleId of member.roles.cache.keys()) {
    if (roles.includes(roleId)) return true;
  }

  return false;
}

module.exports = { hasPermission };
