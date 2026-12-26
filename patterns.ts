/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 Vendicated and contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

/** Everything this plugin matches against Discord's code or data. */
export const PATTERNS = {
    /** Context menus that get the Channel Info item, and the item's id. */
    menus: ["channel-context", "thread-context", "gdm-context"],
    menuItemId: "vc-channel-info",
    /** Code of Discord's hook that requests a server's voice channel statuses. */
    useChannelStatus: [".hasRequestedStatuses(", ".getChannelStatus(", "useEffect"],
    /** Store holding when a voice channel's current session started. */
    voiceChannelStartTimeStore: "VoiceChannelStartTimeStore",
    /** Voice server hostnames like "c-fra19-20413c8c.discord.media": airport code, cluster, server id. */
    datacenterHostname: /^c-([a-z]+)(\d*)-([\da-f]+)\./,
    /** Server feature that unlocks VIP voice regions. */
    vipRegionsFeature: "VIP_REGIONS",
    /** Characters escaped in Markdown table cells. */
    markdownPipe: /\|/g,
    markdownNewline: /\n/g,
} as const;
