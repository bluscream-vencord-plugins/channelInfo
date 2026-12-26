/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 Vendicated and contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { NavContextMenuPatchCallback } from "@api/ContextMenu";
import { definePluginSettings } from "@api/Settings";
import definePlugin, { OptionType } from "@utils/types";
import { Channel } from "@vencord/discord-types";
import { Menu } from "@webpack/common";

import { openChannelInfoModal } from "./ChannelInfoModal";
import { PATTERNS } from "./patterns";

const settings = definePluginSettings({
    menuItem: {
        type: OptionType.BOOLEAN,
        description: "Show Channel Info in the context menu of channels, threads and group chats.",
        default: true
    }
});

const ChannelMenuPatch: NavContextMenuPatchCallback = (children, { channel, thread }: { channel?: Channel; thread?: Channel; }) => {
    const target = thread ?? channel;
    if (!target || !settings.store.menuItem) return;

    children.push(
        <Menu.MenuItem
            id={PATTERNS.menuItemId}
            label="Channel Info"
            action={() => openChannelInfoModal(target)}
        />
    );
};

export default definePlugin({
    name: "ChannelInfo",
    description: "Shows info about a channel, including the configured and used voice region, status and permission overwrites.",
    authors: [{ name: "Bluscream", id: 467777925790564352n }],
    settings,
    contextMenus: Object.fromEntries(PATTERNS.menus.map(menu => [menu, ChannelMenuPatch]))
});
