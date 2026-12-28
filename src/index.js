require('dotenv').config();
const fs = require('node:fs');
const path = require('node:path');
const {
  Client, GatewayIntentBits, EmbedBuilder, ActionRowBuilder, ButtonBuilder,
  ButtonStyle, ModalBuilder, TextInputBuilder, TextInputStyle, ChannelType,
  PermissionFlagsBits
} = require('discord.js');

const config = require('../config.json');
const client = new Client({ intents: [GatewayIntentBits.Guilds] });
const PRIMARY = config.colors?.primary ?? 0xE94A9B;
const DARK = config.colors?.dark ?? 0x242428;

function makeRulesEmbed(rule, index) {
  return new EmbedBuilder()
    .setColor(PRIMARY)
    .setAuthor({ name: config.brandName })
    .setTitle(rule.title || `RULES ${index + 1}`)
    .setDescription(rule.body || 'Rule details have not been configured yet.')
    .setFooter({ text: `Page ${index + 1} of ${config.rules.length}` });
}

function makeRulesRows() {
  const rows = [];
  const rules = config.rules || [];
  for (let i = 0; i < rules.length; i += 5) {
    const row = new ActionRowBuilder();
    rules.slice(i, i + 5).forEach((rule, offset) => {
      const index = i + offset;
      row.addComponents(new ButtonBuilder()
        .setCustomId(`rule:${index}`)
        .setLabel(`Rules ${index + 1}`)
        .setStyle(ButtonStyle.Secondary));
    });
    rows.push(row);
  }
  return rows;
}

function makeWhitelistEmbed() {
  return new EmbedBuilder()
    .setColor(PRIMARY)
    .setAuthor({ name: config.brandName })
    .setTitle(config.application?.title || 'ROLEPLAY WHITELIST')
    .setDescription(config.application?.description || 'Choose your application type below.')
    .addFields(
      { name: 'WITH VOUCHER', value: config.application?.withVoucherDescription || 'Apply with someone who can vouch for you.\\nFaster review · Up to 3 vouchers' },
      { name: 'NO VOUCHER', value: config.application?.noVoucherDescription || 'Apply without a voucher through a staff interview.\\nInterview required · Staff-assisted review' }
    )
    .setFooter({ text: `${config.brandName} · Whitelist applications` });
}

function applicationModal(type) {
  const hasVoucher = type === 'voucher';
  const modal = new ModalBuilder()
    .setCustomId(`apply:${type}`)
    .setTitle(hasVoucher ? 'Whitelist — With Voucher' : 'Whitelist — No Voucher');

  const fields = [
    ['citizenid', 'Citizen ID', 'Your Citizen ID (e.g. citizen:1234)', TextInputStyle.Short],
    ['age', 'Your age', 'Enter your age', TextInputStyle.Short],
    ['timezone', 'Timezone', 'Example: GMT+8', TextInputStyle.Short],
    ['experience', 'Roleplay experience', 'Tell us about your RP experience', TextInputStyle.Paragraph],
    ['voucher', hasVoucher ? 'Voucher(s) — up to 3' : 'Why do you want to join?', hasVoucher ? 'Enter voucher usernames / IDs (up to 3)' : 'Tell us why you want to join DYNASTY CITY', TextInputStyle.Paragraph]
  ];

  for (const [id, label, placeholder, style] of fields) {
    const input = new TextInputBuilder()
      .setCustomId(id).setLabel(label).setStyle(style)
      .setRequired(true).setPlaceholder(placeholder)
      .setMaxLength(style === TextInputStyle.Paragraph ? 1000 : 100);
    modal.addComponents(new ActionRowBuilder().addComponents(input));
  }
  return modal;
}

async function createApplicationTicket(interaction, type, answers) {
  const guild = interaction.guild;
  const safeName = interaction.user.username.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 12) || 'player';
  const channelName = `whitelist-${safeName}`.slice(0, 90);
  const overwrites = [
    { id: guild.roles.everyone.id, deny: [PermissionFlagsBits.ViewChannel] },
    { id: interaction.user.id, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ReadMessageHistory, PermissionFlagsBits.AttachFiles] },
    { id: client.user.id, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ReadMessageHistory, PermissionFlagsBits.ManageChannels] }
  ];
  if (config.staffRoleId && !config.staffRoleId.includes('PUT_')) {
    overwrites.push({ id: config.staffRoleId, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ReadMessageHistory] });
  }

  const options = {
    name: channelName,
    type: ChannelType.GuildText,
    permissionOverwrites: overwrites,
    topic: `Whitelist application from ${interaction.user.tag} (${interaction.user.id})`
  };
  if (config.ticketCategoryId && !config.ticketCategoryId.includes('PUT_')) options.parent = config.ticketCategoryId;

  const channel = await guild.channels.create(options);
  const applicationEmbed = new EmbedBuilder()
    .setColor(PRIMARY)
    .setTitle('New Whitelist Application')
    .setDescription(`Applicant: ${interaction.user} (${interaction.user.tag})\\nType: **${type === 'voucher' ? 'With Voucher' : 'No Voucher — Interview Required'}**`)
    .addFields(
      { name: 'Citizen ID', value: answers.citizenid || '—', inline: true },
      { name: 'Age', value: answers.age || '—', inline: true },
      { name: 'Timezone', value: answers.timezone || '—', inline: true },
      { name: 'Roleplay experience', value: answers.experience || '—' },
      { name: hasVoucherLabel(type), value: answers.voucher || '—' }
    )
    .setFooter({ text: `Applicant ID: ${interaction.user.id}` })
    .setTimestamp();

  const closeRow = new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId('ticket:close').setLabel('Close Ticket').setStyle(ButtonStyle.Danger)
  );
  const staffMention = config.staffRoleId && !config.staffRoleId.includes('PUT_') ? `<@&${config.staffRoleId}>` : '';
  await channel.send({ content: `${interaction.user} ${staffMention}`.trim(), embeds: [applicationEmbed], components: [closeRow] });

  if (config.applicationLogChannelId && !config.applicationLogChannelId.includes('PUT_')) {
    const logChannel = await guild.channels.fetch(config.applicationLogChannelId).catch(() => null);
    if (logChannel?.isTextBased()) await logChannel.send({ embeds: [applicationEmbed] });
  }
  return channel;
}
function hasVoucherLabel(type) {
  return type === 'voucher' ? 'Voucher(s)' : 'Why do you want to join?';
}

client.once('ready', () => console.log(`Logged in as ${client.user.tag}`));

client.on('interactionCreate', async interaction => {
  try {
    if (interaction.isChatInputCommand()) {
      if (!interaction.member?.permissions?.has(PermissionFlagsBits.Administrator)) {
        return interaction.reply({ content: 'Only administrators can use this command.', ephemeral: true });
      }
      if (interaction.commandName === 'setup-rules') {
        if (!config.rules?.length) return interaction.reply({ content: 'Add rules to config.json first.', ephemeral: true });
        await interaction.channel.send({
          embeds: [new EmbedBuilder().setColor(PRIMARY).setTitle(config.rulesTitle).setDescription('Select a rules tab below to view each section.')],
          components: makeRulesRows()
        });
        return interaction.reply({ content: 'Rules panel posted.', ephemeral: true });
      }
      if (interaction.commandName === 'setup-whitelist') {
        const row = new ActionRowBuilder().addComponents(
          new ButtonBuilder().setCustomId('whitelist:voucher').setLabel('Apply for Whitelist').setStyle(ButtonStyle.Primary),
          new ButtonBuilder().setCustomId('whitelist:no-voucher').setLabel('Apply (No Voucher)').setStyle(ButtonStyle.Secondary)
        );
        await interaction.channel.send({ embeds: [makeWhitelistEmbed()], components: [row] });
        return interaction.reply({ content: 'Whitelist panel posted.', ephemeral: true });
      }
    }

    if (interaction.isButton()) {
      if (interaction.customId.startsWith('rule:')) {
        const index = Number(interaction.customId.split(':')[1]);
        const rule = config.rules?.[index];
        if (!rule) return interaction.reply({ content: 'That rules page is not configured.', ephemeral: true });
        return interaction.reply({ embeds: [makeRulesEmbed(rule, index)], ephemeral: true });
      }
      if (interaction.customId === 'whitelist:voucher') return interaction.showModal(applicationModal('voucher'));
      if (interaction.customId === 'whitelist:no-voucher') return interaction.showModal(applicationModal('no-voucher'));
      if (interaction.customId === 'ticket:close') {
        const isStaff = interaction.member?.permissions?.has(PermissionFlagsBits.ManageChannels);
        const isApplicant = interaction.channel.topic?.includes(interaction.user.id);
        if (!isStaff && !isApplicant) return interaction.reply({ content: 'Only the applicant or staff can close this ticket.', ephemeral: true });
        await interaction.reply({ content: 'Closing this ticket in 5 seconds...' });
        setTimeout(() => interaction.channel.delete('Whitelist ticket closed').catch(() => {}), 5000);
      }
    }

    if (interaction.isModalSubmit() && interaction.customId.startsWith('apply:')) {
      await interaction.deferReply({ ephemeral: true });
      const type = interaction.customId.split(':')[1];
      const answers = {
        citizenid: interaction.fields.getTextInputValue('citizenid'),
        age: interaction.fields.getTextInputValue('age'),
        timezone: interaction.fields.getTextInputValue('timezone'),
        experience: interaction.fields.getTextInputValue('experience'),
        voucher: interaction.fields.getTextInputValue('voucher')
      };
      const channel = await createApplicationTicket(interaction, type, answers);
      await interaction.editReply({ content: `Your application has been submitted! Staff will review it here: ${channel}` });
    }
  } catch (error) {
    console.error(error);
    const message = 'Something went wrong. Please contact the server staff.';
    if (interaction.deferred || interaction.replied) await interaction.followUp({ content: message, ephemeral: true }).catch(() => {});
    else await interaction.reply({ content: message, ephemeral: true }).catch(() => {});
  }
});

if (!process.env.DISCORD_TOKEN) {
  console.error('Missing DISCORD_TOKEN. Copy .env.example to .env and add your bot token.');
  process.exit(1);
}
client.login(process.env.DISCORD_TOKEN);
